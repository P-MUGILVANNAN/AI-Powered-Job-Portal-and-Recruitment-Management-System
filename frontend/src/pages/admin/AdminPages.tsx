import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Building2,
  Briefcase,
  FileText,
  Calendar,
  Award,
  Activity,
  Download,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api, downloadWithAuth } from '../../services/api';
import { Button, Card, KpiCard, Pagination, Skeleton, StatusBadge, useToast } from '../../components/ui';

export const AdminDashboardPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard')).data.data,
  });

  if (isLoading) return <Skeleton className="h-96" />;

  const kpis = data?.kpis || {};
  const aiHealth = data?.aiHealth || { status: 'unknown', modelsLoaded: false };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Users" value={kpis.totalUsers ?? 0} icon={<Users className="w-5 h-5" />} />
        <KpiCard label="Job Seekers" value={kpis.totalJobSeekers ?? 0} icon={<Users className="w-5 h-5" />} accentColor="bg-teal-50 text-accent" />
        <KpiCard label="Employers" value={kpis.totalEmployers ?? 0} icon={<Building2 className="w-5 h-5" />} />
        <KpiCard label="Verified Companies" value={kpis.verifiedCompanies ?? 0} icon={<Building2 className="w-5 h-5" />} accentColor="bg-teal-50 text-accent" />
        <KpiCard label="Active Jobs" value={kpis.activeJobs ?? 0} icon={<Briefcase className="w-5 h-5" />} />
        <KpiCard label="Total Applications" value={kpis.totalApplications ?? 0} icon={<FileText className="w-5 h-5" />} />
        <KpiCard label="Scheduled Interviews" value={kpis.scheduledInterviews ?? 0} icon={<Calendar className="w-5 h-5" />} />
        <KpiCard label="Successful Placements" value={kpis.successfulPlacements ?? 0} icon={<Award className="w-5 h-5" />} accentColor="bg-teal-50 text-accent" />
      </div>

      <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Activity className="w-5 h-5 text-secondary" />
          <div>
            <h3 className="font-semibold text-primary text-sm">Python AI/ML Microservice Status</h3>
            <p className="text-xs text-text-secondary">
              Models Loaded: {aiHealth.modelsLoaded ? 'Yes' : 'No'} • Backend: {aiHealth.details?.embedding_backend || 'N/A'}
            </p>
          </div>
        </div>
        <StatusBadge status={aiHealth.status === 'healthy' ? 'active' : 'suspended'} />
      </Card>
    </div>
  );
};

export const AdminUsersPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [role, setRole] = useState('');
  const [search, setSearch] = useState('');
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', page, role, search],
    queryFn: async () => (await api.get(`/admin/users?page=${page}&limit=10&role=${role}&search=${search}`)).data,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/admin/users/${id}/status`, { status }),
    onSuccess: () => {
      toast.success('User status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-primary">User Management</h2>
        <div className="flex gap-2">
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name/email..." className="px-3 py-1.5 text-sm border rounded-lg" />
          <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="px-3 py-1.5 text-sm border rounded-lg bg-white">
            <option value="">All Roles</option>
            <option value="job_seeker">Job Seeker</option>
            <option value="employer">Employer</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-surface-border text-xs text-text-secondary uppercase">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {(data?.data || []).map((u: any) => (
                <tr key={u._id}>
                  <td className="px-4 py-3 font-medium text-primary">{u.fullName}</td>
                  <td className="px-4 py-3 text-text-secondary">{u.email}</td>
                  <td className="px-4 py-3 capitalize">{u.role.replace('_', ' ')}</td>
                  <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {u.status !== 'active' ? (
                      <Button size="sm" onClick={() => statusMutation.mutate({ id: u._id, status: 'active' })}>Activate</Button>
                    ) : (
                      u.role !== 'super_admin' && (
                        <Button size="sm" variant="danger" onClick={() => statusMutation.mutate({ id: u._id, status: 'suspended' })}>Suspend</Button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 pb-4">
            <Pagination pagination={data?.pagination} onPageChange={setPage} />
          </div>
        </Card>
      )}
    </div>
  );
};

export const AdminCompaniesPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-companies', page],
    queryFn: async () => (await api.get(`/admin/companies?page=${page}&limit=10`)).data,
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, verificationStatus }: { id: string; verificationStatus: string }) =>
      api.patch(`/admin/companies/${id}/verify`, { verificationStatus }),
    onSuccess: () => {
      toast.success('Company verification updated');
      queryClient.invalidateQueries({ queryKey: ['admin-companies'] });
    },
  });

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-primary">Company Verification & Management</h2>
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-surface-border text-xs text-text-secondary uppercase">
              <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Industry</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {(data?.data || []).map((c: any) => (
                <tr key={c._id}>
                  <td className="px-4 py-3 font-medium text-primary">{c.name}</td>
                  <td className="px-4 py-3 text-text-secondary">{c.industry}</td>
                  <td className="px-4 py-3 text-text-secondary">{c.headquarters}</td>
                  <td className="px-4 py-3"><StatusBadge status={c.verificationStatus} /></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {c.verificationStatus !== 'approved' && (
                      <Button size="sm" onClick={() => verifyMutation.mutate({ id: c._id, verificationStatus: 'approved' })}>Approve</Button>
                    )}
                    {c.verificationStatus !== 'rejected' && (
                      <Button size="sm" variant="danger" onClick={() => verifyMutation.mutate({ id: c._id, verificationStatus: 'rejected' })}>Reject</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 pb-4"><Pagination pagination={data?.pagination} onPageChange={setPage} /></div>
        </Card>
      )}
    </div>
  );
};

export const AdminJobsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin-jobs', page],
    queryFn: async () => (await api.get(`/admin/jobs?page=${page}&limit=10`)).data,
  });

  const moderateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      api.patch(`/admin/jobs/${id}`, payload),
    onSuccess: () => {
      toast.success('Job updated');
      queryClient.invalidateQueries({ queryKey: ['admin-jobs'] });
    },
  });

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-primary">Job Moderation</h2>
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-surface-border text-xs text-text-secondary uppercase">
              <tr>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {(data?.data || []).map((j: any) => (
                <tr key={j._id}>
                  <td className="px-4 py-3 font-medium text-primary">{j.title}</td>
                  <td className="px-4 py-3 text-text-secondary">{j.companyId?.name}</td>
                  <td className="px-4 py-3"><StatusBadge status={j.status} /></td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Button size="sm" variant="outline" onClick={() => moderateMutation.mutate({ id: j._id, payload: { isFeatured: !j.isFeatured } })}>
                      {j.isFeatured ? 'Unfeature' : 'Feature'}
                    </Button>
                    {j.status !== 'closed' && (
                      <Button size="sm" variant="danger" onClick={() => moderateMutation.mutate({ id: j._id, payload: { status: 'closed' } })}>Close</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 pb-4"><Pagination pagination={data?.pagination} onPageChange={setPage} /></div>
        </Card>
      )}
    </div>
  );
};

export const AdminReportsPage: React.FC = () => {
  const toast = useToast();
  const { data } = useQuery({
    queryKey: ['admin-system-reports'],
    queryFn: async () => (await api.get('/reports/system')).data.data,
  });

  const appChart = (data?.applicationsByStatus || []).map((x: { _id: string; count: number }) => ({
    status: x._id.replace(/_/g, ' '),
    count: x.count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-primary">System Reports & Analytics</h2>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadWithAuth('/reports/export/applications?format=csv', 'system-applications.csv').catch(() => toast.error('Export failed'))}
          >
            <Download className="w-4 h-4" /> Export CSV
          </Button>
          <Button
            size="sm"
            onClick={() => downloadWithAuth('/reports/export/applications?format=xlsx', 'system-applications.xlsx').catch(() => toast.error('Export failed'))}
          >
            <Download className="w-4 h-4" /> Export Excel
          </Button>
        </div>
      </div>

      <Card className="p-5">
        <h3 className="font-semibold text-primary mb-4">Applications by Status</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={appChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="status" tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};

export const AdminGovernancePage: React.FC<{
  section:
    | 'categories'
    | 'skills'
    | 'applications'
    | 'offers'
    | 'analyses'
    | 'testimonials'
    | 'faqs'
    | 'articles'
    | 'enquiries'
    | 'complaints'
    | 'audit'
    | 'settings';
}> = ({ section }) => {
  const [page, setPage] = useState(1);
  const [nameInput, setNameInput] = useState('');
  const toast = useToast();
  const queryClient = useQueryClient();

  const endpointMap: Record<string, string> = {
    categories: '/job-categories',
    skills: '/skills',
    applications: `/admin/applications?page=${page}`,
    offers: `/admin/offers?page=${page}`,
    analyses: `/admin/resume-analyses?page=${page}`,
    testimonials: '/public/testimonials',
    faqs: '/public/faqs',
    articles: `/public/career-articles?page=${page}`,
    enquiries: `/admin/enquiries?page=${page}`,
    complaints: `/admin/complaints?page=${page}`,
    audit: `/admin/audit-logs?page=${page}`,
    settings: '/settings',
  };

  const { data, isLoading } = useQuery({
    queryKey: ['admin-gov', section, page],
    queryFn: async () => (await api.get(endpointMap[section])).data,
  });

  const addCatMutation = useMutation({
    mutationFn: async () => {
      if (section === 'skills') {
        await api.post('/admin/skills', { name: nameInput, category: 'Technical', type: 'technical' });
      } else {
        await api.post('/admin/job-categories', { name: nameInput, isTrending: true });
      }
    },
    onSuccess: () => {
      toast.success(section === 'skills' ? 'Skill added' : 'Category added');
      setNameInput('');
      queryClient.invalidateQueries({ queryKey: ['admin-gov', section] });
    },
  });

  const rows = data?.data || [];

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-primary capitalize">{section} Management</h2>

      {(section === 'categories' || section === 'skills') && (
        <Card className="p-4 flex gap-2">
          <input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder={section === 'skills' ? 'New skill name...' : 'New category name...'}
            className="flex-1 px-3 py-2 text-sm border rounded-lg"
          />
          <Button onClick={() => addCatMutation.mutate()} disabled={!nameInput.trim()}>
            Add {section === 'skills' ? 'Skill' : 'Category'}
          </Button>
        </Card>
      )}

      {isLoading ? (
        <Skeleton className="h-48" />
      ) : (
        <Card className="divide-y divide-surface-border">
          {rows.map((item: any) => (
            <div key={item._id} className="p-4 flex items-center justify-between text-sm gap-4">
              <div>
                <p className="font-semibold text-primary">
                  {item.name ||
                    item.title ||
                    item.question ||
                    item.authorName ||
                    item.designation ||
                    item.subject ||
                    item.action ||
                    item.key ||
                    item.candidateId?.fullName ||
                    'Record'}
                </p>
                <p className="text-xs text-text-secondary">
                  {item.email ||
                    item.jobId?.title ||
                    item.companyName ||
                    item.category ||
                    item.description ||
                    item.resourceType ||
                    (item.overallScore != null ? `Overall Score: ${item.overallScore}%` : '') ||
                    String(item.value ?? '')}
                </p>
              </div>
              {item.status && <StatusBadge status={item.status} />}
            </div>
          ))}
        </Card>
      )}
      <Pagination pagination={data?.pagination} onPageChange={setPage} />
    </div>
  );
};
