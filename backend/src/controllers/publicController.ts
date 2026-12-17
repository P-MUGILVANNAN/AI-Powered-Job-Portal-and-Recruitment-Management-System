import { Request, Response } from 'express';
import {
  Job,
  Company,
  User,
  Application,
  JobCategory,
  Skill,
  Testimonial,
  FAQ,
  CareerArticle,
  ContactEnquiry,
} from '../models';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

export const getHomeData = asyncHandler(async (_req: Request, res: Response) => {
  const now = new Date();
  const [
    activeJobsCount,
    verifiedCompaniesCount,
    candidatesCount,
    hiredCount,
    trendingCategories,
    featuredJobs,
    topCompanies,
    testimonials,
    articles,
  ] = await Promise.all([
    Job.countDocuments({ status: 'published', applicationDeadline: { $gte: now } }),
    Company.countDocuments({ verificationStatus: 'approved', status: 'active' }),
    User.countDocuments({ role: 'job_seeker', status: 'active' }),
    Application.countDocuments({ status: 'hired' }),
    JobCategory.find({ status: 'active' }).sort({ isTrending: -1, name: 1 }).limit(8),
    Job.find({ status: 'published', applicationDeadline: { $gte: now } })
      .populate('companyId', 'name slug logoUrl headquarters industry')
      .populate('categoryId', 'name slug')
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(6),
    Company.find({ verificationStatus: 'approved', status: 'active' })
      .select('name slug logoUrl industry companySize headquarters')
      .limit(6),
    Testimonial.find({ status: 'active', isFeatured: true }).limit(6),
    CareerArticle.find({ status: 'active', isPublished: true }).sort({ createdAt: -1 }).limit(3),
  ]);

  // Compute open job counts per category
  const categoryJobCounts = await Job.aggregate([
    { $match: { status: 'published', applicationDeadline: { $gte: now } } },
    { $group: { _id: '$categoryId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(categoryJobCounts.map((c) => [c._id.toString(), c.count]));

  const categoriesWithCounts = trendingCategories.map((cat) => ({
    ...cat.toObject(),
    openJobsCount: countMap.get(cat._id.toString()) || 0,
  }));

  return sendSuccess(
    res,
    {
      stats: {
        activeJobs: activeJobsCount,
        verifiedCompanies: verifiedCompaniesCount,
        registeredCandidates: candidatesCount,
        successfulHires: hiredCount,
      },
      trendingCategories: categoriesWithCounts,
      featuredJobs,
      topCompanies,
      testimonials,
      careerArticles: articles,
    },
    'Home page data retrieved'
  );
});

export const getJobCategories = asyncHandler(async (_req: Request, res: Response) => {
  const categories = await JobCategory.find({ status: 'active' }).sort({ name: 1 });
  return sendSuccess(res, categories, 'Job categories retrieved');
});

export const getSkills = asyncHandler(async (req: Request, res: Response) => {
  const search = (req.query.search as string) || '';
  const query: Record<string, unknown> = { status: 'active' };
  if (search) {
    query.name = { $regex: search, $options: 'i' };
  }
  const skills = await Skill.find(query).sort({ name: 1 }).limit(100);
  return sendSuccess(res, skills, 'Skills retrieved');
});

export const getFaqs = asyncHandler(async (req: Request, res: Response) => {
  const category = req.query.category as string | undefined;
  const query: Record<string, unknown> = { status: 'active' };
  if (category) query.category = category;
  const faqs = await FAQ.find(query).sort({ order: 1, createdAt: 1 });
  return sendSuccess(res, faqs, 'FAQs retrieved');
});

export const getTestimonials = asyncHandler(async (_req: Request, res: Response) => {
  const testimonials = await Testimonial.find({ status: 'active' }).sort({ isFeatured: -1, createdAt: -1 });
  return sendSuccess(res, testimonials, 'Testimonials retrieved');
});

export const getCareerArticles = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
  const category = req.query.category as string | undefined;

  const query: Record<string, unknown> = { status: 'active', isPublished: true };
  if (category) query.category = category;

  const [articles, total] = await Promise.all([
    CareerArticle.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    CareerArticle.countDocuments(query),
  ]);

  return sendSuccess(res, articles, 'Career articles retrieved', 200, buildPagination(page, limit, total));
});

export const getCareerArticleBySlug = asyncHandler(async (req: Request, res: Response) => {
  const article = await CareerArticle.findOne({ slug: req.params.slug, status: 'active', isPublished: true });
  if (!article) {
    throw new AppError('Career article not found', 404, 'NOT_FOUND');
  }
  return sendSuccess(res, article, 'Career article retrieved');
});

export const submitContactEnquiry = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, subject, message } = req.body;
  if (!name || !email || !subject || !message) {
    throw new AppError('All contact fields are required', 400, 'VALIDATION_ERROR');
  }
  const enquiry = await ContactEnquiry.create({ name, email, subject, message });
  return sendSuccess(res, enquiry, 'Your enquiry has been submitted successfully', 201);
});
