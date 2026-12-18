import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Clock, CheckCircle2, FileDown, BellPlus, Trash2, Pause, Play, Eye, Flag } from 'lucide-react';
import { api, downloadWithAuth } from '../../services/api';
import { Button, Card, EmptyState, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { AdminDataTable, ColumnDef, ConfirmDialog } from '../../components/AdminDataTable';

export const SavedJobsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [alertTitle, setAlertTitle] = useState('');
  const [alertKeywords, setAlertKeywords] = useState('');
  const [removeJobId, setRemoveJobId] = useState<string | null>(null);
  const [deleteAlertId, setDeleteAlertId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['saved-jobs', page],
    queryFn: async () => (await api.get(`/saved-jobs?page=${page}`)).data,
  });

  const { data: alerts } = useQuery({
    queryKey: ['job-alerts'],
    queryFn: async () => (await api.get('/job-alerts')).data.data,
  });

  const createAlertMutation = useMutation({
    mutationFn: () =>
      api.post('/job-alerts', {
        title: alertTitle,
        keywords: alertKeywords.split(',').map((s) => s.trim()).filter(Boolean),
        frequency: 'daily',
      }),
    onSuccess: () => {
      toast.success('Job alert created');
      setAlertTitle('');
      setAlertKeywords('');
      queryClient.invalidateQueries({ queryKey: ['job-alerts'] });
    },
  });

  const deleteAlertMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/job-alerts/${id}`),
    onSuccess: () => {
      toast.success('Job alert deleted');
      setDeleteAlertId(null);
      queryClient.invalidateQueries({ queryKey: ['job-alerts'] });
    },
  });

  const toggleAlertMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'paused' }) =>
      api.patch(`/job-alerts/${id}`, { status }),
    onSuccess: () => {
      toast.success('Job alert updated');
      queryClient.invalidateQueries({ queryKey: ['job-alerts'] });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (jobId: string) => api.delete(`/saved-jobs/${jobId}`),
    onSuccess: () => {
      toast.success('Removed from saved jobs');
      setRemoveJobId(null);
      queryClient.invalidateQueries({ queryKey: ['saved-jobs'] });
    },
  });

  const rawItems = data?.data || [];
  const items = search.trim()
    ? rawItems.filter((item: any) =>
        `${item.jobId?.title || ''} ${item.jobId?.companyId?.name || ''} ${item.jobId?.location || ''}`
          .toLowerCase()
          .includes(search.toLowerCase())
      )
    : rawItems;

  const savedColumns: ColumnDef<any>[] = [
    {
      key: 'title',
      header: 'Job Title',
      render: (item) => (
        <Link to={`/candidate/jobs/${item.jobId?.slug}`} className="font-semibold text-primary hover:text-secondary">
          {item.jobId?.title || 'Job'}
        </Link>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      render: (item) => <span className="text-xs text-text-secondary">{item.jobId?.companyId?.name || '-'}</span>,
    },
    {
      key: 'location',
      header: 'Location',
      render: (item) => <span className="text-xs text-text-secondary">{item.jobId?.location || '-'}</span>,
    },
    {
      key: 'workMode',
      header: 'Work Mode',
      render: (item) => <span className="text-xs capitalize text-text-secondary">{item.jobId?.workMode || '-'}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => (
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setRemoveJobId(item.jobId?._id)}>
            Remove
          </Button>
          <Link to={`/candidate/jobs/${item.jobId?.slug}`}>
            <Button size="sm">Apply</Button>
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminDataTable
        title="Saved Jobs"
        subtitle="Review bookmarked vacancies and apply before their deadlines"
        columns={savedColumns}
        data={items}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filter saved jobs by title, company, or location..."
        onResetFilters={search ? () => setSearch('') : undefined}
        emptyTitle="No saved jobs"
        emptyDescription="Save jobs while browsing to review and apply later."
      />

      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-surface-border pb-3">
          <div>
            <h3 className="text-sm font-semibold text-primary flex items-center gap-2">
              <BellPlus className="w-4 h-4 text-secondary" /> Job Alerts
            </h3>
            <p className="text-xs text-text-secondary">Get notified when matching vacancies are published</p>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAlertMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
        >
          <input required placeholder="Alert Name (e.g. React Remote)" value={alertTitle} onChange={(e) => setAlertTitle(e.target.value)} className="px-3 py-2 text-sm border border-surface-border rounded-lg" />
          <input required placeholder="Keywords (comma-separated)" value={alertKeywords} onChange={(e) => setAlertKeywords(e.target.value)} className="px-3 py-2 text-sm border border-surface-border rounded-lg" />
          <Button type="submit" loading={createAlertMutation.isPending}>Create Alert</Button>
        </form>
        <div className="space-y-2">
          {(alerts || []).length === 0 ? (
            <p className="text-xs text-text-secondary text-center py-3">No job alerts configured yet.</p>
          ) : (
            (alerts || []).map((al: any) => (
              <div key={al._id} className="flex flex-wrap items-center justify-between gap-2 p-3 border border-surface-border rounded-lg text-xs bg-surface-bg/50">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-primary">{al.title}</span>
                  <span className="text-text-secondary">({al.keywords?.join(', ')})</span>
                  <StatusBadge status={al.status || 'active'} />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => toggleAlertMutation.mutate({ id: al._id, status: al.status === 'paused' ? 'active' : 'paused' })}
                  >
                    {al.status === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    {al.status === 'paused' ? 'Activate' : 'Pause'}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteAlertId(al._id)}>
                    <Trash2 className="w-3.5 h-3.5 text-red-600" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(removeJobId)}
        onClose={() => setRemoveJobId(null)}
        onConfirm={() => removeJobId && removeMutation.mutate(removeJobId)}
        title="Remove Saved Job"
        message="Are you sure you want to remove this job from your saved list?"
        confirmLabel="Remove"
        variant="danger"
        loading={removeMutation.isPending}
      />

      <ConfirmDialog
        open={Boolean(deleteAlertId)}
        onClose={() => setDeleteAlertId(null)}
        onConfirm={() => deleteAlertId && deleteAlertMutation.mutate(deleteAlertId)}
        title="Delete Job Alert"
        message="Are you sure you want to delete this job alert?"
        confirmLabel="Delete Alert"
        variant="danger"
        loading={deleteAlertMutation.isPending}
      />
    </div>
  );
};

export const ApplicationsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedApp, setSelectedApp] = useState<any | null>(null);
  const [withdrawConfirmId, setWithdrawConfirmId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['my-applications', page],
    queryFn: async () => (await api.get(`/applications/my?page=${page}`)).data,
  });

  const { data: timeline } = useQuery({
    queryKey: ['app-timeline', selectedApp?._id],
    enabled: Boolean(selectedApp?._id),
    queryFn: async () => (await api.get(`/applications/${selectedApp._id}/timeline`)).data.data,
  });

  const withdrawMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/applications/${id}/withdraw`),
    onSuccess: () => {
      toast.success('Application withdrawn');
      setWithdrawConfirmId(null);
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
    },
  });

  const rawApps = data?.data || [];
  const apps = rawApps.filter((app: any) => {
    const matchesSearch =
      !search.trim() ||
      `${app.jobId?.title || ''} ${app.jobId?.companyId?.name || ''}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = !statusFilter || app.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const columns: ColumnDef<any>[] = [
    {
      key: 'job',
      header: 'Job Title',
      render: (app) => (
        <div>
          <p className="font-semibold text-primary">{app.jobId?.title || 'Job'}</p>
          <p className="text-[11px] text-text-secondary">{app.jobId?.location || ''}</p>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      render: (app) => <span className="text-xs text-text-secondary">{app.jobId?.companyId?.name || '-'}</span>,
    },
    {
      key: 'submittedAt',
      header: 'Applied Date',
      render: (app) => <span className="text-xs text-text-secondary">{new Date(app.submittedAt).toLocaleDateString()}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (app) => <StatusBadge status={app.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (app) => (
        <div className="flex justify-end gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setSelectedApp(app)}>
            <Eye className="w-3.5 h-3.5" /> Details & Timeline
          </Button>
          {!['hired', 'withdrawn', 'rejected'].includes(app.status) && (
            <Button variant="ghost" size="sm" onClick={() => setWithdrawConfirmId(app._id)}>
              Withdraw
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminDataTable
        title="My Job Applications"
        subtitle="Track every submitted application, screening answers, and status history"
        columns={columns}
        data={apps}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by job title or company..."
        filters={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-surface-border rounded-lg bg-white"
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            {['submitted', 'under_review', 'shortlisted', 'assessment_scheduled', 'interview_scheduled', 'selected', 'offer_released', 'hired', 'rejected', 'withdrawn'].map((st) => (
              <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
            ))}
          </select>
        }
        onResetFilters={search || statusFilter ? () => { setSearch(''); setStatusFilter(''); } : undefined}
        emptyTitle="No applications found"
        emptyDescription="Browse open positions and submit your first application."
      />

      <Modal open={Boolean(selectedApp)} onClose={() => setSelectedApp(null)} title="Application Details & Timeline" maxWidth="max-w-2xl">
        {selectedApp && (
          <div className="space-y-4">
            <div className="p-3.5 bg-surface-bg rounded-lg border border-surface-border space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-sm text-primary">{selectedApp.jobId?.title}</p>
                <StatusBadge status={selectedApp.status} />
              </div>
              <p className="text-text-secondary">
                {selectedApp.jobId?.companyId?.name} • Applied {new Date(selectedApp.submittedAt).toLocaleDateString()}
              </p>
              {selectedApp.expectedSalary && (
                <p className="text-text-secondary">Expected Salary: {selectedApp.expectedSalary}</p>
              )}
              {selectedApp.noticePeriod && (
                <p className="text-text-secondary">Notice Period: {selectedApp.noticePeriod}</p>
              )}
            </div>
            {selectedApp.coverLetter && (
              <div>
                <h4 className="text-xs font-semibold text-primary mb-1">Cover Letter</h4>
                <p className="text-xs text-text-secondary whitespace-pre-wrap bg-white p-3 rounded-lg border border-surface-border">
                  {selectedApp.coverLetter}
                </p>
              </div>
            )}
            {Array.isArray(selectedApp.screeningAnswers) && selectedApp.screeningAnswers.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-primary mb-1.5">Screening Responses</h4>
                <div className="space-y-1.5">
                  {selectedApp.screeningAnswers.map((sa: any, i: number) => (
                    <div key={i} className="text-xs bg-white p-2.5 rounded-lg border border-surface-border">
                      <p className="font-medium text-primary">{sa.question}</p>
                      <p className="text-text-secondary mt-0.5">{sa.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div>
              <h4 className="text-xs font-semibold text-primary mb-2">Status Timeline</h4>
              <div className="space-y-3">
                {(timeline?.history || []).map((h: any) => (
                  <div key={h._id} className="flex items-start gap-3 border-l-2 border-secondary pl-3 pb-2">
                    <div>
                      <StatusBadge status={h.newStatus} />
                      <p className="text-xs text-text-secondary mt-1">{new Date(h.createdAt).toLocaleString()}</p>
                      {h.remarks && <p className="text-xs text-text-primary mt-0.5">{h.remarks}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(withdrawConfirmId)}
        onClose={() => setWithdrawConfirmId(null)}
        onConfirm={() => withdrawConfirmId && withdrawMutation.mutate(withdrawConfirmId)}
        title="Withdraw Application"
        message="Are you sure you want to withdraw this application? This action cannot be undone."
        confirmLabel="Withdraw"
        variant="danger"
        loading={withdrawMutation.isPending}
      />
    </div>
  );
};

export const CandidateAssessmentsPage: React.FC = () => {
  const [activeAttempt, setActiveAttempt] = useState<any>(null);
  const [submittedResult, setSubmittedResult] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, { selectedOptions: string[]; descriptiveAnswer?: string }>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [flaggedQIds, setFlaggedQIds] = useState<Record<string, boolean>>({});
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: assessments, isLoading: loadingAssess } = useQuery({
    queryKey: ['candidate-assessments'],
    queryFn: async () => (await api.get('/assessments')).data.data,
  });

  const { data: results, isLoading: loadingResults } = useQuery({
    queryKey: ['my-assessment-results'],
    queryFn: async () => (await api.get('/assessment-results/my')).data.data,
  });

  const startMutation = useMutation({
    mutationFn: (id: string) => api.post(`/assessments/${id}/start`, {}),
    onSuccess: (res) => {
      const attempt = res.data.data;
      setActiveAttempt(attempt);
      setAnswers({});
      setCurrentQIdx(0);
      setFlaggedQIds({});
      setSecondsLeft(attempt.durationMinutes * 60);
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Could not start assessment'),
  });

  const submitMutation = useMutation({
    mutationFn: (autoSubmitted: boolean) =>
      api.post(`/assessments/attempts/${activeAttempt.attemptId}/submit`, {
        answers: Object.entries(answers).map(([questionId, val]) => ({
          questionId,
          selectedOptions: val.selectedOptions,
          descriptiveAnswer: val.descriptiveAnswer,
        })),
        autoSubmitted,
      }),
    onSuccess: (res) => {
      const resultData = res?.data?.data;
      toast.success('Assessment submitted and evaluated!');
      setConfirmSubmitOpen(false);
      setSubmittedResult(
        resultData
          ? {
              ...resultData,
              assessmentTitle: activeAttempt?.assessment?.title || activeAttempt?.title || 'Assessment',
            }
          : null
      );
      setActiveAttempt(null);
      setAnswers({});
      setCurrentQIdx(0);
      queryClient.invalidateQueries({ queryKey: ['my-assessment-results'] });
      queryClient.invalidateQueries({ queryKey: ['candidate-assessments'] });
    },
    onError: (err: any) => {
      setConfirmSubmitOpen(false);
      toast.error(err?.response?.data?.message || 'Failed to submit assessment');
    },
  });

  useEffect(() => {
    if (!activeAttempt || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          submitMutation.mutate(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeAttempt, secondsLeft]);

  if (activeAttempt) {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    const questions = activeAttempt.questions || [];
    const currentQ = questions[currentQIdx];
    const isAnswered = (qId: string) => {
      const a = answers[qId];
      return Boolean((a?.selectedOptions && a.selectedOptions.length > 0) || a?.descriptiveAnswer?.trim());
    };
    const answeredCount = questions.filter((q: any) => isAnswered(q._id)).length;

    return (
      <div className="space-y-5">
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3 sticky top-20 z-10">
          <div>
            <h2 className="font-bold text-primary">{activeAttempt.assessmentTitle}</h2>
            <p className="text-xs text-text-secondary">
              Question {currentQIdx + 1} of {questions.length} • Answered: {answeredCount}/{questions.length}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 font-mono text-sm font-bold border border-amber-200">
            <Clock className="w-4 h-4" /> {mins}:{secs.toString().padStart(2, '0')}
          </span>
        </Card>

        <Card className="p-3.5 flex flex-wrap gap-1.5">
          {questions.map((q: any, idx: number) => {
            const answered = isAnswered(q._id);
            const flagged = Boolean(flaggedQIds[q._id]);
            const active = idx === currentQIdx;
            return (
              <button
                key={q._id}
                type="button"
                onClick={() => setCurrentQIdx(idx)}
                className={`w-8 h-8 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-secondary text-white border-secondary'
                    : flagged
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : answered
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                    : 'bg-white text-text-secondary border-surface-border hover:bg-slate-50'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </Card>

        {currentQ && (
          <Card key={currentQ._id} className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-sm text-primary">
                Q{currentQIdx + 1}. {currentQ.prompt} <span className="text-xs font-normal text-text-secondary">({currentQ.marks} pts)</span>
              </p>
              <button
                type="button"
                onClick={() => setFlaggedQIds((prev) => ({ ...prev, [currentQ._id]: !prev[currentQ._id] }))}
                className={`shrink-0 inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border ${
                  flaggedQIds[currentQ._id] ? 'bg-amber-50 text-amber-800 border-amber-300' : 'text-text-secondary border-surface-border'
                }`}
              >
                <Flag className="w-3 h-3" /> {flaggedQIds[currentQ._id] ? 'Marked' : 'Mark Review'}
              </button>
            </div>
            {currentQ.questionType === 'descriptive' ? (
              <textarea
                rows={4}
                value={answers[currentQ._id]?.descriptiveAnswer || ''}
                onChange={(e) =>
                  setAnswers((prev) => ({
                    ...prev,
                    [currentQ._id]: { selectedOptions: [], descriptiveAnswer: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg"
                placeholder="Write your answer..."
              />
            ) : (
              <div className="space-y-2">
                {currentQ.options?.map((opt: { id: string; text: string }) => {
                  const selected = answers[currentQ._id]?.selectedOptions || [];
                  const checked = selected.includes(opt.id);
                  return (
                    <label key={opt.id} className="flex items-center gap-2.5 text-sm cursor-pointer p-2.5 rounded-lg border border-surface-border hover:bg-surface-bg">
                      <input
                        type={currentQ.questionType === 'multiple_choice' ? 'checkbox' : 'radio'}
                        name={currentQ._id}
                        checked={checked}
                        onChange={() => {
                          if (currentQ.questionType === 'multiple_choice') {
                            const next = checked ? selected.filter((x) => x !== opt.id) : [...selected, opt.id];
                            setAnswers((prev) => ({ ...prev, [currentQ._id]: { selectedOptions: next } }));
                          } else {
                            setAnswers((prev) => ({ ...prev, [currentQ._id]: { selectedOptions: [opt.id] } }));
                          }
                        }}
                      />
                      <span>{opt.text}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </Card>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={currentQIdx === 0} onClick={() => setCurrentQIdx((i) => Math.max(0, i - 1))}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={currentQIdx >= questions.length - 1} onClick={() => setCurrentQIdx((i) => Math.min(questions.length - 1, i + 1))}>
              Next
            </Button>
          </div>
          <Button onClick={() => setConfirmSubmitOpen(true)} loading={submitMutation.isPending}>
            Submit Assessment
          </Button>
        </div>

        <ConfirmDialog
          open={confirmSubmitOpen}
          onClose={() => setConfirmSubmitOpen(false)}
          onConfirm={() => submitMutation.mutate(false)}
          title="Submit Assessment"
          message={`You have answered ${answeredCount} of ${questions.length} questions. Once submitted, you cannot change your answers.`}
          confirmLabel="Submit Final Answers"
          loading={submitMutation.isPending}
        />
      </div>
    );
  }

  const resultColumns: ColumnDef<any>[] = [
    {
      key: 'title',
      header: 'Assessment',
      render: (r) => <span className="font-semibold text-primary">{r.assessmentId?.title || 'Assessment'}</span>,
    },
    {
      key: 'score',
      header: 'Obtained Marks',
      render: (r) => <span className="text-xs text-text-primary">{r.obtainedMarks} / {r.totalMarks}</span>,
    },
    {
      key: 'percentage',
      header: 'Percentage',
      render: (r) => <span className="text-xs font-bold text-secondary">{r.percentage}%</span>,
    },
    {
      key: 'status',
      header: 'Result',
      align: 'right',
      render: (r) => <StatusBadge status={r.passed ? 'completed' : 'rejected'} />,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-primary">Online Assessments</h2>
        <p className="text-xs text-text-secondary mt-0.5">Complete assigned or available skill evaluations within the configured time limit</p>
      </div>

      {submittedResult && (
        <Card className="p-5 border-l-4 border-secondary bg-surface-muted/40">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-primary">
                  Exam Result: {submittedResult.assessmentTitle}
                </h3>
                <StatusBadge
                  status={
                    submittedResult.status === 'pending_review'
                      ? 'pending'
                      : submittedResult.passed
                        ? 'completed'
                        : 'rejected'
                  }
                />
              </div>
              <p className="text-xs text-text-secondary mt-1">
                {submittedResult.status === 'pending_review'
                  ? 'Objective questions have been auto-graded. Descriptive answers are pending recruiter review.'
                  : submittedResult.passed
                    ? 'Congratulations! You passed this assessment.'
                    : 'Assessment completed. Review your score below.'}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setSubmittedResult(null)}>
              Dismiss
            </Button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
            <div className="p-3 rounded-lg bg-white border border-surface-border">
              <p className="text-[11px] text-text-secondary">Obtained Marks</p>
              <p className="text-lg font-bold text-primary">
                {submittedResult.obtainedMarks} / {submittedResult.totalMarks}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-white border border-surface-border">
              <p className="text-[11px] text-text-secondary">Percentage</p>
              <p className="text-lg font-bold text-secondary">{submittedResult.percentage}%</p>
            </div>
            <div className="p-3 rounded-lg bg-white border border-surface-border">
              <p className="text-[11px] text-text-secondary">Outcome</p>
              <p className="text-lg font-bold text-primary">
                {submittedResult.status === 'pending_review'
                  ? 'Pending Review'
                  : submittedResult.passed
                    ? 'Passed'
                    : 'Not Passed'}
              </p>
            </div>
          </div>
        </Card>
      )}

      {loadingAssess ? (
        <Skeleton className="h-40" />
      ) : !assessments || assessments.length === 0 ? (
        <EmptyState title="No assessments available" description="Assigned or active assessments will appear here." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {assessments.map((a: any) => (
            <Card key={a._id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <StatusBadge status={a.category} />
                <h3 className="font-semibold text-primary mt-2">{a.title}</h3>
                <p className="text-xs text-text-secondary mt-1">{a.description}</p>
                <p className="text-xs text-text-primary mt-2 font-medium">
                  {a.durationMinutes} mins • Pass: {a.passingPercentage}% • {a.questionIds?.length || 0} questions
                </p>
              </div>
              <Button size="sm" onClick={() => startMutation.mutate(a._id)} loading={startMutation.isPending}>
                Start Assessment
              </Button>
            </Card>
          ))}
        </div>
      )}

      <AdminDataTable
        title="My Assessment Results"
        subtitle="Scores and pass status from completed evaluations"
        columns={resultColumns}
        data={results || []}
        isLoading={loadingResults}
        emptyTitle="No completed assessments yet"
        emptyDescription="Your evaluated assessment results will appear here."
      />
    </div>
  );
};

export const CandidateInterviewsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['candidate-interviews'],
    queryFn: async () => (await api.get('/interviews')).data.data,
  });

  const confirmMutation = useMutation({
    mutationFn: ({ id, confirmation }: { id: string; confirmation: 'confirmed' | 'declined' }) =>
      api.patch(`/interviews/${id}/confirm`, { confirmation }),
    onSuccess: () => {
      toast.success('Interview confirmation updated');
      queryClient.invalidateQueries({ queryKey: ['candidate-interviews'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    {
      key: 'job',
      header: 'Job & Company',
      render: (iv) => (
        <div>
          <p className="font-semibold text-primary">{iv.jobId?.title || 'Interview'}</p>
          <p className="text-[11px] text-text-secondary">{iv.companyId?.name || '-'}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type & Mode',
      render: (iv) => (
        <span className="text-xs text-text-primary capitalize">
          {iv.interviewType} ({iv.interviewMode})
        </span>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule',
      render: (iv) => (
        <div className="text-xs text-text-secondary">
          <p>{new Date(iv.interviewDate).toLocaleDateString()}</p>
          <p>{iv.startTime} - {iv.endTime} {iv.timeZone}</p>
        </div>
      ),
    },
    {
      key: 'link',
      header: 'Meeting Link',
      render: (iv) =>
        iv.meetingLink ? (
          <a href={iv.meetingLink} target="_blank" rel="noreferrer" className="text-xs font-medium text-secondary hover:underline">
            Join Meeting →
          </a>
        ) : (
          <span className="text-xs text-text-secondary">{iv.location || '-'}</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (iv) => <StatusBadge status={iv.status} />,
    },
    {
      key: 'actions',
      header: 'Confirmation',
      align: 'right',
      render: (iv) =>
        iv.candidateConfirmation === 'pending' && iv.status !== 'cancelled' ? (
          <div className="flex justify-end gap-1.5">
            <Button size="sm" onClick={() => confirmMutation.mutate({ id: iv._id, confirmation: 'confirmed' })}>
              <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
            </Button>
            <Button variant="outline" size="sm" onClick={() => confirmMutation.mutate({ id: iv._id, confirmation: 'declined' })}>
              Decline
            </Button>
          </div>
        ) : (
          <StatusBadge status={iv.candidateConfirmation || 'pending'} />
        ),
    },
  ];

  return (
    <AdminDataTable
      title="My Scheduled Interviews"
      subtitle="Confirm attendance, view schedules, and access interview meeting links"
      columns={columns}
      data={data || []}
      isLoading={isLoading}
      isError={isError}
      emptyTitle="No interviews scheduled"
      emptyDescription="Once a recruiter schedules an interview, it will appear here."
    />
  );
};

export const CandidateOffersPage: React.FC = () => {
  const [previewOffer, setPreviewOffer] = useState<any | null>(null);
  const [confirmDecision, setConfirmDecision] = useState<{ id: string; decision: 'accepted' | 'rejected'; designation: string } | null>(null);
  const queryClient = useQueryClient();
  const toast = useToast();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['candidate-offers'],
    queryFn: async () => (await api.get('/offers')).data.data,
  });

  const respondMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'accepted' | 'rejected' }) =>
      api.patch(`/offers/${id}/respond`, { decision }),
    onSuccess: () => {
      toast.success('Offer response recorded');
      setConfirmDecision(null);
      queryClient.invalidateQueries({ queryKey: ['candidate-offers'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Could not update offer'),
  });

  const columns: ColumnDef<any>[] = [
    {
      key: 'designation',
      header: 'Role & Company',
      render: (o) => (
        <div>
          <p className="font-semibold text-primary">{o.designation}</p>
          <p className="text-[11px] text-text-secondary">{o.companyName}</p>
        </div>
      ),
    },
    {
      key: 'compensation',
      header: 'Compensation',
      render: (o) => (
        <span className="text-xs font-medium text-primary">
          {o.salaryPackage?.currency} {o.salaryPackage?.amount?.toLocaleString()} ({o.salaryPackage?.period})
        </span>
      ),
    },
    {
      key: 'joiningDate',
      header: 'Joining Date',
      render: (o) => <span className="text-xs text-text-secondary">{new Date(o.joiningDate).toLocaleDateString()}</span>,
    },
    {
      key: 'offerValidityDate',
      header: 'Valid Until',
      render: (o) => (
        <span className="text-xs text-text-secondary">
          {o.offerValidityDate ? new Date(o.offerValidityDate).toLocaleDateString() : '-'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <StatusBadge status={o.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (o) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setPreviewOffer(o)}>
            <Eye className="w-3.5 h-3.5" /> Preview
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadWithAuth(`/offers/${o._id}/pdf`, `Offer-${o.designation}.pdf`).catch(() => toast.error('Download failed'))}
          >
            <FileDown className="w-3.5 h-3.5" /> PDF
          </Button>
          {o.status === 'sent' && (
            <>
              <Button size="sm" onClick={() => setConfirmDecision({ id: o._id, decision: 'accepted', designation: o.designation })}>Accept</Button>
              <Button variant="danger" size="sm" onClick={() => setConfirmDecision({ id: o._id, decision: 'rejected', designation: o.designation })}>Decline</Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <AdminDataTable
        title="My Job Offers"
        subtitle="Review released offer letters, download PDFs, and accept or decline offers before expiry"
        columns={columns}
        data={data || []}
        isLoading={isLoading}
        isError={isError}
        emptyTitle="No job offers yet"
        emptyDescription="Released offer letters will appear here for review and acceptance."
      />

      <Modal open={Boolean(previewOffer)} onClose={() => setPreviewOffer(null)} title="Offer Letter Preview">
        {previewOffer && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm text-primary">{previewOffer.designation} — {previewOffer.companyName}</span>
              <StatusBadge status={previewOffer.status} />
            </div>
            <p className="text-text-secondary">
              Compensation: <strong>{previewOffer.salaryPackage?.currency} {previewOffer.salaryPackage?.amount?.toLocaleString()}</strong> ({previewOffer.salaryPackage?.period})
            </p>
            <p className="text-text-secondary">Joining Date: {new Date(previewOffer.joiningDate).toLocaleDateString()}</p>
            {previewOffer.offerValidityDate && (
              <p className="text-text-secondary">Valid Until: {new Date(previewOffer.offerValidityDate).toLocaleDateString()}</p>
            )}
            {previewOffer.termsAndConditions && (
              <div className="p-3 bg-surface-bg rounded-lg border border-surface-border whitespace-pre-wrap text-text-primary">
                {previewOffer.termsAndConditions}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDecision)}
        onClose={() => setConfirmDecision(null)}
        onConfirm={() => confirmDecision && respondMutation.mutate({ id: confirmDecision.id, decision: confirmDecision.decision })}
        title={confirmDecision?.decision === 'accepted' ? 'Accept Job Offer' : 'Decline Job Offer'}
        message={
          confirmDecision?.decision === 'accepted'
            ? `Are you sure you want to accept the offer for ${confirmDecision?.designation}?`
            : `Are you sure you want to decline the offer for ${confirmDecision?.designation}?`
        }
        confirmLabel={confirmDecision?.decision === 'accepted' ? 'Accept Offer' : 'Decline Offer'}
        variant={confirmDecision?.decision === 'rejected' ? 'danger' : 'primary'}
        loading={respondMutation.isPending}
      />
    </div>
  );
};
