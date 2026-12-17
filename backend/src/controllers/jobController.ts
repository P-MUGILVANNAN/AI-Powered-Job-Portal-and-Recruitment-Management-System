import { Request, Response } from 'express';
import crypto from 'crypto';
import {
  Job,
  Company,
  JobRecommendation,
  SavedJob,
  RecruitmentPipeline,
} from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { logAudit } from '../services/auditService';

function slugifyJob(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '') +
    '-' +
    crypto.randomBytes(3).toString('hex')
  );
}

export const searchPublicJobs = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));

  const {
    q,
    location,
    categoryId,
    employmentType,
    experienceLevel,
    workMode,
    companyId,
    minSalary,
    maxSalary,
    postedDays,
    sort = 'newest',
  } = req.query as Record<string, string | undefined>;

  const filter: Record<string, unknown> = {
    status: 'published',
    applicationDeadline: { $gte: new Date() },
  };

  if (q) {
    filter.$or = [
      { title: { $regex: q, $options: 'i' } },
      { description: { $regex: q, $options: 'i' } },
      { requiredSkills: { $elemMatch: { $regex: q, $options: 'i' } } },
    ];
  }
  if (location) filter.location = { $regex: location, $options: 'i' };
  if (categoryId) filter.categoryId = categoryId;
  if (employmentType) filter.employmentType = employmentType;
  if (experienceLevel) filter.experienceLevel = experienceLevel;
  if (workMode) filter.workMode = workMode;
  if (companyId) filter.companyId = companyId;
  if (minSalary) filter.maxSalary = { $gte: Number(minSalary) };
  if (maxSalary) filter.minSalary = { $lte: Number(maxSalary) };
  if (postedDays) {
    const since = new Date(Date.now() - Number(postedDays) * 24 * 60 * 60 * 1000);
    filter.createdAt = { $gte: since };
  }

  const sortObj: Record<string, 1 | -1> =
    sort === 'salary_desc'
      ? { maxSalary: -1 }
      : sort === 'deadline'
        ? { applicationDeadline: 1 }
        : { isFeatured: -1, createdAt: -1 };

  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .populate('companyId', 'name slug logoUrl headquarters industry')
      .populate('categoryId', 'name slug')
      .sort(sortObj)
      .skip((page - 1) * limit)
      .limit(limit),
    Job.countDocuments(filter),
  ]);

  let savedSet = new Set<string>();
  let matchMap = new Map<string, number>();
  if (req.user && req.user.role === 'job_seeker') {
    const jobIds = jobs.map((j) => j._id);
    const [saved, recs] = await Promise.all([
      SavedJob.find({ candidateId: req.user.id, jobId: { $in: jobIds }, status: 'active' }).select('jobId'),
      JobRecommendation.find({ candidateId: req.user.id, jobId: { $in: jobIds } }).select('jobId matchPercentage'),
    ]);
    savedSet = new Set(saved.map((s) => s.jobId.toString()));
    matchMap = new Map(recs.map((r) => [r.jobId.toString(), r.matchPercentage]));
  }

  const enriched = jobs.map((j) => ({
    ...j.toObject(),
    isSaved: savedSet.has(j._id.toString()),
    aiMatchPercentage: matchMap.get(j._id.toString()) ?? null,
  }));

  return sendSuccess(res, enriched, 'Jobs retrieved', 200, buildPagination(page, limit, total));
});

export const getPublicJobBySlug = asyncHandler(async (req: Request, res: Response) => {
  const job = await Job.findOne({ slug: req.params.slug })
    .populate('companyId', 'name slug logoUrl description industry companySize headquarters website')
    .populate('categoryId', 'name slug');

  if (!job) throw new AppError('Job vacancy not found', 404, 'NOT_FOUND');

  await Job.updateOne({ _id: job._id }, { $inc: { viewsCount: 1 } });

  const similarJobs = await Job.find({
    _id: { $ne: job._id },
    categoryId: job.categoryId,
    status: 'published',
    applicationDeadline: { $gte: new Date() },
  })
    .populate('companyId', 'name slug logoUrl')
    .limit(4);

  return sendSuccess(res, { job, similarJobs }, 'Job details retrieved');
});

export const getEmployerJobs = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  if (!companyId) throw new AppError('Company context missing', 400, 'NO_COMPANY');

  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
  const status = req.query.status as string | undefined;
  const search = req.query.search as string | undefined;

  const query: Record<string, unknown> = { companyId };
  if (status) query.status = status;
  if (search) query.title = { $regex: search, $options: 'i' };

  const [jobs, total] = await Promise.all([
    Job.find(query)
      .populate('categoryId', 'name slug')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Job.countDocuments(query),
  ]);

  return sendSuccess(res, jobs, 'Employer jobs retrieved', 200, buildPagination(page, limit, total));
});

export const createJob = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  if (!companyId) throw new AppError('Company context missing', 400, 'NO_COMPANY');

  const company = await Company.findById(companyId);
  if (!company) throw new AppError('Company not found', 404, 'NOT_FOUND');

  const desiredStatus = req.body.status === 'published' ? 'published' : req.body.status === 'pending_approval' ? 'pending_approval' : 'draft';
  if (desiredStatus === 'published' && company.verificationStatus !== 'approved') {
    throw new AppError(
      'Only verified companies can publish job vacancies. Your company verification is currently ' +
        company.verificationStatus,
      403,
      'COMPANY_NOT_VERIFIED'
    );
  }
  if (req.body.minSalary != null && req.body.maxSalary != null && Number(req.body.minSalary) > Number(req.body.maxSalary)) {
    throw new AppError('Minimum salary cannot exceed maximum salary', 400, 'INVALID_SALARY_RANGE');
  }
  if (req.body.minExperienceYears != null && req.body.maxExperienceYears != null && Number(req.body.minExperienceYears) > Number(req.body.maxExperienceYears)) {
    throw new AppError('Minimum experience cannot exceed maximum experience', 400, 'INVALID_EXP_RANGE');
  }

  const job = await Job.create({
    ...req.body,
    slug: slugifyJob(req.body.title),
    companyId,
    postedBy: req.user!.id,
    status: desiredStatus,
  });

  await RecruitmentPipeline.create({ companyId, jobId: job._id });

  await logAudit({
    req,
    action: 'CREATE_JOB',
    resourceType: 'Job',
    resourceId: job._id.toString(),
  });

  return sendSuccess(res, job, 'Job vacancy created', 201);
});

export const updateJob = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const job = await Job.findOne({ _id: req.params.id, companyId });
  if (!job) throw new AppError('Job vacancy not found', 404, 'NOT_FOUND');

  if (req.body.status === 'published') {
    const company = await Company.findById(companyId);
    if (!company || company.verificationStatus !== 'approved') {
      throw new AppError('Only verified companies can publish job vacancies', 403, 'COMPANY_NOT_VERIFIED');
    }
  }

  Object.assign(job, req.body);
  await job.save();

  await JobRecommendation.updateMany({ jobId: job._id }, { status: 'stale' });
  return sendSuccess(res, job, 'Job vacancy updated');
});

export const updateJobStatus = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const { status } = req.body;
  const job = await Job.findOne({ _id: req.params.id, companyId });
  if (!job) throw new AppError('Job vacancy not found', 404, 'NOT_FOUND');

  if (status === 'published') {
    const company = await Company.findById(companyId);
    if (!company || company.verificationStatus !== 'approved') {
      throw new AppError('Only verified companies can publish job vacancies', 403, 'COMPANY_NOT_VERIFIED');
    }
  }

  job.status = status;
  await job.save();
  return sendSuccess(res, job, `Job status updated to ${status}`);
});
