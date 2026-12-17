import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './authRoutes';
import * as publicCtrl from '../controllers/publicController';
import * as candidateCtrl from '../controllers/candidateController';
import * as resumeCtrl from '../controllers/resumeController';
import * as companyCtrl from '../controllers/companyController';
import * as jobCtrl from '../controllers/jobController';
import * as recCtrl from '../controllers/recommendationController';
import * as appCtrl from '../controllers/applicationController';
import * as assessCtrl from '../controllers/assessmentController';
import * as interviewCtrl from '../controllers/interviewController';
import * as offerCtrl from '../controllers/offerController';
import * as skillGapCtrl from '../controllers/skillGapController';
import * as careerCtrl from '../controllers/careerAssistantController';
import * as notifCtrl from '../controllers/notificationController';
import * as reportCtrl from '../controllers/reportController';
import * as adminCtrl from '../controllers/adminController';
import * as adminRecCtrl from '../controllers/adminRecruitmentController';
import * as employerCtrl from '../controllers/employerController';
import { authenticate, optionalAuthenticate, authorizeRoles } from '../middlewares/auth';
import { uploadResume } from '../middlewares/upload';
import { aiClient } from '../services/aiClient';
import { sendSuccess } from '../utils/apiResponse';

const router = Router();

// Health check
router.get('/health', async (_req, res) => {
  const dbState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  const aiHealth = await aiClient.checkHealth();
  return sendSuccess(
    res,
    {
      service: 'backend',
      status: 'ok',
      database: dbState,
      aiService: aiHealth,
      timestamp: new Date().toISOString(),
    },
    'System health status'
  );
});

// Auth
router.use('/auth', authRoutes);

// Public Portal Content & Discovery
router.get('/public/home', publicCtrl.getHomeData);
router.get('/public/faqs', publicCtrl.getFaqs);
router.get('/public/testimonials', publicCtrl.getTestimonials);
router.get('/public/career-articles', publicCtrl.getCareerArticles);
router.get('/public/career-articles/:slug', publicCtrl.getCareerArticleBySlug);
router.post('/public/contact', publicCtrl.submitContactEnquiry);

router.get('/job-categories', publicCtrl.getJobCategories);
router.get('/skills', publicCtrl.getSkills);

// Companies
router.get('/companies', companyCtrl.getPublicCompanies);
router.get('/companies/:slug', companyCtrl.getCompanyBySlug);

// Jobs (Public + Employer)
router.get('/jobs', optionalAuthenticate, jobCtrl.searchPublicJobs);
router.get('/jobs/:slug', optionalAuthenticate, jobCtrl.getPublicJobBySlug);

// Candidate Profile & Saved Jobs & Alerts
router.get('/candidates/dashboard', authenticate, authorizeRoles('job_seeker'), candidateCtrl.getCandidateDashboardStats);
router.get('/candidates/profile', authenticate, authorizeRoles('job_seeker'), candidateCtrl.getMyProfile);
router.put('/candidates/profile', authenticate, authorizeRoles('job_seeker'), candidateCtrl.updateMyProfile);
router.post('/candidates/account-deletion', authenticate, authorizeRoles('job_seeker'), candidateCtrl.requestAccountDeletion);

router.get('/saved-jobs', authenticate, authorizeRoles('job_seeker'), candidateCtrl.getSavedJobs);
router.post('/saved-jobs/:jobId', authenticate, authorizeRoles('job_seeker'), candidateCtrl.saveJob);
router.delete('/saved-jobs/:jobId', authenticate, authorizeRoles('job_seeker'), candidateCtrl.unsaveJob);

router.get('/job-alerts', authenticate, authorizeRoles('job_seeker'), candidateCtrl.getJobAlerts);
router.post('/job-alerts', authenticate, authorizeRoles('job_seeker'), candidateCtrl.createJobAlert);
router.patch('/job-alerts/:id', authenticate, authorizeRoles('job_seeker'), candidateCtrl.updateJobAlert);
router.delete('/job-alerts/:id', authenticate, authorizeRoles('job_seeker'), candidateCtrl.deleteJobAlert);

// Resumes & AI Resume Analysis
router.get('/resumes', authenticate, authorizeRoles('job_seeker'), resumeCtrl.getMyResumes);
router.post('/resumes/upload', authenticate, authorizeRoles('job_seeker'), uploadResume.single('file'), resumeCtrl.uploadAndParseResume);
router.post('/resumes/:id/sync-profile', authenticate, authorizeRoles('job_seeker'), resumeCtrl.confirmSyncResumeToProfile);
router.patch('/resumes/:id/primary', authenticate, authorizeRoles('job_seeker'), resumeCtrl.setPrimaryResume);
router.get('/resumes/:id/download', authenticate, resumeCtrl.downloadResume);
router.delete('/resumes/:id', authenticate, authorizeRoles('job_seeker'), resumeCtrl.deleteResume);

router.post('/resume-analysis', authenticate, authorizeRoles('job_seeker'), resumeCtrl.runResumeAnalysis);
router.get('/resume-analysis', authenticate, authorizeRoles('job_seeker'), resumeCtrl.getResumeAnalyses);
router.delete('/resume-analysis/:id', authenticate, authorizeRoles('job_seeker'), resumeCtrl.deleteResumeAnalysis);

// AI Job Recommendations
router.get('/recommendations', authenticate, authorizeRoles('job_seeker'), recCtrl.getRecommendedJobs);

// Applications
router.post('/applications', authenticate, authorizeRoles('job_seeker'), appCtrl.applyForJob);
router.get('/applications/my', authenticate, authorizeRoles('job_seeker'), appCtrl.getMyApplications);
router.get('/applications/:id/timeline', authenticate, appCtrl.getApplicationTimeline);
router.patch('/applications/:id/withdraw', authenticate, authorizeRoles('job_seeker'), appCtrl.withdrawApplication);

// Employer Portal & Recruitment CRM
router.get('/employers/profile', authenticate, authorizeRoles('employer'), employerCtrl.getEmployerProfile);
router.put('/employers/profile', authenticate, authorizeRoles('employer'), employerCtrl.updateEmployerProfile);
router.get('/employers/company', authenticate, authorizeRoles('employer'), companyCtrl.getMyCompany);
router.put('/employers/company', authenticate, authorizeRoles('employer'), companyCtrl.updateMyCompany);
router.post('/employers/company/verification', authenticate, authorizeRoles('employer'), employerCtrl.submitCompanyVerification);
router.get('/employers/team', authenticate, authorizeRoles('employer'), companyCtrl.getRecruitmentTeam);
router.post('/employers/team', authenticate, authorizeRoles('employer'), companyCtrl.addRecruitmentTeamMember);
router.put('/employers/team/:memberId', authenticate, authorizeRoles('employer'), employerCtrl.updateRecruitmentTeamMember);
router.delete('/employers/team/:memberId', authenticate, authorizeRoles('employer'), companyCtrl.removeRecruitmentTeamMember);

router.get('/employers/jobs', authenticate, authorizeRoles('employer'), jobCtrl.getEmployerJobs);
router.post('/employers/jobs', authenticate, authorizeRoles('employer'), jobCtrl.createJob);
router.get('/employers/jobs/:id', authenticate, authorizeRoles('employer'), employerCtrl.getEmployerJobDetail);
router.post('/employers/jobs/:id/duplicate', authenticate, authorizeRoles('employer'), employerCtrl.duplicateEmployerJob);
router.put('/employers/jobs/:id', authenticate, authorizeRoles('employer'), jobCtrl.updateJob);
router.patch('/employers/jobs/:id/status', authenticate, authorizeRoles('employer'), jobCtrl.updateJobStatus);

router.get('/employers/applications', authenticate, authorizeRoles('employer'), appCtrl.getEmployerApplications);
router.get('/employers/candidates', authenticate, authorizeRoles('employer'), employerCtrl.getEmployerCandidates);
router.get('/employers/candidates/:id', authenticate, authorizeRoles('employer'), employerCtrl.getEmployerCandidateDetail);
router.get('/employers/compare/:jobId', authenticate, authorizeRoles('employer'), employerCtrl.compareCandidatesForJob);
router.get('/employers/hired', authenticate, authorizeRoles('employer'), employerCtrl.getEmployerHiredCandidates);
router.post('/recruitment/applications/bulk-move', authenticate, authorizeRoles('employer'), employerCtrl.bulkMoveApplications);
router.patch('/recruitment/applications/:id/stage', authenticate, authorizeRoles('employer'), appCtrl.movePipelineStage);
router.patch('/recruitment/applications/:id/meta', authenticate, authorizeRoles('employer'), appCtrl.updateApplicationMeta);
router.get('/recruitment/applications/:id/notes', authenticate, authorizeRoles('employer'), appCtrl.getRecruiterNotes);
router.post('/recruitment/applications/:id/notes', authenticate, authorizeRoles('employer'), appCtrl.addRecruiterNote);

// AI Candidate Screening
router.post('/screening/jobs/:jobId', authenticate, authorizeRoles('employer'), recCtrl.screenCandidatesForJob);
router.patch('/screening/:screeningId/override', authenticate, authorizeRoles('employer'), recCtrl.overrideScreeningDecision);

// Assessments & Question Bank
router.get('/questions', authenticate, authorizeRoles('employer', 'super_admin'), assessCtrl.getQuestions);
router.post('/questions', authenticate, authorizeRoles('employer', 'super_admin'), assessCtrl.createQuestion);
router.put('/questions/:id', authenticate, authorizeRoles('employer'), employerCtrl.updateEmployerQuestion);
router.delete('/questions/:id', authenticate, authorizeRoles('employer'), employerCtrl.deleteEmployerQuestion);
router.get('/assessments', authenticate, assessCtrl.getAssessments);
router.post('/assessments', authenticate, authorizeRoles('employer', 'super_admin'), assessCtrl.createAssessment);
router.put('/assessments/:id', authenticate, authorizeRoles('employer'), employerCtrl.updateEmployerAssessment);
router.post('/assessments/:id/start', authenticate, authorizeRoles('job_seeker'), assessCtrl.startAssessmentAttempt);
router.post('/assessments/attempts/:attemptId/submit', authenticate, authorizeRoles('job_seeker'), assessCtrl.submitAssessmentAttempt);
router.get('/assessment-results/my', authenticate, authorizeRoles('job_seeker'), assessCtrl.getMyAssessmentResults);
router.get('/assessment-results/employer', authenticate, authorizeRoles('employer'), assessCtrl.getEmployerAssessmentResults);
router.post('/assessment-results/:attemptId/evaluate', authenticate, authorizeRoles('employer', 'super_admin'), assessCtrl.evaluateDescriptiveAttempt);

// Interviews
router.get('/interviews', authenticate, interviewCtrl.getInterviews);
router.post('/interviews', authenticate, authorizeRoles('employer'), interviewCtrl.scheduleInterview);
router.patch('/interviews/:id/reschedule', authenticate, authorizeRoles('employer'), interviewCtrl.rescheduleInterview);
router.patch('/interviews/:id/cancel', authenticate, authorizeRoles('employer'), interviewCtrl.cancelInterview);
router.patch('/interviews/:id/confirm', authenticate, authorizeRoles('job_seeker'), interviewCtrl.confirmInterviewAttendance);
router.post('/interviews/:id/feedback', authenticate, authorizeRoles('employer'), interviewCtrl.submitInterviewFeedback);

// Skill Gap & Career Assistant
router.post('/skill-gap', authenticate, authorizeRoles('job_seeker'), skillGapCtrl.runSkillGapAnalysis);
router.get('/skill-gap', authenticate, authorizeRoles('job_seeker'), skillGapCtrl.getSkillGapHistory);
router.get('/career-assistant', authenticate, authorizeRoles('job_seeker'), careerCtrl.getConversation);
router.post('/career-assistant/message', authenticate, authorizeRoles('job_seeker'), careerCtrl.sendCareerMessage);
router.delete('/career-assistant', authenticate, authorizeRoles('job_seeker'), careerCtrl.clearConversation);

// Offers
router.get('/offers', authenticate, offerCtrl.getOffers);
router.post('/offers', authenticate, authorizeRoles('employer'), offerCtrl.createOffer);
router.patch('/offers/:id/respond', authenticate, authorizeRoles('job_seeker'), offerCtrl.respondToOffer);
router.patch('/offers/:id/joined', authenticate, authorizeRoles('employer'), offerCtrl.markOfferJoined);
router.patch('/offers/:id/withdraw', authenticate, authorizeRoles('employer'), employerCtrl.withdrawEmployerOffer);
router.get('/offers/:id/pdf', authenticate, offerCtrl.downloadOfferPdf);

// Notifications
router.get('/notifications', authenticate, notifCtrl.getNotifications);
router.patch('/notifications/read-all', authenticate, notifCtrl.markAllAsRead);
router.patch('/notifications/:id/read', authenticate, notifCtrl.markAsRead);
router.delete('/notifications/:id', authenticate, notifCtrl.deleteNotification);
router.put('/notifications/preferences', authenticate, notifCtrl.updateNotificationPreferences);

// Complaints (any authenticated user)
router.post('/complaints', authenticate, adminRecCtrl.createComplaint);

// Reports & Analytics
router.get('/reports/employer', authenticate, authorizeRoles('employer'), reportCtrl.getEmployerAnalytics);
router.get('/reports/system', authenticate, authorizeRoles('super_admin'), reportCtrl.getSystemReports);
router.get('/reports/export/applications', authenticate, authorizeRoles('employer', 'super_admin'), reportCtrl.exportApplicationsReport);

// Super Admin CRM
router.get('/admin/dashboard', authenticate, authorizeRoles('super_admin'), adminCtrl.getAdminDashboard);

// Users
router.get('/admin/users', authenticate, authorizeRoles('super_admin'), adminCtrl.getAdminUsers);
router.get('/admin/users/:id', authenticate, authorizeRoles('super_admin'), adminCtrl.getAdminUserDetail);
router.put('/admin/users/:id', authenticate, authorizeRoles('super_admin'), adminCtrl.updateAdminUser);
router.patch('/admin/users/:id/status', authenticate, authorizeRoles('super_admin'), adminCtrl.updateUserStatus);
router.post('/admin/users/:id/password-reset', authenticate, authorizeRoles('super_admin'), adminCtrl.sendAdminUserPasswordReset);
router.delete('/admin/users/:id', authenticate, authorizeRoles('super_admin'), adminCtrl.deleteOrArchiveUser);

// Job Seekers
router.get('/admin/job-seekers', authenticate, authorizeRoles('super_admin'), adminCtrl.getAdminJobSeekers);
router.get('/admin/job-seekers/:id', authenticate, authorizeRoles('super_admin'), adminCtrl.getAdminJobSeekerDetail);

// Employers
router.get('/admin/employers', authenticate, authorizeRoles('super_admin'), adminCtrl.getAdminEmployers);
router.get('/admin/employers/:id', authenticate, authorizeRoles('super_admin'), adminCtrl.getAdminEmployerDetail);
router.put('/admin/employers/:id', authenticate, authorizeRoles('super_admin'), adminCtrl.updateAdminEmployer);

// Companies & Verification
router.get('/admin/companies', authenticate, authorizeRoles('super_admin'), adminCtrl.getAdminCompanies);
router.get('/admin/companies/:id', authenticate, authorizeRoles('super_admin'), adminCtrl.getAdminCompanyDetail);
router.patch('/admin/companies/:id/verify', authenticate, authorizeRoles('super_admin'), adminCtrl.verifyCompany);

// Jobs
router.get('/admin/jobs', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminJobs);
router.post('/admin/jobs', authenticate, authorizeRoles('super_admin'), adminRecCtrl.createAdminJob);
router.get('/admin/jobs/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminJobDetail);
router.patch('/admin/jobs/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.moderateJob);

// Categories & Skills
router.get('/admin/job-categories', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminCategories);
router.post('/admin/job-categories', authenticate, authorizeRoles('super_admin'), adminRecCtrl.upsertJobCategory);
router.put('/admin/job-categories/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.upsertJobCategory);
router.delete('/admin/job-categories/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.deleteJobCategory);

router.get('/admin/skills', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminSkills);
router.post('/admin/skills', authenticate, authorizeRoles('super_admin'), adminRecCtrl.upsertSkill);
router.put('/admin/skills/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.upsertSkill);
router.delete('/admin/skills/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.deleteSkill);

// Applications & Pipeline
router.get('/admin/applications', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminApplications);
router.get('/admin/applications/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminApplicationDetail);
router.patch('/admin/applications/:id/status', authenticate, authorizeRoles('super_admin'), adminRecCtrl.updateAdminApplicationStatus);
router.get('/admin/pipeline', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminPipelineOverview);

// Assessments, Question Bank, Results
router.get('/admin/assessments', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminAssessments);
router.patch('/admin/assessments/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.updateAdminAssessment);
router.put('/admin/questions/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.updateAdminQuestion);
router.delete('/admin/questions/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.deleteAdminQuestion);
router.get('/admin/assessment-results', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminAssessmentResults);

// Interviews, Offers, Hired
router.get('/admin/interviews', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminInterviews);
router.get('/admin/offers', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminOffers);
router.get('/admin/hired', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminHiredCandidates);

// AI Management
router.get('/admin/resume-analyses', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminResumeAnalyses);
router.get('/admin/recommendations', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminJobRecommendations);
router.get('/admin/skill-gaps', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminSkillGaps);
router.get('/admin/screenings', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminScreeningReports);

// Content Management
router.get('/admin/testimonials', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminTestimonials);
router.post('/admin/testimonials', authenticate, authorizeRoles('super_admin'), adminRecCtrl.createTestimonial);
router.put('/admin/testimonials/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.updateTestimonial);
router.delete('/admin/testimonials/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.deleteTestimonial);

router.get('/admin/faqs', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminFaqs);
router.post('/admin/faqs', authenticate, authorizeRoles('super_admin'), adminRecCtrl.createFaq);
router.put('/admin/faqs/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.updateFaq);
router.delete('/admin/faqs/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.deleteFaq);

router.get('/admin/career-articles', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminCareerArticles);
router.post('/admin/career-articles', authenticate, authorizeRoles('super_admin'), adminRecCtrl.createCareerArticle);
router.put('/admin/career-articles/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.updateCareerArticle);
router.delete('/admin/career-articles/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.deleteCareerArticle);

// Enquiries, Complaints, Notifications, Audit Logs, Settings
router.get('/admin/enquiries', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getEnquiries);
router.patch('/admin/enquiries/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.updateEnquiryStatus);
router.get('/admin/complaints', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getComplaints);
router.patch('/admin/complaints/:id', authenticate, authorizeRoles('super_admin'), adminRecCtrl.resolveComplaint);
router.get('/admin/notifications', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAdminNotifications);
router.post('/admin/notifications/announce', authenticate, authorizeRoles('super_admin'), adminRecCtrl.sendAdminAnnouncement);
router.get('/admin/audit-logs', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getAuditLogs);
router.get('/settings', authenticate, authorizeRoles('super_admin'), adminRecCtrl.getSystemSettings);
router.put('/settings', authenticate, authorizeRoles('super_admin'), adminRecCtrl.upsertSystemSetting);

export default router;
