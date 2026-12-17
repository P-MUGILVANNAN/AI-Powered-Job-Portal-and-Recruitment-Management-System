import { Request, Response } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  User,
  CandidateProfile,
  EmployerProfile,
  Company,
  RecruitmentTeam,
  Job,
  JobCategory,
  Skill,
  Resume,
  ResumeAnalysis,
  Application,
  ApplicationStatusHistory,
  AssessmentResult,
  AssessmentAttempt,
  Interview,
  InterviewFeedback,
  OfferLetter,
  SkillGapAnalysis,
  JobRecommendation,
  ContactEnquiry,
  Complaint,
} from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { createNotification } from '../services/notificationService';
import { logAudit } from '../services/auditService';
import { aiClient } from '../services/aiClient';
import { sendEmail } from '../services/emailService';

function getPaginationParams(req: Request) {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
  return { page, limit };
}

export const getAdminDashboard = asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
  const dateMatch: Record<string, unknown> = {};
  if (startDate || endDate) {
    dateMatch.createdAt = {
      ...(startDate ? { $gte: new Date(startDate) } : {}),
      ...(endDate ? { $lte: new Date(new Date(endDate).setHours(23, 59, 59, 999)) } : {}),
    };
  }

  const now = new Date();
  const [
    totalUsers,
    totalJobSeekers,
    totalEmployers,
    totalCompanies,
    verifiedCompanies,
    pendingCompanyApprovals,
    totalJobVacancies,
    activeJobs,
    pendingJobs,
    totalApplications,
    shortlistedCandidates,
    completedAssessments,
    scheduledInterviews,
    offersReleased,
    successfulHires,
    pendingEnquiries,
    openComplaints,
    aiHealth,
    monthlyUsers,
    monthlyJobs,
    monthlyApps,
    monthlyHires,
    appStatusDist,
    interviewStatusDist,
    categoryDist,
    topSkills,
    assessmentPerf,
    recentCandidates,
    recentEmployers,
    pendingCompaniesList,
    recentJobs,
    recentApplications,
    upcomingInterviews,
    recentHires,
    latestEnquiries,
  ] = await Promise.all([
    User.countDocuments(dateMatch),
    User.countDocuments({ role: 'job_seeker', ...dateMatch }),
    User.countDocuments({ role: 'employer', ...dateMatch }),
    Company.countDocuments(dateMatch),
    Company.countDocuments({ verificationStatus: 'approved', ...dateMatch }),
    Company.countDocuments({ verificationStatus: 'pending', ...dateMatch }),
    Job.countDocuments(dateMatch),
    Job.countDocuments({ status: 'published', applicationDeadline: { $gte: now }, ...dateMatch }),
    Job.countDocuments({ status: 'pending_approval', ...dateMatch }),
    Application.countDocuments(dateMatch),
    Application.countDocuments({ status: 'shortlisted', ...dateMatch }),
    AssessmentResult.countDocuments({ status: 'completed', ...dateMatch }),
    Interview.countDocuments({ status: { $in: ['scheduled', 'confirmed', 'rescheduled'] }, ...dateMatch }),
    OfferLetter.countDocuments({ status: { $in: ['sent', 'accepted', 'joined'] }, ...dateMatch }),
    Application.countDocuments({ status: 'hired', ...dateMatch }),
    ContactEnquiry.countDocuments({ status: { $in: ['new', 'in_progress'] }, ...dateMatch }),
    Complaint.countDocuments({ status: { $in: ['open', 'investigating'] }, ...dateMatch }),
    aiClient.checkHealth(),
    User.aggregate([
      { $match: dateMatch },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
    Job.aggregate([
      { $match: dateMatch },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
    Application.aggregate([
      { $match: dateMatch },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
    Application.aggregate([
      { $match: { status: 'hired', ...dateMatch } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$updatedAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
    Application.aggregate([
      { $match: dateMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Interview.aggregate([
      { $match: dateMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Job.aggregate([
      { $match: dateMatch },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
      { $lookup: { from: 'jobcategories', localField: '_id', foreignField: '_id', as: 'cat' } },
      { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
      { $project: { name: { $ifNull: ['$cat.name', 'Uncategorized'] }, count: 1 } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    Job.aggregate([
      { $match: dateMatch },
      { $unwind: '$requiredSkills' },
      { $group: { _id: '$requiredSkills', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    AssessmentResult.aggregate([
      { $match: dateMatch },
      {
        $group: {
          _id: '$passed',
          count: { $sum: 1 },
          avgPercentage: { $avg: '$percentage' },
        },
      },
    ]),
    User.find({ role: 'job_seeker' }).select('fullName email status createdAt').sort({ createdAt: -1 }).limit(5),
    User.find({ role: 'employer' }).select('fullName email status createdAt').sort({ createdAt: -1 }).limit(5),
    Company.find({ verificationStatus: 'pending' }).select('name industry headquarters createdAt').sort({ createdAt: -1 }).limit(5),
    Job.find().populate('companyId', 'name').select('title status companyId createdAt').sort({ createdAt: -1 }).limit(5),
    Application.find().populate('candidateId', 'fullName').populate('jobId', 'title').select('candidateId jobId status createdAt').sort({ createdAt: -1 }).limit(5),
    Interview.find({ status: { $in: ['scheduled', 'confirmed', 'rescheduled'] }, startDateTime: { $gte: now } })
      .populate('candidateId', 'fullName')
      .populate('jobId', 'title')
      .select('candidateId jobId interviewDate startTime status')
      .sort({ startDateTime: 1 })
      .limit(5),
    Application.find({ status: 'hired' }).populate('candidateId', 'fullName').populate('jobId', 'title').populate('companyId', 'name').sort({ updatedAt: -1 }).limit(5),
    ContactEnquiry.find().select('name email subject status createdAt').sort({ createdAt: -1 }).limit(5),
  ]);

  return sendSuccess(
    res,
    {
      kpis: {
        totalUsers,
        totalJobSeekers,
        totalEmployers,
        totalCompanies,
        verifiedCompanies,
        pendingCompanyApprovals,
        totalJobVacancies,
        activeJobs,
        pendingJobs,
        totalApplications,
        shortlistedCandidates,
        completedAssessments,
        scheduledInterviews,
        offersReleased,
        successfulHires,
        successfulPlacements: successfulHires,
        pendingEnquiries,
        openComplaints,
      },
      aiHealth,
      charts: {
        monthlyUsers: monthlyUsers.map((m) => ({ month: m._id, count: m.count })),
        monthlyJobs: monthlyJobs.map((m) => ({ month: m._id, count: m.count })),
        monthlyApplications: monthlyApps.map((m) => ({ month: m._id, count: m.count })),
        monthlyHires: monthlyHires.map((m) => ({ month: m._id, count: m.count })),
        applicationStatus: appStatusDist.map((s) => ({ name: s._id, count: s.count })),
        interviewStatus: interviewStatusDist.map((s) => ({ name: s._id, count: s.count })),
        categoryDistribution: categoryDist.map((c) => ({ name: c.name, count: c.count })),
        topSkills: topSkills.map((s) => ({ skill: s._id, count: s.count })),
        assessmentPerformance: assessmentPerf.map((a) => ({
          label: a._id ? 'Passed' : 'Failed',
          count: a.count,
          avgPercentage: Math.round((a.avgPercentage || 0) * 10) / 10,
        })),
      },
      recentActivity: {
        recentCandidates,
        recentEmployers,
        pendingCompanies: pendingCompaniesList,
        recentJobs,
        recentApplications,
        upcomingInterviews,
        recentHires,
        latestEnquiries,
      },
    },
    'Admin dashboard retrieved'
  );
});

// ======================== ALL USERS ========================
export const getAdminUsers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { role, status, search, sortBy = 'createdAt', sortOrder = 'desc' } = req.query as Record<string, string | undefined>;

  const query: Record<string, unknown> = {};
  if (role) query.role = role;
  if (status) query.status = status;
  if (search) {
    query.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  const allowedSort: Record<string, string> = {
    fullName: 'fullName',
    email: 'email',
    role: 'role',
    status: 'status',
    createdAt: 'createdAt',
    lastLoginAt: 'lastLoginAt',
  };
  const sortField = allowedSort[sortBy || 'createdAt'] || 'createdAt';
  const sortDir = sortOrder === 'asc' ? 1 : -1;

  const [users, total] = await Promise.all([
    User.find(query)
      .select('-passwordHash -emailVerificationToken -passwordResetToken -loginHistory')
      .sort({ [sortField]: sortDir })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(query),
  ]);

  return sendSuccess(res, users, 'Users retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminUserDetail = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.params.id).select('-passwordHash -emailVerificationToken -passwordResetToken');
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  let associatedProfile: unknown = null;
  let company: unknown = null;
  if (user.role === 'job_seeker') {
    associatedProfile = await CandidateProfile.findOne({ userId: user._id });
  } else if (user.role === 'employer') {
    const emp = await EmployerProfile.findOne({ userId: user._id });
    associatedProfile = emp;
    if (emp) company = await Company.findById(emp.companyId);
  }

  return sendSuccess(
    res,
    {
      user: {
        ...user.toObject(),
        loginHistory: (user.loginHistory || []).slice(-10).reverse(),
      },
      associatedProfile,
      company,
    },
    'User details retrieved'
  );
});

export const updateAdminUser = asyncHandler(async (req: Request, res: Response) => {
  const { fullName, phone, isEmailVerified, status } = req.body;
  const user = await User.findById(req.params.id).select('-passwordHash -emailVerificationToken -passwordResetToken');
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  if (status && status !== 'active' && user.role === 'super_admin') {
    const activeAdmins = await User.countDocuments({ role: 'super_admin', status: 'active', _id: { $ne: user._id } });
    if (activeAdmins === 0) {
      throw new AppError('Cannot deactivate or suspend the last active Super Admin', 400, 'LAST_ADMIN_PROTECTED');
    }
  }

  const prev = { fullName: user.fullName, phone: user.phone, status: user.status, isEmailVerified: user.isEmailVerified };
  if (fullName !== undefined) user.fullName = fullName;
  if (phone !== undefined) user.phone = phone;
  if (isEmailVerified !== undefined) user.isEmailVerified = Boolean(isEmailVerified);
  if (status !== undefined) user.status = status;
  await user.save();

  if (user.role === 'job_seeker' && fullName !== undefined) {
    await CandidateProfile.updateOne({ userId: user._id }, { fullName, ...(phone !== undefined ? { mobileNumber: phone } : {}) });
  }

  await logAudit({
    req,
    action: 'UPDATE_USER',
    resourceType: 'User',
    resourceId: user._id.toString(),
    details: { previous: prev, updated: { fullName: user.fullName, phone: user.phone, status: user.status, isEmailVerified: user.isEmailVerified } },
  });

  return sendSuccess(res, user, 'User updated successfully');
});

export const updateUserStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body as { status: 'active' | 'inactive' | 'suspended' };
  const existing = await User.findById(req.params.id);
  if (!existing) throw new AppError('User not found', 404, 'NOT_FOUND');

  if (status !== 'active' && existing.role === 'super_admin') {
    const activeAdmins = await User.countDocuments({ role: 'super_admin', status: 'active', _id: { $ne: existing._id } });
    if (activeAdmins === 0) {
      throw new AppError('Cannot deactivate or suspend the last active Super Admin', 400, 'LAST_ADMIN_PROTECTED');
    }
  }

  const previousStatus = existing.status;
  existing.status = status;
  await existing.save();

  await logAudit({
    req,
    action: 'UPDATE_USER_STATUS',
    resourceType: 'User',
    resourceId: existing._id.toString(),
    details: { previousStatus, updatedStatus: status },
  });

  return sendSuccess(res, existing, `User status updated to ${status}`);
});

export const sendAdminUserPasswordReset = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  await sendEmail({
    to: user.email,
    subject: 'Password Reset Request — TalentSphere AI',
    html: `<p>An administrator initiated a password reset for your account. Token: <code>${rawToken}</code></p>`,
  });

  await logAudit({
    req,
    action: 'SEND_PASSWORD_RESET',
    resourceType: 'User',
    resourceId: user._id.toString(),
  });

  return sendSuccess(res, null, `Password reset instructions sent to ${user.email}`);
});

export const deleteOrArchiveUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
  if (user.role === 'super_admin') {
    const activeAdmins = await User.countDocuments({ role: 'super_admin', status: 'active', _id: { $ne: user._id } });
    if (activeAdmins === 0) {
      throw new AppError('Cannot archive the last active Super Admin', 400, 'LAST_ADMIN_PROTECTED');
    }
  }
  user.status = 'inactive';
  user.deletionRequestedAt = new Date();
  await user.save();

  await logAudit({
    req,
    action: 'ARCHIVE_USER',
    resourceType: 'User',
    resourceId: user._id.toString(),
  });

  return sendSuccess(res, null, 'User account archived');
});

// ======================== JOB SEEKER MANAGEMENT ========================
export const getAdminJobSeekers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { status, search } = req.query as Record<string, string | undefined>;

  const userQuery: Record<string, unknown> = { role: 'job_seeker' };
  if (status) userQuery.status = status;
  if (search) {
    userQuery.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(userQuery)
      .select('-passwordHash -emailVerificationToken -passwordResetToken -loginHistory')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(userQuery),
  ]);

  const userIds = users.map((u) => u._id);
  const [profiles, resumes, analyses, appCounts] = await Promise.all([
    CandidateProfile.find({ userId: { $in: userIds } }),
    Resume.find({ candidateId: { $in: userIds }, status: 'active' }).select('candidateId isPrimary originalName'),
    ResumeAnalysis.aggregate([
      { $match: { candidateId: { $in: userIds }, status: 'active' } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$candidateId', latestScore: { $first: '$overallScore' } } },
    ]),
    Application.aggregate([
      { $match: { candidateId: { $in: userIds } } },
      { $group: { _id: '$candidateId', count: { $sum: 1 } } },
    ]),
  ]);

  const profileMap = new Map(profiles.map((p) => [p.userId.toString(), p]));
  const resumeSet = new Set(resumes.map((r) => r.candidateId.toString()));
  const scoreMap = new Map(analyses.map((a) => [a._id.toString(), a.latestScore]));
  const appMap = new Map(appCounts.map((a) => [a._id.toString(), a.count]));

  const rows = users.map((u) => {
    const id = u._id.toString();
    const prof = profileMap.get(id);
    return {
      _id: u._id,
      fullName: u.fullName,
      email: u.email,
      mobileNumber: prof?.mobileNumber || u.phone || null,
      location: prof?.currentLocation || null,
      qualification: prof?.education?.[0]?.degree || null,
      experienceYears: prof?.totalExperienceYears ?? 0,
      primarySkills: (prof?.technicalSkills || []).slice(0, 5),
      profileCompletion: prof?.profileCompletionPercentage ?? 0,
      hasResume: resumeSet.has(id),
      resumeScore: scoreMap.get(id) ?? null,
      totalApplications: appMap.get(id) ?? 0,
      status: u.status,
      createdAt: u.createdAt,
    };
  });

  return sendSuccess(res, rows, 'Job seekers retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminJobSeekerDetail = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.params.id;
  const user = await User.findOne({ _id: userId, role: 'job_seeker' }).select('-passwordHash -emailVerificationToken -passwordResetToken -loginHistory');
  if (!user) throw new AppError('Job seeker not found', 404, 'NOT_FOUND');

  const [
    profile,
    resumes,
    resumeAnalyses,
    applications,
    attempts,
    assessmentResults,
    interviews,
    offers,
    skillGaps,
    recommendations,
  ] = await Promise.all([
    CandidateProfile.findOne({ userId }),
    Resume.find({ candidateId: userId, status: 'active' }).sort({ isPrimary: -1, createdAt: -1 }),
    ResumeAnalysis.find({ candidateId: userId, status: 'active' }).populate('resumeId', 'originalName').sort({ createdAt: -1 }),
    Application.find({ candidateId: userId })
      .populate('jobId', 'title slug location')
      .populate('companyId', 'name')
      .sort({ createdAt: -1 }),
    AssessmentAttempt.find({ candidateId: userId }).select('assessmentId answers status startedAt submittedAt'),
    AssessmentResult.find({ candidateId: userId })
      .populate('assessmentId', 'title category passingPercentage')
      .sort({ createdAt: -1 }),
    Interview.find({ candidateId: userId })
      .populate('jobId', 'title')
      .populate('companyId', 'name')
      .sort({ startDateTime: -1 }),
    OfferLetter.find({ candidateId: userId }).populate('companyId', 'name').sort({ createdAt: -1 }),
    SkillGapAnalysis.find({ candidateId: userId, status: 'active' }).sort({ createdAt: -1 }),
    JobRecommendation.find({ candidateId: userId }).populate('jobId', 'title').sort({ matchPercentage: -1 }).limit(10),
  ]);

  const ivIds = interviews.map((i) => i._id);
  const feedbacks = await InterviewFeedback.find({ interviewId: { $in: ivIds } });
  const fbMap = new Map(feedbacks.map((f) => [f.interviewId.toString(), f]));

  const attemptMap = new Map(attempts.map((a) => [a._id.toString(), a]));

  const enrichedResults = assessmentResults.map((r) => {
    const att = attemptMap.get(r.attemptId.toString());
    const totalQuestions = att?.answers?.length || 0;
    const attemptedQuestions = att?.answers?.filter((a) => (a.selectedOptions?.length || 0) > 0 || Boolean(a.descriptiveAnswer)).length || 0;
    const correctAnswers = att?.answers?.filter((a) => (a.awardedMarks || 0) > 0).length || 0;
    return {
      ...r.toObject(),
      totalQuestions,
      attemptedQuestions,
      correctAnswers,
      incorrectAnswers: Math.max(0, attemptedQuestions - correctAnswers),
    };
  });

  const enrichedInterviews = interviews.map((iv) => ({
    ...iv.toObject(),
    feedback: fbMap.get(iv._id.toString()) || null,
  }));

  return sendSuccess(
    res,
    {
      user,
      profile,
      resumes,
      resumeAnalyses,
      applications,
      assessmentResults: enrichedResults,
      interviews: enrichedInterviews,
      offers,
      skillGaps,
      recommendations,
    },
    'Candidate details retrieved'
  );
});

// ======================== EMPLOYER MANAGEMENT ========================
export const getAdminEmployers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { status, search } = req.query as Record<string, string | undefined>;

  const userQuery: Record<string, unknown> = { role: 'employer' };
  if (status) userQuery.status = status;
  if (search) {
    userQuery.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(userQuery)
      .select('-passwordHash -emailVerificationToken -passwordResetToken -loginHistory')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(userQuery),
  ]);

  const userIds = users.map((u) => u._id);
  const empProfiles = await EmployerProfile.find({ userId: { $in: userIds } }).populate('companyId');
  const empMap = new Map(empProfiles.map((e) => [e.userId.toString(), e]));

  const companyIds = empProfiles.map((e) => e.companyId?._id).filter(Boolean);
  const [jobCounts, appCounts, hireCounts] = await Promise.all([
    Job.aggregate([{ $match: { companyId: { $in: companyIds } } }, { $group: { _id: '$companyId', count: { $sum: 1 } } }]),
    Application.aggregate([{ $match: { companyId: { $in: companyIds } } }, { $group: { _id: '$companyId', count: { $sum: 1 } } }]),
    Application.aggregate([{ $match: { companyId: { $in: companyIds }, status: 'hired' } }, { $group: { _id: '$companyId', count: { $sum: 1 } } }]),
  ]);

  const jobMap = new Map(jobCounts.map((x) => [x._id.toString(), x.count]));
  const appMap = new Map(appCounts.map((x) => [x._id.toString(), x.count]));
  const hireMap = new Map(hireCounts.map((x) => [x._id.toString(), x.count]));

  const rows = users.map((u) => {
    const emp = empMap.get(u._id.toString());
    const comp = emp?.companyId as unknown as {
      _id?: mongoose.Types.ObjectId;
      name?: string;
      industry?: string;
      headquarters?: string;
      verificationStatus?: string;
    } | null;
    const cid = comp?._id?.toString() || '';
    return {
      _id: u._id,
      fullName: u.fullName,
      email: u.email,
      mobileNumber: emp?.workPhone || u.phone || null,
      designation: emp?.designation || null,
      companyId: comp?._id || null,
      companyName: comp?.name || null,
      industry: comp?.industry || null,
      location: comp?.headquarters || null,
      verificationStatus: comp?.verificationStatus || 'pending',
      totalJobsPosted: jobMap.get(cid) ?? 0,
      totalApplications: appMap.get(cid) ?? 0,
      totalHires: hireMap.get(cid) ?? 0,
      status: u.status,
      createdAt: u.createdAt,
    };
  });

  return sendSuccess(res, rows, 'Employers retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminEmployerDetail = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.params.id;
  const user = await User.findOne({ _id: userId, role: 'employer' }).select('-passwordHash -emailVerificationToken -passwordResetToken');
  if (!user) throw new AppError('Employer not found', 404, 'NOT_FOUND');

  const employerProfile = await EmployerProfile.findOne({ userId });
  const company = employerProfile ? await Company.findById(employerProfile.companyId) : null;
  const cid = company?._id;

  const [team, jobs, applications, interviews, offers, hires] = cid
    ? await Promise.all([
        RecruitmentTeam.find({ companyId: cid, status: 'active' }),
        Job.find({ companyId: cid }).populate('categoryId', 'name').sort({ createdAt: -1 }),
        Application.find({ companyId: cid }).populate('candidateId', 'fullName email').populate('jobId', 'title').sort({ createdAt: -1 }).limit(25),
        Interview.find({ companyId: cid }).populate('candidateId', 'fullName').populate('jobId', 'title').sort({ startDateTime: -1 }).limit(25),
        OfferLetter.find({ companyId: cid }).sort({ createdAt: -1 }).limit(25),
        Application.find({ companyId: cid, status: 'hired' }).populate('candidateId', 'fullName email').populate('jobId', 'title'),
      ])
    : [[], [], [], [], [], []];

  return sendSuccess(
    res,
    {
      user: { ...user.toObject(), loginHistory: (user.loginHistory || []).slice(-10).reverse() },
      employerProfile,
      company,
      team,
      jobs,
      applications,
      interviews,
      offers,
      hires,
    },
    'Employer details retrieved'
  );
});

export const updateAdminEmployer = asyncHandler(async (req: Request, res: Response) => {
  const { fullName, phone, designation, department, workPhone, status } = req.body;
  const user = await User.findOne({ _id: req.params.id, role: 'employer' }).select('-passwordHash');
  if (!user) throw new AppError('Employer not found', 404, 'NOT_FOUND');

  if (fullName !== undefined) user.fullName = fullName;
  if (phone !== undefined) user.phone = phone;
  if (status !== undefined) user.status = status;
  await user.save();

  const emp = await EmployerProfile.findOneAndUpdate(
    { userId: user._id },
    {
      ...(designation !== undefined ? { designation } : {}),
      ...(department !== undefined ? { department } : {}),
      ...(workPhone !== undefined ? { workPhone } : {}),
    },
    { new: true }
  );

  await logAudit({
    req,
    action: 'UPDATE_EMPLOYER',
    resourceType: 'EmployerProfile',
    resourceId: user._id.toString(),
  });

  return sendSuccess(res, { user, employerProfile: emp }, 'Employer updated successfully');
});

// ======================== COMPANIES & VERIFICATION ========================
export const getAdminCompanies = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit } = getPaginationParams(req);
  const { verificationStatus, industry, search } = req.query as Record<string, string | undefined>;

  const query: Record<string, unknown> = {};
  if (verificationStatus) query.verificationStatus = verificationStatus;
  if (industry) query.industry = industry;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { headquarters: { $regex: search, $options: 'i' } },
      { contactEmail: { $regex: search, $options: 'i' } },
    ];
  }

  const [companies, total] = await Promise.all([
    Company.find(query)
      .populate('ownerId', 'fullName email phone')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Company.countDocuments(query),
  ]);

  const companyIds = companies.map((c) => c._id);
  const jobCounts = await Job.aggregate([
    { $match: { companyId: { $in: companyIds } } },
    { $group: { _id: '$companyId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(jobCounts.map((j) => [j._id.toString(), j.count]));

  const rows = companies.map((c) => ({
    ...c.toObject(),
    totalJobs: countMap.get(c._id.toString()) ?? 0,
  }));

  return sendSuccess(res, rows, 'Companies retrieved', 200, buildPagination(page, limit, total));
});

export const getAdminCompanyDetail = asyncHandler(async (req: Request, res: Response) => {
  const company = await Company.findById(req.params.id).populate('ownerId', 'fullName email phone');
  if (!company) throw new AppError('Company not found', 404, 'NOT_FOUND');

  const [employers, jobs, totalApplications, totalHires] = await Promise.all([
    EmployerProfile.find({ companyId: company._id }).populate('userId', 'fullName email status'),
    Job.find({ companyId: company._id }).populate('categoryId', 'name').sort({ createdAt: -1 }),
    Application.countDocuments({ companyId: company._id }),
    Application.countDocuments({ companyId: company._id, status: 'hired' }),
  ]);

  return sendSuccess(
    res,
    {
      company,
      employers,
      jobs,
      stats: {
        totalJobs: jobs.length,
        activeJobs: jobs.filter((j) => j.status === 'published' && new Date(j.applicationDeadline) >= new Date()).length,
        totalApplications,
        totalHires,
      },
    },
    'Company details retrieved'
  );
});

export const verifyCompany = asyncHandler(async (req: Request, res: Response) => {
  const { verificationStatus, notes, reason } = req.body as {
    verificationStatus: 'approved' | 'rejected' | 'suspended' | 'pending' | 'info_requested';
    notes?: string;
    reason?: string;
  };
  const finalReason = reason || notes || '';

  if (['rejected', 'suspended', 'info_requested'].includes(verificationStatus) && !finalReason.trim()) {
    throw new AppError(`A reason is required when marking a company as ${verificationStatus}`, 400, 'REASON_REQUIRED');
  }

  const company = await Company.findById(req.params.id);
  if (!company) throw new AppError('Company not found', 404, 'NOT_FOUND');

  const previousStatus = company.verificationStatus;
  company.verificationStatus = verificationStatus;
  company.verificationNotes = finalReason || undefined;
  company.verifiedBy = req.user!.id as unknown as mongoose.Types.ObjectId;
  company.verifiedAt = new Date();
  company.status = verificationStatus === 'suspended' ? 'suspended' : 'active';
  company.verificationHistory.push({
    previousStatus,
    updatedStatus: verificationStatus,
    adminId: req.user!.id as unknown as mongoose.Types.ObjectId,
    adminName: req.user!.fullName,
    reason: finalReason || undefined,
    changedAt: new Date(),
  });
  await company.save();

  await createNotification({
    userId: company.ownerId.toString(),
    eventType: 'employer_verification',
    title: `Company Verification: ${verificationStatus.replace(/_/g, ' ').toUpperCase()}`,
    message: `Your company "${company.name}" verification status was updated to ${verificationStatus.replace(/_/g, ' ')}.${finalReason ? ' Reason: ' + finalReason : ''}`,
    link: '/employer/company',
    sendEmailNotification: true,
  });

  await logAudit({
    req,
    action: 'VERIFY_COMPANY',
    resourceType: 'Company',
    resourceId: company._id.toString(),
    details: { previousStatus, verificationStatus, reason: finalReason },
  });

  return sendSuccess(res, company, `Company verification updated to ${verificationStatus}`);
});
