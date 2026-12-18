import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Calendar,
  Bookmark,
  FileText,
  UserCheck,
  Sparkles,
  Target,
  ClipboardCheck,
  Award,
  Bell,
  Search,
  User,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../../services/api';
import { Card, EmptyState, KpiCard, Skeleton, StatusBadge, Button } from '../../components/ui';

export const CandidateDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['candidate-dashboard'],
    queryFn: async () => (await api.get('/candidates/dashboard')).data.data,
  });

  const { data: recs } = useQuery({
    queryKey: ['candidate-dashboard-recs'],
    queryFn: async () => (await api.get('/recommendations')).data.data,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        title="Unable to load Job Seeker Dashboard"
        description="Please verify your connection and try again."
        action={<Button onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  const kpis = data?.kpis || {};
  const chartData = (data?.statusBreakdown || []).map((s: { status: string; count: number }) => ({
    name: s.status.replace(/_/g, ' '),
    count: s.count,
  }));

  const ClickKpi: React.FC<{ to: string; label: string; value: string | number; icon: React.ReactNode; accent?: string }> = ({
    to,
    label,
    value,
    icon,
    accent,
  }) => (
    <div onClick={() => navigate(to)} className="cursor-pointer transition-transform hover:-translate-y-0.5">
      <KpiCard label={label} value={value} icon={icon} accentColor={accent} />
    </div>
  );

  return (
    <div className="space-y-6">
      {/* CRM Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-primary">Job Seeker Career Overview</h2>
          <p className="text-xs text-text-secondary">
            Real-time application metrics, AI job recommendations, and upcoming schedule
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/candidate/browse-jobs">
            <Button variant="outline" size="sm">
              <Search className="w-3.5 h-3.5" /> Browse Jobs
            </Button>
          </Link>
          <Link to="/candidate/profile">
            <Button size="sm">
              <User className="w-3.5 h-3.5" /> Update Profile
            </Button>
          </Link>
        </div>
      </div>

      {/* 10 Clickable KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <ClickKpi to="/candidate/applications" label="Total Applications" value={kpis.totalApplications ?? 0} icon={<Briefcase className="w-5 h-5" />} />
        <ClickKpi to="/candidate/applications" label="Shortlisted" value={kpis.shortlistedApplications ?? 0} icon={<CheckCircle2 className="w-5 h-5" />} accent="bg-teal-50 text-accent" />
        <ClickKpi to="/candidate/saved-jobs" label="Saved Jobs" value={kpis.savedJobs ?? 0} icon={<Bookmark className="w-5 h-5" />} />
        <ClickKpi to="/candidate/recommended-jobs" label="Recommended Jobs" value={kpis.recommendedJobs ?? 0} icon={<Target className="w-5 h-5" />} accent="bg-teal-50 text-accent" />
        <ClickKpi to="/candidate/assessments" label="Assessments" value={kpis.upcomingAssessments ?? 0} icon={<ClipboardCheck className="w-5 h-5" />} />
        <ClickKpi to="/candidate/assessments" label="Completed Tests" value={kpis.completedAssessments ?? 0} icon={<ClipboardCheck className="w-5 h-5" />} accent="bg-teal-50 text-accent" />
        <ClickKpi to="/candidate/interviews" label="Upcoming Interviews" value={kpis.upcomingInterviews ?? 0} icon={<Calendar className="w-5 h-5" />} />
        <ClickKpi to="/candidate/offers" label="Job Offers" value={kpis.receivedOffers ?? 0} icon={<Award className="w-5 h-5" />} accent="bg-teal-50 text-accent" />
        <ClickKpi
          to="/candidate/resume-analysis"
          label="Resume Score"
          value={kpis.resumeQualityScore != null ? `${kpis.resumeQualityScore}/100` : 'N/A'}
          icon={<FileText className="w-5 h-5" />}
        />
        <ClickKpi
          to="/candidate/profile"
          label="Profile Completion"
          value={`${kpis.profileCompletion ?? 0}%`}
          icon={<UserCheck className="w-5 h-5" />}
          accent="bg-teal-50 text-accent"
        />
      </div>

      {/* Profile Completion Progress */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <span className="text-sm font-semibold text-primary">Profile Completion Progress</span>
            <p className="text-xs text-text-secondary">
              Complete your profile to improve AI job matching and recruiter visibility
            </p>
          </div>
          <span className="text-sm font-bold text-secondary">{kpis.profileCompletion ?? 0}%</span>
        </div>
        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
          <div className="bg-accent h-full transition-all" style={{ width: `${kpis.profileCompletion ?? 0}%` }} />
        </div>
        {data?.missingProfileItems?.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-surface-border">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Missing:</span>
              {data.missingProfileItems.slice(0, 4).map((m: any) => (
                <span key={m.key || m.label} className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                  {m.label}
                </span>
              ))}
            </div>
            <Link to="/candidate/profile" className="text-xs font-semibold text-secondary hover:underline shrink-0">
              Complete My Profile →
            </Link>
          </div>
        )}
      </Card>

      {/* Charts + AI Recommended Jobs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-primary">Application Status Breakdown</h3>
            <Link to="/candidate/applications" className="text-xs text-secondary hover:underline">
              View All
            </Link>
          </div>
          {chartData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm text-text-secondary mb-3">No application data yet. Start applying to jobs!</p>
              <Link to="/candidate/browse-jobs"><Button size="sm" variant="outline">Browse Open Jobs</Button></Link>
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-primary flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" /> AI-Recommended Jobs
            </h3>
            <Link to="/candidate/recommended-jobs" className="text-xs text-secondary hover:underline">
              View All
            </Link>
          </div>
          <div className="space-y-2.5 flex-1">
            {(recs || []).slice(0, 4).map((r: any) => (
              <div key={r._id} className="p-3 border border-surface-border rounded-lg flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
                <div className="min-w-0">
                  <Link to={`/candidate/jobs/${r.jobId?.slug}`} className="text-sm font-semibold text-primary hover:text-secondary truncate block">
                    {r.jobId?.title}
                  </Link>
                  <p className="text-xs text-text-secondary truncate">{r.jobId?.companyId?.name} • {r.jobId?.location}</p>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-bold border border-teal-200">
                  {r.matchPercentage}% Match
                </span>
              </div>
            ))}
            {(!recs || recs.length === 0) && (
              <div className="text-center py-10">
                <p className="text-xs text-text-secondary mb-3">Upload a resume or add skills to unlock AI job matches.</p>
                <Link to="/candidate/recommended-jobs"><Button size="sm">Calculate Matches</Button></Link>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Recent Applications, Upcoming Interviews & Recent Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-surface-border">
            <h3 className="text-sm font-semibold text-primary">Recent Applications</h3>
            <Link to="/candidate/applications" className="text-xs text-secondary hover:underline">View All</Link>
          </div>
          <div className="space-y-2.5">
            {(data?.recentApplications || []).map((app: any) => (
              <div key={app._id} className="flex items-center justify-between p-2.5 border border-surface-border rounded-lg text-xs">
                <div className="min-w-0 pr-2">
                  <p className="font-semibold text-primary truncate">{app.jobId?.title}</p>
                  <p className="text-text-secondary truncate">{app.jobId?.companyId?.name}</p>
                </div>
                <StatusBadge status={app.status} />
              </div>
            ))}
            {(!data?.recentApplications || data.recentApplications.length === 0) && (
              <p className="text-xs text-text-secondary py-4 text-center">No applications yet.</p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-surface-border">
            <h3 className="text-sm font-semibold text-primary">Upcoming Interviews</h3>
            <Link to="/candidate/interviews" className="text-xs text-secondary hover:underline">View All</Link>
          </div>
          <div className="space-y-2.5">
            {(data?.upcomingInterviewsList || []).map((iv: any) => (
              <div key={iv._id} className="p-2.5 border border-surface-border rounded-lg text-xs">
                <p className="font-semibold text-primary truncate">{iv.jobId?.title}</p>
                <p className="text-text-secondary truncate">
                  {iv.companyId?.name} • {new Date(iv.interviewDate).toLocaleDateString()} {iv.startTime}
                </p>
              </div>
            ))}
            {(!data?.upcomingInterviewsList || data.upcomingInterviewsList.length === 0) && (
              <p className="text-xs text-text-secondary py-4 text-center">No upcoming interviews.</p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-surface-border">
            <h3 className="text-sm font-semibold text-primary flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-secondary" /> Recent Notifications
            </h3>
            <Link to="/candidate/notifications" className="text-xs text-secondary hover:underline">View All</Link>
          </div>
          <div className="space-y-2">
            {(data?.recentNotifications || []).map((n: any) => (
              <Link key={n._id} to={n.link || '/candidate/notifications'} className="block p-2 border-b last:border-b-0 border-surface-border text-xs hover:text-secondary">
                <p className="font-medium text-primary truncate">{n.title}</p>
                <p className="text-text-secondary truncate">{n.message}</p>
              </Link>
            ))}
            {(!data?.recentNotifications || data.recentNotifications.length === 0) && (
              <p className="text-xs text-text-secondary py-4 text-center">No recent notifications.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
