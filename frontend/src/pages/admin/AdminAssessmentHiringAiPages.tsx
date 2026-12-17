import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Edit, FileDown, Activity } from 'lucide-react';
import { api, downloadWithAuth } from '../../services/api';
import { Button, Card, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { AdminDataTable, ColumnDef } from '../../components/AdminDataTable';

// ======================== ASSESSMENTS ========================
export const AdminAssessmentsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ title: '', category: 'technical_skills', durationMinutes: 30, passingPercentage: 60 });
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-assessments', page, search],
    queryFn: async () => (await api.get(`/admin/assessments?page=${page}&search=${search}`)).data,
  });

  const { data: questions } = useQuery({
    queryKey: ['admin-questions-for-assess'],
    queryFn: async () => (await api.get('/questions?limit=50')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/assessments', {
        ...form,
        questionIds: (questions || []).slice(0, 5).map((q: any) => q._id),
      }),
    onSuccess: () => {
      toast.success('Assessment created');
      setCreateOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-assessments'] });
    },
  });

  const togglePublish = useMutation({
    mutationFn: ({ id, isPublished }: { id: string; isPublished: boolean }) =>
      api.patch(`/admin/assessments/${id}`, { isPublished }),
    onSuccess: () => {
      toast.success('Assessment updated');
      queryClient.invalidateQueries({ queryKey: ['admin-assessments'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Cannot update assessment'),
  });

  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'Assessment Title', render: (a) => <span className="font-semibold text-primary">{a.title}</span> },
    { key: 'category', header: 'Category', render: (a) => <StatusBadge status={a.category} /> },
    { key: 'company', header: 'Company', render: (a) => <span className="text-xs">{a.companyId?.name || 'Platform Global'}</span> },
    { key: 'questions', header: 'Questions', render: (a) => <span className="text-xs font-semibold">{a.totalQuestions}</span> },
    { key: 'duration', header: 'Duration', render: (a) => <span className="text-xs">{a.durationMinutes} mins</span> },
    { key: 'attempts', header: 'Assigned / Done', render: (a) => <span className="text-xs">{a.assignedCount} / {a.completedCount}</span> },
    { key: 'status', header: 'Published', render: (a) => <StatusBadge status={a.isPublished ? 'active' : 'draft'} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) => (
        <Button size="sm" variant="outline" onClick={() => togglePublish.mutate({ id: a._id, isPublished: !a.isPublished })}>
          {a.isPublished ? 'Unpublish' : 'Publish'}
        </Button>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Assessment Management"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        headerActions={<Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="w-4 h-4" /> Create Assessment</Button>}
      />
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Assessment">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-3">
          <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
            <option value="technical_skills">Technical Skills</option>
            <option value="aptitude">Aptitude</option>
            <option value="logical_reasoning">Logical Reasoning</option>
            <option value="communication">Communication</option>
            <option value="general_employability">General Employability</option>
          </select>
          <input type="number" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={createMutation.isPending} className="w-full">Create</Button>
        </form>
      </Modal>
    </>
  );
};

// ======================== QUESTION BANK ========================
export const AdminQuestionBankPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ prompt: '', category: 'technical_skills', questionType: 'single_choice', difficulty: 'medium', marks: 2 });
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-questions', page, category, difficulty],
    queryFn: async () => (await api.get(`/questions?page=${page}&category=${category}&difficulty=${difficulty}`)).data,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        options: [
          { id: 'a', text: 'Option A' },
          { id: 'b', text: 'Option B' },
        ],
        correctAnswers: ['a'],
      };
      return editId ? api.put(`/admin/questions/${editId}`, payload) : api.post('/questions', payload);
    },
    onSuccess: () => {
      toast.success(editId ? 'Question updated' : 'Question added');
      setModalOpen(false);
      setEditId(null);
      queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/questions/${id}`),
    onSuccess: () => {
      toast.success('Question archived');
      queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    { key: 'prompt', header: 'Question Text', render: (q) => <span className="text-xs font-medium text-primary line-clamp-2 max-w-md">{q.prompt}</span> },
    { key: 'category', header: 'Category', render: (q) => <StatusBadge status={q.category} /> },
    { key: 'type', header: 'Type', render: (q) => <span className="text-xs capitalize">{q.questionType.replace('_', ' ')}</span> },
    { key: 'difficulty', header: 'Difficulty', render: (q) => <StatusBadge status={q.difficulty} /> },
    { key: 'marks', header: 'Marks', render: (q) => <span className="text-xs font-semibold">{q.marks}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (q) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => { setEditId(q._id); setForm({ prompt: q.prompt, category: q.category, questionType: q.questionType, difficulty: q.difficulty, marks: q.marks }); setModalOpen(true); }}><Edit className="w-3.5 h-3.5" /></Button>
          <Button size="sm" variant="ghost" onClick={() => archiveMutation.mutate(q._id)}><Trash2 className="w-3.5 h-3.5 text-red-600" /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Question Bank Management"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        headerActions={<Button size="sm" onClick={() => { setEditId(null); setModalOpen(true); }}><Plus className="w-4 h-4" /> Add Question</Button>}
        filters={
          <>
            <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
              <option value="">All Categories</option>
              <option value="technical_skills">Technical Skills</option>
              <option value="aptitude">Aptitude</option>
              <option value="logical_reasoning">Logical Reasoning</option>
              <option value="communication">Communication</option>
            </select>
            <select value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
              <option value="">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </>
        }
        onResetFilters={() => { setCategory(''); setDifficulty(''); setPage(1); }}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Question' : 'Add Question'}>
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-3">
          <textarea required rows={3} placeholder="Question Prompt" value={form.prompt} onChange={(e) => setForm({ ...form, prompt: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <div className="grid grid-cols-2 gap-2">
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 text-sm border rounded-lg bg-white">
              <option value="technical_skills">Technical Skills</option>
              <option value="aptitude">Aptitude</option>
              <option value="logical_reasoning">Logical Reasoning</option>
              <option value="communication">Communication</option>
            </select>
            <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })} className="px-3 py-2 text-sm border rounded-lg bg-white">
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <Button type="submit" loading={saveMutation.isPending} className="w-full">Save Question</Button>
        </form>
      </Modal>
    </>
  );
};

// ======================== ASSESSMENT RESULTS ========================
export const AdminAssessmentResultsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-assessment-results', page],
    queryFn: async () => (await api.get(`/admin/assessment-results?page=${page}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'candidate', header: 'Candidate', render: (r) => <span className="font-semibold text-primary">{r.candidateId?.fullName}</span> },
    { key: 'assessment', header: 'Assessment', render: (r) => <span className="text-xs">{r.assessmentId?.title}</span> },
    { key: 'counts', header: 'Attempted / Total', render: (r) => <span className="text-xs">{r.attemptedQuestions} / {r.totalQuestions}</span> },
    { key: 'accuracy', header: 'Correct / Incorrect', render: (r) => <span className="text-xs">{r.correctAnswers} / {r.incorrectAnswers}</span> },
    { key: 'marks', header: 'Score', render: (r) => <span className="text-xs font-bold">{r.obtainedMarks}/{r.totalMarks} ({r.percentage}%)</span> },
    { key: 'status', header: 'Result', render: (r) => <StatusBadge status={r.passed ? 'completed' : 'rejected'} /> },
    { key: 'date', header: 'Date', render: (r) => <span className="text-xs">{new Date(r.createdAt).toLocaleDateString()}</span> },
  ];

  return (
    <AdminDataTable
      title="Assessment Results Management"
      columns={columns}
      data={data?.data || []}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.pagination}
      page={page}
      onPageChange={setPage}
    />
  );
};

// ======================== INTERVIEWS, OFFERS, HIRED ========================
export const AdminInterviewsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-interviews', page, status, search],
    queryFn: async () => (await api.get(`/admin/interviews?page=${page}&status=${status}&search=${search}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'candidate', header: 'Candidate', render: (iv) => <span className="font-semibold text-primary">{iv.candidateId?.fullName}</span> },
    { key: 'company', header: 'Company', render: (iv) => <span className="text-xs">{iv.companyId?.name}</span> },
    { key: 'job', header: 'Job Title', render: (iv) => <span className="text-xs">{iv.jobId?.title}</span> },
    { key: 'interviewer', header: 'Interviewer', render: (iv) => <span className="text-xs">{iv.interviewerName}</span> },
    { key: 'type', header: 'Type / Mode', render: (iv) => <span className="text-xs uppercase">{iv.interviewType} ({iv.interviewMode})</span> },
    { key: 'schedule', header: 'Schedule', render: (iv) => <span className="text-xs">{new Date(iv.interviewDate).toLocaleDateString()} {iv.startTime}-{iv.endTime}</span> },
    { key: 'status', header: 'Status', render: (iv) => <StatusBadge status={iv.status} /> },
  ];

  return (
    <AdminDataTable
      title="Interview Management"
      columns={columns}
      data={data?.data || []}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.pagination}
      page={page}
      onPageChange={setPage}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      filters={
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
          <option value="">All Interview Statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="confirmed">Confirmed</option>
          <option value="rescheduled">Rescheduled</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      }
      onResetFilters={() => { setStatus(''); setSearch(''); setPage(1); }}
    />
  );
};

export const AdminOffersPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const toast = useToast();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-offers', page, status],
    queryFn: async () => (await api.get(`/admin/offers?page=${page}&status=${status}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'candidate', header: 'Candidate', render: (o) => <span className="font-semibold text-primary">{o.candidateName}</span> },
    { key: 'company', header: 'Company', render: (o) => <span className="text-xs">{o.companyName}</span> },
    { key: 'designation', header: 'Designation', render: (o) => <span className="text-xs">{o.designation}</span> },
    { key: 'salary', header: 'Salary Package', render: (o) => <span className="text-xs font-semibold">{o.salaryPackage?.currency} {o.salaryPackage?.amount?.toLocaleString()}</span> },
    { key: 'joining', header: 'Joining Date', render: (o) => <span className="text-xs">{new Date(o.joiningDate).toLocaleDateString()}</span> },
    { key: 'status', header: 'Offer Status', render: (o) => <StatusBadge status={o.status} /> },
    {
      key: 'pdf',
      header: 'Actions',
      align: 'right',
      render: (o) => (
        <Button size="sm" variant="outline" onClick={() => downloadWithAuth(`/offers/${o._id}/pdf`, `Offer-${o.designation}.pdf`).catch(() => toast.error('Download failed'))}>
          <FileDown className="w-3.5 h-3.5" /> PDF
        </Button>
      ),
    },
  ];

  return (
    <AdminDataTable
      title="Offer Management"
      columns={columns}
      data={data?.data || []}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.pagination}
      page={page}
      onPageChange={setPage}
      filters={
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
          <option value="">All Offer Statuses</option>
          <option value="sent">Sent</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
          <option value="joined">Joined</option>
        </select>
      }
      onResetFilters={() => { setStatus(''); setPage(1); }}
    />
  );
};

export const AdminHiredCandidatesPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-hired', page],
    queryFn: async () => (await api.get(`/admin/hired?page=${page}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'candidate', header: 'Candidate', render: (h) => <span className="font-semibold text-primary">{h.candidateId?.fullName}</span> },
    { key: 'company', header: 'Company', render: (h) => <span className="text-xs">{h.companyId?.name}</span> },
    { key: 'job', header: 'Job Role', render: (h) => <span className="text-xs">{h.jobId?.title}</span> },
    { key: 'salary', header: 'Salary Package', render: (h) => <span className="text-xs">{h.offer ? `${h.offer.salaryPackage?.currency} ${h.offer.salaryPackage?.amount?.toLocaleString()}` : 'Not Disclosed'}</span> },
    { key: 'hiredAt', header: 'Hiring Date', render: (h) => <span className="text-xs">{new Date(h.updatedAt).toLocaleDateString()}</span> },
    { key: 'status', header: 'Status', render: () => <StatusBadge status="hired" /> },
  ];

  return (
    <AdminDataTable
      title="Hired Candidates"
      subtitle="Confirmed placements across all verified employers"
      columns={columns}
      data={data?.data || []}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.pagination}
      page={page}
      onPageChange={setPage}
    />
  );
};

// ======================== AI MANAGEMENT ========================
export const AdminAiManagementPage: React.FC<{
  mode: 'analyses' | 'recommendations' | 'skill-gaps' | 'screenings' | 'monitoring';
}> = ({ mode }) => {
  const [page, setPage] = useState(1);

  const healthQuery = useQuery({
    queryKey: ['admin-ai-health'],
    enabled: mode === 'monitoring',
    queryFn: async () => (await api.get('/health')).data.data,
  });

  const endpointMap: Record<string, string> = {
    analyses: `/admin/resume-analyses?page=${page}`,
    recommendations: `/admin/recommendations?page=${page}`,
    'skill-gaps': `/admin/skill-gaps?page=${page}`,
    screenings: `/admin/screenings?page=${page}`,
  };

  const listQuery = useQuery({
    queryKey: ['admin-ai-list', mode, page],
    enabled: mode !== 'monitoring',
    queryFn: async () => (await api.get(endpointMap[mode])).data,
  });

  if (mode === 'monitoring') {
    if (healthQuery.isLoading) return <Skeleton className="h-64" />;
    const ai = healthQuery.data?.aiService || { status: 'unavailable', modelsLoaded: false };
    const details = ai.details || {};
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-primary">AI Service Monitoring</h2>
          <Button size="sm" variant="outline" onClick={() => healthQuery.refetch()}>Refresh Health</Button>
        </div>
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Activity className="w-6 h-6 text-secondary" />
              <div>
                <h3 className="font-bold text-primary">FastAPI AI/ML Microservice</h3>
                <p className="text-xs text-text-secondary">Live health telemetry from /health endpoint</p>
              </div>
            </div>
            <StatusBadge status={ai.status === 'healthy' ? 'active' : 'suspended'} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs pt-3 border-t border-surface-border">
            <div><span className="text-text-secondary block">Active Embedding Backend</span><strong>{details.embedding_backend || 'N/A'}</strong></div>
            <div><span className="text-text-secondary block">Active Model Name</span><strong>{details.embedding_model || 'N/A'}</strong></div>
            <div><span className="text-text-secondary block">Models Loaded</span><strong>{ai.modelsLoaded ? 'Yes' : 'No'}</strong></div>
            <div><span className="text-text-secondary block">Embedding Dimensions</span><strong>{details.embedding_backend === 'sentence_transformer' ? '384' : 'Dynamic TF-IDF'}</strong></div>
            <div><span className="text-text-secondary block">NLP Backend</span><strong>{details.nlp_backend || 'N/A'}</strong></div>
            <div><span className="text-text-secondary block">Last Checked</span><strong>{healthQuery.data?.timestamp ? new Date(healthQuery.data.timestamp).toLocaleString() : 'N/A'}</strong></div>
          </div>
        </Card>
      </div>
    );
  }

  const columnsByMode: Record<string, ColumnDef<any>[]> = {
    analyses: [
      { key: 'cand', header: 'Candidate', render: (r) => <span className="font-semibold text-primary">{r.candidateId?.fullName}</span> },
      { key: 'file', header: 'Resume File', render: (r) => <span className="text-xs">{r.resumeId?.originalName || 'Resume'}</span> },
      { key: 'score', header: 'Quality Score', render: (r) => <span className="text-xs font-bold text-secondary">{r.overallScore}%</span> },
      { key: 'ats', header: 'ATS Estimate', render: (r) => <span className="text-xs">{r.atsCompatibilityEstimate}%</span> },
      { key: 'skills', header: 'Extracted Skills', render: (r) => <span className="text-xs">{(r.identifiedTechnicalSkills || []).slice(0, 5).join(', ')}</span> },
      { key: 'date', header: 'Date', render: (r) => <span className="text-xs">{new Date(r.createdAt).toLocaleDateString()}</span> },
    ],
    recommendations: [
      { key: 'cand', header: 'Candidate', render: (r) => <span className="font-semibold text-primary">{r.candidateId?.fullName}</span> },
      { key: 'job', header: 'Recommended Job', render: (r) => <span className="text-xs">{r.jobId?.title}</span> },
      { key: 'comp', header: 'Company', render: (r) => <span className="text-xs">{r.jobId?.companyId?.name}</span> },
      { key: 'match', header: 'Match %', render: (r) => <span className="text-xs font-bold text-accent">{r.matchPercentage}%</span> },
      { key: 'semantic', header: 'Semantic %', render: (r) => <span className="text-xs">{r.breakdown?.semanticScore ?? 0}%</span> },
      { key: 'exp', header: 'Explanation', render: (r) => <span className="text-xs line-clamp-1 max-w-xs">{r.explanation}</span> },
    ],
    'skill-gaps': [
      { key: 'cand', header: 'Candidate', render: (r) => <span className="font-semibold text-primary">{r.candidateId?.fullName}</span> },
      { key: 'role', header: 'Target Role', render: (r) => <span className="text-xs font-medium">{r.targetRole}</span> },
      { key: 'existing', header: 'Existing Skills', render: (r) => <span className="text-xs">{(r.existingSkills || []).slice(0, 4).join(', ')}</span> },
      { key: 'missing', header: 'Missing Skills', render: (r) => <span className="text-xs text-red-700">{(r.missingTechnicalSkills || []).slice(0, 4).join(', ') || 'None'}</span> },
      { key: 'date', header: 'Date', render: (r) => <span className="text-xs">{new Date(r.createdAt).toLocaleDateString()}</span> },
    ],
    screenings: [
      { key: 'cand', header: 'Candidate', render: (r) => <span className="font-semibold text-primary">{r.candidateId?.fullName}</span> },
      { key: 'job', header: 'Applied Job', render: (r) => <span className="text-xs">{r.jobId?.title}</span> },
      { key: 'comp', header: 'Company', render: (r) => <span className="text-xs">{r.companyId?.name}</span> },
      { key: 'match', header: 'AI Match %', render: (r) => <span className="text-xs font-bold text-secondary">{r.matchPercentage}%</span> },
      { key: 'exp', header: 'Explanation', render: (r) => <span className="text-xs line-clamp-1 max-w-xs">{r.explanation}</span> },
    ],
  };

  const titleMap: Record<string, string> = {
    analyses: 'AI Resume Analysis Reports',
    recommendations: 'AI Job Recommendation Reports',
    'skill-gaps': 'AI Skill Gap Analysis Reports',
    screenings: 'AI Candidate Screening Reports',
  };

  return (
    <AdminDataTable
      title={titleMap[mode]}
      columns={columnsByMode[mode]}
      data={listQuery.data?.data || []}
      isLoading={listQuery.isLoading}
      isError={listQuery.isError}
      pagination={listQuery.data?.pagination}
      page={page}
      onPageChange={setPage}
    />
  );
};
