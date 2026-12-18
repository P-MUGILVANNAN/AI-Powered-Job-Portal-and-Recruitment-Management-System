import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Sparkles, Trash2, AlertTriangle, RefreshCw, Target, BookOpen, MapPin, Briefcase, DollarSign, CheckCircle2, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { Button, Card, EmptyState, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { ConfirmDialog } from '../../components/AdminDataTable';

export const ResumeAnalysisPage: React.FC = () => {
  const [resumeId, setResumeId] = useState('');
  const [mode, setMode] = useState<'general' | 'job_specific'>('general');
  const [jobId, setJobId] = useState('');
  const [deleteReportId, setDeleteReportId] = useState<string | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: resumes } = useQuery({
    queryKey: ['my-resumes'],
    queryFn: async () => (await api.get('/resumes')).data.data,
  });
  const { data: jobsData } = useQuery({
    queryKey: ['jobs-for-analysis'],
    queryFn: async () => (await api.get('/jobs?limit=30')).data.data,
  });
  const { data: reportsResp, isLoading, isError, refetch } = useQuery({
    queryKey: ['resume-analyses'],
    queryFn: async () => (await api.get('/resume-analysis')).data,
  });

  const analyzeMutation = useMutation({
    mutationFn: () =>
      api.post('/resume-analysis', {
        resumeId: resumeId || resumes?.[0]?._id,
        mode,
        jobId: mode === 'job_specific' ? jobId : undefined,
      }),
    onSuccess: () => {
      toast.success('AI Resume Analysis completed!');
      queryClient.invalidateQueries({ queryKey: ['resume-analyses'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Analysis failed'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/resume-analysis/${id}`),
    onSuccess: () => {
      toast.success('Report deleted');
      setDeleteReportId(null);
      queryClient.invalidateQueries({ queryKey: ['resume-analyses'] });
    },
  });

  const reports = reportsResp?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-primary">AI Resume Analysis & ATS Readiness</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-secondary border border-blue-200">
              {reports.length} {reports.length === 1 ? 'report' : 'reports'}
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Run deterministic NLP quality scoring in General or Job-Specific mode.
          </p>
        </div>
      </div>

      <Card className="p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-text-primary mb-1">Select Resume</label>
          <select
            value={resumeId || resumes?.[0]?._id || ''}
            onChange={(e) => setResumeId(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
          >
            {(resumes || []).map((r: any) => (
              <option key={r._id} value={r._id}>{r.originalName}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-text-primary mb-1">Analysis Mode</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'general' | 'job_specific')}
            className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
          >
            <option value="general">General Quality Analysis</option>
            <option value="job_specific">Job-Description Specific</option>
          </select>
        </div>
        {mode === 'job_specific' && (
          <div>
            <label className="block text-xs font-medium text-text-primary mb-1">Target Job</label>
            <select
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
            >
              <option value="">Select a vacancy...</option>
              {(jobsData || []).map((j: any) => (
                <option key={j._id} value={j._id}>{j.title}</option>
              ))}
            </select>
          </div>
        )}
        <Button
          onClick={() => analyzeMutation.mutate()}
          loading={analyzeMutation.isPending}
          disabled={!resumes || resumes.length === 0 || (mode === 'job_specific' && !jobId)}
        >
          <Sparkles className="w-4 h-4" /> Analyze Resume
        </Button>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <EmptyState title="Unable to load analysis reports" description="Please try again." action={<Button onClick={() => refetch()}>Retry</Button>} />
      ) : reports.length === 0 ? (
        <EmptyState icon={<Sparkles className="w-6 h-6" />} title="No analysis reports yet" description="Select a parsed resume above and run your first AI Resume Analysis." />
      ) : (
        <div className="space-y-5">
          {reports.map((rep: any) => (
            <Card key={rep._id} className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-primary">
                      {rep.resumeId?.originalName || 'Resume'} — {rep.mode === 'job_specific' ? `Tailored: ${rep.jobId?.title || 'Job'}` : 'General Analysis'}
                    </h3>
                    <StatusBadge status={rep.mode} />
                  </div>
                  <p className="text-xs text-text-secondary mt-0.5">{new Date(rep.createdAt).toLocaleString()}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setDeleteReportId(rep._id)}>
                  <Trash2 className="w-4 h-4 text-red-600" />
                </Button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Overall Score', val: rep.overallScore ?? 0 },
                  { label: 'ATS Estimate', val: rep.atsCompatibilityEstimate ?? 0 },
                  { label: 'Skills', val: rep.skillsScore ?? 0 },
                  { label: 'Structure', val: rep.structureScore ?? 0 },
                  { label: 'Experience', val: rep.experiencePresentationScore ?? 0 },
                  { label: 'Keywords', val: rep.keywordRelevanceScore ?? 0 },
                ].map((m) => (
                  <div key={m.label} className="p-3 bg-surface-bg rounded-lg border border-surface-border space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-text-secondary">{m.label}</span>
                      <span className="text-sm font-bold text-secondary">{m.val}%</span>
                    </div>
                    <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${m.val >= 75 ? 'bg-accent' : m.val >= 50 ? 'bg-secondary' : 'bg-amber-500'}`}
                        style={{ width: `${Math.min(100, Math.max(0, m.val))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-lg bg-teal-50/40 border border-teal-200/70">
                  <h4 className="font-semibold text-primary mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-accent" /> Strengths
                  </h4>
                  <ul className="list-disc pl-4 space-y-1 text-text-primary">
                    {rep.strengths?.map((s: string, i: number) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
                <div className="p-4 rounded-lg bg-blue-50/40 border border-blue-200/70">
                  <h4 className="font-semibold text-primary mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-secondary" /> Improvement Suggestions
                  </h4>
                  <ul className="list-disc pl-4 space-y-1 text-text-primary">
                    {rep.improvementSuggestions?.map((s: string, i: number) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              </div>

              {(rep.identifiedTechnicalSkills?.length > 0 || rep.missingInformation?.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {rep.identifiedTechnicalSkills?.length > 0 && (
                    <div>
                      <p className="font-semibold text-primary mb-1.5">Identified Technical Skills</p>
                      <div className="flex flex-wrap gap-1.5">
                        {rep.identifiedTechnicalSkills.map((sk: string) => (
                          <span key={sk} className="px-2 py-0.5 rounded-full bg-blue-50 text-secondary border border-blue-200 font-medium">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {rep.missingInformation?.length > 0 && (
                    <div>
                      <p className="font-semibold text-primary mb-1.5">Missing Information</p>
                      <div className="flex flex-wrap gap-1.5">
                        {rep.missingInformation.map((mi: string) => (
                          <span key={mi} className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                            {mi}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Methodology & Disclaimer</p>
                  <p>{rep.scoringMethodology} {rep.disclaimer}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteReportId)}
        onClose={() => setDeleteReportId(null)}
        onConfirm={() => deleteReportId && deleteMutation.mutate(deleteReportId)}
        title="Delete Analysis Report"
        message="Are you sure you want to delete this AI resume analysis report?"
        confirmLabel="Delete Report"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
};

export const RecommendedJobsPage: React.FC = () => {
  const [wSkills, setWSkills] = useState(0.4);
  const [wSemantic, setWSemantic] = useState(0.25);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['ai-recommendations'],
    queryFn: async () => (await api.get(`/recommendations?wSkills=${wSkills}&wSemantic=${wSemantic}&refresh=true`)).data.data,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-primary">AI-Recommended Jobs</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-secondary border border-blue-200">
              {data?.length ?? 0} matches
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Personalized ranking based on skills (40%), semantic similarity (25%), experience (15%), qualification (10%), and preferences (10%).
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} loading={isFetching}>
          <RefreshCw className="w-4 h-4" /> Recalculate Matches
        </Button>
      </div>

      <Card className="p-4 flex flex-wrap gap-6 items-center text-xs">
        <label className="flex items-center gap-2.5">
          <span className="font-semibold text-primary">Skill Weight ({Math.round(wSkills * 100)}%):</span>
          <input type="range" min="0.1" max="0.7" step="0.05" value={wSkills} onChange={(e) => setWSkills(Number(e.target.value))} />
        </label>
        <label className="flex items-center gap-2.5">
          <span className="font-semibold text-primary">Semantic Weight ({Math.round(wSemantic * 100)}%):</span>
          <input type="range" min="0.1" max="0.6" step="0.05" value={wSemantic} onChange={(e) => setWSemantic(Number(e.target.value))} />
        </label>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <EmptyState title="Unable to load recommendations" description="Please try recalculating." action={<Button onClick={() => refetch()}>Retry</Button>} />
      ) : !data || data.length === 0 ? (
        <EmptyState icon={<Target className="w-6 h-6" />} title="No recommendations yet" description="Add technical skills to your profile or upload a resume, then click Recalculate Matches." />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {data.map((rec: any) => {
            const job = rec.jobId || {};
            const salary =
              job.minSalary || job.maxSalary
                ? `${job.salaryCurrency || 'USD'} ${(job.minSalary || 0).toLocaleString()} - ${(job.maxSalary || 0).toLocaleString()}`
                : null;
            return (
              <Card key={rec._id} className="p-5 flex flex-col justify-between gap-3.5 hover:border-secondary/50 transition-colors">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link to={`/candidate/jobs/${job.slug}`} className="text-base font-bold text-primary hover:text-secondary truncate block">
                        {job.title}
                      </Link>
                      <p className="text-xs font-medium text-text-secondary mt-0.5">{job.companyId?.name}</p>
                    </div>
                    <span className="shrink-0 px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold">
                      {rec.matchPercentage}% Match
                    </span>
                  </div>

                  {/* Compact Meta Row */}
                  <div className="flex flex-wrap gap-3 text-[11px] text-text-secondary">
                    {job.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" /> {job.location}
                      </span>
                    )}
                    {job.workMode && (
                      <span className="inline-flex items-center gap-1 capitalize">
                        <Briefcase className="w-3.5 h-3.5" /> {job.workMode}
                      </span>
                    )}
                    {salary && (
                      <span className="inline-flex items-center gap-1">
                        <DollarSign className="w-3.5 h-3.5" /> {salary}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-text-primary leading-relaxed">{rec.explanation}</p>

                  <div className="space-y-2 text-xs">
                    {rec.matchingSkills?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-semibold text-teal-700 mr-1">Matched:</span>
                        {rec.matchingSkills.slice(0, 6).map((sk: string) => (
                          <span key={sk} className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[11px]">
                            {sk}
                          </span>
                        ))}
                      </div>
                    )}
                    {rec.missingSkills?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-semibold text-amber-700 mr-1">Missing:</span>
                        {rec.missingSkills.slice(0, 6).map((sk: string) => (
                          <span key={sk} className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px]">
                            {sk}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {rec.missingInfoNotes?.length > 0 && (
                    <p className="text-[11px] text-slate-500 italic">Note: {rec.missingInfoNotes.join(' ')}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-surface-border flex items-center justify-between">
                  <span className="text-[11px] text-text-secondary capitalize">
                    {job.employmentType?.replace(/_/g, ' ') || 'Full time'}
                  </span>
                  <Link to={`/candidate/jobs/${job.slug}`}>
                    <Button size="sm">View & Apply</Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const SkillGapPage: React.FC = () => {
  const [targetRole, setTargetRole] = useState('Full Stack AI Engineer');
  const [requiredSkillsText, setRequiredSkillsText] = useState('Python, React, TypeScript, Docker, Machine Learning, FastAPI');
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: history, isLoading, isError, refetch } = useQuery({
    queryKey: ['skill-gap-history'],
    queryFn: async () => (await api.get('/skill-gap')).data.data,
  });

  const analyzeMutation = useMutation({
    mutationFn: () =>
      api.post('/skill-gap', {
        targetRole,
        requiredSkills: requiredSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    onSuccess: () => {
      toast.success('Skill gap roadmap generated!');
      queryClient.invalidateQueries({ queryKey: ['skill-gap-history'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Skill gap analysis failed'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-primary">AI Skill Gap Analysis & Learning Roadmap</h2>
        <p className="text-xs text-text-secondary mt-0.5">
          Compare your verified profile skills against any target role to generate a prioritized learning plan.
        </p>
      </div>

      <Card className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-text-primary mb-1">Target Job Role</label>
          <input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
        </div>
        <div>
          <label className="block text-xs font-medium text-text-primary mb-1">Target Skills (comma-separated)</label>
          <input value={requiredSkillsText} onChange={(e) => setRequiredSkillsText(e.target.value)} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
        </div>
        <Button onClick={() => analyzeMutation.mutate()} loading={analyzeMutation.isPending}>
          <BookOpen className="w-4 h-4" /> Generate Roadmap
        </Button>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <EmptyState title="Unable to load skill gap history" description="Please try again." action={<Button onClick={() => refetch()}>Retry</Button>} />
      ) : !history || history.length === 0 ? (
        <EmptyState icon={<BookOpen className="w-6 h-6" />} title="No skill gap roadmaps yet" description="Enter a target role and skills above to generate a personalized learning roadmap." />
      ) : (
        <div className="space-y-5">
          {history.map((item: any) => (
            <Card key={item._id} className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border pb-3">
                <h3 className="font-bold text-primary text-base">Target Role: {item.targetRole}</h3>
                <span className="text-xs text-text-secondary">{new Date(item.createdAt).toLocaleDateString()}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-lg bg-teal-50/40 border border-teal-200">
                  <p className="font-semibold text-teal-800 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Existing Verified Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {item.existingSkills?.length > 0 ? (
                      item.existingSkills.map((sk: string) => (
                        <span key={sk} className="px-2 py-0.5 rounded-full bg-white text-teal-700 border border-teal-200 font-medium">
                          {sk}
                        </span>
                      ))
                    ) : (
                      <span className="text-text-secondary">None matched</span>
                    )}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-red-50/40 border border-red-200">
                  <p className="font-semibold text-red-800 mb-2 flex items-center gap-1.5">
                    <XCircle className="w-3.5 h-3.5" /> Missing Technical Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {item.missingTechnicalSkills?.length > 0 ? (
                      item.missingTechnicalSkills.map((sk: string) => (
                        <span key={sk} className="px-2 py-0.5 rounded-full bg-white text-red-700 border border-red-200 font-medium">
                          {sk}
                        </span>
                      ))
                    ) : (
                      <span className="text-text-secondary">None</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">Prioritized Learning Roadmap</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {item.roadmap?.map((step: any, i: number) => (
                    <div key={i} className="p-4 rounded-lg border border-surface-border bg-surface-bg space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-primary">{step.skill}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                          step.priority === 'high' ? 'bg-red-100 text-red-700' : step.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                        }`}>
                          {step.priority} Priority
                        </span>
                      </div>
                      <p className="text-xs text-text-secondary">{step.reason}</p>
                      {step.projectIdeas?.length > 0 && (
                        <p className="text-xs text-text-primary"><span className="font-medium">Project Idea:</span> {step.projectIdeas[0]}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
