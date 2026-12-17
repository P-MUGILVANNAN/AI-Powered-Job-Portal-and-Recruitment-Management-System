import { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  Resume,
  ResumeAnalysis,
  CandidateProfile,
  Job,
  JobRecommendation,
  Application,
} from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { aiClient } from '../services/aiClient';

export const uploadAndParseResume = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    throw new AppError('Please upload a PDF or DOCX resume file', 400, 'FILE_REQUIRED');
  }

  const candidateId = req.user!.id;
  const existingCount = await Resume.countDocuments({ candidateId, status: 'active' });

  const resume = await Resume.create({
    candidateId,
    fileName: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    fileSize: req.file.size,
    storagePath: req.file.path,
    isPrimary: existingCount === 0,
    isParsed: false,
  });

  if (existingCount === 0) {
    await CandidateProfile.findOneAndUpdate({ userId: candidateId }, { activeResumeId: resume._id });
  }

  let aiParseWarning: string | undefined;
  try {
    const aiResp = await aiClient.parseResumeFile(req.file.path, req.file.originalname);
    const parsed = aiResp.data as Record<string, unknown>;
    resume.extractedText = (parsed.extracted_text as string) || '';
    resume.parsedData = {
      contactInfo: parsed.contact_info as Record<string, string>,
      technicalSkills: (parsed.technical_skills as string[]) || [],
      softSkills: (parsed.soft_skills as string[]) || [],
      education: (parsed.education as Array<{ institution?: string; degree?: string; year?: string }>) || [],
      experience: (parsed.experience as Array<{ company?: string; title?: string; duration?: string; summary?: string }>) || [],
      certifications: (parsed.certifications as string[]) || [],
      projects: (parsed.projects as Array<{ title?: string; description?: string }>) || [],
      keywords: (parsed.keywords as string[]) || [],
      totalExperienceYears: (parsed.total_experience_years as number) || 0,
    };
    resume.isParsed = true;
    await resume.save();
  } catch (error) {
    aiParseWarning =
      error instanceof Error
        ? error.message
        : 'AI microservice unavailable for automatic parsing. Resume saved successfully.';
  }

  return sendSuccess(
    res,
    { resume, aiParseWarning },
    aiParseWarning
      ? 'Resume uploaded, but AI parsing could not complete'
      : 'Resume uploaded and parsed successfully',
    201
  );
});

export const confirmSyncResumeToProfile = asyncHandler(async (req: Request, res: Response) => {
  const resume = await Resume.findOne({ _id: req.params.id, candidateId: req.user!.id, status: 'active' });
  if (!resume) throw new AppError('Resume not found', 404, 'NOT_FOUND');
  if (!resume.parsedData) throw new AppError('Resume has not been parsed yet', 400, 'NOT_PARSED');

  const profile = await CandidateProfile.findOne({ userId: req.user!.id });
  if (!profile) throw new AppError('Candidate profile not found', 404, 'NOT_FOUND');

  const { selectedFields } = req.body as { selectedFields?: string[] };
  const pd = resume.parsedData;
  const shouldSync = (field: string) => !selectedFields || selectedFields.includes(field);

  if (shouldSync('technicalSkills') && pd.technicalSkills?.length) {
    const merged = Array.from(new Set([...(profile.technicalSkills || []), ...pd.technicalSkills]));
    profile.technicalSkills = merged;
  }
  if (shouldSync('softSkills') && pd.softSkills?.length) {
    const merged = Array.from(new Set([...(profile.softSkills || []), ...pd.softSkills]));
    profile.softSkills = merged;
  }
  if (shouldSync('contactInfo') && pd.contactInfo) {
    if (!profile.mobileNumber && pd.contactInfo.phone) profile.mobileNumber = pd.contactInfo.phone;
    if (!profile.currentLocation && pd.contactInfo.location) profile.currentLocation = pd.contactInfo.location;
    if (!profile.linkedinUrl && pd.contactInfo.linkedin) profile.linkedinUrl = pd.contactInfo.linkedin;
    if (!profile.githubUrl && pd.contactInfo.github) profile.githubUrl = pd.contactInfo.github;
  }
  if (shouldSync('totalExperienceYears') && pd.totalExperienceYears) {
    profile.totalExperienceYears = Math.max(profile.totalExperienceYears || 0, pd.totalExperienceYears);
  }

  profile.activeResumeId = resume._id;
  await profile.save();

  resume.profileSynced = true;
  await resume.save();

  await JobRecommendation.updateMany({ candidateId: req.user!.id }, { status: 'stale' });

  return sendSuccess(res, profile, 'Profile updated from confirmed resume data');
});

export const getMyResumes = asyncHandler(async (req: Request, res: Response) => {
  const resumes = await Resume.find({ candidateId: req.user!.id, status: 'active' }).sort({
    isPrimary: -1,
    createdAt: -1,
  });
  return sendSuccess(res, resumes, 'Resumes retrieved');
});

export const setPrimaryResume = asyncHandler(async (req: Request, res: Response) => {
  const resume = await Resume.findOne({ _id: req.params.id, candidateId: req.user!.id, status: 'active' });
  if (!resume) throw new AppError('Resume not found', 404, 'NOT_FOUND');

  await Resume.updateMany({ candidateId: req.user!.id }, { isPrimary: false });
  resume.isPrimary = true;
  await resume.save();

  await CandidateProfile.findOneAndUpdate({ userId: req.user!.id }, { activeResumeId: resume._id });
  return sendSuccess(res, resume, 'Primary resume updated');
});

export const downloadResume = asyncHandler(async (req: Request, res: Response) => {
  const resume = await Resume.findById(req.params.id);
  if (!resume || resume.status === 'deleted') {
    throw new AppError('Resume not found', 404, 'NOT_FOUND');
  }

  // Authorization: owner, super_admin, or an employer to whom the candidate applied
  const isOwner = resume.candidateId.toString() === req.user!.id;
  if (!isOwner && req.user!.role === 'job_seeker') {
    throw new AppError('Unauthorized to access this resume', 403, 'FORBIDDEN');
  }
  if (!isOwner && req.user!.role === 'employer') {
    const hasApplied = await Application.exists({
      candidateId: resume.candidateId,
      companyId: req.user!.companyId,
    });
    if (!hasApplied) {
      throw new AppError('Unauthorized: candidate has not applied to your organization', 403, 'FORBIDDEN');
    }
  }

  const absPath = path.resolve(resume.storagePath);
  if (!fs.existsSync(absPath)) {
    throw new AppError('Resume file is no longer on disk', 404, 'FILE_MISSING');
  }

  return res.download(absPath, resume.originalName);
});

export const deleteResume = asyncHandler(async (req: Request, res: Response) => {
  const resume = await Resume.findOne({ _id: req.params.id, candidateId: req.user!.id, status: 'active' });
  if (!resume) throw new AppError('Resume not found', 404, 'NOT_FOUND');

  resume.status = 'deleted';
  await resume.save();

  // Preserve file on disk if referenced by any historical submitted application
  const usedInApps = await Application.exists({ resumeId: resume._id });
  if (!usedInApps && fs.existsSync(resume.storagePath)) {
    fs.unlinkSync(resume.storagePath);
  }

  return sendSuccess(res, null, 'Resume deleted successfully');
});

export const runResumeAnalysis = asyncHandler(async (req: Request, res: Response) => {
  const { resumeId, mode = 'general', jobId } = req.body as {
    resumeId: string;
    mode?: 'general' | 'job_specific';
    jobId?: string;
  };

  const resume = await Resume.findOne({ _id: resumeId, candidateId: req.user!.id, status: 'active' });
  if (!resume) throw new AppError('Resume not found', 404, 'NOT_FOUND');
  if (!resume.extractedText || resume.extractedText.trim().length < 20) {
    throw new AppError('Resume text is not available for analysis. Please re-upload a readable PDF/DOCX.', 400, 'NO_TEXT');
  }

  let jobTitle: string | undefined;
  let jobDescription: string | undefined;
  let requiredSkills: string[] = [];

  if (mode === 'job_specific') {
    if (!jobId) throw new AppError('Job selection is required for job-specific analysis', 400, 'JOB_REQUIRED');
    const job = await Job.findById(jobId);
    if (!job) throw new AppError('Selected job not found', 404, 'NOT_FOUND');
    jobTitle = job.title;
    jobDescription = job.description;
    requiredSkills = job.requiredSkills;
  }

  const aiResp = await aiClient.analyzeResume({
    resume_text: resume.extractedText,
    mode,
    job_title: jobTitle,
    job_description: jobDescription,
    required_skills: requiredSkills,
  });

  const d = aiResp.data as Record<string, unknown>;
  const analysis = await ResumeAnalysis.create({
    candidateId: req.user!.id,
    resumeId: resume._id,
    jobId: jobId || undefined,
    mode,
    overallScore: d.overall_score,
    atsCompatibilityEstimate: d.ats_compatibility_estimate,
    skillsScore: d.skills_score,
    structureScore: d.structure_score,
    experiencePresentationScore: d.experience_presentation_score,
    keywordRelevanceScore: d.keyword_relevance_score,
    identifiedTechnicalSkills: d.identified_technical_skills,
    identifiedSoftSkills: d.identified_soft_skills,
    strengths: d.strengths,
    missingInformation: d.missing_information,
    formattingRecommendations: d.formatting_recommendations,
    relevantJobRoles: d.relevant_job_roles,
    improvementSuggestions: d.improvement_suggestions,
    scoringMethodology: d.scoring_methodology,
    disclaimer: d.disclaimer,
  });

  return sendSuccess(res, analysis, 'AI resume analysis completed', 201);
});

export const getResumeAnalyses = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));

  const query = { candidateId: req.user!.id, status: 'active' };
  const [reports, total] = await Promise.all([
    ResumeAnalysis.find(query)
      .populate('resumeId', 'originalName')
      .populate('jobId', 'title')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ResumeAnalysis.countDocuments(query),
  ]);

  return sendSuccess(res, reports, 'Resume analysis reports retrieved', 200, buildPagination(page, limit, total));
});

export const deleteResumeAnalysis = asyncHandler(async (req: Request, res: Response) => {
  const report = await ResumeAnalysis.findOneAndUpdate(
    { _id: req.params.id, candidateId: req.user!.id },
    { status: 'deleted' },
    { new: true }
  );
  if (!report) throw new AppError('Analysis report not found', 404, 'NOT_FOUND');
  return sendSuccess(res, null, 'Analysis report deleted');
});
