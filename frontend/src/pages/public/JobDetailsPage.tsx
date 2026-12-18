import React, { useState } from 'react';
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { MapPin, Briefcase, Calendar, DollarSign, Share2, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Button, Card, GLOBAL_CONTAINER, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { Job } from '../../types';

export const JobDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { pathname } = useLocation();
  const isCandidatePortal = pathname.startsWith('/candidate');
  const browseJobsPath = isCandidatePortal ? '/candidate/browse-jobs' : '/jobs';
  const jobDetailBase = isCandidatePortal ? '/candidate/jobs' : '/jobs';
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const toast = useToast();

  const [applyOpen, setApplyOpen] = useState(false);
  const [resumeId, setResumeId] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [relevantExperienceYears, setRelevantExperienceYears] = useState('');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('30 days');
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({
    queryKey: ['job-detail', slug],
    queryFn: async () => (await api.get(`/jobs/${slug}`)).data.data,
  });

  const { data: resumes } = useQuery({
    queryKey: ['my-resumes-for-apply'],
    enabled: user?.role === 'job_seeker',
    queryFn: async () => (await api.get('/resumes')).data.data,
  });

  const applyMutation = useMutation({
    mutationFn: async () => {
      const job: Job = data.job;
      const screeningAnswers = (job.screeningQuestions || []).map((sq) => ({
        questionId: sq._id,
        question: sq.question,
        answer: answers[sq._id] || '',
      }));
      return api.post('/applications', {
        jobId: job._id,
        resumeId: resumeId || resumes?.[0]?._id,
        coverLetter,
        relevantExperienceYears: relevantExperienceYears ? Number(relevantExperienceYears) : undefined,
        expectedSalary: expectedSalary ? Number(expectedSalary) : undefined,
        noticePeriod,
        screeningAnswers,
      });
    },
    onSuccess: () => {
      toast.success('Application submitted successfully!');
      setApplyOpen(false);
      navigate('/candidate/applications');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to submit application');
    },
  });

  if (isLoading) {
    return (
      <div className={`${GLOBAL_CONTAINER} py-8 space-y-4`}>
        <Skeleton className="h-40" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  const job: Job | undefined = data?.job;
  const similarJobs: Job[] = data?.similarJobs || [];
  if (!job) {
    return (
      <div className={`${GLOBAL_CONTAINER} py-12 text-center`}>
        <h2 className="text-xl font-bold text-primary">Job Vacancy Not Found</h2>
        <Link to={browseJobsPath} className="text-secondary text-sm hover:underline mt-2 inline-block">
          Back to Browse Jobs
        </Link>
      </div>
    );
  }

  const isExpired = new Date(job.applicationDeadline) < new Date();

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    toast.success('Job link copied to clipboard');
  };

  return (
    <div className={`${GLOBAL_CONTAINER} py-8 grid grid-cols-1 lg:grid-cols-3 gap-6`}>
      <div className="lg:col-span-2 space-y-6">
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-primary">{job.title}</h1>
              <Link to={`/companies/${job.companyId?.slug}`} className="text-secondary font-medium text-sm hover:underline">
                {job.companyId?.name}
              </Link>
              <div className="flex flex-wrap gap-3 mt-3 text-xs text-text-secondary">
                <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {job.location}</span>
                <span className="flex items-center gap-1"><Briefcase className="w-3.5 h-3.5" /> {job.minExperienceYears}-{job.maxExperienceYears} yrs</span>
                {job.maxSalary && (
                  <span className="flex items-center gap-1">
                    <DollarSign className="w-3.5 h-3.5" /> {job.salaryCurrency} {job.minSalary?.toLocaleString()}-{job.maxSalary.toLocaleString()}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Deadline: {new Date(job.applicationDeadline).toLocaleDateString()}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={job.workMode} />
              <Button variant="outline" size="sm" onClick={handleShare}>
                <Share2 className="w-4 h-4" /> Share
              </Button>
            </div>
          </div>

          <div className="mt-5 pt-5 border-t border-surface-border flex flex-wrap gap-3">
            {user?.role === 'job_seeker' ? (
              <Button disabled={isExpired || job.status !== 'published'} onClick={() => setApplyOpen(true)}>
                {isExpired ? 'Application Deadline Passed' : 'Apply Now'}
              </Button>
            ) : !user ? (
              <Button onClick={() => navigate('/login')}>Sign In as Candidate to Apply</Button>
            ) : null}
          </div>
        </Card>

        <Card className="p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-primary mb-2">Job Description</h2>
            <p className="text-sm text-text-primary whitespace-pre-line leading-relaxed">{job.description}</p>
          </div>

          {job.responsibilities?.length > 0 && (
            <div>
              <h3 className="text-base font-semibold text-primary mb-2">Roles & Responsibilities</h3>
              <ul className="list-disc pl-5 space-y-1 text-sm text-text-primary">
                {job.responsibilities.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
          )}

          <div>
            <h3 className="text-base font-semibold text-primary mb-2">Required Skills</h3>
            <div className="flex flex-wrap gap-2">
              {job.requiredSkills.map((sk) => (
                <span key={sk} className="px-3 py-1 bg-blue-50 text-secondary text-xs font-medium rounded-full">
                  {sk}
                </span>
              ))}
            </div>
          </div>

          {job.benefits?.length > 0 && (
            <div>
              <h3 className="text-base font-semibold text-primary mb-2">Benefits</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {job.benefits.map((b, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-text-primary">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0" /> {b}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="space-y-6">
        <Card className="p-5">
          <h3 className="font-semibold text-primary mb-2">About {job.companyId?.name}</h3>
          <p className="text-xs text-text-secondary mb-3">{job.companyId?.industry} • {job.companyId?.companySize} employees</p>
          <p className="text-sm text-text-primary line-clamp-4">{job.companyId?.description}</p>
          <Link to={`/companies/${job.companyId?.slug}`} className="text-xs font-medium text-secondary hover:underline mt-3 inline-block">
            View Company Profile →
          </Link>
        </Card>

        {similarJobs.length > 0 && (
          <Card className="p-5">
            <h3 className="font-semibold text-primary mb-3">Similar Jobs</h3>
            <div className="space-y-3">
              {similarJobs.map((sj) => (
                <Link key={sj._id} to={`${jobDetailBase}/${sj.slug}`} className="block p-3 rounded-lg border border-surface-border hover:border-secondary">
                  <p className="text-sm font-semibold text-primary">{sj.title}</p>
                  <p className="text-xs text-text-secondary">{sj.companyId?.name} • {sj.location}</p>
                </Link>
              ))}
            </div>
          </Card>
        )}
      </div>

      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title={`Apply for ${job.title}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-text-primary mb-1">Select Resume *</label>
            {resumes && resumes.length > 0 ? (
              <select
                value={resumeId || resumes[0]._id}
                onChange={(e) => setResumeId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg"
                required
              >
                {resumes.map((r: { _id: string; originalName: string; isPrimary: boolean }) => (
                  <option key={r._id} value={r._id}>
                    {r.originalName} {r.isPrimary ? '(Primary)' : ''}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-red-600">
                No resume uploaded yet. Please <Link to="/candidate/resumes" className="underline">upload a resume</Link> first.
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-primary mb-1">Relevant Exp (Years)</label>
              <input
                type="number"
                step="0.5"
                value={relevantExperienceYears}
                onChange={(e) => setRelevantExperienceYears(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-primary mb-1">Expected Salary</label>
              <input
                type="number"
                value={expectedSalary}
                onChange={(e) => setExpectedSalary(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-text-primary mb-1">Notice Period</label>
            <input
              value={noticePeriod}
              onChange={(e) => setNoticePeriod(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-primary mb-1">Cover Letter</label>
            <textarea
              rows={3}
              value={coverLetter}
              onChange={(e) => setCoverLetter(e.target.value)}
              placeholder="Briefly explain why you're a great fit..."
              className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg"
            />
          </div>
          {job.screeningQuestions?.map((sq) => (
            <div key={sq._id}>
              <label className="block text-xs font-medium text-text-primary mb-1">
                {sq.question} {sq.isRequired && '*'}
              </label>
              <input
                required={sq.isRequired}
                value={answers[sq._id] || ''}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [sq._id]: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg"
              />
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
            <Button type="submit" loading={applyMutation.isPending} disabled={!resumes || resumes.length === 0}>
              Submit Application
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
