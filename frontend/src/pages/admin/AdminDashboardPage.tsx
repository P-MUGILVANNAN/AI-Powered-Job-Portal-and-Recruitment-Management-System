import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  Users,
  Building2,
  Briefcase,
  FileText,
  Calendar,
  Award,
  Activity,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  MessageSquareWarning,
  Mail,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../../services/api';
import { Button, Card, EmptyState, KpiCard, Skeleton, StatusBadge } from '../../components/ui';

export const AdminDashboardPage: React.FC = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const navigate = useNavigate();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-dashboard', startDate, endDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      return (await api.get(`/admin/dashboard?${params.toString()}`)).data.data;
    },
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (isError || !data) {
    return (
      <EmptyState
        title="Unable to load Admin Dashboard"
        description="Please verify backend connectivity and permissions."
        action={<Button onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  const k = data.kpis || {};
  const c = data.charts || {};
  const r = data.recentActivity || {};
  const aiHealth = data.aiHealth || { status: 'unavailable', modelsLoaded: false };

  const ClickableKpi: React.FC<{
    to: string;
    label: string;
    value: number;
    icon: React.ReactNode;
    accentColor?: string;
  }> = ({ to, label, value, icon, accentColor }) => (
    <div onClick={() => navigate(to)} className="cursor-pointer transition-transform hover:-translate-y-0.5">
      <KpiCard label={label} value={value} icon={icon} accentColor={accentColor} />
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Date Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-primary">Enterprise Recruitment Overview</h2>
          <p className="text-xs text-text-secondary">Real-time platform metrics calculated from MongoDB</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 border border-surface-border rounded-lg bg-white"
            aria-label="Start date"
          />
          <span className="text-text-secondary">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 border border-surface-border rounded-lg bg-white"
            aria-label="End date"
          />
          {(startDate || endDate) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Grouped KPI Cards */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <ClickableKpi to="/admin/users" label="Total Users" value={k.totalUsers ?? 0} icon={<Users className="w-5 h-5" />} />
          <ClickableKpi to="/admin/job-seekers" label="Job Seekers" value={k.totalJobSeekers ?? 0} icon={<Users className="w-5 h-5" />} accentColor="bg-teal-50 text-accent" />
          <ClickableKpi to="/admin/employers" label="Employers" value={k.totalEmployers ?? 0} icon={<Building2 className="w-5 h-5" />} />
          <ClickableKpi to="/admin/companies" label="Total Companies" value={k.totalCompanies ?? 0} icon={<Building2 className="w-5 h-5" />} />
          <ClickableKpi to="/admin/companies" label="Verified Companies" value={k.verifiedCompanies ?? 0} icon={<CheckCircle2 className="w-5 h-5" />} accentColor="bg-teal-50 text-accent" />
          <ClickableKpi to="/admin/company-verification" label="Pending Approvals" value={k.pendingCompanyApprovals ?? 0} icon={<Clock className="w-5 h-5" />} accentColor="bg-amber-50 text-amber-600" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <ClickableKpi to="/admin/jobs" label="Total Vacancies" value={k.totalJobVacancies ?? 0} icon={<Briefcase className="w-5 h-5" />} />
          <ClickableKpi to="/admin/jobs" label="Active Jobs" value={k.activeJobs ?? 0} icon={<Briefcase className="w-5 h-5" />} accentColor="bg-teal-50 text-accent" />
          <ClickableKpi to="/admin/jobs" label="Pending Jobs" value={k.pendingJobs ?? 0} icon={<Clock className="w-5 h-5" />} accentColor="bg-amber-50 text-amber-600" />
          <ClickableKpi to="/admin/applications" label="Total Applications" value={k.totalApplications ?? 0} icon={<FileText className="w-5 h-5" />} />
          <ClickableKpi to="/admin/applications" label="Shortlisted" value={k.shortlistedCandidates ?? 0} icon={<CheckCircle2 className="w-5 h-5" />} accentColor="bg-teal-50 text-accent" />
          <ClickableKpi to="/admin/assessment-results" label="Completed Assessments" value={k.completedAssessments ?? 0} icon={<ClipboardCheck className="w-5 h-5" />} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <ClickableKpi to="/admin/interviews" label="Scheduled Interviews" value={k.scheduledInterviews ?? 0} icon={<Calendar className="w-5 h-5" />} />
          <ClickableKpi to="/admin/offers" label="Offers Released" value={k.offersReleased ?? 0} icon={<Award className="w-5 h-5" />} />
          <ClickableKpi to="/admin/hired" label="Successful Hires" value={k.successfulHires ?? 0} icon={<Award className="w-5 h-5" />} accentColor="bg-teal-50 text-accent" />
          <ClickableKpi to="/admin/enquiries" label="Pending Enquiries" value={k.pendingEnquiries ?? 0} icon={<Mail className="w-5 h-5" />} accentColor="bg-amber-50 text-amber-600" />
          <ClickableKpi to="/admin/complaints" label="Open Complaints" value={k.openComplaints ?? 0} icon={<MessageSquareWarning className="w-5 h-5" />} accentColor="bg-red-50 text-red-600" />
        </div>
      </div>

      {/* AI Service Status Banner */}
      <div onClick={() => navigate('/admin/ai-monitoring')} className="cursor-pointer">
        <Card className="p-4 flex flex-wrap items-center justify-between gap-4 hover:border-secondary">
          <div className="flex items-center gap-3">
            <Activity className="w-5 h-5 text-secondary" />
            <div>
              <h3 className="font-semibold text-primary text-sm">Python AI/ML Microservice Status</h3>
              <p className="text-xs text-text-secondary">
                Backend: {aiHealth.details?.embedding_backend || 'unavailable'} • Model:{' '}
                {aiHealth.details?.embedding_model || 'N/A'} • NLP: {aiHealth.details?.nlp_backend || 'N/A'}
              </p>
            </div>
          </div>
          <StatusBadge status={aiHealth.status === 'healthy' ? 'active' : 'suspended'} />
        </Card>
      </div>

      {/* Dynamic Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h3 className="font-semibold text-primary text-sm mb-3">Monthly User Registrations</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={c.monthlyUsers || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#2563EB" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold text-primary text-sm mb-3">Job Posting & Application Trends</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.monthlyApplications || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#14B8A6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold text-primary text-sm mb-3">Application Status Distribution</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.applicationStatus || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold text-primary text-sm mb-3">Most Demanded Skills</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={c.topSkills || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="skill" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0F172A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Activity Feeds */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-xs uppercase text-text-secondary">Recent Candidates</h4>
            <Link to="/admin/job-seekers" className="text-xs text-secondary hover:underline">View all</Link>
          </div>
          {(r.recentCandidates || []).map((u: any) => (
            <Link key={u._id} to={`/admin/job-seekers/${u._id}`} className="block text-xs border-b border-surface-border pb-1.5 hover:text-secondary">
              <p className="font-medium text-primary truncate">{u.fullName}</p>
              <p className="text-text-secondary truncate">{u.email}</p>
            </Link>
          ))}
        </Card>

        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-xs uppercase text-text-secondary">Pending Companies</h4>
            <Link to="/admin/company-verification" className="text-xs text-secondary hover:underline">Review</Link>
          </div>
          {(r.pendingCompanies || []).length === 0 ? (
            <p className="text-xs text-text-secondary">No pending company verifications.</p>
          ) : (
            (r.pendingCompanies || []).map((co: any) => (
              <Link key={co._id} to={`/admin/companies/${co._id}`} className="block text-xs border-b border-surface-border pb-1.5">
                <p className="font-medium text-primary truncate">{co.name}</p>
                <p className="text-text-secondary truncate">{co.industry} • {co.headquarters}</p>
              </Link>
            ))
          )}
        </Card>

        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-xs uppercase text-text-secondary">Recent Applications</h4>
            <Link to="/admin/applications" className="text-xs text-secondary hover:underline">View all</Link>
          </div>
          {(r.recentApplications || []).map((a: any) => (
            <Link key={a._id} to={`/admin/applications/${a._id}`} className="block text-xs border-b border-surface-border pb-1.5">
              <p className="font-medium text-primary truncate">{a.candidateId?.fullName || 'Candidate'}</p>
              <p className="text-text-secondary truncate">{a.jobId?.title || 'Job'}</p>
            </Link>
          ))}
        </Card>

        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-xs uppercase text-text-secondary">Latest Enquiries</h4>
            <Link to="/admin/enquiries" className="text-xs text-secondary hover:underline">View all</Link>
          </div>
          {(r.latestEnquiries || []).length === 0 ? (
            <p className="text-xs text-text-secondary">No enquiries yet.</p>
          ) : (
            (r.latestEnquiries || []).map((e: any) => (
              <div key={e._id} className="text-xs border-b border-surface-border pb-1.5">
                <p className="font-medium text-primary truncate">{e.subject}</p>
                <p className="text-text-secondary truncate">{e.name} • {e.status}</p>
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
};
