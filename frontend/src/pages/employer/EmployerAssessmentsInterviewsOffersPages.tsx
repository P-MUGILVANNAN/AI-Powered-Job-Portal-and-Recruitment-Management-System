import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, FileDown, Edit, Trash2, Calendar as CalIcon } from 'lucide-react';
import { api, downloadWithAuth } from '../../services/api';
import { Button, Card, EmptyState, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { AdminDataTable, ColumnDef } from '../../components/AdminDataTable';

// ======================== ASSESSMENTS ========================
export const EmployerAssessmentsPage: React.FC = () => {
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('technical_skills');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: assessments, isLoading, isError } = useQuery({
    queryKey: ['employer-assessments'],
    queryFn: async () => (await api.get('/assessments')).data,
  });

  const { data: questions } = useQuery({
    queryKey: ['employer-questions'],
    queryFn: async () => (await api.get('/questions?limit=50')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/assessments', {
        title,
        category,
        durationMinutes: Number(durationMinutes),
        questionIds: (questions || []).slice(0, 5).map((q: any) => q._id),
      }),
    onSuccess: () => {
      toast.success('Assessment created');
      setCreateOpen(false);
      setTitle('');
      queryClient.invalidateQueries({ queryKey: ['employer-assessments'] });
    },
  });

  const togglePublish = useMutation({
    mutationFn: ({ id, isPublished }: { id: string; isPublished: boolean }) =>
      api.put(`/assessments/${id}`, { isPublished }),
    onSuccess: () => {
      toast.success('Assessment updated');
      queryClient.invalidateQueries({ queryKey: ['employer-assessments'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Cannot update assessment'),
  });

  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'Assessment Title', render: (a) => <span className="font-semibold text-primary">{a.title}</span> },
    { key: 'cat', header: 'Category', render: (a) => <StatusBadge status={a.category} /> },
    { key: 'q', header: 'Questions', render: (a) => <span className="text-xs font-semibold">{a.questionIds?.length || 0}</span> },
    { key: 'dur', header: 'Duration', render: (a) => <span className="text-xs">{a.durationMinutes} mins</span> },
    { key: 'pass', header: 'Passing %', render: (a) => <span className="text-xs">{a.passingPercentage}%</span> },
    { key: 'pub', header: 'Status', render: (a) => <StatusBadge status={a.isPublished ? 'active' : 'draft'} /> },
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
        data={assessments?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={assessments?.pagination}
        headerActions={<Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="w-4 h-4" /> Create Assessment</Button>}
      />
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Assessment">
        <form onSubmit={(e) => { e.preventDefault(); createMutation.mutate(); }} className="space-y-3">
          <input required placeholder="Assessment Title" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
            <option value="technical_skills">Technical Skills</option>
            <option value="aptitude">Aptitude</option>
            <option value="logical_reasoning">Logical Reasoning</option>
            <option value="communication">Communication</option>
            <option value="general_employability">General Employability</option>
          </select>
          <input type="number" min={5} max={180} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={createMutation.isPending} className="w-full">Create</Button>
        </form>
      </Modal>
    </>
  );
};

// ======================== QUESTION BANK ========================
export const EmployerQuestionBankPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ prompt: '', category: 'technical_skills', questionType: 'single_choice', difficulty: 'medium', marks: 2 });
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['employer-questions-bank', page, category, difficulty],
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
      return editId ? api.put(`/questions/${editId}`, payload) : api.post('/questions', payload);
    },
    onSuccess: () => {
      toast.success(editId ? 'Question updated' : 'Question added');
      setModalOpen(false);
      setEditId(null);
      queryClient.invalidateQueries({ queryKey: ['employer-questions-bank'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Save failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/questions/${id}`),
    onSuccess: () => {
      toast.success('Question archived');
      queryClient.invalidateQueries({ queryKey: ['employer-questions-bank'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Cannot delete shared platform question'),
  });

  const columns: ColumnDef<any>[] = [
    { key: 'prompt', header: 'Question Text', render: (q) => <span className="text-xs font-medium text-primary line-clamp-2 max-w-md">{q.prompt}</span> },
    { key: 'cat', header: 'Category', render: (q) => <StatusBadge status={q.category} /> },
    { key: 'type', header: 'Type', render: (q) => <span className="text-xs capitalize">{q.questionType.replace('_', ' ')}</span> },
    { key: 'diff', header: 'Difficulty', render: (q) => <StatusBadge status={q.difficulty} /> },
    { key: 'marks', header: 'Marks', render: (q) => <span className="text-xs font-semibold">{q.marks}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (q) => (
        <div className="flex justify-end gap-1">
          {q.companyId && (
            <>
              <Button size="sm" variant="ghost" onClick={() => { setEditId(q._id); setForm({ prompt: q.prompt, category: q.category, questionType: q.questionType, difficulty: q.difficulty, marks: q.marks }); setModalOpen(true); }}><Edit className="w-3.5 h-3.5" /></Button>
              <Button size="sm" variant="ghost" onClick={() => deleteMutation.mutate(q._id)}><Trash2 className="w-3.5 h-3.5 text-red-600" /></Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Question Bank"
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
              <option value="">All Categories</option><option value="technical_skills">Technical Skills</option><option value="aptitude">Aptitude</option><option value="logical_reasoning">Logical Reasoning</option><option value="communication">Communication</option>
            </select>
            <select value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
              <option value="">All Difficulties</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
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
              <option value="technical_skills">Technical Skills</option><option value="aptitude">Aptitude</option><option value="logical_reasoning">Logical Reasoning</option><option value="communication">Communication</option>
            </select>
            <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })} className="px-3 py-2 text-sm border rounded-lg bg-white">
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
          </div>
          <Button type="submit" loading={saveMutation.isPending} className="w-full">Save</Button>
        </form>
      </Modal>
    </>
  );
};

// ======================== ASSESSMENT RESULTS ========================
export const EmployerAssessmentResultsPage: React.FC = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['employer-assessment-results'],
    queryFn: async () => (await api.get('/assessment-results/employer')).data.data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'cand', header: 'Candidate', render: (r) => <span className="font-semibold text-primary">{r.candidateId?.fullName}</span> },
    { key: 'assess', header: 'Assessment', render: (r) => <span className="text-xs">{r.assessmentId?.title}</span> },
    { key: 'score', header: 'Score', render: (r) => <span className="text-xs font-bold">{r.obtainedMarks}/{r.totalMarks} ({r.percentage}%)</span> },
    { key: 'status', header: 'Result', render: (r) => <StatusBadge status={r.passed ? 'completed' : 'rejected'} /> },
    { key: 'date', header: 'Completed', render: (r) => <span className="text-xs">{new Date(r.createdAt).toLocaleDateString()}</span> },
  ];

  return (
    <AdminDataTable
      title="Candidate Assessment Results"
      columns={columns}
      data={data || []}
      isLoading={isLoading}
      isError={isError}
    />
  );
};

// ======================== INTERVIEWS & CALENDAR ========================
export const EmployerInterviewsPage: React.FC = () => {
  const [feedbackIv, setFeedbackIv] = useState<any>(null);
  const [rating, setRating] = useState(4);
  const [technicalRating, setTechnicalRating] = useState(4);
  const [communicationRating, setCommunicationRating] = useState(4);
  const [comments, setComments] = useState('');
  const [recommendation, setRecommendation] = useState('hire');
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['employer-interviews'],
    queryFn: async () => (await api.get('/interviews')).data.data,
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/interviews/${id}/cancel`, { reason: 'Cancelled by recruiter' }),
    onSuccess: () => {
      toast.success('Interview cancelled');
      queryClient.invalidateQueries({ queryKey: ['employer-interviews'] });
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: () =>
      api.post(`/interviews/${feedbackIv._id}/feedback`, {
        rating: Number(rating),
        technicalRating: Number(technicalRating),
        communicationRating: Number(communicationRating),
        comments,
        recommendation,
      }),
    onSuccess: () => {
      toast.success('Interview feedback saved');
      setFeedbackIv(null);
      queryClient.invalidateQueries({ queryKey: ['employer-interviews'] });
    },
  });

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-primary">Interview Management</h2>
      {isLoading ? (
        <Skeleton className="h-48" />
      ) : !data || data.length === 0 ? (
        <EmptyState title="No interviews scheduled" description="Schedule interviews from the Applications page." />
      ) : (
        <div className="space-y-3">
          {data.map((iv: any) => (
            <Card key={iv._id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-primary">{iv.candidateId?.fullName}</span>
                  <StatusBadge status={iv.status} />
                </div>
                <p className="text-xs text-text-secondary mt-0.5">
                  {iv.jobId?.title} • {iv.interviewType.toUpperCase()} ({iv.interviewMode}) • {new Date(iv.interviewDate).toLocaleDateString()} ({iv.startTime}-{iv.endTime} {iv.timeZone})
                </p>
              </div>
              <div className="flex gap-2">
                {iv.status !== 'cancelled' && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setFeedbackIv(iv)}>Submit Feedback</Button>
                    <Button size="sm" variant="ghost" onClick={() => cancelMutation.mutate(iv._id)}>Cancel</Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={Boolean(feedbackIv)} onClose={() => setFeedbackIv(null)} title="Interview Feedback">
        <form onSubmit={(e) => { e.preventDefault(); feedbackMutation.mutate(); }} className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div><label className="block mb-1">Overall (1-5)</label><input type="number" min={1} max={5} value={rating} onChange={(e) => setRating(Number(e.target.value))} className="w-full px-2 py-1.5 border rounded" /></div>
            <div><label className="block mb-1">Technical (1-5)</label><input type="number" min={1} max={5} value={technicalRating} onChange={(e) => setTechnicalRating(Number(e.target.value))} className="w-full px-2 py-1.5 border rounded" /></div>
            <div><label className="block mb-1">Comm (1-5)</label><input type="number" min={1} max={5} value={communicationRating} onChange={(e) => setCommunicationRating(Number(e.target.value))} className="w-full px-2 py-1.5 border rounded" /></div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Recommendation</label>
            <select value={recommendation} onChange={(e) => setRecommendation(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
              <option value="strong_hire">Strong Hire</option><option value="hire">Hire</option><option value="hold">Hold</option><option value="no_hire">No Hire</option>
            </select>
          </div>
          <textarea required rows={3} placeholder="Interview evaluation comments..." value={comments} onChange={(e) => setComments(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={feedbackMutation.isPending} className="w-full">Save Feedback</Button>
        </form>
      </Modal>
    </div>
  );
};

export const EmployerInterviewCalendarPage: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['employer-interviews-calendar', statusFilter],
    queryFn: async () => (await api.get(`/interviews?limit=50${statusFilter ? `&status=${statusFilter}` : ''}`)).data.data,
  });

  if (isLoading) return <Skeleton className="h-64" />;
  const events = data || [];

  // Group events by date
  const grouped = new Map<string, any[]>();
  for (const ev of events) {
    const day = new Date(ev.interviewDate).toISOString().slice(0, 10);
    if (!grouped.has(day)) grouped.set(day, []);
    grouped.get(day)!.push(ev);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-primary flex items-center gap-2">
          <CalIcon className="w-5 h-5 text-secondary" /> Interview Calendar
        </h2>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 text-xs border rounded-lg bg-white">
          <option value="">All Statuses</option><option value="scheduled">Scheduled</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
        </select>
      </div>

      {grouped.size === 0 ? (
        <EmptyState title="No calendar events" description="Scheduled interviews will appear grouped by date." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from(grouped.entries()).map(([day, list]) => (
            <Card key={day} className="p-4 space-y-2.5">
              <h3 className="font-bold text-sm text-primary border-b border-surface-border pb-2">
                {new Date(day).toDateString()}
              </h3>
              {list.map((iv) => (
                <div key={iv._id} className="p-2.5 bg-surface-bg rounded-lg border border-surface-border text-xs space-y-1">
                  <div className="flex justify-between items-center">
                    <strong>{iv.startTime} - {iv.endTime}</strong>
                    <StatusBadge status={iv.status} />
                  </div>
                  <p className="font-medium text-primary">{iv.candidateId?.fullName}</p>
                  <p className="text-text-secondary">{iv.jobId?.title} ({iv.interviewType})</p>
                </div>
              ))}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

// ======================== OFFERS & HIRED CANDIDATES ========================
export const EmployerOffersPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['employer-offers'],
    queryFn: async () => (await api.get('/offers')).data.data,
  });

  const joinedMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/offers/${id}/joined`),
    onSuccess: () => {
      toast.success('Candidate marked as hired/joined!');
      queryClient.invalidateQueries({ queryKey: ['employer-offers'] });
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/offers/${id}/withdraw`),
    onSuccess: () => {
      toast.success('Offer withdrawn');
      queryClient.invalidateQueries({ queryKey: ['employer-offers'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Cannot withdraw offer'),
  });

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-primary">Offer Management</h2>
      {isLoading ? (
        <Skeleton className="h-48" />
      ) : !data || data.length === 0 ? (
        <EmptyState title="No offers issued" description="Issue offers to selected candidates from the Applications page." />
      ) : (
        <div className="space-y-3">
          {data.map((o: any) => (
            <Card key={o._id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-primary">{o.candidateName} — {o.designation}</span>
                  <StatusBadge status={o.status} />
                </div>
                <p className="text-xs text-text-secondary mt-0.5">
                  {o.salaryPackage?.currency} {o.salaryPackage?.amount?.toLocaleString()} • Joining {new Date(o.joiningDate).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => downloadWithAuth(`/offers/${o._id}/pdf`, `Offer-${o.designation}.pdf`).catch(() => toast.error('Download failed'))}>
                  <FileDown className="w-3.5 h-3.5" /> PDF
                </Button>
                {o.status === 'accepted' && (
                  <Button size="sm" onClick={() => joinedMutation.mutate(o._id)}>Confirm Joined</Button>
                )}
                {o.status === 'sent' && (
                  <Button size="sm" variant="ghost" onClick={() => withdrawMutation.mutate(o._id)}>Withdraw</Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export const EmployerHiredCandidatesPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['employer-hired', page],
    queryFn: async () => (await api.get(`/employers/hired?page=${page}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'cand', header: 'Candidate Name', render: (h) => <span className="font-semibold text-primary">{h.candidateId?.fullName}</span> },
    { key: 'job', header: 'Job Title', render: (h) => <span className="text-xs">{h.jobId?.title}</span> },
    { key: 'dept', header: 'Department', render: (h) => <span className="text-xs">{h.jobId?.department || 'General'}</span> },
    { key: 'pkg', header: 'Salary Package', render: (h) => <span className="text-xs">{h.offer ? `${h.offer.salaryPackage?.currency} ${h.offer.salaryPackage?.amount?.toLocaleString()}` : 'Not Disclosed'}</span> },
    { key: 'date', header: 'Hiring Date', render: (h) => <span className="text-xs">{new Date(h.updatedAt).toLocaleDateString()}</span> },
    { key: 'status', header: 'Hiring Status', render: () => <StatusBadge status="hired" /> },
  ];

  return (
    <AdminDataTable
      title="Hired Candidates"
      subtitle="Confirmed placements within your organization"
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
