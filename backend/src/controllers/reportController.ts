import { Request, Response } from 'express';
import ExcelJS from 'exceljs';
import mongoose from 'mongoose';
import {
  Job,
  Application,
  Interview,
  OfferLetter,
  User,
  Company,
  ResumeAnalysis,
  AssessmentAttempt,
  AssessmentResult,
} from '../models';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getEmployerAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const companyId = new mongoose.Types.ObjectId(req.user!.companyId);
  const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
  const dateFilter: Record<string, unknown> = {};
  if (startDate || endDate) {
    dateFilter.createdAt = {
      ...(startDate ? { $gte: new Date(startDate) } : {}),
      ...(endDate ? { $lte: new Date(new Date(endDate).setHours(23, 59, 59, 999)) } : {}),
    };
  }
  const now = new Date();

  const companyJobs = await Job.find({ companyId }).select('_id');
  const jobIds = companyJobs.map((j) => j._id);

  const [
    totalJobs,
    activeJobs,
    pendingApprovalJobs,
    closedJobs,
    totalApplicants,
    newApplications,
    shortlistedCount,
    assignedAssessments,
    completedAssessments,
    scheduledInterviews,
    offersReleased,
    offersAccepted,
    hiredCount,
    pipelineFunnel,
    appStatusDist,
    monthlyApps,
    monthlyHires,
    topSkills,
    vacancyApplicants,
    recentJobs,
    recentApplications,
    upcomingInterviewsList,
    recentHires,
    hiredAppsForTime,
  ] = await Promise.all([
    Job.countDocuments({ companyId, ...dateFilter }),
    Job.countDocuments({ companyId, status: 'published', applicationDeadline: { $gte: now }, ...dateFilter }),
    Job.countDocuments({ companyId, status: 'pending_approval', ...dateFilter }),
    Job.countDocuments({ companyId, status: { $in: ['closed', 'expired'] }, ...dateFilter }),
    Application.countDocuments({ companyId, ...dateFilter }),
    Application.countDocuments({ companyId, status: 'submitted', ...dateFilter }),
    Application.countDocuments({ companyId, pipelineStage: 'shortlisted', ...dateFilter }),
    AssessmentAttempt.countDocuments({ applicationId: { $in: await Application.find({ companyId }).distinct('_id') } }),
    AssessmentResult.countDocuments({ applicationId: { $in: await Application.find({ companyId }).distinct('_id') }, status: 'completed' }),
    Interview.countDocuments({ companyId, status: { $in: ['scheduled', 'confirmed', 'rescheduled'] }, startDateTime: { $gte: now } }),
    OfferLetter.countDocuments({ companyId, status: { $in: ['sent', 'accepted', 'joined'] }, ...dateFilter }),
    OfferLetter.countDocuments({ companyId, status: { $in: ['accepted', 'joined'] }, ...dateFilter }),
    Application.countDocuments({ companyId, status: 'hired', ...dateFilter }),
    Application.aggregate([
      { $match: { companyId, ...dateFilter } },
      { $group: { _id: '$pipelineStage', count: { $sum: 1 } } },
    ]),
    Application.aggregate([
      { $match: { companyId, ...dateFilter } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.aggregate([
      { $match: { companyId, ...dateFilter } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
    Application.aggregate([
      { $match: { companyId, status: 'hired', ...dateFilter } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$updatedAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]),
    Job.aggregate([
      { $match: { companyId, ...dateFilter } },
      { $unwind: '$requiredSkills' },
      { $group: { _id: '$requiredSkills', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    Job.find({ companyId })
      .select('title status applicationsCount viewsCount createdAt')
      .sort({ applicationsCount: -1 })
      .limit(8),
    Job.find({ companyId }).select('title status createdAt').sort({ createdAt: -1 }).limit(5),
    Application.find({ companyId }).populate('candidateId', 'fullName').populate('jobId', 'title').sort({ createdAt: -1 }).limit(5),
    Interview.find({ companyId, status: { $in: ['scheduled', 'confirmed', 'rescheduled'] }, startDateTime: { $gte: now } })
      .populate('candidateId', 'fullName')
      .populate('jobId', 'title')
      .sort({ startDateTime: 1 })
      .limit(5),
    Application.find({ companyId, status: 'hired' }).populate('candidateId', 'fullName').populate('jobId', 'title').sort({ updatedAt: -1 }).limit(5),
    Application.find({ companyId, status: 'hired' }).select('submittedAt updatedAt').limit(50),
  ]);

  const conversionRate =
    totalApplicants > 0 ? Math.round((hiredCount / totalApplicants) * 1000) / 10 : 0;
  const offerAcceptanceRate =
    offersReleased > 0 ? Math.round((offersAccepted / offersReleased) * 1000) / 10 : 0;
  const avgTimeToHireDays =
    hiredAppsForTime.length > 0
      ? Math.round(
          (hiredAppsForTime.reduce(
            (sum, a) => sum + Math.max(1, (new Date(a.updatedAt).getTime() - new Date(a.submittedAt || a.createdAt).getTime()) / 86400000),
            0
          ) /
            hiredAppsForTime.length) *
            10
        ) / 10
      : 0;

  return sendSuccess(
    res,
    {
      kpis: {
        totalJobs,
        activeJobs,
        pendingApprovalJobs,
        closedJobs,
        totalApplicants,
        newApplications,
        shortlistedCount,
        assignedAssessments,
        completedAssessments,
        scheduledInterviews,
        offersReleased,
        offersAccepted,
        hiredCount,
        conversionRate,
        offerAcceptanceRate,
        avgTimeToHireDays,
        totalVacancyDocs: jobIds.length,
      },
      pipelineFunnel: pipelineFunnel.map((p) => ({ stage: p._id, count: p.count })),
      appStatusDist: appStatusDist.map((s) => ({ status: s._id, count: s.count })),
      monthlyApps: monthlyApps.map((m) => ({ month: m._id, count: m.count })),
      monthlyHires: monthlyHires.map((m) => ({ month: m._id, count: m.count })),
      topSkills: topSkills.map((s) => ({ skill: s._id, count: s.count })),
      vacancyApplicants,
      recentActivity: {
        recentJobs,
        recentApplications,
        upcomingInterviewsList,
        recentHires,
      },
    },
    'Employer analytics retrieved'
  );
});

export const getSystemReports = asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
  const dateFilter: Record<string, unknown> = {};
  if (startDate || endDate) {
    dateFilter.createdAt = {
      ...(startDate ? { $gte: new Date(startDate) } : {}),
      ...(endDate ? { $lte: new Date(endDate) } : {}),
    };
  }

  const [
    usersByRole,
    companiesByStatus,
    jobsByStatus,
    applicationsByStatus,
    avgResumeScore,
    avgAssessmentPct,
    offersByStatus,
  ] = await Promise.all([
    User.aggregate([{ $match: dateFilter }, { $group: { _id: '$role', count: { $sum: 1 } } }]),
    Company.aggregate([{ $match: dateFilter }, { $group: { _id: '$verificationStatus', count: { $sum: 1 } } }]),
    Job.aggregate([{ $match: dateFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Application.aggregate([{ $match: dateFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    ResumeAnalysis.aggregate([
      { $match: { status: 'active', ...dateFilter } },
      { $group: { _id: null, avgScore: { $avg: '$overallScore' }, count: { $sum: 1 } } },
    ]),
    AssessmentResult.aggregate([
      { $match: dateFilter },
      { $group: { _id: null, avgPct: { $avg: '$percentage' }, count: { $sum: 1 } } },
    ]),
    OfferLetter.aggregate([{ $match: dateFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  return sendSuccess(
    res,
    {
      usersByRole,
      companiesByStatus,
      jobsByStatus,
      applicationsByStatus,
      resumeAnalysisSummary: avgResumeScore[0] || { avgScore: 0, count: 0 },
      assessmentSummary: avgAssessmentPct[0] || { avgPct: 0, count: 0 },
      offersByStatus,
    },
    'System analytics reports retrieved'
  );
});

export const exportApplicationsReport = asyncHandler(async (req: Request, res: Response) => {
  const format = (req.query.format as string) || 'csv';
  const query: Record<string, unknown> = {};
  if (req.user!.role === 'employer') {
    query.companyId = req.user!.companyId;
  }

  const applications = await Application.find(query)
    .populate('candidateId', 'fullName email')
    .populate('jobId', 'title')
    .populate('companyId', 'name')
    .sort({ createdAt: -1 })
    .limit(500);

  if (format === 'xlsx') {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Applications Report');
    sheet.columns = [
      { header: 'Candidate Name', key: 'candidateName', width: 25 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Job Title', key: 'jobTitle', width: 28 },
      { header: 'Company', key: 'company', width: 24 },
      { header: 'Status', key: 'status', width: 18 },
      { header: 'Pipeline Stage', key: 'stage', width: 18 },
      { header: 'AI Match %', key: 'aiMatch', width: 12 },
      { header: 'Submitted At', key: 'submittedAt', width: 22 },
    ];

    for (const app of applications) {
      const c = app.candidateId as unknown as { fullName?: string; email?: string };
      const j = app.jobId as unknown as { title?: string };
      const comp = app.companyId as unknown as { name?: string };
      sheet.addRow({
        candidateName: c?.fullName || '',
        email: c?.email || '',
        jobTitle: j?.title || '',
        company: comp?.name || '',
        status: app.status,
        stage: app.pipelineStage,
        aiMatch: app.aiMatchScore ?? '',
        submittedAt: app.submittedAt?.toISOString() || '',
      });
    }

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="applications-report.xlsx"');
    await workbook.xlsx.write(res);
    return res.end();
  }

  // CSV format
  const rows = [
    ['Candidate Name', 'Email', 'Job Title', 'Company', 'Status', 'Pipeline Stage', 'AI Match %', 'Submitted At'].join(','),
  ];
  for (const app of applications) {
    const c = app.candidateId as unknown as { fullName?: string; email?: string };
    const j = app.jobId as unknown as { title?: string };
    const comp = app.companyId as unknown as { name?: string };
    rows.push(
      [
        `"${(c?.fullName || '').replace(/"/g, '""')}"`,
        `"${c?.email || ''}"`,
        `"${(j?.title || '').replace(/"/g, '""')}"`,
        `"${(comp?.name || '').replace(/"/g, '""')}"`,
        app.status,
        app.pipelineStage,
        app.aiMatchScore ?? '',
        app.submittedAt?.toISOString() || '',
      ].join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="applications-report.csv"');
  return res.send(rows.join('\n'));
});
