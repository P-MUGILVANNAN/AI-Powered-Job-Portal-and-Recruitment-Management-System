import { Request, Response } from 'express';
import { Company, Job, EmployerProfile, RecruitmentTeam } from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getPublicCompanies = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
  const search = (req.query.search as string) || '';
  const industry = (req.query.industry as string) || '';

  const query: Record<string, unknown> = { verificationStatus: 'approved', status: 'active' };
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { headquarters: { $regex: search, $options: 'i' } },
      { industry: { $regex: search, $options: 'i' } },
    ];
  }
  if (industry) {
    query.industry = industry;
  }

  const [companies, total] = await Promise.all([
    Company.find(query)
      .select('name slug logoUrl description industry companySize headquarters foundedYear website')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Company.countDocuments(query),
  ]);

  // Attach open job counts
  const companyIds = companies.map((c) => c._id);
  const jobCounts = await Job.aggregate([
    {
      $match: {
        companyId: { $in: companyIds },
        status: 'published',
        applicationDeadline: { $gte: new Date() },
      },
    },
    { $group: { _id: '$companyId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(jobCounts.map((j) => [j._id.toString(), j.count]));

  const enriched = companies.map((c) => ({
    ...c.toObject(),
    openJobsCount: countMap.get(c._id.toString()) || 0,
  }));

  return sendSuccess(res, enriched, 'Companies retrieved', 200, buildPagination(page, limit, total));
});

export const getCompanyBySlug = asyncHandler(async (req: Request, res: Response) => {
  const company = await Company.findOne({ slug: req.params.slug, status: 'active' });
  if (!company) throw new AppError('Company not found', 404, 'NOT_FOUND');

  const openJobs = await Job.find({
    companyId: company._id,
    status: 'published',
    applicationDeadline: { $gte: new Date() },
  })
    .populate('categoryId', 'name slug')
    .sort({ createdAt: -1 });

  return sendSuccess(res, { company, openJobs }, 'Company details retrieved');
});

export const getMyCompany = asyncHandler(async (req: Request, res: Response) => {
  const empProfile = await EmployerProfile.findOne({ userId: req.user!.id });
  if (!empProfile) throw new AppError('Employer profile not found', 404, 'NOT_FOUND');

  const company = await Company.findById(empProfile.companyId);
  if (!company) throw new AppError('Company not found', 404, 'NOT_FOUND');

  return sendSuccess(res, { company, employerProfile: empProfile }, 'Company profile retrieved');
});

export const updateMyCompany = asyncHandler(async (req: Request, res: Response) => {
  const empProfile = await EmployerProfile.findOne({ userId: req.user!.id });
  if (!empProfile) throw new AppError('Employer profile not found', 404, 'NOT_FOUND');

  const company = await Company.findById(empProfile.companyId);
  if (!company) throw new AppError('Company not found', 404, 'NOT_FOUND');

  const allowed = [
    'name',
    'logoUrl',
    'description',
    'industry',
    'companySize',
    'foundedYear',
    'website',
    'headquarters',
    'branchLocations',
    'contactEmail',
    'contactPhone',
    'socialLinks',
    'culture',
    'benefits',
    'verificationDocuments',
  ];
  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      company.set(field, req.body[field]);
    }
  }
  await company.save();

  return sendSuccess(res, company, 'Company profile updated successfully');
});

export const getRecruitmentTeam = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  if (!companyId) throw new AppError('Company context missing', 400, 'NO_COMPANY');
  const members = await RecruitmentTeam.find({ companyId, status: 'active' }).sort({ createdAt: -1 });
  return sendSuccess(res, members, 'Recruitment team retrieved');
});

export const addRecruitmentTeamMember = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  if (!companyId) throw new AppError('Company context missing', 400, 'NO_COMPANY');

  const { name, email, roleTitle, permissions } = req.body;
  const member = await RecruitmentTeam.create({
    companyId,
    invitedBy: req.user!.id,
    name,
    email,
    roleTitle,
    permissions: permissions || ['view_applications', 'manage_pipeline', 'schedule_interviews'],
  });
  return sendSuccess(res, member, 'Team member added', 201);
});

export const removeRecruitmentTeamMember = asyncHandler(async (req: Request, res: Response) => {
  const companyId = req.user!.companyId;
  const member = await RecruitmentTeam.findOneAndUpdate(
    { _id: req.params.memberId, companyId },
    { status: 'inactive', inviteStatus: 'revoked' },
    { new: true }
  );
  if (!member) throw new AppError('Team member not found', 404, 'NOT_FOUND');
  return sendSuccess(res, null, 'Team member removed');
});
