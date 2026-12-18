import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  LayoutDashboard,
  User,
  FileText,
  Sparkles,
  Target,
  Search,
  Bookmark,
  Briefcase,
  ClipboardCheck,
  Calendar,
  BookOpen,
  Award,
  Bell,
  Settings,
  Building2,
  Users,
  Kanban,
  BarChart3,
  ShieldCheck,
  MessageSquareWarning,
  ScrollText,
} from 'lucide-react';
import { useAuthStore } from './store/authStore';
import { UserRole } from './types';
import { ToastContainer } from './components/ui';
import { ScrollToTop } from './components/ScrollToTop';
import { PublicLayout } from './layouts/PublicLayout';
import { DashboardLayout, NavItem, NavGroup } from './layouts/DashboardLayout';

import { HomePage } from './pages/public/HomePage';
import { BrowseJobsPage } from './pages/public/BrowseJobsPage';
import { JobDetailsPage } from './pages/public/JobDetailsPage';
import { BrowseCompaniesPage, CompanyDetailsPage } from './pages/public/CompaniesPages';
import {
  AboutPage,
  HowItWorksPage,
  CareerResourcesPage,
  FaqsPage,
  ContactPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/public/StaticAndContentPages';
import { LoginPage, RegisterPage } from './pages/auth/AuthPages';

import { NotificationsPage, SettingsPage } from './pages/shared/NotificationsAndSettingsPages';
import { CandidateDashboardPage } from './pages/candidate/CandidateDashboardPage';
import { CandidateProfilePage, CandidateResumesPage } from './pages/candidate/CandidateProfileAndResumesPages';
import { ResumeAnalysisPage, RecommendedJobsPage, SkillGapPage } from './pages/candidate/CandidateAiPages';
import {
  SavedJobsPage,
  ApplicationsPage,
  CandidateAssessmentsPage,
  CandidateInterviewsPage,
  CandidateOffersPage,
} from './pages/candidate/CandidateWorkflowPages';

import {
  EmployerDashboardPage,
  EmployerCompanyPage,
  EmployerVerificationPage,
  EmployerTeamPage,
  EmployerReportsPage,
  EmployerProfilePage,
} from './pages/employer/EmployerDashboardAndCompanyPages';
import {
  EmployerJobsPage,
  EmployerJobDetailPage,
  EmployerApplicationsPage,
  EmployerCandidatesPage,
  EmployerCandidateDetailPage,
  EmployerComparePage,
} from './pages/employer/EmployerJobsAndAppsPages';
import { EmployerScreeningPage, EmployerPipelinePage } from './pages/employer/EmployerScreeningAndPipelinePages';
import {
  EmployerAssessmentsPage,
  EmployerQuestionBankPage,
  EmployerAssessmentResultsPage,
  EmployerInterviewsPage,
  EmployerInterviewCalendarPage,
  EmployerOffersPage,
  EmployerHiredCandidatesPage,
} from './pages/employer/EmployerAssessmentsInterviewsOffersPages';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import {
  AdminUsersPage,
  AdminJobSeekersPage,
  AdminJobSeekerDetailPage,
  AdminEmployersPage,
  AdminEmployerDetailPage,
  AdminCompaniesPage,
  AdminCompanyDetailPage,
} from './pages/admin/AdminUsersAndPeoplePages';
import {
  AdminJobsPage,
  AdminJobDetailPage,
  AdminCategoriesPage,
  AdminSkillsPage,
  AdminApplicationsPage,
  AdminApplicationDetailPage,
  AdminPipelinePage,
} from './pages/admin/AdminRecruitmentPages';
import {
  AdminAssessmentsPage,
  AdminQuestionBankPage,
  AdminAssessmentResultsPage,
  AdminInterviewsPage,
  AdminOffersPage,
  AdminHiredCandidatesPage,
  AdminAiManagementPage,
} from './pages/admin/AdminAssessmentHiringAiPages';
import {
  AdminCareerResourcesPage,
  AdminTestimonialsPage,
  AdminFaqsPage,
  AdminEnquiriesPage,
  AdminComplaintsPage,
  AdminNotificationsPage,
  AdminReportsPage,
  AdminAuditLogsPage,
  AdminSettingsPage,
  AdminProfilePage,
} from './pages/admin/AdminContentCommSystemPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const ProtectedRoute: React.FC<{ allowedRoles: UserRole[]; children: React.ReactNode }> = ({
  allowedRoles,
  children,
}) => {
  const { user } = useAuthStore();
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const CANDIDATE_NAV_GROUPS: NavGroup[] = [
  {
    group: 'Overview',
    items: [{ label: 'Dashboard', to: '/candidate', icon: <LayoutDashboard className="w-4 h-4" /> }],
  },
  {
    group: 'Profile & Career',
    items: [
      { label: 'My Profile', to: '/candidate/profile', icon: <User className="w-4 h-4" /> },
      { label: 'My Resumes', to: '/candidate/resumes', icon: <FileText className="w-4 h-4" /> },
      { label: 'AI Resume Analysis', to: '/candidate/resume-analysis', icon: <Sparkles className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Job Discovery',
    items: [
      { label: 'Recommended Jobs', to: '/candidate/recommended-jobs', icon: <Target className="w-4 h-4" /> },
      { label: 'Browse Jobs', to: '/candidate/browse-jobs', icon: <Search className="w-4 h-4" /> },
      { label: 'Saved Jobs', to: '/candidate/saved-jobs', icon: <Bookmark className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Applications & Hiring',
    items: [
      { label: 'My Applications', to: '/candidate/applications', icon: <Briefcase className="w-4 h-4" /> },
      { label: 'Interviews', to: '/candidate/interviews', icon: <Calendar className="w-4 h-4" /> },
      { label: 'Job Offers', to: '/candidate/offers', icon: <Award className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Assessments & Growth',
    items: [
      { label: 'Assessments', to: '/candidate/assessments', icon: <ClipboardCheck className="w-4 h-4" /> },
      { label: 'Skill Gap Analysis', to: '/candidate/skill-gap', icon: <BookOpen className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Account',
    items: [
      { label: 'Notifications', to: '/candidate/notifications', icon: <Bell className="w-4 h-4" /> },
      { label: 'Settings', to: '/candidate/settings', icon: <Settings className="w-4 h-4" /> },
    ],
  },
];

const EMPLOYER_NAV_GROUPS: NavGroup[] = [
  {
    group: 'Overview',
    items: [{ label: 'Dashboard', to: '/employer', icon: <LayoutDashboard className="w-4 h-4" /> }],
  },
  {
    group: 'Company Management',
    items: [
      { label: 'Company Profile', to: '/employer/company', icon: <Building2 className="w-4 h-4" /> },
      { label: 'Company Verification', to: '/employer/verification', icon: <ShieldCheck className="w-4 h-4" /> },
      { label: 'Recruitment Team', to: '/employer/team', icon: <Users className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Recruitment Management',
    items: [
      { label: 'Job Management', to: '/employer/jobs', icon: <Briefcase className="w-4 h-4" /> },
      { label: 'Applications', to: '/employer/applications', icon: <FileText className="w-4 h-4" /> },
      { label: 'Candidate Management', to: '/employer/candidates', icon: <Users className="w-4 h-4" /> },
      { label: 'Compare Candidates', to: '/employer/compare', icon: <Target className="w-4 h-4" /> },
      { label: 'AI Candidate Screening', to: '/employer/screening', icon: <Sparkles className="w-4 h-4" /> },
      { label: 'Recruitment Pipeline', to: '/employer/pipeline', icon: <Kanban className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Assessment Management',
    items: [
      { label: 'Assessments', to: '/employer/assessments', icon: <ClipboardCheck className="w-4 h-4" /> },
      { label: 'Question Bank', to: '/employer/question-bank', icon: <BookOpen className="w-4 h-4" /> },
      { label: 'Assessment Results', to: '/employer/assessment-results', icon: <Award className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Interview & Hiring',
    items: [
      { label: 'Interview Management', to: '/employer/interviews', icon: <Calendar className="w-4 h-4" /> },
      { label: 'Interview Calendar', to: '/employer/calendar', icon: <Calendar className="w-4 h-4" /> },
      { label: 'Offer Management', to: '/employer/offers', icon: <Award className="w-4 h-4" /> },
      { label: 'Hired Candidates', to: '/employer/hired', icon: <Users className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Reports & Communication',
    items: [
      { label: 'Reports & Analytics', to: '/employer/reports', icon: <BarChart3 className="w-4 h-4" /> },
      { label: 'Notifications', to: '/employer/notifications', icon: <Bell className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Account',
    items: [
      { label: 'My Profile', to: '/employer/profile', icon: <User className="w-4 h-4" /> },
      { label: 'Settings', to: '/employer/settings', icon: <Settings className="w-4 h-4" /> },
    ],
  },
];

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    group: 'Overview',
    items: [{ label: 'Dashboard', to: '/admin', icon: <LayoutDashboard className="w-4 h-4" /> }],
  },
  {
    group: 'User Management',
    items: [
      { label: 'All Users', to: '/admin/users', icon: <Users className="w-4 h-4" /> },
      { label: 'Job Seekers', to: '/admin/job-seekers', icon: <User className="w-4 h-4" /> },
      { label: 'Employers', to: '/admin/employers', icon: <Building2 className="w-4 h-4" /> },
      { label: 'Company Verification', to: '/admin/company-verification', icon: <ShieldCheck className="w-4 h-4" /> },
      { label: 'Companies', to: '/admin/companies', icon: <Building2 className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Recruitment Management',
    items: [
      { label: 'Job Management', to: '/admin/jobs', icon: <Briefcase className="w-4 h-4" /> },
      { label: 'Job Categories', to: '/admin/categories', icon: <BookOpen className="w-4 h-4" /> },
      { label: 'Skills Management', to: '/admin/skills', icon: <Sparkles className="w-4 h-4" /> },
      { label: 'Applications', to: '/admin/applications', icon: <FileText className="w-4 h-4" /> },
      { label: 'Recruitment Pipeline', to: '/admin/pipeline', icon: <Kanban className="w-4 h-4" /> },
      { label: 'Candidate Screening', to: '/admin/candidate-screening', icon: <Target className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Assessment Management',
    items: [
      { label: 'Assessments', to: '/admin/assessments', icon: <ClipboardCheck className="w-4 h-4" /> },
      { label: 'Question Bank', to: '/admin/question-bank', icon: <BookOpen className="w-4 h-4" /> },
      { label: 'Assessment Results', to: '/admin/assessment-results', icon: <Award className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Hiring Management',
    items: [
      { label: 'Interview Management', to: '/admin/interviews', icon: <Calendar className="w-4 h-4" /> },
      { label: 'Offer Management', to: '/admin/offers', icon: <Award className="w-4 h-4" /> },
      { label: 'Hired Candidates', to: '/admin/hired', icon: <Users className="w-4 h-4" /> },
    ],
  },
  {
    group: 'AI Management',
    items: [
      { label: 'Resume Analysis Reports', to: '/admin/analyses', icon: <Sparkles className="w-4 h-4" /> },
      { label: 'Job Recommendation Reports', to: '/admin/recommendations', icon: <Target className="w-4 h-4" /> },
      { label: 'Skill Gap Analysis', to: '/admin/skill-gaps', icon: <BookOpen className="w-4 h-4" /> },
      { label: 'AI Service Monitoring', to: '/admin/ai-monitoring', icon: <BarChart3 className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Content Management',
    items: [
      { label: 'Career Resources', to: '/admin/articles', icon: <BookOpen className="w-4 h-4" /> },
      { label: 'Testimonials', to: '/admin/testimonials', icon: <Users className="w-4 h-4" /> },
      { label: 'FAQs', to: '/admin/faqs', icon: <BookOpen className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Communication',
    items: [
      { label: 'Contact Enquiries', to: '/admin/enquiries', icon: <MessageSquareWarning className="w-4 h-4" /> },
      { label: 'Complaints & Reports', to: '/admin/complaints', icon: <MessageSquareWarning className="w-4 h-4" /> },
      { label: 'Notifications', to: '/admin/notifications', icon: <Bell className="w-4 h-4" /> },
    ],
  },
  {
    group: 'Reports & System',
    items: [
      { label: 'Reports & Analytics', to: '/admin/reports', icon: <BarChart3 className="w-4 h-4" /> },
      { label: 'Audit Logs', to: '/admin/audit-logs', icon: <ScrollText className="w-4 h-4" /> },
      { label: 'System Settings', to: '/admin/settings', icon: <Settings className="w-4 h-4" /> },
      { label: 'Admin Profile', to: '/admin/profile', icon: <User className="w-4 h-4" /> },
    ],
  },
];

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {/* Public Portal */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/jobs" element={<BrowseJobsPage />} />
            <Route path="/jobs/:slug" element={<JobDetailsPage />} />
            <Route path="/companies" element={<BrowseCompaniesPage />} />
            <Route path="/companies/:slug" element={<CompanyDetailsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/career-resources" element={<CareerResourcesPage />} />
            <Route path="/faqs" element={<FaqsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Job Seeker Dashboard */}
          <Route
            path="/candidate"
            element={
              <ProtectedRoute allowedRoles={['job_seeker']}>
                <DashboardLayout
                  title="Job Seeker Portal"
                  navGroups={CANDIDATE_NAV_GROUPS}
                  notificationsPath="/candidate/notifications"
                />
              </ProtectedRoute>
            }
          >
            <Route index element={<CandidateDashboardPage />} />
            <Route path="profile" element={<CandidateProfilePage />} />
            <Route path="resumes" element={<CandidateResumesPage />} />
            <Route path="resume-analysis" element={<ResumeAnalysisPage />} />
            <Route path="recommended-jobs" element={<RecommendedJobsPage />} />
            <Route path="browse-jobs" element={<BrowseJobsPage />} />
            <Route path="jobs/:slug" element={<JobDetailsPage />} />
            <Route path="saved-jobs" element={<SavedJobsPage />} />
            <Route path="applications" element={<ApplicationsPage />} />
            <Route path="assessments" element={<CandidateAssessmentsPage />} />
            <Route path="interviews" element={<CandidateInterviewsPage />} />
            <Route path="skill-gap" element={<SkillGapPage />} />
            <Route path="offers" element={<CandidateOffersPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Employer Recruitment CRM */}
          <Route
            path="/employer"
            element={
              <ProtectedRoute allowedRoles={['employer']}>
                <DashboardLayout
                  title="Employer Recruitment CRM"
                  navGroups={EMPLOYER_NAV_GROUPS}
                  notificationsPath="/employer/notifications"
                />
              </ProtectedRoute>
            }
          >
            <Route index element={<EmployerDashboardPage />} />
            <Route path="company" element={<EmployerCompanyPage />} />
            <Route path="verification" element={<EmployerVerificationPage />} />
            <Route path="jobs" element={<EmployerJobsPage />} />
            <Route path="jobs/:id" element={<EmployerJobDetailPage />} />
            <Route path="applications" element={<EmployerApplicationsPage />} />
            <Route path="candidates" element={<EmployerCandidatesPage />} />
            <Route path="candidates/:id" element={<EmployerCandidateDetailPage />} />
            <Route path="compare" element={<EmployerComparePage />} />
            <Route path="screening" element={<EmployerScreeningPage />} />
            <Route path="pipeline" element={<EmployerPipelinePage />} />
            <Route path="assessments" element={<EmployerAssessmentsPage />} />
            <Route path="question-bank" element={<EmployerQuestionBankPage />} />
            <Route path="assessment-results" element={<EmployerAssessmentResultsPage />} />
            <Route path="interviews" element={<EmployerInterviewsPage />} />
            <Route path="calendar" element={<EmployerInterviewCalendarPage />} />
            <Route path="offers" element={<EmployerOffersPage />} />
            <Route path="hired" element={<EmployerHiredCandidatesPage />} />
            <Route path="team" element={<EmployerTeamPage />} />
            <Route path="reports" element={<EmployerReportsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<EmployerProfilePage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          {/* Super Admin CRM */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <DashboardLayout
                  title="Super Admin CRM"
                  navGroups={ADMIN_NAV_GROUPS}
                  notificationsPath="/admin/notifications"
                />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="job-seekers" element={<AdminJobSeekersPage />} />
            <Route path="job-seekers/:id" element={<AdminJobSeekerDetailPage />} />
            <Route path="employers" element={<AdminEmployersPage />} />
            <Route path="employers/:id" element={<AdminEmployerDetailPage />} />
            <Route path="company-verification" element={<AdminCompaniesPage key="company-verification" pendingOnly />} />
            <Route path="companies" element={<AdminCompaniesPage key="companies" />} />
            <Route path="companies/:id" element={<AdminCompanyDetailPage />} />
            <Route path="jobs" element={<AdminJobsPage />} />
            <Route path="jobs/:id" element={<AdminJobDetailPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="skills" element={<AdminSkillsPage />} />
            <Route path="applications" element={<AdminApplicationsPage />} />
            <Route path="applications/:id" element={<AdminApplicationDetailPage />} />
            <Route path="pipeline" element={<AdminPipelinePage />} />
            <Route path="candidate-screening" element={<AdminAiManagementPage mode="screenings" />} />
            <Route path="assessments" element={<AdminAssessmentsPage />} />
            <Route path="question-bank" element={<AdminQuestionBankPage />} />
            <Route path="assessment-results" element={<AdminAssessmentResultsPage />} />
            <Route path="interviews" element={<AdminInterviewsPage />} />
            <Route path="offers" element={<AdminOffersPage />} />
            <Route path="hired" element={<AdminHiredCandidatesPage />} />
            <Route path="analyses" element={<AdminAiManagementPage mode="analyses" />} />
            <Route path="recommendations" element={<AdminAiManagementPage mode="recommendations" />} />
            <Route path="skill-gaps" element={<AdminAiManagementPage mode="skill-gaps" />} />
            <Route path="ai-monitoring" element={<AdminAiManagementPage mode="monitoring" />} />
            <Route path="articles" element={<AdminCareerResourcesPage />} />
            <Route path="testimonials" element={<AdminTestimonialsPage />} />
            <Route path="faqs" element={<AdminFaqsPage />} />
            <Route path="enquiries" element={<AdminEnquiriesPage />} />
            <Route path="complaints" element={<AdminComplaintsPage />} />
            <Route path="notifications" element={<AdminNotificationsPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="audit-logs" element={<AdminAuditLogsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="profile" element={<AdminProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
