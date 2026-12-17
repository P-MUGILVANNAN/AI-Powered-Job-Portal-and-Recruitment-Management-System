import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Building2, MapPin, Globe, Search } from 'lucide-react';
import { api } from '../../services/api';
import { Card, EmptyState, GLOBAL_CONTAINER, Pagination, Skeleton, StatusBadge } from '../../components/ui';
import { Company, Job } from '../../types';

export const BrowseCompaniesPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [industry, setIndustry] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['public-companies', search, industry, page],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '10' });
      if (search) params.set('search', search);
      if (industry) params.set('industry', industry);
      return (await api.get(`/companies?${params.toString()}`)).data;
    },
  });

  const companies: Company[] = data?.data || [];

  return (
    <div className={`${GLOBAL_CONTAINER} py-8`}>
      <h1 className="text-2xl font-bold text-primary mb-1">Verified Hiring Companies</h1>
      <p className="text-sm text-text-secondary mb-6">Explore organizations actively recruiting on TalentSphere AI.</p>

      <Card className="p-4 mb-6 grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-3" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search company name or location..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-surface-border rounded-lg"
          />
        </div>
        <select
          value={industry}
          onChange={(e) => { setIndustry(e.target.value); setPage(1); }}
          className="px-3 py-2 text-sm border border-surface-border rounded-lg bg-white"
        >
          <option value="">All Industries</option>
          <option value="Information Technology">Information Technology</option>
          <option value="Healthcare">Healthcare</option>
          <option value="Banking and Finance">Banking and Finance</option>
          <option value="Education">Education</option>
          <option value="Digital Marketing">Digital Marketing</option>
          <option value="Manufacturing">Manufacturing</option>
        </select>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-36" />)}
        </div>
      ) : companies.length === 0 ? (
        <EmptyState icon={<Building2 className="w-6 h-6" />} title="No companies found" description="Try another search term or industry." />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {companies.map((c) => (
              <Link key={c._id} to={`/companies/${c.slug}`}>
                <Card className="p-5 hover:border-secondary transition-colors h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-primary text-white font-bold flex items-center justify-center text-lg">
                        {c.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-semibold text-primary">{c.name}</h3>
                        <p className="text-xs text-text-secondary">{c.industry} • {c.companySize} employees</p>
                      </div>
                    </div>
                    <p className="text-sm text-text-primary mt-3 line-clamp-2">{c.description}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-surface-border flex items-center justify-between text-xs text-text-secondary">
                    <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {c.headquarters}</span>
                    <span className="text-secondary font-semibold">{c.openJobsCount || 0} Open Jobs</span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
          <Pagination pagination={data?.pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
};

export const CompanyDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading } = useQuery({
    queryKey: ['company-detail', slug],
    queryFn: async () => (await api.get(`/companies/${slug}`)).data.data,
  });

  if (isLoading) return <div className={`${GLOBAL_CONTAINER} py-8`}><Skeleton className="h-64" /></div>;

  const company: Company | undefined = data?.company;
  const openJobs: Job[] = data?.openJobs || [];
  if (!company) return <div className="p-12 text-center">Company not found</div>;

  return (
    <div className={`${GLOBAL_CONTAINER} py-8 space-y-6`}>
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-primary text-white font-bold text-2xl flex items-center justify-center">
              {company.name.charAt(0)}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-primary">{company.name}</h1>
              <p className="text-sm text-text-secondary">{company.industry} • {company.headquarters} • {company.companySize}</p>
              {company.website && (
                <a href={company.website} target="_blank" rel="noreferrer" className="text-xs text-secondary hover:underline inline-flex items-center gap-1 mt-1">
                  <Globe className="w-3.5 h-3.5" /> {company.website}
                </a>
              )}
            </div>
          </div>
          <StatusBadge status={company.verificationStatus} />
        </div>
        <p className="mt-4 text-sm text-text-primary leading-relaxed">{company.description}</p>
      </Card>

      <div>
        <h2 className="text-lg font-bold text-primary mb-4">Open Positions ({openJobs.length})</h2>
        {openJobs.length === 0 ? (
          <EmptyState title="No active openings" description="This company has no published vacancies right now." />
        ) : (
          <div className="space-y-3">
            {openJobs.map((job) => (
              <Card key={job._id} className="p-4 flex items-center justify-between">
                <div>
                  <Link to={`/jobs/${job.slug}`} className="font-semibold text-primary hover:text-secondary">
                    {job.title}
                  </Link>
                  <p className="text-xs text-text-secondary">{job.location} • {job.workMode} • {job.employmentType}</p>
                </div>
                <Link to={`/jobs/${job.slug}`} className="text-xs font-semibold text-secondary hover:underline">
                  View Job →
                </Link>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
