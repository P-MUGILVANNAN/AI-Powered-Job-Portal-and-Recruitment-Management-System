import { Request, Response } from 'express';
import { CandidateProfile, Job, SkillGapAnalysis } from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { aiClient } from '../services/aiClient';

export const runSkillGapAnalysis = asyncHandler(async (req: Request, res: Response) => {
  const { jobId, targetRole, requiredSkills } = req.body as {
    jobId?: string;
    targetRole?: string;
    requiredSkills?: string[];
  };

  const profile = await CandidateProfile.findOne({ userId: req.user!.id });
  let roleTitle = targetRole || 'Software Engineer';
  let reqSkills = requiredSkills || [];
  let prefSkills: string[] = [];

  if (jobId) {
    const job = await Job.findById(jobId);
    if (!job) throw new AppError('Job not found', 404, 'NOT_FOUND');
    roleTitle = job.title;
    reqSkills = job.requiredSkills;
    prefSkills = job.preferredSkills;
  }

  const aiResp = await aiClient.analyzeSkillGap({
    candidate_skills: profile?.technicalSkills || [],
    candidate_soft_skills: profile?.softSkills || [],
    target_role: roleTitle,
    required_skills: reqSkills,
    preferred_skills: prefSkills,
  });

  const d = aiResp.data as Record<string, unknown>;
  const roadmap = ((d.roadmap as Array<Record<string, unknown>>) || []).map((item) => ({
    priority: item.priority,
    skill: item.skill,
    reason: item.reason,
    practiceTopics: item.practice_topics,
    projectIdeas: item.project_ideas,
    learningResources: item.learning_resources,
  }));

  const analysis = await SkillGapAnalysis.create({
    candidateId: req.user!.id,
    jobId: jobId || undefined,
    targetRole: d.target_role || roleTitle,
    existingSkills: d.existing_skills,
    missingTechnicalSkills: d.missing_technical_skills,
    missingSoftSkills: d.missing_soft_skills,
    requiredCertifications: d.required_certifications,
    areasForImprovement: d.areas_for_improvement,
    roadmap,
    interviewPrepTopics: d.interview_prep_topics,
  });

  return sendSuccess(res, analysis, 'Skill gap analysis completed', 201);
});

export const getSkillGapHistory = asyncHandler(async (req: Request, res: Response) => {
  const analyses = await SkillGapAnalysis.find({ candidateId: req.user!.id, status: 'active' })
    .populate('jobId', 'title')
    .sort({ createdAt: -1 })
    .limit(15);
  return sendSuccess(res, analyses, 'Skill gap history retrieved');
});
