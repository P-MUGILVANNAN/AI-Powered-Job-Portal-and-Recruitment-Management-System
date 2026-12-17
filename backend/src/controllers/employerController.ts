import { Request, Response } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  User,
  Company,
  EmployerProfile,
  RecruitmentTeam,
  Job,
  Application,
  ApplicationStatusHistory,
  CandidateProfile,
  CandidateScreening,
  Resume,
  ResumeAnalysis,
  Assessment,
  Question,
  AssessmentAttempt,
  AssessmentResult,
  Interview,
  InterviewFeedback,
  OfferLetter,
  RecruiterNote,
} from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { logAudit } from '../services/auditService';
import { createNotification } from '../services/notificationService';

function getPaginationParams(req: Request) {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
  return { page, limit };
}

// ======================== EMPLOYER PROFILE & VERIFICATION ========================
export const getEmployerProfile = asyncHandler(async (req: Request, res: Response) => {
  const [user, employerProfile, company] = await Promise.all([
    User.findById(req.user!.id).select('-passwordHash -emailVerificationToken -passwordResetToken -loginHistory'),
    EmployerProfile.findOne({ userId: req.user!.id }),
    Company.findById(req.user!.companyId),
  ]);
  if (!user || !employerProfile) throw new AppError('Employer profile not found', 404, 'NOT_FOUND');
  return sendSuccess(res, { user, employerProfile, company }, 'Employer profile retrieved');
});

export const updateEmployerProfile = asyncHandler(async (req: Request, res: Response) => {
  const { fullName, phone, designation, department, workPhone, avatarUrl } = req.body;
  const user = await User.findById(req.user!.id).select('-passwordHash');
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  if (fullName !== undefined) user.fullName = fullName;
  if (phone !== undefined) user.phone = phone;
  if (avatarUrl !== undefined) user.avatarUrl = avatarUrl;
  await user.save();

  const employerProfile = await EmployerProfile.findOneAndUpdate(
    { userId: req.user!.id },
    {
      ...(designation !== undefined ? { designation } : {}),
      ...(department !== undefined ? { department } : {}),
      ...(workPhone !== undefined ? { workPhone } : {}),
    },
    { new: true }
  );

  return sendSuccess(res, { user, employerProfile }, 'Employer profile updated');
});

export const submitCompanyVerification = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const company = await Company.findById(companyId);
  if (!company) throw new AppError('Company not found', 404, 'NOT_FOUND');

  const { verificationDocuments, notes } = req.body as {
    verificationDocuments?: Array<{ name: string; url: string }>;
    notes?: string;
  };

  const prevStatus = company.verificationStatus;
  if (verificationDocuments && verificationDocuments.length > 0) {
    company.verificationDocuments = verificationDocuments.map((d) => ({
      name: d.name,
      url: d.url,
      uploadedAt: new Date(),
    }));
  }

  // Employer can submit/resubmit for review, never self-approve
  if (['rejected', 'info_requested', 'pending'].includes(company.verificationStatus)) {
    company.verificationStatus = 'pending';
    company.verificationHistory.push({
      previousStatus: prevStatus,
      updatedStatus: 'pending',
      adminName: req.user!.fullName,
      reason: notes || 'Submitted verification documents for review',
      changedAt: new Date(),
    });
  }
  await company.save();

  await logAudit({
    req,
    action: 'SUBMIT_COMPANY_VERIFICATION',
    resourceType: 'Company',
    resourceId: company._id.toString(),
  });

  return sendSuccess(res, company, 'Company verification request submitted');
});

export const updateRecruitmentTeamMember = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const { roleTitle, permissions, status } = req.body;
  const member = await RecruitmentTeam.findOneAndUpdate(
    { _id: req.params.memberId, companyId },
    {
      ...(roleTitle !== undefined ? { roleTitle } : {}),
      ...(permissions !== undefined ? { permissions } : {}),
      ...(status !== undefined ? { status } : {}),
    },
    { new: true }
  );
  if (!member) throw new AppError('Team member not found', 404, 'NOT_FOUND');
  return sendSuccess(res, member, 'Team member updated');
});

// ======================== JOB DETAILS, DUPLICATE, ARCHIVE ========================
export const getEmployerJobDetail = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const job = await Job.findOne({ _id: req.params.id, companyId })
    .populate('companyId', 'name industry headquarters verificationStatus')
    .populate('categoryId', 'name')
    .populate('postedBy', 'fullName email')
    .populate('assessmentId', 'title durationMinutes passingPercentage');
  if (!job) throw new AppError('Job vacancy not found', 404, 'NOT_FOUND');

  const [applications, interviews, offers, stageBreakdown] = await Promise.all([
    Application.find({ jobId: job._id, companyId })
      .populate('candidateId', 'fullName email')
      .sort({ createdAt: -1 }),
    Interview.find({ jobId: job._id, companyId }).populate('candidateId', 'fullName').sort({ startDateTime: 1 }),
    OfferLetter.find({ jobId: job._id, companyId }).sort({ createdAt: -1 }),
    Application.aggregate([
      { $match: { jobId: job._id, companyId: new mongoose.Types.ObjectId(companyId) } },
      { $group: { _id: '$pipelineStage', count: { $sum: 1 } } },
    ]),
  ]);

  const totalApps = applications.length;
  const shortlisted = applications.filter((a) => ['shortlisted', 'assessment_scheduled', 'interview_scheduled', 'selected', 'offer_released', 'offer_accepted', 'hired'].includes(a.status)).length;
  const interviewed = interviews.length;
  const hired = applications.filter((a) => a.status === 'hired').length;
  const acceptedOffers = offers.filter((o) => ['accepted', 'joined'].includes(o.status)).length;

  return sendSuccess(
    res,
    {
      job,
      applications,
      interviews,
      offers,
      stageBreakdown: stageBreakdown.map((s) => ({ stage: s._id, count: s.count })),
      analytics: {
        totalApplications: totalApps,
        shortlistedCount: shortlisted,
        shortlistingRate: totalApps > 0 ? Math.round((shortlisted / totalApps) * 1000) / 10 : 0,
        interviewConversionRate: totalApps > 0 ? Math.round((interviewed / totalApps) * 1000) / 10 : 0,
        offerAcceptanceRate: offers.length > 0 ? Math.round((acceptedOffers / offers.length) * 1000) / 10 : 0,
        hiringConversionRate: totalApps > 0 ? Math.round((hired / totalApps) * 1000) / 10 : 0,
      },
    },
    'Job details retrieved'
  );
});

export const duplicateEmployerJob = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const source = await Job.findOne({ _id: req.params.id, companyId });
  if (!source) throw new AppError('Job vacancy not found', 404, 'NOT_FOUND');

  const obj = source.toObject() as unknown as Record<string, unknown>;
  delete obj._id;
  delete obj.createdAt;
  delete obj.updatedAt;

  const newJob = await Job.create({
    ...obj,
    title: `${source.title} (Copy)`,
    slug: `${source.slug}-copy-${crypto.randomBytes(3).toString('hex')}`,
    status: 'draft',
    viewsCount: 0,
    applicationsCount: 0,
    postedBy: req.user!.id,
  });

  return sendSuccess(res, newJob, 'Job duplicated as draft', 201);
});

// ======================== AUTHORIZED CANDIDATES & 10-TAB DETAILS ========================
export const getEmployerCandidates = asyncHandler(async (req: Request, res: Response) => {
  const companyId = new mongoose.Types.ObjectId(req.user!.companyId);
  const { page, limit } = getPaginationParams(req);
  const search = (req.query.search as string) || '';

  const apps = await Application.find({ companyId })
    .populate('candidateId', 'fullName email phone')
    .populate('jobId', 'title')
    .sort({ createdAt: -1 });

  // Deduplicate by candidateId within THIS company's authorized applicants
  const candMap = new Map<string, any>();
  for (const app of apps) {
    const cu = app.candidateId as unknown as { _id: mongoose.Types.ObjectId; fullName: string; email: string; phone?: string };
    if (!cu?._id) continue;
    const cid = cu._id.toString();
    if (!candMap.has(cid)) {
      candMap.set(cid, {
        _id: cid,
        fullName: cu.fullName,
        email: cu.email,
        phone: cu.phone || null,
        latestJobTitle: (app.jobId as unknown as { title?: string })?.title || '',
        latestStatus: app.status,
        aiMatchScore: app.aiMatchScore ?? null,
        applicationsCount: 1,
        appliedAt: app.submittedAt,
      });
    } else {
      candMap.get(cid).applicationsCount += 1;
    }
  }

  let rows = Array.from(candMap.values());
  const candIds = rows.map((r) => new mongoose.Types.ObjectId(r._id));
  const profiles = await CandidateProfile.find({ userId: { $in: candIds } }).select(
    'userId currentLocation totalExperienceYears technicalSkills education profileCompletionPercentage'
  );
  const profMap = new Map(profiles.map((p) => [p.userId.toString(), p]));

  rows = rows.map((r) => {
    const prof = profMap.get(r._id);
    return {
      ...r,
      location: prof?.currentLocation || null,
      experienceYears: prof?.totalExperienceYears ?? 0,
      qualification: prof?.education?.[0]?.degree || null,
      skills: (prof?.technicalSkills || []).slice(0, 5),
      profileCompletion: prof?.profileCompletionPercentage ?? 0,
    };
  });

  if (search) {
    const s = search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.fullName.toLowerCase().includes(s) ||
        r.email.toLowerCase().includes(s) ||
        r.skills.some((sk: string) => sk.toLowerCase().includes(s))
    );
  }

  const total = rows.length;
  const paged = rows.slice((page - 1) * limit, page * limit);
  return sendSuccess(res, paged, 'Company candidates retrieved', 200, buildPagination(page, limit, total));
});

export const getEmployerCandidateDetail = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const candidateId = req.params.id;

  // Strict authorization: candidate MUST have at least one application to THIS company
  const companyApps = await Application.find({ companyId, candidateId })
    .populate('jobId', 'title slug location')
    .populate('resumeId', 'originalName createdAt')
    .sort({ createdAt: -1 });

  if (companyApps.length === 0) {
    throw new AppError(
      'Unauthorized: this candidate has not applied to your organization',
      403,
      'FORBIDDEN'
    );
  }

  const appIds = companyApps.map((a) => a._id);
  const resumeIds = companyApps.map((a) => a.resumeId?._id).filter(Boolean);

  const [
    user,
    profile,
    resumes,
    analyses,
    screenings,
    assessments,
    interviews,
    notes,
    offers,
    statusHistories,
  ] = await Promise.all([
    User.findById(candidateId).select('fullName email phone avatarUrl status createdAt'),
    CandidateProfile.findOne({ userId: candidateId }),
    Resume.find({ _id: { $in: resumeIds }, candidateId, status: 'active' }),
    ResumeAnalysis.find({ resumeId: { $in: resumeIds }, status: 'active' }).sort({ createdAt: -1 }).limit(5),
    CandidateScreening.find({ applicationId: { $in: appIds }, companyId }),
    AssessmentResult.find({ applicationId: { $in: appIds } }).populate('assessmentId', 'title category'),
    Interview.find({ applicationId: { $in: appIds }, companyId }).populate('jobId', 'title').sort({ startDateTime: -1 }),
    RecruiterNote.find({ applicationId: { $in: appIds }, companyId, status: 'active' })
      .populate('authorId', 'fullName email')
      .sort({ createdAt: -1 }),
    OfferLetter.find({ applicationId: { $in: appIds }, companyId }).sort({ createdAt: -1 }),
    ApplicationStatusHistory.find({ applicationId: { $in: appIds } }).sort({ createdAt: -1 }),
  ]);

  const ivIds = interviews.map((i) => i._id);
  const feedbacks = await InterviewFeedback.find({ interviewId: { $in: ivIds }, companyId });
  const fbMap = new Map(feedbacks.map((f) => [f.interviewId.toString(), f]));

  return sendSuccess(
    res,
    {
      user,
      profile,
      resumes,
      resumeAnalyses: analyses,
      screenings,
      applications: companyApps,
      statusHistories,
      assessmentResults: assessments,
      interviews: interviews.map((iv) => ({
        ...iv.toObject(),
        feedback: fbMap.get(iv._id.toString()) || null,
      })),
      notes,
      offers,
    },
    'Authorized candidate details retrieved'
  );
});

export const compareCandidatesForJob = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const { jobId } = req.params;
  const job = await Job.findOne({ _id: jobId, companyId });
  if (!job) throw new AppError('Job vacancy not found', 404, 'NOT_FOUND');

  const apps = await Application.find({ jobId: job._id, companyId })
    .populate('candidateId', 'fullName email')
    .sort({ aiMatchScore: -1, createdAt: -1 })
    .limit(20);

  const candIds = apps.map((a) => (a.candidateId as unknown as { _id: mongoose.Types.ObjectId })._id);
  const appIds = apps.map((a) => a._id);

  const [profiles, screenings, assessmentResults, feedbacks] = await Promise.all([
    CandidateProfile.find({ userId: { $in: candIds } }),
    CandidateScreening.find({ applicationId: { $in: appIds }, companyId }),
    AssessmentResult.find({ applicationId: { $in: appIds } }),
    InterviewFeedback.find({ applicationId: { $in: appIds }, companyId }),
  ]);

  const profMap = new Map(profiles.map((p) => [p.userId.toString(), p]));
  const screenMap = new Map(screenings.map((s) => [s.applicationId.toString(), s]));
  const arMap = new Map(assessmentResults.map((r) => [r.applicationId?.toString() || '', r.percentage]));
  const fbMap = new Map(feedbacks.map((f) => [f.applicationId.toString(), f]));

  const comparisons = apps.map((app) => {
    const cu = app.candidateId as unknown as { _id: mongoose.Types.ObjectId; fullName: string; email: string };
    const prof = profMap.get(cu._id.toString());
    const sc = screenMap.get(app._id.toString());
    const fb = fbMap.get(app._id.toString());
    return {
      applicationId: app._id,
      candidateId: cu._id,
      candidateName: cu.fullName,
      status: app.status,
      qualification: prof?.education?.[0]?.degree || null,
      experienceYears: app.relevantExperienceYears ?? prof?.totalExperienceYears ?? null,
      skills: prof?.technicalSkills || [],
      projectsCount: prof?.projects?.length ?? 0,
      certificationsCount: prof?.certifications?.length ?? 0,
      aiMatchScore: sc?.matchPercentage ?? app.aiMatchScore ?? null,
      matchingSkills: sc?.matchingSkills || [],
      missingSkills: sc?.missingSkills || [],
      assessmentPercentage: arMap.get(app._id.toString()) ?? null,
      interviewRating: fb?.rating ?? null,
      interviewRecommendation: fb?.recommendation ?? null,
    };
  });

  return sendSuccess(res, { job, comparisons }, 'Candidate comparison data retrieved');
});

// ======================== ASSESSMENTS, QUESTIONS, OFFERS, HIRED ========================
export const updateEmployerAssessment = asyncHandler(async (req: Request, res: Response) => {
  const assessment = await Assessment.findOne({ _id: req.params.id, companyId: req.user!.companyId });
  if (!assessment) throw new AppError('Assessment not found', 404, 'NOT_FOUND');

  if (
    req.body.isPublished &&
    (!assessment.questionIds || assessment.questionIds.length === 0) &&
    (!req.body.questionIds || req.body.questionIds.length === 0)
  ) {
    throw new AppError('Cannot publish an empty assessment with no questions', 400, 'EMPTY_ASSESSMENT');
  }

  Object.assign(assessment, req.body);
  await assessment.save();
  return sendSuccess(res, assessment, 'Assessment updated');
});

export const updateEmployerQuestion = asyncHandler(async (req: Request, res: Response) => {
  const q = await Question.findOneAndUpdate(
    { _id: req.params.id, companyId: req.user!.companyId },
    req.body,
    { new: true }
  );
  if (!q) throw new AppError('Question not found or unauthorized', 404, 'NOT_FOUND');
  return sendSuccess(res, q, 'Question updated');
});

export const deleteEmployerQuestion = asyncHandler(async (req: Request, res: Response) => {
  const q = await Question.findOneAndUpdate(
    { _id: req.params.id, companyId: req.user!.companyId },
    { status: 'archived' },
    { new: true }
  );
  if (!q) throw new AppError('Question not found or unauthorized', 404, 'NOT_FOUND');
  return sendSuccess(res, null, 'Question archived');
});

export const withdrawEmployerOffer = asyncHandler(async (req: Request, res: Response) => {
  const offer = await OfferLetter.findOne({ _id: req.params.id, companyId: req.user!.companyId });
  if (!offer) throw new AppError('Offer not found', 404, 'NOT_FOUND');
  if (['accepted', 'joined'].includes(offer.status)) {
    throw new AppError('Cannot withdraw an accepted or joined offer', 400, 'INVALID_TRANSITION');
  }
  offer.status = 'withdrawn';
  await offer.save();
  return sendSuccess(res, offer, 'Offer withdrawn');
});

export const getEmployerHiredCandidates = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const { page, limit } = getPaginationParams(req);
  const query = { companyId, status: 'hired' };

  const [apps, total] = await Promise.all([
    Application.find(query)
      .populate('candidateId', 'fullName email')
      .populate('jobId', 'title department')
      .populate('assignedRecruiterId', 'fullName')
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(query),
  ]);

  const appIds = apps.map((a) => a._id);
  const offers = await OfferLetter.find({ applicationId: { $in: appIds }, companyId });
  const offerMap = new Map(offers.map((o) => [o.applicationId.toString(), o]));

  const rows = apps.map((a) => ({
    ...a.toObject(),
    offer: offerMap.get(a._id.toString()) || null,
  }));

  return sendSuccess(res, rows, 'Hired candidates retrieved', 200, buildPagination(page, limit, total));
});

export const bulkMoveApplications = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const { applicationIds, pipelineStage, status } = req.body as {
    applicationIds: string[];
    pipelineStage: string;
    status: string;
  };
  if (!applicationIds?.length) throw new AppError('No applications selected', 400, 'EMPTY_SELECTION');

  const apps = await Application.find({
    _id: { $in: applicationIds },
    companyId,
    status: { $nin: ['withdrawn', 'hired'] },
  });

  for (const app of apps) {
    const prev = app.status;
    app.pipelineStage = pipelineStage as typeof app.pipelineStage;
    app.status = status as typeof app.status;
    await app.save();
    await ApplicationStatusHistory.create({
      applicationId: app._id,
      jobId: app.jobId,
      candidateId: app.candidateId,
      previousStatus: prev,
      newStatus: app.status,
      changedBy: req.user!.id,
      remarks: 'Bulk pipeline update by recruiter',
    });
    await createNotification({
      userId: app.candidateId.toString(),
      eventType: 'application_status_updated',
      title: 'Application Status Updated',
      message: `Your application status moved to ${status.replace(/_/g, ' ')}.`,
      link: '/candidate/applications',
    });
  }

  return sendSuccess(res, { updatedCount: apps.length }, `${apps.length} application(s) updated`);
});
