import { Request, Response } from 'express';
import {
  CandidateProfile,
  getMissingProfileItems,
  SavedJob,
  JobAlert,
  Job,
  User,
  JobRecommendation,
  Application,
  Interview,
  ResumeAnalysis,
  Assessment,
  AssessmentResult,
  OfferLetter,
  Notification,
  SkillGapAnalysis,
} from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { logAudit } from '../services/auditService';

export const getMyProfile = asyncHandler(async (req: Request, res: Response) => {
  let profile = await CandidateProfile.findOne({ userId: req.user!.id }).populate('activeResumeId');
  if (!profile) {
    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
    profile = await CandidateProfile.create({
      userId: user._id,
      fullName: user.fullName,
      email: user.email,
    });
  }
  return sendSuccess(
    res,
    {
      ...profile.toObject(),
      missingItems: getMissingProfileItems(profile),
    },
    'Candidate profile retrieved'
  );
});

export const updateMyProfile = asyncHandler(async (req: Request, res: Response) => {
  const profile = await CandidateProfile.findOne({ userId: req.user!.id });
  if (!profile) {
    throw new AppError('Candidate profile not found', 404, 'NOT_FOUND');
  }

  const allowedFields = [
    'fullName',
    'profilePhotoUrl',
    'mobileNumber',
    'currentLocation',
    'headline',
    'careerObjective',
    'professionalSummary',
    'education',
    'technicalSkills',
    'softSkills',
    'workExperience',
    'internships',
    'projects',
    'certifications',
    'languages',
    'portfolioUrl',
    'linkedinUrl',
    'githubUrl',
    'preferredJobRoles',
    'preferredJobLocations',
    'expectedSalary',
    'employmentTypePreference',
    'noticePeriod',
    'workModePreference',
    'totalExperienceYears',
    'profileVisibility',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      profile.set(field, req.body[field]);
    }
  }

  await profile.save();

  // Mark cached AI recommendations stale so they recalculate on next fetch
  await JobRecommendation.updateMany({ candidateId: req.user!.id }, { status: 'stale' });

  return sendSuccess(res, profile, 'Profile updated successfully');
});

export const getCandidateDashboardStats = asyncHandler(async (req: Request, res: Response) => {
  const candidateId = req.user!.id;
  const now = new Date();
  const [
    totalApplications,
    shortlistedApplications,
    upcomingInterviews,
    savedJobsCount,
    recommendedJobsCount,
    upcomingAssessmentsCount,
    completedAssessmentsCount,
    receivedOffersCount,
    profile,
    latestAnalysis,
    recentApplications,
    upcomingInterviewsList,
    recentOffers,
    recentNotifications,
    latestSkillGap,
    statusBreakdown,
  ] = await Promise.all([
    Application.countDocuments({ candidateId }),
    Application.countDocuments({
      candidateId,
      status: { $in: ['shortlisted', 'assessment_scheduled', 'interview_scheduled', 'selected', 'offer_released', 'hired'] },
    }),
    Interview.countDocuments({
      candidateId,
      status: { $in: ['scheduled', 'confirmed', 'rescheduled'] },
      startDateTime: { $gte: now },
    }),
    SavedJob.countDocuments({ candidateId, status: 'active' }),
    JobRecommendation.countDocuments({ candidateId, status: 'active' }),
    Assessment.countDocuments({ status: 'active', isPublished: true }),
    AssessmentResult.countDocuments({ candidateId, status: 'completed' }),
    OfferLetter.countDocuments({ candidateId, status: { $ne: 'draft' } }),
    CandidateProfile.findOne({ userId: candidateId }),
    ResumeAnalysis.findOne({ candidateId, status: 'active' }).sort({ createdAt: -1 }),
    Application.find({ candidateId })
      .populate({
        path: 'jobId',
        select: 'title slug location workMode companyId',
        populate: { path: 'companyId', select: 'name logoUrl' },
      })
      .sort({ createdAt: -1 })
      .limit(5),
    Interview.find({
      candidateId,
      status: { $in: ['scheduled', 'confirmed', 'rescheduled'] },
      startDateTime: { $gte: now },
    })
      .populate('jobId', 'title')
      .populate('companyId', 'name')
      .sort({ startDateTime: 1 })
      .limit(4),
    OfferLetter.find({ candidateId, status: { $ne: 'draft' } }).sort({ createdAt: -1 }).limit(3),
    Notification.find({ userId: candidateId, status: 'active' }).sort({ createdAt: -1 }).limit(5),
    SkillGapAnalysis.findOne({ candidateId, status: 'active' }).sort({ createdAt: -1 }),
    Application.aggregate([
      { $match: { candidateId: new (require('mongoose').Types.ObjectId)(candidateId) } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  return sendSuccess(
    res,
    {
      kpis: {
        totalApplications,
        shortlistedApplications,
        upcomingInterviews,
        savedJobs: savedJobsCount,
        recommendedJobs: recommendedJobsCount,
        upcomingAssessments: upcomingAssessmentsCount,
        completedAssessments: completedAssessmentsCount,
        receivedOffers: receivedOffersCount,
        resumeQualityScore: latestAnalysis?.overallScore ?? null,
        profileCompletion: profile?.profileCompletionPercentage ?? 0,
      },
      missingProfileItems: profile ? getMissingProfileItems(profile) : [],
      recentApplications,
      upcomingInterviewsList,
      recentOffers,
      recentNotifications,
      latestSkillGap,
      statusBreakdown: statusBreakdown.map((s) => ({ status: s._id, count: s.count })),
    },
    'Candidate dashboard retrieved'
  );
});

export const saveJob = asyncHandler(async (req: Request, res: Response) => {
  const { jobId } = req.params;
  const job = await Job.findById(jobId);
  if (!job) throw new AppError('Job not found', 404, 'NOT_FOUND');

  const saved = await SavedJob.findOneAndUpdate(
    { candidateId: req.user!.id, jobId },
    { status: 'active' },
    { upsert: true, new: true }
  );
  return sendSuccess(res, saved, 'Job saved successfully', 201);
});

export const unsaveJob = asyncHandler(async (req: Request, res: Response) => {
  const { jobId } = req.params;
  await SavedJob.findOneAndDelete({ candidateId: req.user!.id, jobId });
  return sendSuccess(res, null, 'Job removed from saved jobs');
});

export const getSavedJobs = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));

  const query = { candidateId: req.user!.id, status: 'active' };
  const [items, total] = await Promise.all([
    SavedJob.find(query)
      .populate({
        path: 'jobId',
        populate: [
          { path: 'companyId', select: 'name slug logoUrl headquarters' },
          { path: 'categoryId', select: 'name slug' },
        ],
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    SavedJob.countDocuments(query),
  ]);

  return sendSuccess(res, items, 'Saved jobs retrieved', 200, buildPagination(page, limit, total));
});

export const createJobAlert = asyncHandler(async (req: Request, res: Response) => {
  const alert = await JobAlert.create({
    candidateId: req.user!.id,
    ...req.body,
  });
  return sendSuccess(res, alert, 'Job alert created', 201);
});

export const getJobAlerts = asyncHandler(async (req: Request, res: Response) => {
  const alerts = await JobAlert.find({ candidateId: req.user!.id }).sort({ createdAt: -1 });
  return sendSuccess(res, alerts, 'Job alerts retrieved');
});

export const updateJobAlert = asyncHandler(async (req: Request, res: Response) => {
  const alert = await JobAlert.findOneAndUpdate(
    { _id: req.params.id, candidateId: req.user!.id },
    req.body,
    { new: true }
  );
  if (!alert) throw new AppError('Job alert not found', 404, 'NOT_FOUND');
  return sendSuccess(res, alert, 'Job alert updated');
});

export const deleteJobAlert = asyncHandler(async (req: Request, res: Response) => {
  const deleted = await JobAlert.findOneAndDelete({ _id: req.params.id, candidateId: req.user!.id });
  if (!deleted) throw new AppError('Job alert not found', 404, 'NOT_FOUND');
  return sendSuccess(res, null, 'Job alert deleted');
});

export const requestAccountDeletion = asyncHandler(async (req: Request, res: Response) => {
  await User.findByIdAndUpdate(req.user!.id, {
    deletionRequestedAt: new Date(),
    status: 'inactive',
  });
  await logAudit({
    req,
    action: 'REQUEST_ACCOUNT_DELETION',
    resourceType: 'User',
    resourceId: req.user!.id,
  });
  return sendSuccess(res, null, 'Account deletion request recorded and account deactivated');
});
