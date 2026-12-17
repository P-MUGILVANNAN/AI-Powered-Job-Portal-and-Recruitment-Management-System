import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  Briefcase,
  Users,
  CheckCircle2,
  Calendar,
  Award,
  Building2,
  UserPlus,
  Trash2,
  Download,
  Clock,
  ClipboardCheck,
  ShieldCheck,
  ExternalLink,
  Edit,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api, downloadWithAuth } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Button, Card, EmptyState, KpiCard, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';

// ======================== EMPLOYER DASHBOARD ========================
export const EmployerDashboardPage: React.FC = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const navigate = useNavigate();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['employer-analytics', startDate, endDate],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (startDate) p.set('startDate', startDate);
      if (endDate) p.set('endDate', endDate);
      return (await api.get(`/reports/employer?${p.toString()}`)).data.data;
    },
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (isError || !data) {
    return (
      <EmptyState
        title="Unable to load Employer Dashboard"
        description="Please verify your connection and try again."
        action={<Button onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  const k = data.kpis || {};
  const funnel = (data.pipelineFunnel || []).map((f: { stage: string; count: number }) => ({
    stage: f.stage.replace(/_/g, ' '),
    count: f.count,
  }));
  const r = data.recentActivity || {};

  const ClickKpi: React.FC<{ to: string; label: string; value: string | number; icon: React.ReactNode; accent?: string; subtitle?: string }> = ({
    to,
    label,
    value,
    icon,
    accent,
    subtitle,
  }) => (
    <div onClick={() => navigate(to)} className="cursor-pointer transition-transform hover:-translate-y-0.5">
      <KpiCard label={label} value={value} icon={icon} accentColor={accent} subtitle={subtitle} />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-primary">Employer Recruitment Overview</h2>
          <p className="text-xs text-text-secondary">Organization-scoped hiring KPIs and pipeline analytics</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-2.5 py-1.5 border rounded-lg bg-white" />
          <span className="text-text-secondary">to</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-2.5 py-1.5 border rounded-lg bg-white" />
          {(startDate || endDate) && (
            <Button variant="outline" size="sm" onClick={() => { setStartDate(''); setEndDate(''); }}>Reset</Button>
          )}
        </div>
      </div>

      {/* 13 Dynamic KPI Cards */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <ClickKpi to="/employer/jobs" label="Total Vacancies" value={k.totalJobs ?? 0} icon={<Briefcase className="w-5 h-5" />} />
          <ClickKpi to="/employer/jobs" label="Active Vacancies" value={k.activeJobs ?? 0} icon={<CheckCircle2 className="w-5 h-5" />} accent="bg-teal-50 text-accent" />
          <ClickKpi to="/employer/jobs" label="Pending Approval" value={k.pendingApprovalJobs ?? 0} icon={<Clock className="w-5 h-5" />} accent="bg-amber-50 text-amber-600" />
          <ClickKpi to="/employer/jobs" label="Closed / Expired" value={k.closedJobs ?? 0} icon={<Briefcase className="w-5 h-5" />} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <ClickKpi to="/employer/applications" label="Total Applications" value={k.totalApplicants ?? 0} icon={<Users className="w-5 h-5" />} />
          <ClickKpi to="/employer/applications" label="New Applications" value={k.newApplications ?? 0} icon={<Users className="w-5 h-5" />} />
          <ClickKpi to="/employer/pipeline" label="Shortlisted" value={k.shortlistedCount ?? 0} icon={<Award className="w-5 h-5" />} accent="bg-teal-50 text-accent" />
          <ClickKpi to="/employer/assessments" label="Assigned Assessments" value={k.assignedAssessments ?? 0} icon={<ClipboardCheck className="w-5 h-5" />} />
          <ClickKpi to="/employer/assessment-results" label="Completed Assessments" value={k.completedAssessments ?? 0} icon={<ClipboardCheck className="w-5 h-5" />} accent="bg-teal-50 text-accent" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <ClickKpi to="/employer/interviews" label="Upcoming Interviews" value={k.scheduledInterviews ?? 0} icon={<Calendar className="w-5 h-5" />} />
          <ClickKpi to="/employer/offers" label="Offers Released" value={k.offersReleased ?? 0} icon={<Award className="w-5 h-5" />} />
          <ClickKpi to="/employer/offers" label="Offers Accepted" value={k.offersAccepted ?? 0} subtitle={`Acceptance: ${k.offerAcceptanceRate ?? 0}%`} icon={<CheckCircle2 className="w-5 h-5" />} accent="bg-teal-50 text-accent" />
          <ClickKpi to="/employer/hired" label="Successful Hires" value={k.hiredCount ?? 0} subtitle={`Avg: ${k.avgTimeToHireDays ?? 0}d • Conv: ${k.conversionRate ?? 0}%`} icon={<Building2 className="w-5 h-5" />} accent="bg-teal-50 text-accent" />
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-primary mb-4">Recruitment Conversion Funnel</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnel}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="stage" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#14B8A6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="text-sm font-semibold text-primary mb-4">Monthly Application Trends</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.monthlyApps || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#2563EB" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-4 space-y-2">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-semibold uppercase text-text-secondary">Recent Jobs</h4>
            <Link to="/employer/jobs" className="text-xs text-secondary hover:underline">All</Link>
          </div>
          {(r.recentJobs || []).map((j: any) => (
            <Link key={j._id} to={`/employer/jobs/${j._id}`} className="block text-xs border-b border-surface-border pb-1.5">
              <p className="font-medium text-primary truncate">{j.title}</p>
              <StatusBadge status={j.status} />
            </Link>
          ))}
        </Card>

        <Card className="p-4 space-y-2">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-semibold uppercase text-text-secondary">Recent Applications</h4>
            <Link to="/employer/applications" className="text-xs text-secondary hover:underline">All</Link>
          </div>
          {(r.recentApplications || []).map((a: any) => (
            <Link key={a._id} to={`/employer/candidates/${a.candidateId?._id}`} className="block text-xs border-b border-surface-border pb-1.5">
              <p className="font-medium text-primary truncate">{a.candidateId?.fullName}</p>
              <p className="text-text-secondary truncate">{a.jobId?.title}</p>
            </Link>
          ))}
        </Card>

        <Card className="p-4 space-y-2">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-semibold uppercase text-text-secondary">Upcoming Interviews</h4>
            <Link to="/employer/interviews" className="text-xs text-secondary hover:underline">All</Link>
          </div>
          {(r.upcomingInterviewsList || []).map((iv: any) => (
            <div key={iv._id} className="text-xs border-b border-surface-border pb-1.5">
              <p className="font-medium text-primary truncate">{iv.candidateId?.fullName}</p>
              <p className="text-text-secondary">{new Date(iv.interviewDate).toLocaleDateString()} {iv.startTime}</p>
            </div>
          ))}
        </Card>

        <Card className="p-4 space-y-2">
          <div className="flex justify-between items-center">
            <h4 className="text-xs font-semibold uppercase text-text-secondary">Recent Hires</h4>
            <Link to="/employer/hired" className="text-xs text-secondary hover:underline">All</Link>
          </div>
          {(r.recentHires || []).map((h: any) => (
            <div key={h._id} className="text-xs border-b border-surface-border pb-1.5">
              <p className="font-medium text-primary truncate">{h.candidateId?.fullName}</p>
              <p className="text-text-secondary truncate">{h.jobId?.title}</p>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

// ======================== COMPANY PROFILE ========================
export const EmployerCompanyPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['employer-company'],
    queryFn: async () => (await api.get('/employers/company')).data.data,
  });

  const [form, setForm] = useState<any>(null);
  useEffect(() => {
    if (data?.company) {
      const c = data.company;
      setForm({
        name: c.name || '',
        logoUrl: c.logoUrl || '',
        industry: c.industry || '',
        companySize: c.companySize || '',
        foundedYear: c.foundedYear || '',
        headquarters: c.headquarters || '',
        branchLocations: (c.branchLocations || []).join(', '),
        contactEmail: c.contactEmail || '',
        contactPhone: c.contactPhone || '',
        website: c.website || '',
        linkedin: c.socialLinks?.linkedin || '',
        twitter: c.socialLinks?.twitter || '',
        github: c.socialLinks?.github || '',
        description: c.description || '',
        culture: c.culture || '',
        benefits: (c.benefits || []).join(', '),
      });
    }
  }, [data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      api.put('/employers/company', {
        name: form.name,
        logoUrl: form.logoUrl,
        industry: form.industry,
        companySize: form.companySize,
        foundedYear: form.foundedYear ? Number(form.foundedYear) : undefined,
        headquarters: form.headquarters,
        branchLocations: form.branchLocations.split(',').map((s: string) => s.trim()).filter(Boolean),
        contactEmail: form.contactEmail,
        contactPhone: form.contactPhone,
        website: form.website,
        socialLinks: { linkedin: form.linkedin, twitter: form.twitter, github: form.github },
        description: form.description,
        culture: form.culture,
        benefits: form.benefits.split(',').map((s: string) => s.trim()).filter(Boolean),
      }),
    onSuccess: () => {
      toast.success('Company profile updated');
      queryClient.invalidateQueries({ queryKey: ['employer-company'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Update failed'),
  });

  if (isLoading || !form) return <Skeleton className="h-80" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-primary">Company Profile Management</h2>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-text-secondary">Verification Status:</span>
            <StatusBadge status={data.company.verificationStatus} />
          </div>
        </div>
        <div className="flex gap-2">
          <Link to={`/companies/${data.company.slug}`} target="_blank">
            <Button variant="outline" size="sm"><ExternalLink className="w-4 h-4" /> Preview Public Profile</Button>
          </Link>
          <Button onClick={() => updateMutation.mutate()} loading={updateMutation.isPending}>Save Changes</Button>
        </div>
      </div>

      <Card className="p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div><label className="block text-xs font-medium mb-1">Company Name</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Industry</label><input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Company Size</label><input value={form.companySize} onChange={(e) => setForm({ ...form, companySize: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Founded Year</label><input type="number" value={form.foundedYear} onChange={(e) => setForm({ ...form, foundedYear: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Headquarters</label><input value={form.headquarters} onChange={(e) => setForm({ ...form, headquarters: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Branch Locations (comma-separated)</label><input value={form.branchLocations} onChange={(e) => setForm({ ...form, branchLocations: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Official Email</label><input value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Contact Number</label><input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Website</label><input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Logo URL</label><input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">LinkedIn URL</label><input value={form.linkedin} onChange={(e) => setForm({ ...form, linkedin: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">GitHub / Twitter URL</label><input value={form.github} onChange={(e) => setForm({ ...form, github: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
        </div>
        <div><label className="block text-xs font-medium mb-1">Description</label><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" /></div>
        <div><label className="block text-xs font-medium mb-1">Culture</label><textarea rows={2} value={form.culture} onChange={(e) => setForm({ ...form, culture: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" /></div>
        <div><label className="block text-xs font-medium mb-1">Employee Benefits (comma-separated)</label><input value={form.benefits} onChange={(e) => setForm({ ...form, benefits: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" /></div>
      </Card>
    </div>
  );
};

// ======================== COMPANY VERIFICATION ========================
export const EmployerVerificationPage: React.FC = () => {
  const [docName, setDocName] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [notes, setNotes] = useState('');
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['employer-company'],
    queryFn: async () => (await api.get('/employers/company')).data.data,
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      api.post('/employers/company/verification', {
        verificationDocuments: docName && docUrl ? [{ name: docName, url: docUrl }] : undefined,
        notes,
      }),
    onSuccess: () => {
      toast.success('Verification request submitted to Admin');
      setDocName('');
      setDocUrl('');
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['employer-company'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Submission failed'),
  });

  if (isLoading) return <Skeleton className="h-64" />;
  const company = data?.company;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-primary flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-secondary" /> Company Verification
          </h2>
          <p className="text-xs text-text-secondary">Only verified companies can publish live job vacancies.</p>
        </div>
        <StatusBadge status={company?.verificationStatus || 'pending'} />
      </div>

      {company?.verificationNotes && (
        <Card className="p-4 bg-amber-50 border-amber-200 text-xs text-amber-900">
          <strong>Admin Remarks:</strong> {company.verificationNotes}
        </Card>
      )}

      <Card className="p-5 space-y-3">
        <h3 className="font-semibold text-sm text-primary">Submit / Update Verification Documents</h3>
        <form onSubmit={(e) => { e.preventDefault(); submitMutation.mutate(); }} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required placeholder="Document Name (e.g. Business Registration)" value={docName} onChange={(e) => setDocName(e.target.value)} className="px-3 py-2 text-sm border rounded-lg" />
          <input required placeholder="Document URL / Reference" value={docUrl} onChange={(e) => setDocUrl(e.target.value)} className="px-3 py-2 text-sm border rounded-lg" />
          <input placeholder="Notes for Admin" value={notes} onChange={(e) => setNotes(e.target.value)} className="px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={submitMutation.isPending} className="sm:col-span-3 w-fit">Submit Verification Request</Button>
        </form>
      </Card>

      <Card className="p-5">
        <h3 className="font-semibold text-sm text-primary mb-3">Verification History</h3>
        {!company?.verificationHistory?.length ? (
          <p className="text-xs text-text-secondary">No verification events recorded yet.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {company.verificationHistory.map((h: any, i: number) => (
              <div key={i} className="flex flex-wrap justify-between border-b border-surface-border py-2">
                <span><StatusBadge status={h.previousStatus} /> → <StatusBadge status={h.updatedStatus} /> ({h.adminName}) {h.reason ? `— ${h.reason}` : ''}</span>
                <span className="text-text-secondary">{new Date(h.changedAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

// ======================== RECRUITMENT TEAM ========================
export const EmployerTeamPage: React.FC = () => {
  const [form, setForm] = useState({ name: '', email: '', roleTitle: 'Technical Recruiter' });
  const [editMember, setEditMember] = useState<any>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: members } = useQuery({
    queryKey: ['employer-team'],
    queryFn: async () => (await api.get('/employers/team')).data.data,
  });

  const addMutation = useMutation({
    mutationFn: () => api.post('/employers/team', form),
    onSuccess: () => {
      toast.success('Team member added');
      setForm({ name: '', email: '', roleTitle: 'Technical Recruiter' });
      queryClient.invalidateQueries({ queryKey: ['employer-team'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Could not add team member'),
  });

  const editMutation = useMutation({
    mutationFn: () => api.put(`/employers/team/${editMember._id}`, { roleTitle: editMember.roleTitle, status: editMember.status }),
    onSuccess: () => {
      toast.success('Team member updated');
      setEditMember(null);
      queryClient.invalidateQueries({ queryKey: ['employer-team'] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/employers/team/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['employer-team'] }),
  });

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-primary">Recruitment Team Management</h2>
      <Card className="p-5">
        <form onSubmit={(e) => { e.preventDefault(); addMutation.mutate(); }} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input required type="email" placeholder="Work Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <input required placeholder="Role Title" value={form.roleTitle} onChange={(e) => setForm({ ...form, roleTitle: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={addMutation.isPending}><UserPlus className="w-4 h-4" /> Invite Member</Button>
        </form>
      </Card>

      <Card className="divide-y divide-surface-border">
        {(members || []).map((m: any) => (
          <div key={m._id} className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-sm text-primary">{m.name}</p>
              <p className="text-xs text-text-secondary">{m.email} • {m.roleTitle} • Added {new Date(m.createdAt).toLocaleDateString()}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={m.status} />
              <Button variant="ghost" size="sm" onClick={() => setEditMember({ ...m })}><Edit className="w-4 h-4" /></Button>
              <Button variant="ghost" size="sm" onClick={() => removeMutation.mutate(m._id)}><Trash2 className="w-4 h-4 text-red-600" /></Button>
            </div>
          </div>
        ))}
      </Card>

      <Modal open={Boolean(editMember)} onClose={() => setEditMember(null)} title="Edit Team Member">
        {editMember && (
          <form onSubmit={(e) => { e.preventDefault(); editMutation.mutate(); }} className="space-y-3">
            <input required value={editMember.roleTitle} onChange={(e) => setEditMember({ ...editMember, roleTitle: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            <select value={editMember.status} onChange={(e) => setEditMember({ ...editMember, status: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <Button type="submit" loading={editMutation.isPending} className="w-full">Save</Button>
          </form>
        )}
      </Modal>
    </div>
  );
};

// ======================== REPORTS & EMPLOYER PROFILE ========================
export const EmployerReportsPage: React.FC = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const toast = useToast();
  const { data } = useQuery({
    queryKey: ['employer-analytics-report', startDate, endDate],
    queryFn: async () => (await api.get(`/reports/employer?startDate=${startDate}&endDate=${endDate}`)).data.data,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-primary">Recruitment Reports & Analytics</h2>
        <div className="flex flex-wrap gap-2 items-center">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white" />
          <Button variant="outline" size="sm" onClick={() => downloadWithAuth('/reports/export/applications?format=csv', 'applications-report.csv').catch(() => toast.error('Export failed'))}>
            <Download className="w-4 h-4" /> Export CSV
          </Button>
          <Button size="sm" onClick={() => downloadWithAuth('/reports/export/applications?format=xlsx', 'applications-report.xlsx').catch(() => toast.error('Export failed'))}>
            <Download className="w-4 h-4" /> Export Excel
          </Button>
        </div>
      </div>

      <Card className="p-6">
        <h3 className="font-semibold text-primary mb-3">Recruitment Funnel & Conversion Metrics</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div><p className="text-text-secondary text-xs">Total Applicants</p><p className="font-bold text-lg">{data?.kpis?.totalApplicants ?? 0}</p></div>
          <div><p className="text-text-secondary text-xs">Shortlisted</p><p className="font-bold text-lg">{data?.kpis?.shortlistedCount ?? 0}</p></div>
          <div><p className="text-text-secondary text-xs">Offers Accepted</p><p className="font-bold text-lg">{data?.kpis?.offersAccepted ?? 0}</p></div>
          <div><p className="text-text-secondary text-xs">Hired (Conv: {data?.kpis?.conversionRate ?? 0}%)</p><p className="font-bold text-lg">{data?.kpis?.hiredCount ?? 0}</p></div>
        </div>
      </Card>
    </div>
  );
};

export const EmployerProfilePage: React.FC = () => {
  const { updateUser } = useAuthStore();
  const toast = useToast();
  const { data, isLoading } = useQuery({
    queryKey: ['employer-my-profile'],
    queryFn: async () => (await api.get('/employers/profile')).data.data,
  });

  const [form, setForm] = useState({ fullName: '', phone: '', designation: '', department: '', workPhone: '' });
  useEffect(() => {
    if (data?.user) {
      setForm({
        fullName: data.user.fullName || '',
        phone: data.user.phone || '',
        designation: data.employerProfile?.designation || '',
        department: data.employerProfile?.department || '',
        workPhone: data.employerProfile?.workPhone || '',
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () => api.put('/employers/profile', form),
    onSuccess: () => {
      updateUser({ fullName: form.fullName });
      toast.success('Profile updated');
    },
  });

  if (isLoading) return <Skeleton className="h-64" />;

  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-xl font-bold text-primary">My Recruiter Profile</h2>
      <Card className="p-6 space-y-4 text-sm">
        <div><label className="block text-xs font-medium mb-1">Full Name</label><input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
        <div><label className="block text-xs font-medium mb-1">Designation</label><input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
        <div><label className="block text-xs font-medium mb-1">Department</label><input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
        <div><label className="block text-xs font-medium mb-1">Work Phone</label><input value={form.workPhone} onChange={(e) => setForm({ ...form, workPhone: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
        <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>Save Profile</Button>
      </Card>
    </div>
  );
};
