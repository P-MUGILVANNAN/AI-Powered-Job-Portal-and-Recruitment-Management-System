import { Request, Response } from 'express';
import {
  Application,
  ApplicationStatusHistory,
  Job,
  Resume,
  RecruiterNote,
  ApplicationStatus,
  PipelineStage,
} from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { createNotification } from '../services/notificationService';
import { logAudit } from '../services/auditService';

const STAGE_TO_STATUS: Record<PipelineStage, ApplicationStatus> = {
  new_applications: 'submitted',
  screening: 'under_review',
  shortlisted: 'shortlisted',
  assessment: 'assessment_scheduled',
  interview: 'interview_scheduled',
  final_review: 'interview_completed',
  offer: 'offer_released',
  hired: 'hired',
  rejected: 'rejected',
};

export const applyForJob = asyncHandler(async (req: Request, res: Response) => {
  const candidateId = req.user!.id;
  const {
    jobId,
    resumeId,
    coverLetter,
    relevantExperienceYears,
    expectedSalary,
    noticePeriod,
    screeningAnswers,
  } = req.body;

  const job = await Job.findById(jobId).populate('companyId', 'name');
  if (!job || job.status !== 'published') {
    throw new AppError('This job vacancy is not accepting applications', 400, 'JOB_NOT_ACTIVE');
  }
  if (new Date(job.applicationDeadline) < new Date()) {
    throw new AppError('The application deadline for this vacancy has passed', 400, 'DEADLINE_PASSED');
  }

  const existing = await Application.findOne({ jobId, candidateId });
  if (existing) {
    throw new AppError('You have already applied for this job vacancy', 409, 'DUPLICATE_APPLICATION');
  }

  const resume = await Resume.findOne({ _id: resumeId, candidateId, status: 'active' });
  if (!resume) {
    throw new AppError('Please select a valid resume from your profile', 400, 'INVALID_RESUME');
  }

  const application = await Application.create({
    jobId: job._id,
    companyId: job.companyId,
    candidateId,
    resumeId: resume._id,
    coverLetter,
    relevantExperienceYears,
    expectedSalary,
    noticePeriod,
    screeningAnswers: screeningAnswers || [],
    status: 'submitted',
    pipelineStage: 'new_applications',
  });

  await ApplicationStatusHistory.create({
    applicationId: application._id,
    jobId: job._id,
    candidateId,
    newStatus: 'submitted',
    newStage: 'new_applications',
    changedBy: candidateId,
    remarks: 'Application submitted by candidate',
  });

  await Job.updateOne({ _id: job._id }, { $inc: { applicationsCount: 1 } });

  await createNotification({
    userId: candidateId,
    eventType: 'application_submitted',
    title: 'Application Submitted',
    message: `Your application for ${job.title} has been submitted.`,
    link: `/candidate/applications`,
    sendEmailNotification: true,
  });

  await createNotification({
    userId: job.postedBy.toString(),
    eventType: 'new_application',
    title: 'New Candidate Application',
    message: `${req.user!.fullName} applied for ${job.title}.`,
    link: `/employer/applications`,
  });

  return sendSuccess(res, application, 'Application submitted successfully', 201);
});

export const getMyApplications = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
  const status = req.query.status as string | undefined;

  const query: Record<string, unknown> = { candidateId: req.user!.id };
  if (status) query.status = status;

  const [applications, total] = await Promise.all([
    Application.find(query)
      .populate({
        path: 'jobId',
        select: 'title slug location workMode employmentType companyId',
        populate: { path: 'companyId', select: 'name slug logoUrl' },
      })
      .populate('resumeId', 'originalName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(query),
  ]);

  return sendSuccess(res, applications, 'My applications retrieved', 200, buildPagination(page, limit, total));
});

export const getApplicationTimeline = asyncHandler(async (req: Request, res: Response) => {
  const app = await Application.findById(req.params.id)
    .populate('jobId', 'title slug location')
    .populate('companyId', 'name logoUrl')
    .populate('candidateId', 'fullName email');
  if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');

  if (req.user!.role === 'job_seeker' && app.candidateId._id.toString() !== req.user!.id) {
    throw new AppError('Unauthorized', 403, 'FORBIDDEN');
  }
  if (req.user!.role === 'employer' && app.companyId._id.toString() !== req.user!.companyId) {
    throw new AppError('Unauthorized', 403, 'FORBIDDEN');
  }

  const history = await ApplicationStatusHistory.find({ applicationId: app._id }).sort({ createdAt: 1 });
  return sendSuccess(res, { application: app, history }, 'Application timeline retrieved');
});

export const withdrawApplication = asyncHandler(async (req: Request, res: Response) => {
  const app = await Application.findOne({ _id: req.params.id, candidateId: req.user!.id });
  if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');

  if (['hired', 'withdrawn'].includes(app.status)) {
    throw new AppError(`Cannot withdraw application in ${app.status} status`, 400, 'INVALID_TRANSITION');
  }

  const prevStatus = app.status;
  app.status = 'withdrawn';
  await app.save();

  await ApplicationStatusHistory.create({
    applicationId: app._id,
    jobId: app.jobId,
    candidateId: app.candidateId,
    previousStatus: prevStatus,
    newStatus: 'withdrawn',
    changedBy: req.user!.id,
    remarks: 'Withdrawn by candidate',
  });

  return sendSuccess(res, app, 'Application withdrawn');
});

export const getEmployerApplications = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
  const { jobId, status, pipelineStage, search } = req.query as Record<string, string | undefined>;

  const query: Record<string, unknown> = { companyId };
  if (jobId) query.jobId = jobId;
  if (status) query.status = status;
  if (pipelineStage) query.pipelineStage = pipelineStage;

  let apps = await Application.find(query)
    .populate('candidateId', 'fullName email avatarUrl')
    .populate('jobId', 'title slug')
    .populate('resumeId', 'originalName parsedData')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  if (search) {
    const s = search.toLowerCase();
    apps = apps.filter((a) => {
      const c = a.candidateId as unknown as { fullName?: string; email?: string };
      return c?.fullName?.toLowerCase().includes(s) || c?.email?.toLowerCase().includes(s);
    });
  }

  const total = await Application.countDocuments(query);
  return sendSuccess(res, apps, 'Company applications retrieved', 200, buildPagination(page, limit, total));
});

export const movePipelineStage = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { pipelineStage, status, remarks } = req.body as {
    pipelineStage: PipelineStage;
    status?: ApplicationStatus;
    remarks?: string;
  };

  const app = await Application.findOne({ _id: id, companyId: req.user!.companyId }).populate('jobId', 'title');
  if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');

  if (app.status === 'withdrawn') {
    throw new AppError('Cannot change stage of a withdrawn application', 400, 'INVALID_TRANSITION');
  }
  if (app.status === 'hired' && pipelineStage !== 'hired') {
    throw new AppError('Cannot move a hired candidate back in the pipeline', 400, 'INVALID_TRANSITION');
  }

  const prevStatus = app.status;
  const prevStage = app.pipelineStage;
  const nextStatus = status || STAGE_TO_STATUS[pipelineStage] || app.status;

  app.pipelineStage = pipelineStage;
  app.status = nextStatus;
  await app.save();

  await ApplicationStatusHistory.create({
    applicationId: app._id,
    jobId: app.jobId,
    candidateId: app.candidateId,
    previousStatus: prevStatus,
    newStatus: nextStatus,
    previousStage: prevStage,
    newStage: pipelineStage,
    changedBy: req.user!.id,
    remarks,
  });

  const jobTitle = (app.jobId as unknown as { title: string }).title || 'your applied role';
  await createNotification({
    userId: app.candidateId.toString(),
    eventType: 'application_status_updated',
    title: 'Application Status Updated',
    message: `Your application for ${jobTitle} moved to ${nextStatus.replace(/_/g, ' ')}.`,
    link: '/candidate/applications',
    sendEmailNotification: true,
  });

  await logAudit({
    req,
    action: 'MOVE_PIPELINE_STAGE',
    resourceType: 'Application',
    resourceId: app._id.toString(),
    details: { prevStage, pipelineStage, prevStatus, nextStatus },
  });

  return sendSuccess(res, app, 'Candidate pipeline stage updated');
});

export const addRecruiterNote = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const app = await Application.findOne({ _id: id, companyId: req.user!.companyId });
  if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');

  const note = await RecruiterNote.create({
    applicationId: app._id,
    companyId: req.user!.companyId,
    authorId: req.user!.id,
    content: req.body.content,
    previousStatus: req.body.previousStatus,
    updatedStatus: req.body.updatedStatus,
    nextAction: req.body.nextAction,
    followUpDate: req.body.followUpDate ? new Date(req.body.followUpDate) : undefined,
    isPinned: Boolean(req.body.isPinned),
  });

  if (req.body.followUpDate) {
    app.followUpReminderAt = new Date(req.body.followUpDate);
    await app.save();
  }

  return sendSuccess(res, note, 'Internal recruiter note added', 201);
});

export const getRecruiterNotes = asyncHandler(async (req: Request, res: Response) => {
  const notes = await RecruiterNote.find({
    applicationId: req.params.id,
    companyId: req.user!.companyId,
    status: 'active',
  })
    .populate('authorId', 'fullName email')
    .sort({ isPinned: -1, createdAt: -1 });
  return sendSuccess(res, notes, 'Recruiter notes retrieved');
});

export const updateApplicationMeta = asyncHandler(async (req: Request, res: Response) => {
  const { tags, followUpReminderAt, assignedRecruiterId } = req.body;
  const app = await Application.findOneAndUpdate(
    { _id: req.params.id, companyId: req.user!.companyId },
    {
      ...(tags !== undefined ? { tags } : {}),
      ...(followUpReminderAt !== undefined ? { followUpReminderAt } : {}),
      ...(assignedRecruiterId !== undefined ? { assignedRecruiterId } : {}),
    },
    { new: true }
  );
  if (!app) throw new AppError('Application not found', 404, 'NOT_FOUND');
  return sendSuccess(res, app, 'Application metadata updated');
});
