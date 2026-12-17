import { Request, Response } from 'express';
import {
  CandidateProfile,
  Job,
  JobRecommendation,
  Resume,
  Application,
  CandidateScreening,
  AssessmentResult,
} from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { aiClient } from '../services/aiClient';
import { logAudit } from '../services/auditService';

export const getRecommendedJobs = asyncHandler(async (req: Request, res: Response) => {
  const candidateId = req.user!.id;
  const forceRefresh = req.query.refresh === 'true';

  const weights = {
    skills: req.query.wSkills ? Number(req.query.wSkills) : 0.4,
    semantic: req.query.wSemantic ? Number(req.query.wSemantic) : 0.25,
    experience: req.query.wExperience ? Number(req.query.wExperience) : 0.15,
    qualification: req.query.wQualification ? Number(req.query.wQualification) : 0.1,
    preference: req.query.wPreference ? Number(req.query.wPreference) : 0.1,
  };

  const cached = await JobRecommendation.find({ candidateId, status: 'active' })
    .populate({
      path: 'jobId',
      match: { status: 'published', applicationDeadline: { $gte: new Date() } },
      populate: [
        { path: 'companyId', select: 'name slug logoUrl headquarters industry' },
        { path: 'categoryId', select: 'name slug' },
      ],
    })
    .sort({ matchPercentage: -1 })
    .limit(20);

  const validCached = cached.filter((c) => c.jobId !== null);
  if (!forceRefresh && validCached.length > 0) {
    return sendSuccess(res, validCached, 'AI job recommendations retrieved');
  }

  const [profile, primaryResume, activeJobs] = await Promise.all([
    CandidateProfile.findOne({ userId: candidateId }),
    Resume.findOne({ candidateId, status: 'active', isPrimary: true }),
    Job.find({ status: 'published', applicationDeadline: { $gte: new Date() } })
      .populate('companyId', 'name slug logoUrl headquarters industry')
      .populate('categoryId', 'name slug')
      .limit(50),
  ]);

  if (activeJobs.length === 0) {
    return sendSuccess(res, [], 'No active job vacancies available for recommendation');
  }

  const aiResp = await aiClient.recommendJobs({
    candidate: {
      candidate_id: candidateId,
      technical_skills: profile?.technicalSkills || [],
      soft_skills: profile?.softSkills || [],
      experience_years: profile?.totalExperienceYears ?? null,
      education_levels: (profile?.education || []).map((e) => `${e.degree} ${e.fieldOfStudy || ''}`),
      preferred_roles: profile?.preferredJobRoles || [],
      preferred_locations: profile?.preferredJobLocations || [],
      work_mode_preference: profile?.workModePreference || [],
      expected_salary_min: profile?.expectedSalary?.min ?? null,
      expected_salary_max: profile?.expectedSalary?.max ?? null,
      resume_text: primaryResume?.extractedText || profile?.professionalSummary || '',
    },
    jobs: activeJobs.map((j) => ({
      job_id: j._id.toString(),
      title: j.title,
      description: j.description,
      required_skills: j.requiredSkills,
      preferred_skills: j.preferredSkills,
      educational_qualifications: j.educationalQualifications,
      min_experience_years: j.minExperienceYears,
      max_experience_years: j.maxExperienceYears,
      location: j.location,
      work_mode: j.workMode,
      min_salary: j.minSalary ?? null,
      max_salary: j.maxSalary ?? null,
    })),
    weights,
    top_k: 20,
  });

  const recs = ((aiResp.data as Record<string, unknown>)?.recommendations as Array<Record<string, unknown>>) || [];

  for (const r of recs) {
    const bd = r.breakdown as Record<string, number>;
    await JobRecommendation.findOneAndUpdate(
      { candidateId, jobId: r.job_id },
      {
        matchPercentage: r.match_percentage,
        breakdown: {
          skillScore: bd.skill_score,
          semanticScore: bd.semantic_score,
          experienceScore: bd.experience_score,
          qualificationScore: bd.qualification_score,
          preferenceScore: bd.preference_score,
        },
        matchingSkills: r.matching_skills,
        missingSkills: r.missing_skills,
        experienceRelevance: r.experience_relevance,
        explanation: r.explanation,
        skillDevelopmentSuggestions: r.skill_development_suggestions,
        missingInfoNotes: r.missing_info_notes,
        calculatedAt: new Date(),
        status: 'active',
      },
      { upsert: true, new: true }
    );
  }

  const fresh = await JobRecommendation.find({ candidateId, status: 'active' })
    .populate({
      path: 'jobId',
      populate: [
        { path: 'companyId', select: 'name slug logoUrl headquarters industry' },
        { path: 'categoryId', select: 'name slug' },
      ],
    })
    .sort({ matchPercentage: -1 })
    .limit(20);

  return sendSuccess(res, fresh, 'AI job recommendations calculated');
});

export const screenCandidatesForJob = asyncHandler(async (req: Request, res: Response) => {
  const { jobId } = req.params;
  const companyId = req.user!.companyId;
  const job = await Job.findOne({ _id: jobId, companyId });
  if (!job) throw new AppError('Job vacancy not found', 404, 'NOT_FOUND');

  const applications = await Application.find({ jobId: job._id })
    .populate('candidateId', 'fullName email')
    .populate('resumeId', 'extractedText parsedData originalName');

  if (applications.length === 0) {
    return sendSuccess(res, [], 'No applications to screen for this vacancy');
  }

  const candidateIds = applications.map((a) => (a.candidateId as unknown as { _id: string })._id);
  const [profiles, assessmentResults] = await Promise.all([
    CandidateProfile.find({ userId: { $in: candidateIds } }),
    AssessmentResult.find({ candidateId: { $in: candidateIds }, isPublished: true }),
  ]);

  const profileMap = new Map(profiles.map((p) => [p.userId.toString(), p]));
  const resultMap = new Map(assessmentResults.map((r) => [r.candidateId.toString(), r.percentage]));

  const aiPayload = {
    job: {
      job_id: job._id.toString(),
      title: job.title,
      description: job.description,
      required_skills: job.requiredSkills,
      preferred_skills: job.preferredSkills,
      educational_qualifications: job.educationalQualifications,
      min_experience_years: job.minExperienceYears,
      max_experience_years: job.maxExperienceYears,
    },
    candidates: applications.map((app) => {
      const candUser = app.candidateId as unknown as { _id: string; fullName: string };
      const prof = profileMap.get(candUser._id.toString());
      const resDoc = app.resumeId as unknown as { extractedText?: string } | null;
      return {
        candidate_id: candUser._id.toString(),
        technical_skills: prof?.technicalSkills || [],
        soft_skills: prof?.softSkills || [],
        experience_years: app.relevantExperienceYears ?? prof?.totalExperienceYears ?? null,
        education_levels: (prof?.education || []).map((e) => `${e.degree} ${e.fieldOfStudy || ''}`),
        resume_text: resDoc?.extractedText || prof?.professionalSummary || '',
        assessment_score: resultMap.get(candUser._id.toString()) ?? null,
      };
    }),
  };

  const aiResp = await aiClient.rankCandidates(aiPayload);
  const ranked =
    ((aiResp.data as Record<string, unknown>)?.ranked_candidates as Array<Record<string, unknown>>) || [];

  const appByCand = new Map(
    applications.map((a) => [(a.candidateId as unknown as { _id: string })._id.toString(), a])
  );

  for (const item of ranked) {
    const app = appByCand.get(item.candidate_id as string);
    if (!app) continue;
    const bd = item.breakdown as Record<string, number>;
    await CandidateScreening.findOneAndUpdate(
      { applicationId: app._id },
      {
        jobId: job._id,
        companyId,
        candidateId: item.candidate_id,
        matchPercentage: item.match_percentage,
        breakdown: {
          skillOverlapScore: bd.skill_score,
          semanticSimilarityScore: bd.semantic_score,
          experienceRelevanceScore: bd.experience_score,
          qualificationScore: bd.qualification_score,
          assessmentScore: bd.assessment_score,
        },
        matchingSkills: item.matching_skills,
        missingSkills: item.missing_skills,
        relevantExperienceSummary: item.experience_relevance,
        explanation: item.explanation,
      },
      { upsert: true, new: true }
    );
    app.aiMatchScore = item.match_percentage as number;
    await app.save();
  }

  const screenings = await CandidateScreening.find({ jobId: job._id })
    .populate('candidateId', 'fullName email')
    .populate('applicationId', 'status pipelineStage submittedAt')
    .sort({ matchPercentage: -1 });

  return sendSuccess(res, screenings, 'AI candidate screening completed');
});

export const overrideScreeningDecision = asyncHandler(async (req: Request, res: Response) => {
  const { screeningId } = req.params;
  const { decision, reason } = req.body as {
    decision: 'shortlist' | 'hold' | 'reject_review';
    reason: string;
  };

  const screening = await CandidateScreening.findOne({
    _id: screeningId,
    companyId: req.user!.companyId,
  });
  if (!screening) throw new AppError('Screening record not found', 404, 'NOT_FOUND');

  screening.recruiterOverride = {
    overriddenBy: req.user!.id as unknown as import('mongoose').Types.ObjectId,
    overriddenAt: new Date(),
    decision,
    reason,
  };
  await screening.save();

  await logAudit({
    req,
    action: 'AI_SCREENING_OVERRIDE',
    resourceType: 'CandidateScreening',
    resourceId: screening._id.toString(),
    details: { decision, reason },
  });

  return sendSuccess(res, screening, 'Recruiter override recorded');
});
