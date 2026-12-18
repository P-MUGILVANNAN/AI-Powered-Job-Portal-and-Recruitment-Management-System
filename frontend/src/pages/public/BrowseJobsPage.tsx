import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { Search, MapPin, Bookmark, Filter, RotateCcw, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Button, Card, EmptyState, GLOBAL_CONTAINER, Pagination, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { Job, JobCategory } from '../../types';

export const BrowseJobsPage: React.FC = () => {
  const { pathname } = useLocation();
  const jobDetailBase = pathname.startsWith('/candidate') ? '/candidate/jobs' : '/jobs';
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') || '');
  const [workMode, setWorkMode] = useState(searchParams.get('workMode') || '');
  const [employmentType, setEmploymentType] = useState(searchParams.get('employmentType') || '');
  const [experienceLevel, setExperienceLevel] = useState(searchParams.get('experienceLevel') || '');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const { user } = useAuthStore();
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: categories } = useQuery<JobCategory[]>({
    queryKey: ['job-categories'],
    queryFn: async () => (await api.get('/job-categories')).data.data,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-jobs', q, location, categoryId, workMode, employmentType, experienceLevel, sort, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '10', sort });
      if (q) params.set('q', q);
      if (location) params.set('location', location);
      if (categoryId) params.set('categoryId', categoryId);
      if (workMode) params.set('workMode', workMode);
      if (employmentType) params.set('employmentType', employmentType);
      if (experienceLevel) params.set('experienceLevel', experienceLevel);
      const res = await api.get(`/jobs?${params.toString()}`);
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async ({ jobId, isSaved }: { jobId: string; isSaved?: boolean }) => {
      if (isSaved) return api.delete(`/saved-jobs/${jobId}`);
      return api.post(`/saved-jobs/${jobId}`);
    },
    onSuccess: (_res, vars) => {
      toast.success(vars.isSaved ? 'Removed from saved jobs' : 'Job saved');
      queryClient.invalidateQueries({ queryKey: ['public-jobs'] });
    },
    onError: () => toast.error('Please sign in as a Job Seeker to save jobs'),
  });

  const clearFilters = () => {
    setQ('');
    setLocation('');
    setCategoryId('');
    setWorkMode('');
    setEmploymentType('');
    setExperienceLevel('');
    setSort('newest');
    setPage(1);
    setSearchParams({});
  };

  const jobs: Job[] = data?.data || [];

  return (
    <div className={`${GLOBAL_CONTAINER} py-8`}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-primary">Browse Job Vacancies</h1>
        <p className="text-sm text-text-secondary mt-1">
          Search verified opportunities with real-time filters and AI match insights.
        </p>
      </div>

      {/* Search & Filter Bar */}
      <Card className="p-4 mb-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-text-secondary absolute left-3 top-3" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Title, skill, or keyword..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
            />
          </div>
          <div className="relative">
            <MapPin className="w-4 h-4 text-text-secondary absolute left-3 top-3" />
            <input
              value={location}
              onChange={(e) => { setLocation(e.target.value); setPage(1); }}
              placeholder="Location..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
            />
          </div>
          <select
            value={categoryId}
            onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
            className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
          >
            <option value="">All Categories</option>
            {categories?.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-center">
          <select
            value={workMode}
            onChange={(e) => { setWorkMode(e.target.value); setPage(1); }}
            className="px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
          >
            <option value="">Work Mode</option>
            <option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">Onsite</option>
          </select>
          <select
            value={employmentType}
            onChange={(e) => { setEmploymentType(e.target.value); setPage(1); }}
            className="px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
          >
            <option value="">Employment Type</option>
            <option value="full_time">Full Time</option>
            <option value="part_time">Part Time</option>
            <option value="contract">Contract</option>
            <option value="internship">Internship</option>
          </select>
          <select
            value={experienceLevel}
            onChange={(e) => { setExperienceLevel(e.target.value); setPage(1); }}
            className="px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
          >
            <option value="">Experience Level</option>
            <option value="entry">Entry</option>
            <option value="mid">Mid</option>
            <option value="senior">Senior</option>
            <option value="lead">Lead</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
          >
            <option value="newest">Sort: Newest</option>
            <option value="salary_desc">Sort: Highest Salary</option>
            <option value="deadline">Sort: Closing Soon</option>
          </select>
          <Button variant="outline" onClick={clearFilters} className="w-full">
            <RotateCcw className="w-4 h-4" /> Clear Filters
          </Button>
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : isError ? (
        <EmptyState
          icon={<Filter className="w-6 h-6" />}
          title="Could not load jobs"
          description="Please verify the backend server is running and try again."
        />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={<Search className="w-6 h-6" />}
          title="No matching jobs found"
          description="Try broadening your keywords or clearing some active filters."
          action={<Button onClick={clearFilters}>Reset Filters</Button>}
        />
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => (
            <Card key={job._id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-secondary transition-colors">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`${jobDetailBase}/${job.slug}`} className="text-lg font-semibold text-primary hover:text-secondary">
                    {job.title}
                  </Link>
                  <StatusBadge status={job.workMode} />
                  <StatusBadge status={job.employmentType} />
                  {job.aiMatchPercentage != null && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                      <Sparkles className="w-3 h-3" /> {job.aiMatchPercentage}% AI Match
                    </span>
                  )}
                </div>
                <p className="text-sm text-text-secondary">
                  {job.companyId?.name} • {job.location} • {job.minExperienceYears}-{job.maxExperienceYears} yrs exp
                  {job.maxSalary ? ` • ${job.salaryCurrency} ${job.minSalary?.toLocaleString()}-${job.maxSalary.toLocaleString()}` : ''}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {job.requiredSkills.slice(0, 6).map((sk) => (
                    <span key={sk} className="px-2 py-0.5 bg-slate-100 text-text-primary text-xs rounded">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {user?.role === 'job_seeker' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => saveMutation.mutate({ jobId: job._id, isSaved: job.isSaved })}
                  >
                    <Bookmark className={`w-4 h-4 ${job.isSaved ? 'fill-secondary text-secondary' : ''}`} />
                    {job.isSaved ? 'Saved' : 'Save'}
                  </Button>
                )}
                <Link to={`${jobDetailBase}/${job.slug}`}>
                  <Button size="sm">View & Apply</Button>
                </Link>
              </div>
            </Card>
          ))}
          <Pagination pagination={data?.pagination} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
};
