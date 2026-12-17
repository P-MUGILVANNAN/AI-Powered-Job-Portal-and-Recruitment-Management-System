import { Request, Response } from 'express';
import {
  Assessment,
  Question,
  AssessmentAttempt,
  AssessmentResult,
} from '../models';
import { AppError } from '../utils/AppError';
import { sendSuccess, buildPagination } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const createQuestion = asyncHandler(async (req: Request, res: Response) => {
  const question = await Question.create({
    ...req.body,
    companyId: req.user!.companyId || undefined,
    createdBy: req.user!.id,
  });
  return sendSuccess(res, question, 'Question created', 201);
});

export const getQuestions = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));
  const { category, difficulty, questionType } = req.query as Record<string, string | undefined>;

  const query: Record<string, unknown> = { status: 'active' };
  if (req.user!.role === 'employer' && req.user!.companyId) {
    query.$or = [{ companyId: req.user!.companyId }, { companyId: null }, { companyId: { $exists: false } }];
  }
  if (category) query.category = category;
  if (difficulty) query.difficulty = difficulty;
  if (questionType) query.questionType = questionType;

  const [questions, total] = await Promise.all([
    Question.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Question.countDocuments(query),
  ]);

  return sendSuccess(res, questions, 'Questions retrieved', 200, buildPagination(page, limit, total));
});

export const createAssessment = asyncHandler(async (req: Request, res: Response) => {
  const assessment = await Assessment.create({
    ...req.body,
    companyId: req.user!.companyId || undefined,
    createdBy: req.user!.id,
  });
  return sendSuccess(res, assessment, 'Assessment created', 201);
});

export const getAssessments = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '10', 10)));

  const query: Record<string, unknown> = { status: { $ne: 'archived' } };
  if (req.user!.role === 'job_seeker') {
    query.isPublished = true;
    query.status = 'active';
  } else if (req.user!.role === 'employer' && req.user!.companyId) {
    query.$or = [{ companyId: req.user!.companyId }, { companyId: null }, { companyId: { $exists: false } }];
  }

  const [assessments, total] = await Promise.all([
    Assessment.find(query)
      .populate('companyId', 'name')
      .populate('jobId', 'title')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Assessment.countDocuments(query),
  ]);

  return sendSuccess(res, assessments, 'Assessments retrieved', 200, buildPagination(page, limit, total));
});

export const startAssessmentAttempt = asyncHandler(async (req: Request, res: Response) => {
  const assessment = await Assessment.findById(req.params.id).populate('questionIds');
  if (!assessment || assessment.status !== 'active') {
    throw new AppError('Assessment not found or inactive', 404, 'NOT_FOUND');
  }
  if (!assessment.questionIds || assessment.questionIds.length === 0) {
    throw new AppError('This assessment has no questions configured', 400, 'NO_QUESTIONS');
  }

  let questions = assessment.questionIds as unknown as Array<Record<string, unknown>>;
  if (assessment.randomizeQuestions) {
    questions = [...questions].sort(() => Math.random() - 0.5);
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + assessment.durationMinutes * 60 * 1000);

  const attempt = await AssessmentAttempt.create({
    assessmentId: assessment._id,
    candidateId: req.user!.id,
    applicationId: req.body.applicationId || undefined,
    questionOrder: questions.map((q) => q._id),
    startedAt: now,
    expiresAt,
    status: 'in_progress',
  });

  // Never expose correctAnswers to candidate during attempt
  const sanitizedQuestions = questions.map((q) => ({
    _id: q._id,
    category: q.category,
    questionType: q.questionType,
    difficulty: q.difficulty,
    prompt: q.prompt,
    options: q.options,
    marks: q.marks,
  }));

  return sendSuccess(
    res,
    {
      attemptId: attempt._id,
      assessmentTitle: assessment.title,
      durationMinutes: assessment.durationMinutes,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      questions: sanitizedQuestions,
    },
    'Assessment attempt started',
    201
  );
});

export const submitAssessmentAttempt = asyncHandler(async (req: Request, res: Response) => {
  const { attemptId } = req.params;
  const { answers = [], autoSubmitted = false } = req.body as {
    answers: Array<{ questionId: string; selectedOptions?: string[]; descriptiveAnswer?: string }>;
    autoSubmitted?: boolean;
  };

  const attempt = await AssessmentAttempt.findOne({
    _id: attemptId,
    candidateId: req.user!.id,
  });
  if (!attempt) throw new AppError('Assessment attempt not found', 404, 'NOT_FOUND');
  if (attempt.status !== 'in_progress') {
    throw new AppError('This assessment attempt has already been submitted', 400, 'ALREADY_SUBMITTED');
  }

  const assessment = await Assessment.findById(attempt.assessmentId);
  if (!assessment) throw new AppError('Assessment not found', 404, 'NOT_FOUND');

  const isExpired = new Date() > new Date(attempt.expiresAt.getTime() + 15000); // 15s grace
  const questions = await Question.find({ _id: { $in: attempt.questionOrder } });
  const qMap = new Map(questions.map((q) => [q._id.toString(), q]));

  let totalMarks = 0;
  let obtainedMarks = 0;
  let hasDescriptive = false;
  const categoryStats = new Map<string, { total: number; obtained: number }>();

  const answerMap = new Map(answers.map((a) => [a.questionId, a]));
  const evaluatedAnswers = attempt.questionOrder.map((qId) => {
    const q = qMap.get(qId.toString());
    if (!q) {
      return { questionId: qId, selectedOptions: [], isEvaluated: true, awardedMarks: 0 };
    }
    totalMarks += q.marks;
    const cat = categoryStats.get(q.category) || { total: 0, obtained: 0 };
    cat.total += q.marks;

    const given = answerMap.get(qId.toString());
    const selected = given?.selectedOptions || [];
    let awarded = 0;
    let evaluated = true;

    if (q.questionType === 'descriptive') {
      hasDescriptive = true;
      evaluated = false;
    } else {
      const correctSet = new Set(q.correctAnswers);
      const selectedSet = new Set(selected);
      if (
        correctSet.size > 0 &&
        correctSet.size === selectedSet.size &&
        [...correctSet].every((c) => selectedSet.has(c))
      ) {
        awarded = q.marks;
      }
      obtainedMarks += awarded;
      cat.obtained += awarded;
    }

    categoryStats.set(q.category, cat);

    return {
      questionId: q._id,
      selectedOptions: selected,
      descriptiveAnswer: given?.descriptiveAnswer,
      awardedMarks: awarded,
      isEvaluated: evaluated,
    };
  });

  attempt.answers = evaluatedAnswers as typeof attempt.answers;
  attempt.submittedAt = new Date();
  attempt.autoSubmitted = Boolean(autoSubmitted || isExpired);
  attempt.status = hasDescriptive ? 'submitted' : 'evaluated';
  await attempt.save();

  const percentage = totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 1000) / 10 : 0;
  const result = await AssessmentResult.create({
    attemptId: attempt._id,
    assessmentId: assessment._id,
    candidateId: req.user!.id,
    applicationId: attempt.applicationId,
    totalMarks,
    obtainedMarks,
    percentage,
    passed: percentage >= assessment.passingPercentage,
    categoryBreakdown: Array.from(categoryStats.entries()).map(([category, st]) => ({
      category,
      totalMarks: st.total,
      obtainedMarks: st.obtained,
      percentage: st.total > 0 ? Math.round((st.obtained / st.total) * 1000) / 10 : 0,
    })),
    status: hasDescriptive ? 'pending_review' : 'completed',
  });

  return sendSuccess(res, result, 'Assessment submitted and evaluated');
});

export const getMyAssessmentResults = asyncHandler(async (req: Request, res: Response) => {
  const results = await AssessmentResult.find({ candidateId: req.user!.id, isPublished: true })
    .populate('assessmentId', 'title category durationMinutes passingPercentage')
    .sort({ createdAt: -1 });
  return sendSuccess(res, results, 'Assessment results retrieved');
});

export const getEmployerAssessmentResults = asyncHandler(async (req: Request, res: Response) => {
  const assessments = await Assessment.find({ companyId: req.user!.companyId }).select('_id');
  const assessmentIds = assessments.map((a) => a._id);
  const results = await AssessmentResult.find({ assessmentId: { $in: assessmentIds } })
    .populate('candidateId', 'fullName email')
    .populate('assessmentId', 'title category')
    .sort({ createdAt: -1 });
  return sendSuccess(res, results, 'Employer assessment results retrieved');
});

export const evaluateDescriptiveAttempt = asyncHandler(async (req: Request, res: Response) => {
  const { attemptId } = req.params;
  const { scores } = req.body as {
    scores: Array<{ questionId: string; awardedMarks: number }>;
  };

  const attempt = await AssessmentAttempt.findById(attemptId);
  if (!attempt) throw new AppError('Assessment attempt not found', 404, 'NOT_FOUND');

  const assessment = await Assessment.findById(attempt.assessmentId);
  if (!assessment) throw new AppError('Assessment not found', 404, 'NOT_FOUND');

  if (
    req.user!.role === 'employer' &&
    assessment.companyId &&
    assessment.companyId.toString() !== req.user!.companyId
  ) {
    throw new AppError('Unauthorized to grade this assessment', 403, 'FORBIDDEN');
  }

  const scoreMap = new Map((scores || []).map((s) => [s.questionId, s.awardedMarks]));
  for (const ans of attempt.answers) {
    const qId = ans.questionId.toString();
    if (scoreMap.has(qId)) {
      ans.awardedMarks = Math.max(0, Number(scoreMap.get(qId)));
      ans.isEvaluated = true;
    }
  }
  attempt.status = 'evaluated';
  await attempt.save();

  const obtainedMarks = attempt.answers.reduce((sum, a) => sum + (a.awardedMarks || 0), 0);
  const result = await AssessmentResult.findOne({ attemptId: attempt._id });
  if (result) {
    result.obtainedMarks = obtainedMarks;
    result.percentage =
      result.totalMarks > 0 ? Math.round((obtainedMarks / result.totalMarks) * 1000) / 10 : 0;
    result.passed = result.percentage >= assessment.passingPercentage;
    result.status = 'completed';
    result.evaluatedBy = req.user!.id as unknown as import('mongoose').Types.ObjectId;
    result.evaluatedAt = new Date();
    await result.save();
  }

  return sendSuccess(res, result, 'Descriptive answers evaluated and result updated');
});
