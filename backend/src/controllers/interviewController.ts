import { Request, Response } from 'express';
import { Interview, InterviewFeedback, Application } from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { createNotification } from '../services/notificationService';

function buildDateTime(dateStr: string, timeStr: string): Date {
  return new Date(`${dateStr.slice(0, 10)}T${timeStr}:00.000Z`);
}

export const scheduleInterview = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const {
    applicationId,
    interviewerId,
    interviewerName,
    interviewType,
    interviewMode,
    interviewDate,
    startTime,
    endTime,
    timeZone,
    meetingLink,
    location,
    instructions,
  } = req.body;

  const application = await Application.findOne({ _id: applicationId, companyId }).populate('jobId', 'title');
  if (!application) throw new AppError('Application not found', 404, 'NOT_FOUND');

  const startDateTime = buildDateTime(interviewDate, startTime);
  const endDateTime = buildDateTime(interviewDate, endTime);
  if (startDateTime < new Date()) {
    throw new AppError('Interview cannot be scheduled in the past', 400, 'INVALID_PAST_DATE');
  }
  if (endDateTime <= startDateTime) {
    throw new AppError('End time must be after start time', 400, 'INVALID_TIME_RANGE');
  }

  const targetInterviewerId = interviewerId || req.user!.id;

  // Prevent overlapping interview schedules for the same interviewer
  const overlapping = await Interview.findOne({
    interviewerId: targetInterviewerId,
    status: { $in: ['scheduled', 'confirmed', 'rescheduled'] },
    startDateTime: { $lt: endDateTime },
    endDateTime: { $gt: startDateTime },
  });
  if (overlapping) {
    throw new AppError(
      'The selected interviewer already has an overlapping interview scheduled in this time slot',
      409,
      'INTERVIEW_OVERLAP'
    );
  }

  const interview = await Interview.create({
    applicationId: application._id,
    jobId: application.jobId,
    companyId,
    candidateId: application.candidateId,
    interviewerId: targetInterviewerId,
    interviewerName: interviewerName || req.user!.fullName,
    interviewType,
    interviewMode,
    interviewDate: new Date(interviewDate),
    startTime,
    endTime,
    startDateTime,
    endDateTime,
    timeZone: timeZone || 'UTC',
    meetingLink,
    location,
    instructions,
  });

  application.status = 'interview_scheduled';
  application.pipelineStage = 'interview';
  await application.save();

  const jobTitle = (application.jobId as unknown as { title: string }).title || 'your applied role';
  await createNotification({
    userId: application.candidateId.toString(),
    eventType: 'interview_scheduled',
    title: 'Interview Scheduled',
    message: `Your ${interviewType} interview for ${jobTitle} is scheduled on ${interviewDate.slice(0, 10)} (${startTime}-${endTime}).`,
    link: '/candidate/interviews',
    sendEmailNotification: true,
  });

  return sendSuccess(res, interview, 'Interview scheduled successfully', 201);
});

export const getInterviews = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));

  const query: Record<string, unknown> = {};
  if (req.user!.role === 'job_seeker') {
    query.candidateId = req.user!.id;
  } else if (req.user!.role === 'employer') {
    query.companyId = req.user!.companyId;
  }
  if (req.query.status) query.status = req.query.status;

  const [interviews, total] = await Promise.all([
    Interview.find(query)
      .populate('jobId', 'title')
      .populate('companyId', 'name logoUrl')
      .populate('candidateId', 'fullName email')
      .sort({ startDateTime: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Interview.countDocuments(query),
  ]);

  return sendSuccess(res, interviews, 'Interviews retrieved', 200, buildPagination(page, limit, total));
});

export const rescheduleInterview = asyncHandler(async (req: Request, res: Response) => {
  const interview = await Interview.findOne({ _id: req.params.id, companyId: req.user!.companyId });
  if (!interview) throw new AppError('Interview not found', 404, 'NOT_FOUND');

  const { interviewDate, startTime, endTime, meetingLink, location } = req.body;
  const startDateTime = buildDateTime(interviewDate, startTime);
  const endDateTime = buildDateTime(interviewDate, endTime);

  const overlapping = await Interview.findOne({
    _id: { $ne: interview._id },
    interviewerId: interview.interviewerId,
    status: { $in: ['scheduled', 'confirmed', 'rescheduled'] },
    startDateTime: { $lt: endDateTime },
    endDateTime: { $gt: startDateTime },
  });
  if (overlapping) {
    throw new AppError('Interviewer has an overlapping interview in this new slot', 409, 'INTERVIEW_OVERLAP');
  }

  interview.interviewDate = new Date(interviewDate);
  interview.startTime = startTime;
  interview.endTime = endTime;
  interview.startDateTime = startDateTime;
  interview.endDateTime = endDateTime;
  if (meetingLink !== undefined) interview.meetingLink = meetingLink;
  if (location !== undefined) interview.location = location;
  interview.status = 'rescheduled';
  interview.candidateConfirmation = 'pending';
  await interview.save();

  await createNotification({
    userId: interview.candidateId.toString(),
    eventType: 'interview_rescheduled',
    title: 'Interview Rescheduled',
    message: `Your interview was rescheduled to ${interviewDate.slice(0, 10)} (${startTime}-${endTime}).`,
    link: '/candidate/interviews',
    sendEmailNotification: true,
  });

  return sendSuccess(res, interview, 'Interview rescheduled');
});

export const cancelInterview = asyncHandler(async (req: Request, res: Response) => {
  const interview = await Interview.findOne({ _id: req.params.id, companyId: req.user!.companyId });
  if (!interview) throw new AppError('Interview not found', 404, 'NOT_FOUND');

  interview.status = 'cancelled';
  interview.cancellationReason = req.body.reason;
  await interview.save();

  await createNotification({
    userId: interview.candidateId.toString(),
    eventType: 'interview_cancelled',
    title: 'Interview Cancelled',
    message: `Your scheduled interview has been cancelled.${req.body.reason ? ' Reason: ' + req.body.reason : ''}`,
    link: '/candidate/interviews',
    sendEmailNotification: true,
  });

  return sendSuccess(res, interview, 'Interview cancelled');
});

export const confirmInterviewAttendance = asyncHandler(async (req: Request, res: Response) => {
  const { confirmation } = req.body as { confirmation: 'confirmed' | 'declined' };
  const interview = await Interview.findOne({ _id: req.params.id, candidateId: req.user!.id });
  if (!interview) throw new AppError('Interview not found', 404, 'NOT_FOUND');

  interview.candidateConfirmation = confirmation;
  if (confirmation === 'confirmed') {
    interview.status = 'confirmed';
  }
  await interview.save();

  return sendSuccess(res, interview, `Interview attendance ${confirmation}`);
});

export const submitInterviewFeedback = asyncHandler(async (req: Request, res: Response) => {
  const interview = await Interview.findOne({ _id: req.params.id, companyId: req.user!.companyId });
  if (!interview) throw new AppError('Interview not found', 404, 'NOT_FOUND');

  const feedback = await InterviewFeedback.findOneAndUpdate(
    { interviewId: interview._id },
    {
      interviewId: interview._id,
      applicationId: interview.applicationId,
      companyId: interview.companyId,
      candidateId: interview.candidateId,
      submittedBy: req.user!.id,
      ...req.body,
    },
    { upsert: true, new: true }
  );

  interview.status = 'completed';
  await interview.save();

  return sendSuccess(res, feedback, 'Interview feedback recorded', 201);
});
