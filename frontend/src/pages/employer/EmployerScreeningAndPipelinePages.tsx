import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles, ShieldAlert, MessageSquare } from 'lucide-react';
import { api } from '../../services/api';
import { Button, Card, EmptyState, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';

export const EmployerScreeningPage: React.FC = () => {
  const [selectedJobId, setSelectedJobId] = useState('');
  const [screenings, setScreenings] = useState<any[]>([]);
  const toast = useToast();

  const { data: jobs } = useQuery({
    queryKey: ['employer-jobs-screening'],
    queryFn: async () => (await api.get('/employers/jobs?limit=50')).data.data,
  });

  const screenMutation = useMutation({
    mutationFn: async () => {
      const id = selectedJobId || jobs?.[0]?._id;
      const res = await api.post(`/screening/jobs/${id}`);
      return res.data.data;
    },
    onSuccess: (data) => {
      setScreenings(data || []);
      toast.success('AI candidate ranking completed');
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'AI screening failed'),
  });

  const overrideMutation = useMutation({
    mutationFn: ({ id, decision, reason }: { id: string; decision: string; reason: string }) =>
      api.patch(`/screening/${id}/override`, { decision, reason }),
    onSuccess: () => {
      toast.success('Recruiter override logged');
      screenMutation.mutate();
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-primary">AI Candidate Screening & Ranking</h2>
        <p className="text-xs text-text-secondary">
          Explainable decision-support ranking based on skills, semantic alignment, experience, and assessment scores.
        </p>
      </div>

      <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2.5">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-secondary" />
        <p>
          <strong>Responsible AI Notice:</strong> Sensitive personal attributes (gender, age, religion, race, disability, photo)
          are strictly excluded. AI scores never automatically reject or hire candidates — human recruiters retain full authority.
        </p>
      </div>

      <Card className="p-4 flex flex-wrap gap-3 items-center">
        <select
          value={selectedJobId || jobs?.[0]?._id || ''}
          onChange={(e) => setSelectedJobId(e.target.value)}
          className="flex-1 min-w-[240px] px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
        >
          {(jobs || []).map((j: any) => (
            <option key={j._id} value={j._id}>{j.title} ({j.applicationsCount} applicants)</option>
          ))}
        </select>
        <Button onClick={() => screenMutation.mutate()} loading={screenMutation.isPending} disabled={!jobs || jobs.length === 0}>
          <Sparkles className="w-4 h-4" /> Run AI Screening
        </Button>
      </Card>

      {screenings.length === 0 ? (
        <EmptyState title="Select a vacancy and run AI screening" description="Ranked candidates with skill overlap and match explanations will appear here." />
      ) : (
        <div className="space-y-4">
          {screenings.map((sc: any) => (
            <Card key={sc._id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-primary">{sc.candidateId?.fullName}</h3>
                  <p className="text-xs text-text-secondary">{sc.candidateId?.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 font-bold text-sm">
                    {sc.matchPercentage}% Match
                  </span>
                  {sc.recruiterOverride?.decision && <StatusBadge status={sc.recruiterOverride.decision} />}
                </div>
              </div>
              <p className="text-xs text-text-primary">{sc.explanation}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div><strong className="text-teal-700">Matching Skills:</strong> {sc.matchingSkills?.join(', ') || 'None'}</div>
                <div><strong className="text-amber-700">Missing Skills:</strong> {sc.missingSkills?.join(', ') || 'None'}</div>
              </div>
              <div className="pt-2 border-t border-surface-border flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => overrideMutation.mutate({ id: sc._id, decision: 'shortlist', reason: 'Recruiter approved for shortlist' })}>
                  Override: Shortlist
                </Button>
                <Button size="sm" variant="outline" onClick={() => overrideMutation.mutate({ id: sc._id, decision: 'hold', reason: 'Hold for secondary review' })}>
                  Override: Hold
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

const PIPELINE_STAGES = [
  { key: 'new_applications', label: 'New Applications' },
  { key: 'screening', label: 'Screening' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'assessment', label: 'Assessment' },
  { key: 'interview', label: 'Interview' },
  { key: 'final_review', label: 'Final Review' },
  { key: 'offer', label: 'Offer' },
  { key: 'hired', label: 'Hired' },
  { key: 'rejected', label: 'Rejected' },
];

export const EmployerPipelinePage: React.FC = () => {
  const [selectedApp, setSelectedApp] = useState<any>(null);
  const [noteText, setNoteText] = useState('');
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['employer-pipeline-apps'],
    queryFn: async () => (await api.get('/employers/applications?limit=50')).data.data,
  });

  const { data: notes, refetch: refetchNotes } = useQuery({
    queryKey: ['recruiter-notes', selectedApp?._id],
    enabled: Boolean(selectedApp?._id),
    queryFn: async () => (await api.get(`/recruitment/applications/${selectedApp._id}/notes`)).data.data,
  });

  const moveMutation = useMutation({
    mutationFn: ({ id, pipelineStage }: { id: string; pipelineStage: string }) =>
      api.patch(`/recruitment/applications/${id}/stage`, { pipelineStage }),
    onSuccess: () => {
      toast.success('Candidate moved & notified');
      queryClient.invalidateQueries({ queryKey: ['employer-pipeline-apps'] });
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: () =>
      api.post(`/recruitment/applications/${selectedApp._id}/notes`, { content: noteText }),
    onSuccess: () => {
      setNoteText('');
      refetchNotes();
      toast.success('Internal recruiter note saved');
    },
  });

  if (isLoading) return <Skeleton className="h-96" />;

  const apps = data || [];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-primary">Recruitment Pipeline (ATS Kanban)</h2>
        <p className="text-xs text-text-secondary">Drag or move candidates across hiring stages. Internal notes are never visible to candidates.</p>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {PIPELINE_STAGES.map((stage) => {
          const stageApps = apps.filter((a: any) => a.pipelineStage === stage.key);
          return (
            <div
              key={stage.key}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const appId = e.dataTransfer.getData('text/plain');
                if (appId) moveMutation.mutate({ id: appId, pipelineStage: stage.key });
              }}
              className="w-72 shrink-0 bg-slate-100 rounded-xl p-3 border border-surface-border flex flex-col max-h-[70vh]"
            >
              <div className="flex items-center justify-between mb-3 px-1">
                <span className="text-xs font-bold text-primary uppercase">{stage.label}</span>
                <span className="px-2 py-0.5 bg-white rounded-full text-xs font-semibold text-text-secondary">
                  {stageApps.length}
                </span>
              </div>

              <div className="space-y-2.5 overflow-y-auto flex-1">
                {stageApps.map((app: any) => (
                  <div
                    key={app._id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', app._id)}
                    className="bg-white p-3 rounded-lg border border-surface-border shadow-sm cursor-grab space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-primary">{app.candidateId?.fullName}</p>
                        <p className="text-[11px] text-text-secondary">{app.jobId?.title}</p>
                      </div>
                      {app.aiMatchScore != null && (
                        <span className="text-[11px] font-bold text-accent">{app.aiMatchScore}%</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-surface-border">
                      <select
                        value={app.pipelineStage}
                        onChange={(e) => moveMutation.mutate({ id: app._id, pipelineStage: e.target.value })}
                        className="text-[11px] border border-surface-border rounded px-1.5 py-1 bg-white"
                      >
                        {PIPELINE_STAGES.map((s) => (
                          <option key={s.key} value={s.key}>{s.label}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => setSelectedApp(app)}
                        className="text-[11px] text-secondary font-medium hover:underline flex items-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3" /> Notes
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={Boolean(selectedApp)} onClose={() => setSelectedApp(null)} title={`Candidate Notes — ${selectedApp?.candidateId?.fullName}`}>
        <div className="space-y-4">
          <form onSubmit={(e) => { e.preventDefault(); addNoteMutation.mutate(); }} className="flex gap-2">
            <input required value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal recruiter note..." className="flex-1 px-3 py-2 text-sm border rounded-lg" />
            <Button type="submit" size="sm" loading={addNoteMutation.isPending}>Save</Button>
          </form>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {(notes || []).map((n: any) => (
              <div key={n._id} className="p-3 bg-surface-bg rounded-lg border border-surface-border text-xs">
                <p className="text-text-primary">{n.content}</p>
                <p className="text-[10px] text-text-secondary mt-1">{n.authorId?.fullName} • {new Date(n.createdAt).toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
};
