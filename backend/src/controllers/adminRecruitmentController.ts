import { Request, Response } from 'express';
import crypto from 'crypto';
import {
  User,
  Company,
  Job,
  JobCategory,
  Skill,
  Application,
  ApplicationStatusHistory,
  CandidateScreening,
  Assessment,
  Question,
  AssessmentAttempt,
  AssessmentResult,
  Interview,
  InterviewFeedback,
  OfferLetter,
  ResumeAnalysis,
  JobRecommendation,
  SkillGapAnalysis,
  Testimonial,
  FAQ,
  CareerArticle,
  ContactEnquiry,
  Complaint,
  AuditLog,
  SystemSetting,
  Notification,
  ApplicationStatus,
  PipelineStage,
} from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { createNotification } from '../services/notificationService';
import { logAudit } from '../services/auditService';

function getPaginationParams(req: Request) {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
  return { page, limit };
}

// ======================== JOBS ========================
export const getAdminJobs = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { status, companyId, categoryId, workMode, search } = req.query as Record<string, string | undefined>;

  const query: Record<string, unknown> = {};
  if (status) query.status = status;
  if (companyId) query.companyId = companyId;
  if (categoryId) query.categoryId = categoryId;
  if (workMode) query.workMode = workMode;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { location: { $regex: search, $options: 'i' } },
      { requiredSkills: { $elemMatch: { $regex: search, $options: 'i' } } },
    ];
  }

  const [jobs, total] = await Promise.all([
    Job.find(query)
      .populate('companyId', 'name verificationStatus')
      .populate('categoryId', 'name')
      .populate('postedBy', 'fullName email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Job.countDocuments(query),
  ]);

  return sendSuccess(res, jobs, 'Admin jobs retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminJobDetail = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id)
    .populate('companyId', 'name industry headquarters verificationStatus')
    .populate('categoryId', 'name')
    .populate('postedBy', 'fullName email')
    .populate('assessmentId', 'title durationMinutes');
  if (!job) throw new AppError('Job vacancy not found', 404, 'NOT_FOUND');

  const [applications, hiredCount, shortlistedCount] = await Promise.all([
    Application.find({ jobId: job._id })
      .populate('candidateId', 'fullName email')
      .sort({ createdAt: -1 })
      .limit(20),
    Application.countDocuments({ jobId: job._id, status: 'hired' }),
    Application.countDocuments({ jobId: job._id, status: 'shortlisted' }),
  ]);

  return sendSuccess(
    res,
    {
      job,
      applications,
      stats: {
        totalApplications: applications.length,
        shortlistedCount,
        hiredCount,
      },
    },
    'Job details retrieved'
  );
});

export const createAdminJob = asyncHandler(async (req: Request, res: Response) => {
  const company = await Company.findById(req.body.companyId);
  if (!company) throw new AppError('Selected company not found', 404, 'NOT_FOUND');

  const slug =
    req.body.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') +
    '-' +
    crypto.randomBytes(3).toString('hex');

  const job = await Job.create({
    ...req.body,
    slug,
    postedBy: company.ownerId || req.user!.id,
  });

  await logAudit({
    req,
    action: 'ADMIN_CREATE_JOB',
    resourceType: 'Job',
    resourceId: job._id.toString(),
  });

  return sendSuccess(res, job, 'Job vacancy created', 201);
});

export const moderateJob = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findById(req.params.id);
  if (!job) throw new AppError('Job not found', 404, 'NOT_FOUND');

  const allowedFields = [
    'title',
    'department',
    'categoryId',
    'companyId',
    'description',
    'responsibilities',
    'requiredSkills',
    'preferredSkills',
    'educationalQualifications',
    'minExperienceYears',
    'maxExperienceYears',
    'experienceLevel',
    'minSalary',
    'maxSalary',
    'salaryCurrency',
    'location',
    'employmentType',
    'workMode',
    'numberOfVacancies',
    'benefits',
    'applicationDeadline',
    'status',
    'isFeatured',
    'rejectionReason',
  ];

  const prevStatus = job.status;
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      job.set(field, req.body[field]);
    }
  }
  await job.save();

  await logAudit({
    req,
    action: 'MODERATE_JOB',
    resourceType: 'Job',
    resourceId: job._id.toString(),
    details: { previousStatus: prevStatus, updatedStatus: job.status },
  });

  return sendSuccess(res, job, 'Job updated');
});

// ======================== CATEGORIES & SKILLS ========================
export const getAdminCategories = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const search = (req.query.search as string) || '';
  const status = req.query.status as string | undefined;
  const query: Record<string, unknown> = {};
  if (search) query.name = { $regex: search, $options: 'i' };
  if (status) query.status = status;

  const [cats, total] = await Promise.all([
    JobCategory.find(query).sort({ displayOrder: 1, name: 1 }).skip((page - 1) * limit).limit(limit),
    JobCategory.countDocuments(query),
  ]);

  const catIds = cats.map((c) => c._id);
  const jobCounts = await Job.aggregate([
    { $match: { categoryId: { $in: catIds } } },
    { $group: { _id: '$categoryId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(jobCounts.map((j) => [j._id.toString(), j.count]));

  const rows = cats.map((c) => ({
    ...c.toObject(),
    totalJobs: countMap.get(c._id.toString()) ?? 0,
  }));

  return sendSuccess(res, rows, 'Job categories retrieved', 200, buildPagination(page, limit, total));
});

export const upsertJobCategory = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const slug = req.body.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const dup = await JobCategory.findOne({ slug, ...(id ? { _id: { $ne: id } } : {}) });
  if (dup) throw new AppError('A job category with this name already exists', 409, 'DUPLICATE_CATEGORY');

  const category = id
    ? await JobCategory.findByIdAndUpdate(id, { ...req.body, slug }, { new: true })
    : await JobCategory.create({ ...req.body, slug });
  if (!category) throw new AppError('Category not found', 404, 'NOT_FOUND');

  await logAudit({
    req,
    action: id ? 'UPDATE_CATEGORY' : 'CREATE_CATEGORY',
    resourceType: 'JobCategory',
    resourceId: category._id.toString(),
  });

  return sendSuccess(res, category, id ? 'Category updated' : 'Category created', id ? 200 : 201);
});

export const deleteJobCategory = asyncHandler(async (req: Request, res: Response) => {
  const usedInJobs = await Job.countDocuments({ categoryId: req.params.id });
  if (usedInJobs > 0) {
    throw new AppError(
      `Cannot delete category: ${usedInJobs} job(s) are still assigned to it. Deactivate it instead.`,
      400,
      'CATEGORY_IN_USE'
    );
  }
  const deleted = await JobCategory.findByIdAndDelete(req.params.id);
  if (!deleted) throw new AppError('Category not found', 404, 'NOT_FOUND');
  return sendSuccess(res, null, 'Category deleted');
});

export const getAdminSkills = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { search, category, status } = req.query as Record<string, string | undefined>;
  const query: Record<string, unknown> = {};
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { aliases: { $elemMatch: { $regex: search, $options: 'i' } } },
    ];
  }
  if (category) query.category = category;
  if (status) query.status = status;

  const [skills, total] = await Promise.all([
    Skill.find(query).sort({ name: 1 }).skip((page - 1) * limit).limit(limit),
    Skill.countDocuments(query),
  ]);

  return sendSuccess(res, skills, 'Skills retrieved', 200, buildPagination(page, limit, total));
});

export const upsertSkill = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const normalizedName = req.body.name.trim().toLowerCase();
  const dup = await Skill.findOne({ normalizedName, ...(id ? { _id: { $ne: id } } : {}) });
  if (dup) throw new AppError('A skill with this name already exists', 409, 'DUPLICATE_SKILL');

  const skill = id
    ? await Skill.findByIdAndUpdate(id, { ...req.body, normalizedName }, { new: true })
    : await Skill.create({ ...req.body, normalizedName });
  if (!skill) throw new AppError('Skill not found', 404, 'NOT_FOUND');

  await logAudit({
    req,
    action: id ? 'UPDATE_SKILL' : 'CREATE_SKILL',
    resourceType: 'Skill',
    resourceId: skill._id.toString(),
  });

  return sendSuccess(res, skill, id ? 'Skill updated' : 'Skill created', id ? 200 : 201);
});

export const deleteSkill = asyncHandler(async (req: Request, res: Response) => {
  const skill = await Skill.findById(req.params.id);
  if (!skill) throw new AppError('Skill not found', 404, 'NOT_FOUND');

  const usedInJobs = await Job.countDocuments({ requiredSkills: skill.name });
  if (usedInJobs > 0) {
    throw new AppError(
      `Cannot delete skill "${skill.name}": referenced by ${usedInJobs} job(s). Deactivate it instead.`,
      400,
      'SKILL_IN_USE'
    );
  }
  await Skill.findByIdAndDelete(req.params.id);
  return sendSuccess(res, null, 'Skill deleted');
});

// ======================== APPLICATIONS & PIPELINE ========================
export const getAdminApplications = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { status, pipelineStage, companyId, jobId, search, startDate, endDate } = req.query as Record<
    string,
    string | undefined
  >;

  const query: Record<string, unknown> = {};
  if (status) query.status = status;
  if (pipelineStage) query.pipelineStage = pipelineStage;
  if (companyId) query.companyId = companyId;
  if (jobId) query.jobId = jobId;
  if (startDate || endDate) {
    query.createdAt = {
      ...(startDate ? { $gte: new Date(startDate) } : {}),
      ...(endDate ? { $lte: new Date(new Date(endDate).setHours(23, 59, 59, 999)) } : {}),
    };
  }

  let items = await Application.find(query)
    .populate('candidateId', 'fullName email')
    .populate('jobId', 'title slug')
    .populate('companyId', 'name')
    .populate('resumeId', 'originalName')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  if (search) {
    const s = search.toLowerCase();
    items = items.filter((a) => {
      const c = a.candidateId as unknown as { fullName?: string; email?: string };
      const j = a.jobId as unknown as { title?: string };
      return (
        c?.fullName?.toLowerCase().includes(s) ||
        c?.email?.toLowerCase().includes(s) ||
        j?.title?.toLowerCase().includes(s)
      );
    });
  }

  const appIds = items.map((a) => a._id);
  const [interviews, assessmentResults] = await Promise.all([
    Interview.find({ applicationId: { $in: appIds } }).select('applicationId status'),
    AssessmentResult.find({ applicationId: { $in: appIds } }).select('applicationId percentage'),
  ]);
  const ivMap = new Map(interviews.map((i) => [i.applicationId.toString(), i.status]));
  const arMap = new Map(assessmentResults.map((r) => [r.applicationId?.toString() || '', r.percentage]));

  const rows = items.map((a) => ({
    ...a.toObject(),
    interviewStatus: ivMap.get(a._id.toString()) || null,
    assessmentScore: arMap.get(a._id.toString()) ?? null,
  }));

  const total = await Application.countDocuments(query);
  return sendSuccess(res, rows, 'Applications retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminApplicationDetail = asyncHandler(async (req: Request, res: Response) => {
  const app = await Application.findById(req.params.id)
    .populate('candidateId', 'fullName email phone')
    .populate('jobId', 'title slug location workMode employmentType')
    .populate('companyId', 'name industry headquarters')
    .populate('resumeId', 'originalName createdAt')
    .populate('assignedRecruiterId', 'fullName email');
  if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');

  const [history, screening, interviews, offer, assessmentResults] = await Promise.all([
    ApplicationStatusHistory.find({ applicationId: app._id }).populate('changedBy', 'fullName role').sort({ createdAt: 1 }),
    CandidateScreening.findOne({ applicationId: app._id }),
    Interview.find({ applicationId: app._id }).sort({ startDateTime: 1 }),
    OfferLetter.findOne({ applicationId: app._id }),
    AssessmentResult.find({ applicationId: app._id }).populate('assessmentId', 'title'),
  ]);

  return sendSuccess(
    res,
    {
      application: app,
      history,
      screening,
      interviews,
      offer,
      assessmentResults,
    },
    'Application details retrieved'
  );
});

const STATUS_TO_STAGE: Record<string, PipelineStage> = {
  submitted: 'new_applications',
  under_review: 'screening',
  shortlisted: 'shortlisted',
  assessment_scheduled: 'assessment',
  assessment_completed: 'assessment',
  interview_scheduled: 'interview',
  interview_completed: 'final_review',
  selected: 'final_review',
  offer_released: 'offer',
  offer_accepted: 'offer',
  hired: 'hired',
  rejected: 'rejected',
  withdrawn: 'rejected',
};

export const updateAdminApplicationStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status, remarks } = req.body as { status: ApplicationStatus; remarks?: string };
  const app = await Application.findById(req.params.id).populate('jobId', 'title');
  if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');

  if (app.status === 'withdrawn') {
    throw new AppError('Cannot update a withdrawn application', 400, 'INVALID_TRANSITION');
  }
  if (app.status === 'hired' && status !== 'hired') {
    throw new AppError('Cannot revert a hired application', 400, 'INVALID_TRANSITION');
  }

  const prevStatus = app.status;
  const prevStage = app.pipelineStage;
  app.status = status;
  app.pipelineStage = STATUS_TO_STAGE[status] || app.pipelineStage;
  await app.save();

  await ApplicationStatusHistory.create({
    applicationId: app._id,
    jobId: app.jobId,
    candidateId: app.candidateId,
    previousStatus: prevStatus,
    newStatus: status,
    previousStage: prevStage,
    newStage: app.pipelineStage,
    changedBy: req.user!.id,
    remarks: remarks || 'Updated by Super Admin',
  });

  const jobTitle = (app.jobId as unknown as { title: string })?.title || 'your applied role';
  await createNotification({
    userId: app.candidateId.toString(),
    eventType: 'application_status_updated',
    title: 'Application Status Updated',
    message: `Your application for ${jobTitle} was updated to ${status.replace(/_/g, ' ')}.`,
    link: '/candidate/applications',
  });

  await logAudit({
    req,
    action: 'ADMIN_UPDATE_APPLICATION_STATUS',
    resourceType: 'Application',
    resourceId: app._id.toString(),
    details: { prevStatus, newStatus: status },
  });

  return sendSuccess(res, app, 'Application status updated');
});

export const getAdminPipelineOverview = asyncHandler(async (req: Request, res: Response) => {
  const { companyId, jobId, search } = req.query as Record<string, string | undefined>;
  const query: Record<string, unknown> = {};
  if (companyId) query.companyId = companyId;
  if (jobId) query.jobId = jobId;

  let apps = await Application.find(query)
    .populate('candidateId', 'fullName email')
    .populate('jobId', 'title')
    .populate('companyId', 'name')
    .populate('assignedRecruiterId', 'fullName')
    .sort({ updatedAt: -1 })
    .limit(200);

  if (search) {
    const s = search.toLowerCase();
    apps = apps.filter((a) => {
      const c = a.candidateId as unknown as { fullName?: string; email?: string };
      return c?.fullName?.toLowerCase().includes(s) || c?.email?.toLowerCase().includes(s);
    });
  }

  const stageCounts = await Application.aggregate([
    { $match: query },
    { $group: { _id: '$pipelineStage', count: { $sum: 1 } } },
  ]);

  return sendSuccess(res, { applications: apps, stageCounts }, 'Pipeline overview retrieved');
});

// ======================== ASSESSMENTS, QUESTIONS, RESULTS ========================
export const getAdminAssessments = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { category, status, search } = req.query as Record<string, string | undefined>;
  const query: Record<string, unknown> = {};
  if (category) query.category = category;
  if (status) query.status = status;
  if (search) query.title = { $regex: search, $options: 'i' };

  const [items, total] = await Promise.all([
    Assessment.find(query)
      .populate('companyId', 'name')
      .populate('jobId', 'title')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Assessment.countDocuments(query),
  ]);

  const ids = items.map((a) => a._id);
  const [attemptCounts, completedCounts] = await Promise.all([
    AssessmentAttempt.aggregate([{ $match: { assessmentId: { $in: ids } } }, { $group: { _id: '$assessmentId', count: { $sum: 1 } } }]),
    AssessmentResult.aggregate([{ $match: { assessmentId: { $in: ids }, status: 'completed' } }, { $group: { _id: '$assessmentId', count: { $sum: 1 } } }]),
  ]);
  const attMap = new Map(attemptCounts.map((x) => [x._id.toString(), x.count]));
  const compMap = new Map(completedCounts.map((x) => [x._id.toString(), x.count]));

  const rows = items.map((a) => ({
    ...a.toObject(),
    totalQuestions: a.questionIds?.length || 0,
    assignedCount: attMap.get(a._id.toString()) ?? 0,
    completedCount: compMap.get(a._id.toString()) ?? 0,
  }));

  return sendSuccess(res, rows, 'Assessments retrieved', 200, buildPagination(page, limit, total));
});

export const updateAdminAssessment = asyncHandler(async (req: Request, res: Response) => {
  const assessment = await Assessment.findById(req.params.id);
  if (!assessment) throw new AppError('Assessment not found', 404, 'NOT_FOUND');

  if (req.body.isPublished && (!assessment.questionIds || assessment.questionIds.length === 0) && (!req.body.questionIds || req.body.questionIds.length === 0)) {
    throw new AppError('Cannot publish an empty assessment with no questions', 400, 'EMPTY_ASSESSMENT');
  }

  Object.assign(assessment, req.body);
  await assessment.save();
  return sendSuccess(res, assessment, 'Assessment updated');
});

export const updateAdminQuestion = asyncHandler(async (req: Request, res: Response) => {
  const question = await Question.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!question) throw new AppError('Question not found', 404, 'NOT_FOUND');
  return sendSuccess(res, question, 'Question updated');
});

export const deleteAdminQuestion = asyncHandler(async (req: Request, res: Response) => {
  const q = await Question.findByIdAndUpdate(req.params.id, { status: 'archived' }, { new: true });
  if (!q) throw new AppError('Question not found', 404, 'NOT_FOUND');
  return sendSuccess(res, null, 'Question archived');
});

export const getAdminAssessmentResults = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const [results, total] = await Promise.all([
    AssessmentResult.find()
      .populate('candidateId', 'fullName email')
      .populate({ path: 'assessmentId', select: 'title category companyId jobId', populate: [{ path: 'companyId', select: 'name' }, { path: 'jobId', select: 'title' }] })
      .populate('attemptId', 'answers startedAt submittedAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AssessmentResult.countDocuments(),
  ]);

  const rows = results.map((r) => {
    const att = r.attemptId as unknown as { answers?: Array<{ awardedMarks?: number; selectedOptions?: string[]; descriptiveAnswer?: string }>; startedAt?: Date; submittedAt?: Date } | null;
    const totalQuestions = att?.answers?.length || 0;
    const attemptedQuestions = att?.answers?.filter((a) => (a.selectedOptions?.length || 0) > 0 || Boolean(a.descriptiveAnswer)).length || 0;
    const correctAnswers = att?.answers?.filter((a) => (a.awardedMarks || 0) > 0).length || 0;
    return {
      ...r.toObject(),
      totalQuestions,
      attemptedQuestions,
      correctAnswers,
      incorrectAnswers: Math.max(0, attemptedQuestions - correctAnswers),
      unansweredQuestions: Math.max(0, totalQuestions - attemptedQuestions),
    };
  });

  return sendSuccess(res, rows, 'Assessment results retrieved', 200, buildPagination(page, limit, total));
});

// ======================== INTERVIEWS, OFFERS, HIRED ========================
export const getAdminInterviews = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { status, search } = req.query as Record<string, string | undefined>;
  const query: Record<string, unknown> = {};
  if (status) query.status = status;

  let items = await Interview.find(query)
    .populate('candidateId', 'fullName email')
    .populate('jobId', 'title')
    .populate('companyId', 'name')
    .sort({ startDateTime: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  if (search) {
    const s = search.toLowerCase();
    items = items.filter((iv) => {
      const c = iv.candidateId as unknown as { fullName?: string };
      const j = iv.jobId as unknown as { title?: string };
      return c?.fullName?.toLowerCase().includes(s) || j?.title?.toLowerCase().includes(s);
    });
  }

  const ivIds = items.map((i) => i._id);
  const feedbacks = await InterviewFeedback.find({ interviewId: { $in: ivIds } });
  const fbMap = new Map(feedbacks.map((f) => [f.interviewId.toString(), f]));

  const rows = items.map((iv) => ({
    ...iv.toObject(),
    feedback: fbMap.get(iv._id.toString()) || null,
  }));

  const total = await Interview.countDocuments(query);
  return sendSuccess(res, rows, 'Interviews retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminOffers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const status = req.query.status as string | undefined;
  const query: Record<string, unknown> = {};
  if (status) query.status = status;

  const [items, total] = await Promise.all([
    OfferLetter.find(query)
      .populate('jobId', 'title')
      .populate('candidateId', 'fullName email')
      .populate('issuedBy', 'fullName email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    OfferLetter.countDocuments(query),
  ]);
  return sendSuccess(res, items, 'Offers retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminHiredCandidates = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const query = { status: 'hired' };
  const [apps, total] = await Promise.all([
    Application.find(query)
      .populate('candidateId', 'fullName email')
      .populate('companyId', 'name')
      .populate('jobId', 'title')
      .populate('assignedRecruiterId', 'fullName')
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(query),
  ]);

  const appIds = apps.map((a) => a._id);
  const offers = await OfferLetter.find({ applicationId: { $in: appIds } });
  const offerMap = new Map(offers.map((o) => [o.applicationId.toString(), o]));

  const rows = apps.map((a) => {
    const off = offerMap.get(a._id.toString());
    return {
      ...a.toObject(),
      offer: off || null,
    };
  });

  return sendSuccess(res, rows, 'Hired candidates retrieved', 200, buildPagination(page, limit, total));
});

// ======================== AI MANAGEMENT ========================
export const getAdminResumeAnalyses = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const [items, total] = await Promise.all([
    ResumeAnalysis.find({ status: 'active' })
      .populate('candidateId', 'fullName email')
      .populate('resumeId', 'originalName')
      .populate('jobId', 'title')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ResumeAnalysis.countDocuments({ status: 'active' }),
  ]);
  return sendSuccess(res, items, 'AI analysis reports retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminJobRecommendations = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const [items, total] = await Promise.all([
    JobRecommendation.find()
      .populate('candidateId', 'fullName email')
      .populate({ path: 'jobId', select: 'title companyId', populate: { path: 'companyId', select: 'name' } })
      .sort({ matchPercentage: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    JobRecommendation.countDocuments(),
  ]);
  return sendSuccess(res, items, 'Job recommendation reports retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminSkillGaps = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const [items, total] = await Promise.all([
    SkillGapAnalysis.find({ status: 'active' })
      .populate('candidateId', 'fullName email')
      .populate('jobId', 'title')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    SkillGapAnalysis.countDocuments({ status: 'active' }),
  ]);
  return sendSuccess(res, items, 'Skill gap reports retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminScreeningReports = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const [items, total] = await Promise.all([
    CandidateScreening.find({ status: 'active' })
      .populate('candidateId', 'fullName email')
      .populate('jobId', 'title')
      .populate('companyId', 'name')
      .sort({ matchPercentage: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    CandidateScreening.countDocuments({ status: 'active' }),
  ]);
  return sendSuccess(res, items, 'Candidate screening reports retrieved', 200, buildPagination(page, limit, total));
});

// ======================== CONTENT MANAGEMENT (FULL CRUD) ========================
export const getAdminTestimonials = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const [items, total] = await Promise.all([
    Testimonial.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Testimonial.countDocuments(),
  ]);
  return sendSuccess(res, items, 'Testimonials retrieved', 200, buildPagination(page, limit, total));
});
export const createTestimonial = asyncHandler(async (req: Request, res: Response) => {
  const item = await Testimonial.create(req.body);
  return sendSuccess(res, item, 'Testimonial created', 201);
});
export const updateTestimonial = asyncHandler(async (req: Request, res: Response) => {
  const item = await Testimonial.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!item) throw new AppError('Testimonial not found', 404, 'NOT_FOUND');
  return sendSuccess(res, item, 'Testimonial updated');
});
export const deleteTestimonial = asyncHandler(async (req: Request, res: Response) => {
  await Testimonial.findByIdAndDelete(req.params.id);
  return sendSuccess(res, null, 'Testimonial deleted');
});

export const getAdminFaqs = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const [items, total] = await Promise.all([
    FAQ.find().sort({ order: 1, createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    FAQ.countDocuments(),
  ]);
  return sendSuccess(res, items, 'FAQs retrieved', 200, buildPagination(page, limit, total));
});
export const createFaq = asyncHandler(async (req: Request, res: Response) => {
  const item = await FAQ.create(req.body);
  return sendSuccess(res, item, 'FAQ created', 201);
});
export const updateFaq = asyncHandler(async (req: Request, res: Response) => {
  const item = await FAQ.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!item) throw new AppError('FAQ not found', 404, 'NOT_FOUND');
  return sendSuccess(res, item, 'FAQ updated');
});
export const deleteFaq = asyncHandler(async (req: Request, res: Response) => {
  await FAQ.findByIdAndDelete(req.params.id);
  return sendSuccess(res, null, 'FAQ deleted');
});

export const getAdminCareerArticles = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const [items, total] = await Promise.all([
    CareerArticle.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    CareerArticle.countDocuments(),
  ]);
  return sendSuccess(res, items, 'Career articles retrieved', 200, buildPagination(page, limit, total));
});
export const createCareerArticle = asyncHandler(async (req: Request, res: Response) => {
  const slug = req.body.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now();
  const item = await CareerArticle.create({ ...req.body, slug });
  return sendSuccess(res, item, 'Career article created', 201);
});
export const updateCareerArticle = asyncHandler(async (req: Request, res: Response) => {
  const item = await CareerArticle.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!item) throw new AppError('Article not found', 404, 'NOT_FOUND');
  return sendSuccess(res, item, 'Career article updated');
});
export const deleteCareerArticle = asyncHandler(async (req: Request, res: Response) => {
  await CareerArticle.findByIdAndDelete(req.params.id);
  return sendSuccess(res, null, 'Career article deleted');
});

// ======================== ENQUIRIES, COMPLAINTS, NOTIFICATIONS ========================
export const getEnquiries = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const status = req.query.status as string | undefined;
  const query: Record<string, unknown> = {};
  if (status) query.status = status;

  const [items, total] = await Promise.all([
    ContactEnquiry.find(query)
      .populate('assignedTo', 'fullName email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ContactEnquiry.countDocuments(query),
  ]);
  return sendSuccess(res, items, 'Enquiries retrieved', 200, buildPagination(page, limit, total));
});

export const updateEnquiryStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status, adminNotes, nextAction, followUpDate, assignedTo } = req.body;
  const enquiry = await ContactEnquiry.findById(req.params.id);
  if (!enquiry) throw new AppError('Enquiry not found', 404, 'NOT_FOUND');

  const entry: Record<string, unknown> = {
    adminId: req.user!.id,
    adminName: req.user!.fullName,
    updatedAt: new Date(),
  };

  if (status && status !== enquiry.status) {
    entry.previousStatus = enquiry.status;
    entry.updatedStatus = status;
    enquiry.status = status;
    if (status === 'resolved') {
      enquiry.resolvedBy = req.user!.id as unknown as import('mongoose').Types.ObjectId;
      enquiry.resolvedAt = new Date();
    }
  }
  if (adminNotes && adminNotes.trim()) {
    entry.note = adminNotes.trim();
    enquiry.adminNotes = adminNotes.trim();
  }
  if (nextAction !== undefined && nextAction !== enquiry.nextAction) {
    entry.nextAction = nextAction;
    enquiry.nextAction = nextAction;
  }
  if (followUpDate) {
    const dt = new Date(followUpDate);
    if (!enquiry.followUpDate || dt.getTime() !== enquiry.followUpDate.getTime()) {
      entry.followUpDate = dt;
      enquiry.followUpDate = dt;
    }
  }
  if (assignedTo !== undefined) {
    enquiry.assignedTo = assignedTo || undefined;
  }

  if (Object.keys(entry).length > 3) {
    enquiry.notesHistory.push(entry as unknown as (typeof enquiry.notesHistory)[number]);
  }
  await enquiry.save();

  return sendSuccess(res, enquiry, 'Enquiry updated');
});

export const createComplaint = asyncHandler(async (req: Request, res: Response) => {
  const complaint = await Complaint.create({ ...req.body, reportedBy: req.user!.id });
  return sendSuccess(res, complaint, 'Complaint submitted', 201);
});

export const getComplaints = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const status = req.query.status as string | undefined;
  const query: Record<string, unknown> = {};
  if (status) query.status = status;

  const [items, total] = await Promise.all([
    Complaint.find(query)
      .populate('reportedBy', 'fullName email role')
      .populate('handledBy', 'fullName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Complaint.countDocuments(query),
  ]);
  return sendSuccess(res, items, 'Complaints retrieved', 200, buildPagination(page, limit, total));
});

export const resolveComplaint = asyncHandler(async (req: Request, res: Response) => {
  const item = await Complaint.findByIdAndUpdate(
    req.params.id,
    {
      status: req.body.status,
      resolutionNotes: req.body.resolutionNotes,
      handledBy: req.user!.id,
      resolvedAt: new Date(),
    },
    { new: true }
  );
  if (!item) throw new AppError('Complaint not found', 404, 'NOT_FOUND');
  return sendSuccess(res, item, 'Complaint updated');
});

export const getAdminNotifications = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const [items, total] = await Promise.all([
    Notification.find({ status: 'active' })
      .populate('userId', 'fullName email role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Notification.countDocuments({ status: 'active' }),
  ]);
  return sendSuccess(res, items, 'Notifications retrieved', 200, buildPagination(page, limit, total));
});

export const sendAdminAnnouncement = asyncHandler(async (req: Request, res: Response) => {
  const { audience, userIds, title, message, link } = req.body as {
    audience: 'job_seeker' | 'employer' | 'all' | 'specific';
    userIds?: string[];
    title: string;
    message: string;
    link?: string;
  };

  let targets: string[] = [];
  if (audience === 'specific' && userIds?.length) {
    targets = userIds;
  } else {
    const query: Record<string, unknown> = { status: 'active' };
    if (audience === 'job_seeker' || audience === 'employer') {
      query.role = audience;
    }
    const users = await User.find(query).select('_id').limit(200);
    targets = users.map((u) => u._id.toString());
  }

  for (const uid of targets) {
    await createNotification({
      userId: uid,
      eventType: 'admin_announcement',
      title,
      message,
      link,
    });
  }

  await logAudit({
    req,
    action: 'SEND_ANNOUNCEMENT',
    resourceType: 'Notification',
    details: { audience, recipientCount: targets.length, title },
  });

  return sendSuccess(res, { recipientCount: targets.length }, `Announcement sent to ${targets.length} user(s)`, 201);
});

// ======================== AUDIT LOGS & SETTINGS ========================
export const getAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { search, resourceType, startDate, endDate } = req.query as Record<string, string | undefined>;
  const query: Record<string, unknown> = {};
  if (resourceType) query.resourceType = resourceType;
  if (search) {
    query.$or = [
      { action: { $regex: search, $options: 'i' } },
      { resourceType: { $regex: search, $options: 'i' } },
    ];
  }
  if (startDate || endDate) {
    query.createdAt = {
      ...(startDate ? { $gte: new Date(startDate) } : {}),
      ...(endDate ? { $lte: new Date(new Date(endDate).setHours(23, 59, 59, 999)) } : {}),
    };
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(query)
      .populate('actorId', 'fullName email role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AuditLog.countDocuments(query),
  ]);
  return sendSuccess(res, logs, 'Audit logs retrieved', 200, buildPagination(page, limit, total));
});

export const getSystemSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await SystemSetting.find().sort({ category: 1, key: 1 });
  return sendSuccess(res, settings, 'System settings retrieved');
});

export const upsertSystemSetting = asyncHandler(async (req: Request, res: Response) => {
  const { key, value, category, description } = req.body;
  const setting = await SystemSetting.findOneAndUpdate(
    { key },
    { key, value, category: category || 'general', description, updatedBy: req.user!.id },
    { upsert: true, new: true }
  );

  await logAudit({
    req,
    action: 'UPDATE_SYSTEM_SETTING',
    resourceType: 'SystemSetting',
    resourceId: key,
  });

  return sendSuccess(res, setting, 'System setting saved');
});
