import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Plus, Eye, Edit, Copy, ArrowLeft, Download, Scale } from 'lucide-react';
import { api, downloadWithAuth } from '../../services/api';
import { Button, Card, EmptyState, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { AdminDataTable, ColumnDef } from '../../components/AdminDataTable';
import { JobCategory } from '../../types';

// ======================== EMPLOYER JOB MANAGEMENT ========================
export const EmployerJobsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: categories } = useQuery<JobCategory[]>({
    queryKey: ['job-categories'],
    queryFn: async () => (await api.get('/job-categories')).data.data,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['employer-jobs', page, limit, status, search],
    queryFn: async () => (await api.get(`/employers/jobs?page=${page}&limit=${limit}&status=${status}&search=${search}`)).data,
  });

  const defaultForm = {
    title: '',
    department: 'Engineering',
    categoryId: '',
    description: '',
    responsibilities: '',
    requiredSkills: 'React, TypeScript, Node.js',
    preferredSkills: '',
    educationalQualifications: "Bachelor's Degree",
    location: 'Remote',
    workMode: 'remote',
    employmentType: 'full_time',
    experienceLevel: 'mid',
    minExperienceYears: 2,
    maxExperienceYears: 5,
    minSalary: 70000,
    maxSalary: 110000,
    salaryCurrency: 'USD',
    numberOfVacancies: 1,
    benefits: '',
    applicationDeadline: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    status: 'published',
  };
  const [form, setForm] = useState<any>(defaultForm);

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        categoryId: form.categoryId || categories?.[0]?._id,
        responsibilities: typeof form.responsibilities === 'string' ? form.responsibilities.split('\n').map((s: string) => s.trim()).filter(Boolean) : form.responsibilities,
        requiredSkills: typeof form.requiredSkills === 'string' ? form.requiredSkills.split(',').map((s: string) => s.trim()).filter(Boolean) : form.requiredSkills,
        preferredSkills: typeof form.preferredSkills === 'string' ? form.preferredSkills.split(',').map((s: string) => s.trim()).filter(Boolean) : form.preferredSkills,
        educationalQualifications: typeof form.educationalQualifications === 'string' ? form.educationalQualifications.split(',').map((s: string) => s.trim()).filter(Boolean) : form.educationalQualifications,
        benefits: typeof form.benefits === 'string' ? form.benefits.split(',').map((s: string) => s.trim()).filter(Boolean) : form.benefits,
        minExperienceYears: Number(form.minExperienceYears),
        maxExperienceYears: Number(form.maxExperienceYears),
        minSalary: Number(form.minSalary),
        maxSalary: Number(form.maxSalary),
        numberOfVacancies: Number(form.numberOfVacancies) || 1,
      };
      return editId ? api.put(`/employers/jobs/${editId}`, payload) : api.post('/employers/jobs', payload);
    },
    onSuccess: () => {
      toast.success(editId ? 'Job vacancy updated' : 'Job vacancy created');
      setModalOpen(false);
      setEditId(null);
      queryClient.invalidateQueries({ queryKey: ['employer-jobs'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to save job'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: string }) =>
      api.patch(`/employers/jobs/${id}/status`, { status: nextStatus }),
    onSuccess: () => {
      toast.success('Job status updated');
      queryClient.invalidateQueries({ queryKey: ['employer-jobs'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Status update failed'),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/employers/jobs/${id}/duplicate`),
    onSuccess: () => {
      toast.success('Job duplicated as draft');
      queryClient.invalidateQueries({ queryKey: ['employer-jobs'] });
    },
  });

  const openEdit = (j: any) => {
    setEditId(j._id);
    setForm({
      title: j.title || '',
      department: j.department || '',
      categoryId: j.categoryId?._id || j.categoryId || '',
      description: j.description || '',
      responsibilities: (j.responsibilities || []).join('\n'),
      requiredSkills: (j.requiredSkills || []).join(', '),
      preferredSkills: (j.preferredSkills || []).join(', '),
      educationalQualifications: (j.educationalQualifications || []).join(', '),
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
      benefits: (j.benefits || []).join(', '),
      applicationDeadline: j.applicationDeadline ? new Date(j.applicationDeadline).toISOString().slice(0, 10) : '',
      status: j.status || 'draft',
    });
    setModalOpen(true);
  };

  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'Job Title', render: (j) => <Link to={`/employer/jobs/${j._id}`} className="font-semibold text-secondary hover:underline">{j.title}</Link> },
    { key: 'dept', header: 'Department', render: (j) => <span className="text-xs">{j.department || 'General'}</span> },
    { key: 'cat', header: 'Category', render: (j) => <span className="text-xs">{j.categoryId?.name || 'Uncategorized'}</span> },
    { key: 'loc', header: 'Location / Mode', render: (j) => <span className="text-xs">{j.location} ({j.workMode})</span> },
    { key: 'exp', header: 'Exp Range', render: (j) => <span className="text-xs">{j.minExperienceYears}-{j.maxExperienceYears} yrs</span> },
    { key: 'salary', header: 'Salary Range', render: (j) => <span className="text-xs">{j.maxSalary ? `${j.salaryCurrency} ${j.minSalary?.toLocaleString()}-${j.maxSalary?.toLocaleString()}` : 'Not Disclosed'}</span> },
    { key: 'vacancies', header: 'Openings', render: (j) => <span className="text-xs font-semibold">{j.numberOfVacancies ?? 1}</span> },
    { key: 'apps', header: 'Applicants', render: (j) => <span className="text-xs font-semibold">{j.applicationsCount ?? 0}</span> },
    { key: 'deadline', header: 'Deadline', render: (j) => <span className="text-xs">{new Date(j.applicationDeadline).toLocaleDateString()}</span> },
    { key: 'status', header: 'Status', render: (j) => <StatusBadge status={j.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (j) => (
        <div className="flex justify-end gap-1">
          <Link to={`/employer/jobs/${j._id}`}><Button size="sm" variant="ghost" title="View Details"><Eye className="w-3.5 h-3.5" /></Button></Link>
          <Button size="sm" variant="ghost" onClick={() => openEdit(j)} title="Edit"><Edit className="w-3.5 h-3.5" /></Button>
          <Button size="sm" variant="ghost" onClick={() => duplicateMutation.mutate(j._id)} title="Duplicate"><Copy className="w-3.5 h-3.5" /></Button>
          {j.status !== 'published' ? (
            <Button size="sm" onClick={() => statusMutation.mutate({ id: j._id, nextStatus: 'published' })}>Publish</Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ id: j._id, nextStatus: 'paused' })}>Pause</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Job Vacancy Management"
        subtitle="Create, edit, publish, pause, duplicate, and monitor your company's vacancies"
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
        headerActions={<Button size="sm" onClick={() => { setEditId(null); setForm(defaultForm); setModalOpen(true); }}><Plus className="w-4 h-4" /> Post New Job</Button>}
        filters={
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
            <option value="">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="pending_approval">Pending Approval</option>
            <option value="paused">Paused</option>
            <option value="closed">Closed</option>
            <option value="archived">Archived</option>
          </select>
        }
        onResetFilters={() => { setStatus(''); setSearch(''); setPage(1); }}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Job Vacancy' : 'Create Job Vacancy'} maxWidth="max-w-3xl">
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium mb-1">Job Title *</label><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            <div><label className="block text-xs font-medium mb-1">Department</label><input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            <div>
              <label className="block text-xs font-medium mb-1">Job Category *</label>
              <select value={form.categoryId || categories?.[0]?._id || ''} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
                {(categories || []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div><label className="block text-xs font-medium mb-1">Location *</label><input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            <div>
              <label className="block text-xs font-medium mb-1">Work Mode</label>
              <select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">Onsite</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Employment Type</label>
              <select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="full_time">Full Time</option><option value="part_time">Part Time</option><option value="contract">Contract</option><option value="internship">Internship</option>
              </select>
            </div>
          </div>
          <div><label className="block text-xs font-medium mb-1">Required Skills (comma-separated) *</label><input required value={form.requiredSkills} onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div><label className="block text-xs font-medium mb-1">Job Description *</label><textarea required rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div><label className="block text-xs font-medium mb-1">Min Exp (yrs)</label><input type="number" value={form.minExperienceYears} onChange={(e) => setForm({ ...form, minExperienceYears: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            <div><label className="block text-xs font-medium mb-1">Max Exp (yrs)</label><input type="number" value={form.maxExperienceYears} onChange={(e) => setForm({ ...form, maxExperienceYears: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            <div><label className="block text-xs font-medium mb-1">Min Salary</label><input type="number" value={form.minSalary} onChange={(e) => setForm({ ...form, minSalary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            <div><label className="block text-xs font-medium mb-1">Max Salary</label><input type="number" value={form.maxSalary} onChange={(e) => setForm({ ...form, maxSalary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium mb-1">Application Deadline *</label><input type="date" required value={form.applicationDeadline} onChange={(e) => setForm({ ...form, applicationDeadline: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
                <option value="published">Publish Immediately</option><option value="draft">Save as Draft</option><option value="pending_approval">Submit for Approval</option><option value="paused">Paused</option><option value="closed">Closed</option><option value="archived">Archived</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saveMutation.isPending}>Save Vacancy</Button>
          </div>
        </form>
      </Modal>
    </>
  );
};

// ======================== EMPLOYER JOB DETAILS PAGE ========================
export const EmployerJobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'overview' | 'applicants' | 'pipeline' | 'interviews' | 'offers' | 'analytics'>('overview');

  const { data, isLoading } = useQuery({
    queryKey: ['employer-job-detail', id],
    queryFn: async () => (await api.get(`/employers/jobs/${id}`)).data.data,
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (!data?.job) return <div className="p-8 text-center">Job not found</div>;

  const { job, applications, interviews, offers, stageBreakdown, analytics } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/employer/jobs')}><ArrowLeft className="w-4 h-4" /> Back</Button>
          <h2 className="text-xl font-bold text-primary">{job.title}</h2>
          <StatusBadge status={job.status} />
        </div>
        <Link to={`/employer/compare?jobId=${job._id}`}>
          <Button size="sm" variant="outline"><Scale className="w-4 h-4" /> Compare Applicants</Button>
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 border-b border-surface-border">
        {(['overview', 'applicants', 'pipeline', 'interviews', 'offers', 'analytics'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize ${tab === t ? 'bg-secondary text-white' : 'bg-white border border-surface-border text-text-secondary'}`}>
            {t}
          </button>
        ))}
      </div>

      <Card className="p-5 text-sm">
        {tab === 'overview' && (
          <div className="space-y-3">
            <p className="text-xs text-text-secondary">{job.companyId?.name} • {job.categoryId?.name} • {job.location} ({job.workMode})</p>
            <p className="whitespace-pre-line">{job.description}</p>
            <p className="text-xs"><strong>Required Skills:</strong> {job.requiredSkills?.join(', ')}</p>
            <p className="text-xs"><strong>Salary:</strong> {job.salaryCurrency} {job.minSalary?.toLocaleString()}-{job.maxSalary?.toLocaleString()} • <strong>Deadline:</strong> {new Date(job.applicationDeadline).toLocaleDateString()}</p>
          </div>
        )}
        {tab === 'applicants' && (
          <div className="space-y-2">
            {applications?.map((a: any) => (
              <div key={a._id} className="flex justify-between items-center p-3 border rounded-lg text-xs">
                <div>
                  <Link to={`/employer/candidates/${a.candidateId?._id}`} className="font-semibold text-secondary hover:underline">{a.candidateId?.fullName}</Link>
                  <p className="text-text-secondary">{a.candidateId?.email} • Applied {new Date(a.submittedAt).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  {a.aiMatchScore != null && <span className="font-bold text-accent">{a.aiMatchScore}%</span>}
                  <StatusBadge status={a.status} />
                </div>
              </div>
            ))}
          </div>
        )}
        {tab === 'pipeline' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {stageBreakdown?.map((s: any) => (
              <div key={s.stage} className="p-3 bg-surface-bg border rounded-lg">
                <p className="uppercase text-text-secondary font-semibold">{s.stage.replace(/_/g, ' ')}</p>
                <p className="text-lg font-bold text-primary mt-1">{s.count}</p>
              </div>
            ))}
          </div>
        )}
        {tab === 'interviews' && (
          <div className="space-y-2 text-xs">
            {interviews?.map((iv: any) => (
              <div key={iv._id} className="p-3 border rounded-lg flex justify-between">
                <span><strong>{iv.candidateId?.fullName}</strong> — {iv.interviewType.toUpperCase()} ({new Date(iv.interviewDate).toLocaleDateString()})</span>
                <StatusBadge status={iv.status} />
              </div>
            ))}
          </div>
        )}
        {tab === 'offers' && (
          <div className="space-y-2 text-xs">
            {offers?.map((o: any) => (
              <div key={o._id} className="p-3 border rounded-lg flex justify-between">
                <span><strong>{o.candidateName}</strong> — {o.salaryPackage?.currency} {o.salaryPackage?.amount?.toLocaleString()}</span>
                <StatusBadge status={o.status} />
              </div>
            ))}
          </div>
        )}
        {tab === 'analytics' && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs">
            <div><span className="text-text-secondary block">Total Applications</span><strong className="text-lg">{analytics.totalApplications}</strong></div>
            <div><span className="text-text-secondary block">Shortlisting Rate</span><strong className="text-lg">{analytics.shortlistingRate}%</strong></div>
            <div><span className="text-text-secondary block">Interview Rate</span><strong className="text-lg">{analytics.interviewConversionRate}%</strong></div>
            <div><span className="text-text-secondary block">Offer Acceptance</span><strong className="text-lg">{analytics.offerAcceptanceRate}%</strong></div>
            <div><span className="text-text-secondary block">Hiring Rate</span><strong className="text-lg">{analytics.hiringConversionRate}%</strong></div>
          </div>
        )}
      </Card>
    </div>
  );
};

// ======================== EMPLOYER APPLICATIONS ========================
export const EmployerApplicationsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [interviewModalApp, setInterviewModalApp] = useState<any>(null);
  const [offerModalApp, setOfferModalApp] = useState<any>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['employer-apps', page, limit, status, search],
    queryFn: async () => (await api.get(`/employers/applications?page=${page}&limit=${limit}&status=${status}&search=${search}`)).data,
  });

  const [ivForm, setIvForm] = useState({
    interviewType: 'technical',
    interviewMode: 'online',
    interviewDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
    startTime: '10:00',
    endTime: '11:00',
    meetingLink: 'https://meet.google.com/demo-interview',
  });

  const [offerForm, setOfferForm] = useState({
    designation: '',
    amount: 95000,
    joiningDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    employmentType: 'Full Time',
    workLocation: 'Remote',
    offerValidityDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    termsAndConditions: 'Standard employment terms, 30-day notice period, health benefits included.',
  });

  const scheduleIvMutation = useMutation({
    mutationFn: () => api.post('/interviews', { ...ivForm, applicationId: interviewModalApp._id }),
    onSuccess: () => {
      toast.success('Interview scheduled!');
      setInterviewModalApp(null);
      queryClient.invalidateQueries({ queryKey: ['employer-apps'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to schedule interview'),
  });

  const createOfferMutation = useMutation({
    mutationFn: () =>
      api.post('/offers', {
        applicationId: offerModalApp._id,
        designation: offerForm.designation || offerModalApp.jobId?.title,
        salaryPackage: { amount: Number(offerForm.amount), currency: 'USD', period: 'annual' },
        joiningDate: offerForm.joiningDate,
        employmentType: offerForm.employmentType,
        workLocation: offerForm.workLocation,
        offerValidityDate: offerForm.offerValidityDate,
        termsAndConditions: offerForm.termsAndConditions,
      }),
    onSuccess: () => {
      toast.success('Offer letter released!');
      setOfferModalApp(null);
      queryClient.invalidateQueries({ queryKey: ['employer-apps'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    { key: 'cand', header: 'Candidate', render: (a) => <Link to={`/employer/candidates/${a.candidateId?._id}`} className="font-semibold text-secondary hover:underline">{a.candidateId?.fullName}</Link> },
    { key: 'email', header: 'Email', render: (a) => <span className="text-xs text-text-secondary">{a.candidateId?.email}</span> },
    { key: 'job', header: 'Job Title', render: (a) => <span className="text-xs font-medium">{a.jobId?.title}</span> },
    { key: 'ai', header: 'AI Match', render: (a) => <span className="text-xs font-bold text-accent">{a.aiMatchScore != null ? `${a.aiMatchScore}%` : 'N/A'}</span> },
    { key: 'applied', header: 'Applied Date', render: (a) => <span className="text-xs">{new Date(a.submittedAt || a.createdAt).toLocaleDateString()}</span> },
    { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) => (
        <div className="flex justify-end gap-1.5">
          <Link to={`/employer/candidates/${a.candidateId?._id}`}><Button size="sm" variant="outline"><Eye className="w-3.5 h-3.5" /></Button></Link>
          {a.resumeId && (
            <Button size="sm" variant="outline" onClick={() => downloadWithAuth(`/resumes/${a.resumeId._id}/download`, a.resumeId.originalName || 'resume.pdf').catch(() => toast.error('Download failed'))}>
              <Download className="w-3.5 h-3.5" />
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setInterviewModalApp(a)}>Interview</Button>
          <Button size="sm" onClick={() => { setOfferForm({ ...offerForm, designation: a.jobId?.title || '' }); setOfferModalApp(a); }}>Offer</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Applications Management"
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
            <option value="submitted">Submitted</option><option value="under_review">Under Review</option><option value="shortlisted">Shortlisted</option>
            <option value="interview_scheduled">Interview Scheduled</option><option value="offer_released">Offer Released</option><option value="hired">Hired</option>
          </select>
        }
        onResetFilters={() => { setStatus(''); setSearch(''); setPage(1); }}
      />

      <Modal open={Boolean(interviewModalApp)} onClose={() => setInterviewModalApp(null)} title="Schedule Interview">
        <form onSubmit={(e) => { e.preventDefault(); scheduleIvMutation.mutate(); }} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select value={ivForm.interviewType} onChange={(e) => setIvForm({ ...ivForm, interviewType: e.target.value })} className="px-3 py-2 text-sm border rounded-lg bg-white">
              <option value="hr">HR Interview</option><option value="technical">Technical Interview</option><option value="managerial">Managerial Interview</option><option value="final">Final Interview</option>
            </select>
            <select value={ivForm.interviewMode} onChange={(e) => setIvForm({ ...ivForm, interviewMode: e.target.value })} className="px-3 py-2 text-sm border rounded-lg bg-white">
              <option value="online">Online</option><option value="offline">Offline</option><option value="telephonic">Telephonic</option>
            </select>
          </div>
          <input type="date" value={ivForm.interviewDate} onChange={(e) => setIvForm({ ...ivForm, interviewDate: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <input type="time" value={ivForm.startTime} onChange={(e) => setIvForm({ ...ivForm, startTime: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
            <input type="time" value={ivForm.endTime} onChange={(e) => setIvForm({ ...ivForm, endTime: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          </div>
          <input placeholder="Meeting Link" value={ivForm.meetingLink} onChange={(e) => setIvForm({ ...ivForm, meetingLink: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={scheduleIvMutation.isPending} className="w-full">Confirm Schedule</Button>
        </form>
      </Modal>

      <Modal open={Boolean(offerModalApp)} onClose={() => setOfferModalApp(null)} title="Generate & Release Offer">
        <form onSubmit={(e) => { e.preventDefault(); createOfferMutation.mutate(); }} className="space-y-3">
          <input required placeholder="Designation" value={offerForm.designation} onChange={(e) => setOfferForm({ ...offerForm, designation: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" required placeholder="Annual Salary (USD)" value={offerForm.amount} onChange={(e) => setOfferForm({ ...offerForm, amount: Number(e.target.value) })} className="px-3 py-2 text-sm border rounded-lg" />
            <input type="date" required value={offerForm.joiningDate} onChange={(e) => setOfferForm({ ...offerForm, joiningDate: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          </div>
          <textarea rows={3} value={offerForm.termsAndConditions} onChange={(e) => setOfferForm({ ...offerForm, termsAndConditions: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={createOfferMutation.isPending} className="w-full">Send Offer Letter</Button>
        </form>
      </Modal>
    </>
  );
};

// ======================== CANDIDATES LIST & 10-TAB DETAIL & COMPARISON ========================
export const EmployerCandidatesPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['employer-candidates', page, search],
    queryFn: async () => (await api.get(`/employers/candidates?page=${page}&search=${search}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Candidate Name', render: (c) => <Link to={`/employer/candidates/${c._id}`} className="font-semibold text-secondary hover:underline">{c.fullName}</Link> },
    { key: 'email', header: 'Email', render: (c) => <span className="text-xs text-text-secondary">{c.email}</span> },
    { key: 'loc', header: 'Location', render: (c) => <span className="text-xs">{c.location || 'Not Provided'}</span> },
    { key: 'exp', header: 'Experience', render: (c) => <span className="text-xs">{c.experienceYears} yrs</span> },
    { key: 'skills', header: 'Primary Skills', render: (c) => <span className="text-xs">{c.skills?.join(', ') || 'None'}</span> },
    { key: 'job', header: 'Latest Applied Job', render: (c) => <span className="text-xs">{c.latestJobTitle}</span> },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.latestStatus} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => <Link to={`/employer/candidates/${c._id}`}><Button size="sm" variant="outline"><Eye className="w-3.5 h-3.5" /> View</Button></Link>,
    },
  ];

  return (
    <AdminDataTable
      title="Candidate Management"
      subtitle="Authorized applicants who applied to your organization"
      columns={columns}
      data={data?.data || []}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.pagination}
      page={page}
      onPageChange={setPage}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      headerActions={<Link to="/employer/compare"><Button size="sm" variant="outline"><Scale className="w-4 h-4" /> Compare Candidates</Button></Link>}
    />
  );
};

const EMP_CANDIDATE_TABS = [
  'Candidate Overview',
  'Education',
  'Experience',
  'Skills, Projects & Certs',
  'Resume & AI Screening',
  'Applications',
  'Assessments',
  'Interviews',
  'Internal Notes',
  'Offers & Hiring',
];

export const EmployerCandidateDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(0);
  const [noteForm, setNoteForm] = useState({ content: '', nextAction: '', followUpDate: '' });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['employer-candidate-detail', id],
    queryFn: async () => (await api.get(`/employers/candidates/${id}`)).data.data,
  });

  const addNoteMutation = useMutation({
    mutationFn: () =>
      api.post(`/recruitment/applications/${data.applications[0]._id}/notes`, noteForm),
    onSuccess: () => {
      toast.success('Internal note added');
      setNoteForm({ content: '', nextAction: '', followUpDate: '' });
      queryClient.invalidateQueries({ queryKey: ['employer-candidate-detail', id] });
    },
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (isError || !data?.user) return <EmptyState title="Candidate unavailable" description="You are only authorized to view candidates who applied to your organization." />;

  const { user, profile, resumes, resumeAnalyses, screenings, applications, assessmentResults, interviews, notes, offers } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/employer/candidates')}><ArrowLeft className="w-4 h-4" /> Back</Button>
          <h2 className="text-xl font-bold text-primary">{user.fullName}</h2>
        </div>
        <span className="text-xs text-text-secondary">Profile Completion: {profile?.profileCompletionPercentage ?? 0}%</span>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 border-b border-surface-border">
        {EMP_CANDIDATE_TABS.map((t, i) => (
          <button key={t} onClick={() => setTab(i)} className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium ${tab === i ? 'bg-secondary text-white' : 'bg-white border border-surface-border text-text-secondary'}`}>
            {t}
          </button>
        ))}
      </div>

      <Card className="p-5 text-sm">
        {tab === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div><span className="text-text-secondary block">Full Name</span><strong>{user.fullName}</strong></div>
            <div><span className="text-text-secondary block">Email</span><strong>{user.email}</strong></div>
            <div><span className="text-text-secondary block">Location</span><strong>{profile?.currentLocation || 'Not Provided'}</strong></div>
            <div><span className="text-text-secondary block">Experience</span><strong>{profile?.totalExperienceYears ?? 0} yrs</strong></div>
            <div className="md:col-span-2"><span className="text-text-secondary block">Headline</span><strong>{profile?.headline || 'Not Provided'}</strong></div>
            <div className="md:col-span-2"><span className="text-text-secondary block">Summary</span><p>{profile?.professionalSummary || 'Not Provided'}</p></div>
          </div>
        )}
        {tab === 1 && (
          <div className="space-y-2 text-xs">
            {!profile?.education?.length ? <p className="text-text-secondary">No education details provided.</p> :
              profile.education.map((e: any, i: number) => <div key={i} className="p-3 border rounded"><strong>{e.degree}</strong> — {e.institution}</div>)}
          </div>
        )}
        {tab === 2 && (
          <div className="space-y-2 text-xs">
            {!profile?.workExperience?.length ? <p className="text-text-secondary">No experience details provided.</p> :
              profile.workExperience.map((e: any, i: number) => <div key={i} className="p-3 border rounded"><strong>{e.title}</strong> at {e.company}</div>)}
          </div>
        )}
        {tab === 3 && (
          <div className="space-y-3 text-xs">
            <p><strong>Technical Skills:</strong> {profile?.technicalSkills?.join(', ') || 'None'}</p>
            <p><strong>Soft Skills:</strong> {profile?.softSkills?.join(', ') || 'None'}</p>
            <p><strong>Projects:</strong> {profile?.projects?.map((p: any) => p.title).join(', ') || 'None'}</p>
            <p><strong>Certifications:</strong> {profile?.certifications?.map((c: any) => c.name).join(', ') || 'None'}</p>
          </div>
        )}
        {tab === 4 && (
          <div className="space-y-3 text-xs">
            {resumes?.map((r: any) => (
              <div key={r._id} className="flex justify-between items-center p-3 border rounded">
                <strong>{r.originalName}</strong>
                <Button size="sm" variant="outline" onClick={() => downloadWithAuth(`/resumes/${r._id}/download`, r.originalName).catch(() => toast.error('Download failed'))}>
                  <Download className="w-3.5 h-3.5" /> Download
                </Button>
              </div>
            ))}
            {screenings?.map((s: any) => (
              <div key={s._id} className="p-3 bg-surface-bg border rounded space-y-1">
                <strong>AI Screening Match: {s.matchPercentage}%</strong>
                <p>{s.explanation}</p>
              </div>
            ))}
            {resumeAnalyses?.map((a: any) => (
              <div key={a._id} className="p-3 border rounded">
                <strong>Resume Quality: {a.overallScore}% (ATS Estimate: {a.atsCompatibilityEstimate}%)</strong>
              </div>
            ))}
          </div>
        )}
        {tab === 5 && (
          <div className="space-y-2 text-xs">
            {applications?.map((a: any) => (
              <div key={a._id} className="flex justify-between p-3 border rounded">
                <span><strong>{a.jobId?.title}</strong> • {new Date(a.submittedAt).toLocaleDateString()}</span>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        )}
        {tab === 6 && (
          <div className="space-y-2 text-xs">
            {!assessmentResults?.length ? <p className="text-text-secondary">No assessments completed for this organization.</p> :
              assessmentResults.map((r: any) => (
                <div key={r._id} className="flex justify-between p-3 border rounded">
                  <span><strong>{r.assessmentId?.title}</strong> — {r.obtainedMarks}/{r.totalMarks} ({r.percentage}%)</span>
                  <StatusBadge status={r.passed ? 'completed' : 'rejected'} />
                </div>
              ))}
          </div>
        )}
        {tab === 7 && (
          <div className="space-y-2 text-xs">
            {!interviews?.length ? <p className="text-text-secondary">No interviews scheduled.</p> :
              interviews.map((iv: any) => (
                <div key={iv._id} className="p-3 border rounded">
                  <div className="flex justify-between"><strong>{iv.jobId?.title} ({iv.interviewType})</strong><StatusBadge status={iv.status} /></div>
                  {iv.feedback && <p className="mt-1">Feedback: {iv.feedback.rating}/5 — {iv.feedback.comments}</p>}
                </div>
              ))}
          </div>
        )}
        {tab === 8 && (
          <div className="space-y-4 text-xs">
            {applications?.length > 0 && (
              <form onSubmit={(e) => { e.preventDefault(); addNoteMutation.mutate(); }} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input required placeholder="Confidential recruiter note..." value={noteForm.content} onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })} className="px-3 py-2 border rounded-lg sm:col-span-2" />
                <input type="date" value={noteForm.followUpDate} onChange={(e) => setNoteForm({ ...noteForm, followUpDate: e.target.value })} className="px-3 py-2 border rounded-lg" />
                <input placeholder="Next Action" value={noteForm.nextAction} onChange={(e) => setNoteForm({ ...noteForm, nextAction: e.target.value })} className="px-3 py-2 border rounded-lg sm:col-span-2" />
                <Button type="submit" loading={addNoteMutation.isPending}>Add Note</Button>
              </form>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left border">
                <thead className="bg-slate-50 border-b"><tr><th className="p-2">S.No</th><th className="p-2">Recruiter</th><th className="p-2">Note</th><th className="p-2">Next Action</th><th className="p-2">Follow-up</th><th className="p-2">Updated</th></tr></thead>
                <tbody className="divide-y">
                  {notes?.map((n: any, i: number) => (
                    <tr key={n._id}><td className="p-2">{i + 1}</td><td className="p-2">{n.authorId?.fullName}</td><td className="p-2">{n.content}</td><td className="p-2">{n.nextAction || '—'}</td><td className="p-2">{n.followUpDate ? new Date(n.followUpDate).toLocaleDateString() : '—'}</td><td className="p-2">{new Date(n.createdAt).toLocaleString()}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {tab === 9 && (
          <div className="space-y-2 text-xs">
            {!offers?.length ? <p className="text-text-secondary">No offers issued.</p> :
              offers.map((o: any) => (
                <div key={o._id} className="flex justify-between p-3 border rounded">
                  <span><strong>{o.designation}</strong> — {o.salaryPackage?.currency} {o.salaryPackage?.amount?.toLocaleString()}</span>
                  <StatusBadge status={o.status} />
                </div>
              ))}
          </div>
        )}
      </Card>
    </div>
  );
};

export const EmployerComparePage: React.FC = () => {
  const [selectedJobId, setSelectedJobId] = useState('');
  const { data: jobs } = useQuery({
    queryKey: ['employer-jobs-compare'],
    queryFn: async () => (await api.get('/employers/jobs?limit=50')).data.data,
  });

  const activeJobId = selectedJobId || jobs?.[0]?._id || '';
  const { data, isLoading } = useQuery({
    queryKey: ['employer-compare', activeJobId],
    enabled: Boolean(activeJobId),
    queryFn: async () => (await api.get(`/employers/compare/${activeJobId}`)).data.data,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-primary">Side-by-Side Candidate Comparison</h2>
          <p className="text-xs text-text-secondary">Compare job-related qualifications, skills, AI match, assessments, and interview feedback.</p>
        </div>
        <select value={activeJobId} onChange={(e) => setSelectedJobId(e.target.value)} className="px-3 py-2 text-sm border rounded-lg bg-white">
          {(jobs || []).map((j: any) => <option key={j._id} value={j._id}>{j.title}</option>)}
        </select>
      </div>

      {isLoading ? <Skeleton className="h-64" /> : !data?.comparisons?.length ? (
        <EmptyState title="No applicants to compare" description="Select a vacancy with applicants to compare candidates side-by-side." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="p-3">Candidate</th>
                <th className="p-3">Qualification</th>
                <th className="p-3">Experience</th>
                <th className="p-3">Matching Skills</th>
                <th className="p-3">Missing Skills</th>
                <th className="p-3">AI Match</th>
                <th className="p-3">Assessment</th>
                <th className="p-3">Interview</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.comparisons.map((c: any) => (
                <tr key={c.applicationId}>
                  <td className="p-3 font-semibold text-secondary"><Link to={`/employer/candidates/${c.candidateId}`} className="hover:underline">{c.candidateName}</Link></td>
                  <td className="p-3">{c.qualification || 'Not Provided'}</td>
                  <td className="p-3">{c.experienceYears != null ? `${c.experienceYears} yrs` : 'Not Provided'}</td>
                  <td className="p-3 text-teal-700">{c.matchingSkills?.join(', ') || '—'}</td>
                  <td className="p-3 text-amber-700">{c.missingSkills?.join(', ') || '—'}</td>
                  <td className="p-3 font-bold">{c.aiMatchScore != null ? `${c.aiMatchScore}%` : 'Not Screened'}</td>
                  <td className="p-3">{c.assessmentPercentage != null ? `${c.assessmentPercentage}%` : 'Not Attempted'}</td>
                  <td className="p-3">{c.interviewRating != null ? `${c.interviewRating}/5 (${c.interviewRecommendation})` : 'Pending'}</td>
                  <td className="p-3"><StatusBadge status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
};
