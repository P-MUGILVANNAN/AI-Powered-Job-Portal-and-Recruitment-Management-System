import { Request, Response } from 'express';
import {
  CareerAssistantConversation,
  CandidateProfile,
  Application,
  ResumeAnalysis,
} from '../models';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { aiClient } from '../services/aiClient';

export const getConversation = asyncHandler(async (req: Request, res: Response) => {
  let conv = await CareerAssistantConversation.findOne({ candidateId: req.user!.id });
  if (!conv) {
    conv = await CareerAssistantConversation.create({
      candidateId: req.user!.id,
      messages: [
        {
          role: 'assistant',
          content:
            "Hi! I'm your TalentSphere AI Career Assistant. Ask me about improving your resume, preparing for interviews, closing skill gaps, or tracking your applications.",
          timestamp: new Date(),
          suggestedActions: [
            { label: 'View Recommended Jobs', route: '/candidate/recommended-jobs' },
            { label: 'AI Resume Analysis', route: '/candidate/resume-analysis' },
          ],
        },
      ],
    });
  }
  return sendSuccess(res, conv, 'Career assistant conversation retrieved');
});

export const sendCareerMessage = asyncHandler(async (req: Request, res: Response) => {
  const { message } = req.body as { message: string };
  const candidateId = req.user!.id;

  let conv = await CareerAssistantConversation.findOne({ candidateId });
  if (!conv) {
    conv = await CareerAssistantConversation.create({ candidateId, messages: [] });
  }

  conv.messages.push({ role: 'user', content: message, timestamp: new Date() });

  const [profile, appsCount, latestAnalysis] = await Promise.all([
    CandidateProfile.findOne({ userId: candidateId }),
    Application.countDocuments({ candidateId }),
    ResumeAnalysis.findOne({ candidateId, status: 'active' }).sort({ createdAt: -1 }),
  ]);

  let replyText =
    'I can help you explore recommended jobs, analyze your resume, prepare for interviews, or build a skill-gap roadmap.';
  let suggestedActions: Array<{ label: string; route: string }> = [
    { label: 'Recommended Jobs', route: '/candidate/recommended-jobs' },
  ];

  try {
    const aiResp = await aiClient.careerRecommend({
      query: message,
      candidate_skills: profile?.technicalSkills || [],
      experience_years: profile?.totalExperienceYears || 0,
      preferred_roles: profile?.preferredJobRoles || [],
      recent_applications_count: appsCount,
      resume_score: latestAnalysis?.overallScore ?? null,
    });
    const d = aiResp.data as Record<string, unknown>;
    replyText = (d.reply as string) || replyText;
    suggestedActions = (d.suggested_actions as Array<{ label: string; route: string }>) || suggestedActions;
  } catch {
    // Functional local retrieval-based fallback when AI microservice is unreachable
    const q = message.toLowerCase();
    if (q.includes('resume')) {
      replyText =
        'Upload a PDF/DOCX resume in My Resumes and run AI Resume Analysis for section-by-section scoring and formatting feedback.';
      suggestedActions = [{ label: 'AI Resume Analysis', route: '/candidate/resume-analysis' }];
    } else if (q.includes('application') || q.includes('status')) {
      replyText = `You have ${appsCount} application(s) on record. Visit My Applications to inspect your live timeline.`;
      suggestedActions = [{ label: 'My Applications', route: '/candidate/applications' }];
    }
  }

  conv.messages.push({
    role: 'assistant',
    content: replyText,
    timestamp: new Date(),
    suggestedActions,
  });
  conv.status = 'active';
  await conv.save();

  return sendSuccess(res, conv, 'Career assistant replied');
});

export const clearConversation = asyncHandler(async (req: Request, res: Response) => {
  const conv = await CareerAssistantConversation.findOneAndUpdate(
    { candidateId: req.user!.id },
    { messages: [], status: 'cleared' },
    { new: true }
  );
  return sendSuccess(res, conv, 'Conversation cleared');
});
