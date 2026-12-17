import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, Edit, Plus, Trash2, Download } from 'lucide-react';
import { api, downloadWithAuth } from '../../services/api';
import { Button, Card, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { AdminDataTable, ColumnDef, ConfirmDialog } from '../../components/AdminDataTable';

// ======================== JOB MANAGEMENT ========================
export const AdminJobsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editJobId, setEditJobId] = useState<string | null>(null);
  const [form, setForm] = useState<any>({
    title: '',
    companyId: '',
    categoryId: '',
    description: '',
    requiredSkills: '',
    location: 'Remote',
    workMode: 'remote',
    employmentType: 'full_time',
    experienceLevel: 'mid',
    minExperienceYears: 1,
    maxExperienceYears: 5,
    minSalary: 60000,
    maxSalary: 110000,
    salaryCurrency: 'USD',
    numberOfVacancies: 1,
    applicationDeadline: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    status: 'published',
  });

  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-jobs', page, limit, status, workMode, search],
    queryFn: async () =>
      (await api.get(`/admin/jobs?page=${page}&limit=${limit}&status=${status}&workMode=${workMode}&search=${search}`)).data,
  });

  const { data: companies } = useQuery({
    queryKey: ['admin-companies-dropdown'],
    queryFn: async () => (await api.get('/admin/companies?limit=100')).data.data,
  });

  const { data: categories } = useQuery({
    queryKey: ['admin-categories-dropdown'],
    queryFn: async () => (await api.get('/job-categories')).data.data,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        companyId: form.companyId || companies?.[0]?._id,
        categoryId: form.categoryId || categories?.[0]?._id,
        requiredSkills: typeof form.requiredSkills === 'string'
          ? form.requiredSkills.split(',').map((s: string) => s.trim()).filter(Boolean)
          : form.requiredSkills,
        minExperienceYears: Number(form.minExperienceYears),
        maxExperienceYears: Number(form.maxExperienceYears),
        minSalary: Number(form.minSalary),
        maxSalary: Number(form.maxSalary),
        numberOfVacancies: Number(form.numberOfVacancies) || 1,
      };
      return editJobId ? api.patch(`/admin/jobs/${editJobId}`, payload) : api.post('/admin/jobs', payload);
    },
    onSuccess: () => {
      toast.success(editJobId ? 'Job updated' : 'Job created');
      setModalOpen(false);
      setEditJobId(null);
      queryClient.invalidateQueries({ queryKey: ['admin-jobs'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Save failed'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: string }) =>
      api.patch(`/admin/jobs/${id}`, { status: nextStatus }),
    onSuccess: () => {
      toast.success('Job status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-jobs'] });
    },
  });

  const openEdit = (j: any) => {
    setEditJobId(j._id);
    setForm({
      title: j.title || '',
      companyId: j.companyId?._id || j.companyId || '',
      categoryId: j.categoryId?._id || j.categoryId || '',
      description: j.description || '',
      requiredSkills: (j.requiredSkills || []).join(', '),
      location: j.location || '',
      workMode: j.workMode || 'remote',
      employmentType: j.employmentType || 'full_time',
      experienceLevel: j.experienceLevel || 'mid',
      minExperienceYears: j.minExperienceYears ?? 0,
      maxExperienceYears: j.maxExperienceYears ?? 5,
      minSalary: j.minSalary ?? 0,
      maxSalary: j.maxSalary ?? 0,
      salaryCurrency: j.salaryCurrency || 'USD',
      numberOfVacancies: j.numberOfVacancies ?? 1,
      applicationDeadline: j.applicationDeadline ? new Date(j.applicationDeadline).toISOString().slice(0, 10) : '',
      status: j.status || 'published',
    });
    setModalOpen(true);
  };

  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'Job Title', render: (j) => <Link to={`/admin/jobs/${j._id}`} className="font-semibold text-secondary hover:underline">{j.title}</Link> },
    { key: 'company', header: 'Company', render: (j) => <span className="text-xs font-medium">{j.companyId?.name || 'Not Available'}</span> },
    { key: 'category', header: 'Category', render: (j) => <span className="text-xs">{j.categoryId?.name || 'Uncategorized'}</span> },
    { key: 'location', header: 'Location', render: (j) => <span className="text-xs">{j.location} ({j.workMode})</span> },
    { key: 'exp', header: 'Experience', render: (j) => <span className="text-xs">{j.minExperienceYears}-{j.maxExperienceYears} yrs</span> },
    { key: 'salary', header: 'Salary', render: (j) => <span className="text-xs">{j.maxSalary ? `${j.salaryCurrency} ${j.minSalary?.toLocaleString()}-${j.maxSalary?.toLocaleString()}` : 'Not Disclosed'}</span> },
    { key: 'apps', header: 'Apps', render: (j) => <span className="text-xs font-semibold">{j.applicationsCount ?? 0}</span> },
    { key: 'deadline', header: 'Deadline', render: (j) => <span className="text-xs">{new Date(j.applicationDeadline).toLocaleDateString()}</span> },
    { key: 'status', header: 'Status', render: (j) => <StatusBadge status={j.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (j) => (
        <div className="flex items-center justify-end gap-1">
          <Link to={`/admin/jobs/${j._id}`}><Button size="sm" variant="ghost"><Eye className="w-3.5 h-3.5" /></Button></Link>
          <Button size="sm" variant="ghost" onClick={() => openEdit(j)}><Edit className="w-3.5 h-3.5" /></Button>
          {j.status !== 'published' ? (
            <Button size="sm" onClick={() => statusMutation.mutate({ id: j._id, nextStatus: 'published' })}>Publish</Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ id: j._id, nextStatus: 'paused' })}>Pause</Button>
          )}
          {j.status !== 'closed' && (
            <Button size="sm" variant="ghost" onClick={() => statusMutation.mutate({ id: j._id, nextStatus: 'closed' })}>Close</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Job Vacancy Management"
        subtitle="Create, edit, approve, pause, close, and monitor job postings"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        headerActions={
          <Button size="sm" onClick={() => { setEditJobId(null); setModalOpen(true); }}>
            <Plus className="w-4 h-4" /> Add Job
          </Button>
        }
        filters={
          <>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
              <option value="">All Statuses</option>
              <option value="published">Published</option>
              <option value="pending_approval">Pending Approval</option>
              <option value="draft">Draft</option>
              <option value="paused">Paused</option>
              <option value="closed">Closed</option>
              <option value="rejected">Rejected</option>
              <option value="archived">Archived</option>
            </select>
            <select value={workMode} onChange={(e) => { setWorkMode(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
              <option value="">All Work Modes</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">Onsite</option>
            </select>
          </>
        }
        onResetFilters={() => { setStatus(''); setWorkMode(''); setSearch(''); setPage(1); }}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editJobId ? 'Edit Job Vacancy' : 'Create Job Vacancy'} maxWidth="max-w-2xl">
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Job Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 border rounded-lg" />
            <select value={form.companyId || companies?.[0]?._id || ''} onChange={(e) => setForm({ ...form, companyId: e.target.value })} className="px-3 py-2 border rounded-lg bg-white">
              {(companies || []).map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            <select value={form.categoryId || categories?.[0]?._id || ''} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="px-3 py-2 border rounded-lg bg-white">
              {(categories || []).map((c: any) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            <input required placeholder="Location *" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="px-3 py-2 border rounded-lg" />
            <select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })} className="px-3 py-2 border rounded-lg bg-white">
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">Onsite</option>
            </select>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 border rounded-lg bg-white">
              <option value="published">Published</option>
              <option value="pending_approval">Pending Approval</option>
              <option value="draft">Draft</option>
              <option value="paused">Paused</option>
              <option value="closed">Closed</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <input required placeholder="Required Skills (comma-separated)" value={form.requiredSkills} onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
          <textarea required rows={3} placeholder="Description *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input type="number" placeholder="Min Exp" value={form.minExperienceYears} onChange={(e) => setForm({ ...form, minExperienceYears: e.target.value })} className="px-3 py-2 border rounded-lg" />
            <input type="number" placeholder="Max Exp" value={form.maxExperienceYears} onChange={(e) => setForm({ ...form, maxExperienceYears: e.target.value })} className="px-3 py-2 border rounded-lg" />
            <input type="number" placeholder="Min Salary" value={form.minSalary} onChange={(e) => setForm({ ...form, minSalary: e.target.value })} className="px-3 py-2 border rounded-lg" />
            <input type="number" placeholder="Max Salary" value={form.maxSalary} onChange={(e) => setForm({ ...form, maxSalary: e.target.value })} className="px-3 py-2 border rounded-lg" />
          </div>
          <input type="date" value={form.applicationDeadline} onChange={(e) => setForm({ ...form, applicationDeadline: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
          <Button type="submit" loading={saveMutation.isPending} className="w-full">Save Job</Button>
        </form>
      </Modal>
    </>
  );
};

export const AdminJobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['admin-job-detail', id],
    queryFn: async () => (await api.get(`/admin/jobs/${id}`)).data.data,
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (!data?.job) return <div className="p-8 text-center">Job not found</div>;

  const { job, applications, stats } = data;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => navigate('/admin/jobs')}><ArrowLeft className="w-4 h-4" /> Back</Button>
        <h2 className="text-xl font-bold text-primary">{job.title}</h2>
        <StatusBadge status={job.status} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5 lg:col-span-2 space-y-3 text-sm">
          <p className="text-xs text-text-secondary">{job.companyId?.name} • {job.categoryId?.name} • {job.location} ({job.workMode})</p>
          <p className="whitespace-pre-line">{job.description}</p>
          <div className="text-xs"><strong>Required Skills:</strong> {job.requiredSkills?.join(', ')}</div>
          <div className="text-xs"><strong>Experience:</strong> {job.minExperienceYears}-{job.maxExperienceYears} yrs • <strong>Salary:</strong> {job.salaryCurrency} {job.minSalary?.toLocaleString()}-{job.maxSalary?.toLocaleString()}</div>
          <div className="text-xs"><strong>Deadline:</strong> {new Date(job.applicationDeadline).toLocaleDateString()}</div>
        </Card>
        <Card className="p-5 space-y-2 text-xs">
          <h3 className="font-semibold text-primary text-sm">Vacancy Statistics</h3>
          <p>Applications: <strong>{stats.totalApplications}</strong></p>
          <p>Shortlisted: <strong>{stats.shortlistedCount}</strong></p>
          <p>Hired: <strong>{stats.hiredCount}</strong></p>
          <div className="pt-2 border-t space-y-1">
            {applications?.slice(0, 6).map((a: any) => (
              <Link key={a._id} to={`/admin/applications/${a._id}`} className="block text-secondary hover:underline">
                {a.candidateId?.fullName} ({a.status})
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

// ======================== CATEGORIES & SKILLS ========================
export const AdminCategoriesPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', description: '', displayOrder: 0, isTrending: true, status: 'active' });
  const [confirmDel, setConfirmDel] = useState<any>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-categories', page, search],
    queryFn: async () => (await api.get(`/admin/job-categories?page=${page}&search=${search}`)).data,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      editId
        ? api.put(`/admin/job-categories/${editId}`, form)
        : api.post('/admin/job-categories', form),
    onSuccess: () => {
      toast.success(editId ? 'Category updated' : 'Category created');
      setModalOpen(false);
      setEditId(null);
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Save failed'),
  });

  const delMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/job-categories/${id}`),
    onSuccess: () => {
      toast.success('Category deleted');
      setConfirmDel(null);
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Cannot delete category'),
  });

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Category Name', render: (c) => <span className="font-semibold text-primary">{c.name}</span> },
    { key: 'slug', header: 'Slug', render: (c) => <span className="text-xs text-text-secondary">{c.slug}</span> },
    { key: 'jobs', header: 'Jobs', render: (c) => <span className="text-xs font-semibold">{c.totalJobs ?? 0}</span> },
    { key: 'order', header: 'Order', render: (c) => <span className="text-xs">{c.displayOrder ?? 0}</span> },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => { setEditId(c._id); setForm({ name: c.name, description: c.description || '', displayOrder: c.displayOrder || 0, isTrending: Boolean(c.isTrending), status: c.status }); setModalOpen(true); }}><Edit className="w-3.5 h-3.5" /></Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirmDel(c)}><Trash2 className="w-3.5 h-3.5 text-red-600" /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Job Categories"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        headerActions={<Button size="sm" onClick={() => { setEditId(null); setForm({ name: '', description: '', displayOrder: 0, isTrending: true, status: 'active' }); setModalOpen(true); }}><Plus className="w-4 h-4" /> Add Category</Button>}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Category' : 'Add Category'}>
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-3">
          <input required placeholder="Category Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <textarea placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <Button type="submit" loading={saveMutation.isPending} className="w-full">Save</Button>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(confirmDel)} onClose={() => setConfirmDel(null)} onConfirm={() => delMutation.mutate(confirmDel._id)} title="Delete Category" message={`Delete "${confirmDel?.name}"?`} loading={delMutation.isPending} />
    </>
  );
};

export const AdminSkillsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', category: 'Technical', type: 'technical', aliases: '', status: 'active' });
  const [confirmDel, setConfirmDel] = useState<any>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-skills', page, search],
    queryFn: async () => (await api.get(`/admin/skills?page=${page}&search=${search}`)).data,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { ...form, aliases: form.aliases.split(',').map((s) => s.trim()).filter(Boolean) };
      return editId ? api.put(`/admin/skills/${editId}`, payload) : api.post('/admin/skills', payload);
    },
    onSuccess: () => {
      toast.success(editId ? 'Skill updated' : 'Skill created');
      setModalOpen(false);
      setEditId(null);
      queryClient.invalidateQueries({ queryKey: ['admin-skills'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Save failed'),
  });

  const delMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/skills/${id}`),
    onSuccess: () => {
      toast.success('Skill deleted');
      setConfirmDel(null);
      queryClient.invalidateQueries({ queryKey: ['admin-skills'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Cannot delete skill'),
  });

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Skill Name', render: (s) => <span className="font-semibold text-primary">{s.name}</span> },
    { key: 'category', header: 'Category', render: (s) => <span className="text-xs">{s.category}</span> },
    { key: 'type', header: 'Type', render: (s) => <span className="text-xs capitalize">{s.type}</span> },
    { key: 'aliases', header: 'Aliases', render: (s) => <span className="text-xs text-text-secondary">{s.aliases?.join(', ') || 'None'}</span> },
    { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => { setEditId(s._id); setForm({ name: s.name, category: s.category, type: s.type, aliases: (s.aliases || []).join(', '), status: s.status }); setModalOpen(true); }}><Edit className="w-3.5 h-3.5" /></Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirmDel(s)}><Trash2 className="w-3.5 h-3.5 text-red-600" /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Skills Management"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        headerActions={<Button size="sm" onClick={() => { setEditId(null); setForm({ name: '', category: 'Technical', type: 'technical', aliases: '', status: 'active' }); setModalOpen(true); }}><Plus className="w-4 h-4" /> Add Skill</Button>}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Skill' : 'Add Skill'}>
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-3">
          <input required placeholder="Skill Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input placeholder="Category (e.g. Technical)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input placeholder="Aliases (comma-separated)" value={form.aliases} onChange={(e) => setForm({ ...form, aliases: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={saveMutation.isPending} className="w-full">Save</Button>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(confirmDel)} onClose={() => setConfirmDel(null)} onConfirm={() => delMutation.mutate(confirmDel._id)} title="Delete Skill" message={`Delete "${confirmDel?.name}"?`} loading={delMutation.isPending} />
    </>
  );
};

// ======================== APPLICATIONS & PIPELINE ========================
export const AdminApplicationsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-applications', page, limit, status, search],
    queryFn: async () => (await api.get(`/admin/applications?page=${page}&limit=${limit}&status=${status}&search=${search}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'candidate', header: 'Candidate', render: (a) => <span className="font-semibold text-primary">{a.candidateId?.fullName || 'Not Available'}</span> },
    { key: 'email', header: 'Email', render: (a) => <span className="text-xs text-text-secondary">{a.candidateId?.email}</span> },
    { key: 'company', header: 'Company', render: (a) => <span className="text-xs">{a.companyId?.name}</span> },
    { key: 'job', header: 'Job Title', render: (a) => <span className="text-xs font-medium">{a.jobId?.title}</span> },
    { key: 'applied', header: 'Applied', render: (a) => <span className="text-xs">{new Date(a.submittedAt || a.createdAt).toLocaleDateString()}</span> },
    { key: 'ai', header: 'AI Match', render: (a) => <span className="text-xs font-semibold">{a.aiMatchScore != null ? `${a.aiMatchScore}%` : 'N/A'}</span> },
    { key: 'assess', header: 'Assessment', render: (a) => <span className="text-xs">{a.assessmentScore != null ? `${a.assessmentScore}%` : 'N/A'}</span> },
    { key: 'iv', header: 'Interview', render: (a) => a.interviewStatus ? <StatusBadge status={a.interviewStatus} /> : <span className="text-xs text-text-secondary">None</span> },
    { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) => (
        <Link to={`/admin/applications/${a._id}`}>
          <Button size="sm" variant="outline"><Eye className="w-3.5 h-3.5" /> View</Button>
        </Link>
      ),
    },
  ];

  return (
    <AdminDataTable
      title="Application Management"
      columns={columns}
      data={data?.data || []}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.pagination}
      page={page}
      limit={limit}
      onPageChange={setPage}
      onLimitChange={(l) => { setLimit(l); setPage(1); }}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      filters={
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
          <option value="">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="interview_scheduled">Interview Scheduled</option>
          <option value="offer_released">Offer Released</option>
          <option value="hired">Hired</option>
          <option value="rejected">Rejected</option>
          <option value="withdrawn">Withdrawn</option>
        </select>
      }
      onResetFilters={() => { setStatus(''); setSearch(''); setPage(1); }}
    />
  );
};

export const AdminApplicationDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [nextStatus, setNextStatus] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-app-detail', id],
    queryFn: async () => (await api.get(`/admin/applications/${id}`)).data.data,
  });

  const statusMutation = useMutation({
    mutationFn: () => api.patch(`/admin/applications/${id}/status`, { status: nextStatus }),
    onSuccess: () => {
      toast.success('Application status updated & synchronized');
      queryClient.invalidateQueries({ queryKey: ['admin-app-detail', id] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Status update failed'),
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (!data?.application) return <div className="p-8 text-center">Application not found</div>;

  const { application: app, history, screening, interviews, offer, assessmentResults } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/admin/applications')}><ArrowLeft className="w-4 h-4" /> Back</Button>
          <h2 className="text-xl font-bold text-primary">{app.candidateId?.fullName} — {app.jobId?.title}</h2>
          <StatusBadge status={app.status} />
        </div>
        <div className="flex items-center gap-2">
          <select value={nextStatus || app.status} onChange={(e) => setNextStatus(e.target.value)} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
            {['submitted', 'under_review', 'shortlisted', 'assessment_scheduled', 'interview_scheduled', 'selected', 'offer_released', 'hired', 'rejected'].map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
            ))}
          </select>
          <Button size="sm" onClick={() => statusMutation.mutate()} loading={statusMutation.isPending}>Update Status</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        <Card className="p-5 space-y-2">
          <h3 className="font-semibold text-primary text-sm">Candidate & Resume</h3>
          <p><strong>Candidate:</strong> {app.candidateId?.fullName} ({app.candidateId?.email})</p>
          <p><strong>Company:</strong> {app.companyId?.name}</p>
          <p><strong>Expected Salary:</strong> {app.expectedSalary ? `${app.salaryCurrency} ${app.expectedSalary.toLocaleString()}` : 'Not Provided'}</p>
          <p><strong>Notice Period:</strong> {app.noticePeriod || 'Not Provided'}</p>
          {app.resumeId && (
            <Button size="sm" variant="outline" onClick={() => downloadWithAuth(`/resumes/${app.resumeId._id}/download`, app.resumeId.originalName).catch(() => toast.error('Download failed'))}>
              <Download className="w-3.5 h-3.5" /> Download Resume ({app.resumeId.originalName})
            </Button>
          )}
          {screening && <p className="pt-2 border-t"><strong>AI Explanation:</strong> {screening.explanation}</p>}
        </Card>

        <Card className="p-5 space-y-2">
          <h3 className="font-semibold text-primary text-sm">Status History</h3>
          {history?.map((h: any) => (
            <div key={h._id} className="flex justify-between border-b border-surface-border py-1.5">
              <span><StatusBadge status={h.newStatus} /> {h.remarks ? `— ${h.remarks}` : ''}</span>
              <span className="text-text-secondary">{new Date(h.createdAt).toLocaleString()}</span>
            </div>
          ))}
          {interviews?.length > 0 && <p className="pt-2"><strong>Interviews:</strong> {interviews.length} scheduled</p>}
          {assessmentResults?.length > 0 && <p><strong>Assessments:</strong> {assessmentResults.length} completed</p>}
          {offer && <p><strong>Offer:</strong> <StatusBadge status={offer.status} /></p>}
        </Card>
      </div>
    </div>
  );
};

export const AdminPipelinePage: React.FC = () => {
  const [search, setSearch] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['admin-pipeline', search],
    queryFn: async () => (await api.get(`/admin/pipeline?search=${search}`)).data.data,
  });

  if (isLoading) return <Skeleton className="h-96" />;
  const stages = ['new_applications', 'screening', 'shortlisted', 'assessment', 'interview', 'final_review', 'offer', 'hired', 'rejected'];
  const apps = data?.applications || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-primary">Recruitment Pipeline Overview</h2>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search candidate..." className="px-3 py-1.5 text-sm border rounded-lg w-64" />
      </div>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {stages.map((st) => {
          const items = apps.filter((a: any) => a.pipelineStage === st);
          return (
            <div key={st} className="w-64 shrink-0 bg-slate-100 rounded-xl p-3 border border-surface-border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase text-primary">{st.replace(/_/g, ' ')}</span>
                <span className="px-2 py-0.5 bg-white rounded-full text-xs font-semibold">{items.length}</span>
              </div>
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {items.map((a: any) => (
                  <Link key={a._id} to={`/admin/applications/${a._id}`} className="block bg-white p-2.5 rounded-lg border border-surface-border text-xs hover:border-secondary">
                    <p className="font-semibold text-primary truncate">{a.candidateId?.fullName}</p>
                    <p className="text-text-secondary truncate">{a.jobId?.title}</p>
                    <p className="text-[11px] text-slate-400 truncate">{a.companyId?.name}</p>
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
