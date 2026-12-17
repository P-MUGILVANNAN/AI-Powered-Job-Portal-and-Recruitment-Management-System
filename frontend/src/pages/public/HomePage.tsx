import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Briefcase,
  Building2,
  Users,
  CheckCircle2,
  Sparkles,
  Brain,
  Target,
  ArrowRight,
  Star,
  BookOpen,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { api } from '../../services/api';
import { Button, Card, GLOBAL_CONTAINER, Skeleton, StatusBadge } from '../../components/ui';
import { Job, Company, JobCategory } from '../../types';

export const HomePage: React.FC = () => {
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['public-home'],
    queryFn: async () => {
      const res = await api.get('/public/home');
      return res.data.data;
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword) params.set('q', keyword);
    if (location) params.set('location', location);
    navigate(`/jobs?${params.toString()}`);
  };

  const stats = data?.stats || { activeJobs: 0, verifiedCompanies: 0, registeredCandidates: 0, successfulHires: 0 };
  const categories: JobCategory[] = data?.trendingCategories || [];
  const featuredJobs: Job[] = data?.featuredJobs || [];
  const topCompanies: Company[] = data?.topCompanies || [];
  const testimonials = data?.testimonials || [];
  const articles = data?.careerArticles || [];

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-primary text-white py-14 sm:py-16 lg:py-20">
        <div className={GLOBAL_CONTAINER}>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="max-w-3xl mx-auto text-center"
          >
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 text-accent text-xs font-semibold mb-5 border border-slate-700">
              <Sparkles className="w-3.5 h-3.5 shrink-0" /> Explainable AI-Powered Recruitment Platform
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Find the Right Career Faster with <span className="text-accent">Intelligent Matching</span>
            </h1>
            <p className="mt-4 text-slate-300 text-sm sm:text-base lg:text-lg">
              Upload your resume for instant NLP skill extraction, discover personalized job recommendations, and connect with verified employers.
            </p>

            <form
              onSubmit={handleSearch}
              className="mt-8 bg-white p-2 rounded-xl shadow-xl flex flex-col sm:flex-row gap-2 text-text-primary"
            >
              <div className="flex-1 flex items-center gap-2 px-3 py-2 min-w-0">
                <Search className="w-5 h-5 text-text-secondary shrink-0" />
                <input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Job title, skills, or company..."
                  className="w-full text-sm focus:outline-none min-w-0"
                />
              </div>
              <div className="flex-1 flex items-center gap-2 px-3 py-2 border-t sm:border-t-0 sm:border-l border-surface-border min-w-0">
                <MapPin className="w-5 h-5 text-text-secondary shrink-0" />
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City, state, or Remote"
                  className="w-full text-sm focus:outline-none min-w-0"
                />
              </div>
              <Button type="submit" size="lg" className="w-full sm:w-auto shrink-0">
                Search Jobs
              </Button>
            </form>
          </motion.div>
        </div>
      </section>

      {/* Platform Statistics */}
      <section className={`${GLOBAL_CONTAINER} pt-8 sm:pt-10 pb-2`}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {[
            { label: 'Active Job Vacancies', value: stats.activeJobs, icon: <Briefcase className="w-5 h-5 text-secondary" /> },
            { label: 'Verified Companies', value: stats.verifiedCompanies, icon: <Building2 className="w-5 h-5 text-accent" /> },
            { label: 'Registered Talent', value: stats.registeredCandidates, icon: <Users className="w-5 h-5 text-secondary" /> },
            { label: 'Successful Hires', value: stats.successfulHires, icon: <CheckCircle2 className="w-5 h-5 text-accent" /> },
          ].map((item) => (
            <Card key={item.label} className="p-4 sm:p-5 h-full flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-11 sm:h-11 bg-slate-50 rounded-xl border border-surface-border flex items-center justify-center shrink-0">
                {item.icon}
              </div>
              <div className="min-w-0">
                <p className="text-xl sm:text-2xl font-bold text-primary leading-tight">
                  {isLoading ? '...' : item.value}
                </p>
                <p className="text-xs sm:text-sm text-text-secondary mt-0.5 leading-snug">
                  {item.label}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Trending Categories */}
      <section className={`${GLOBAL_CONTAINER} py-10 sm:py-12`}>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-primary">Trending Job Categories</h2>
            <p className="text-sm text-text-secondary mt-1">Explore opportunities across high-demand industries</p>
          </div>
          <Link to="/jobs" className="text-sm font-medium text-secondary hover:underline flex items-center gap-1">
            All Jobs <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {categories.map((cat) => (
              <Link key={cat._id} to={`/jobs?categoryId=${cat._id}`}>
                <Card className="p-4 hover:border-secondary transition-colors h-full">
                  <h3 className="font-semibold text-primary text-sm">{cat.name}</h3>
                  <p className="text-xs text-text-secondary mt-1">{cat.openJobsCount || 0} open positions</p>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Jobs */}
      <section className="bg-white border-y border-surface-border py-12 sm:py-14">
        <div className={GLOBAL_CONTAINER}>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-primary">Featured Job Opportunities</h2>
              <p className="text-sm text-text-secondary mt-1">Hand-picked openings from verified employers</p>
            </div>
            <Link to="/jobs" className="text-sm font-medium text-secondary hover:underline flex items-center gap-1">
              Browse All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredJobs.map((job) => (
              <Card key={job._id} className="p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/jobs/${job.slug}`} className="font-semibold text-primary hover:text-secondary text-base">
                        {job.title}
                      </Link>
                      <p className="text-sm text-text-secondary mt-0.5">{job.companyId?.name}</p>
                    </div>
                    <StatusBadge status={job.workMode} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.requiredSkills.slice(0, 4).map((sk) => (
                      <span key={sk} className="px-2 py-0.5 bg-slate-100 text-text-primary text-xs rounded-md">
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-surface-border flex items-center justify-between text-xs text-text-secondary">
                  <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {job.location}</span>
                  <Link to={`/jobs/${job.slug}`} className="text-secondary font-medium hover:underline">
                    View Details
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* AI-Powered Recruitment Intro & How It Works */}
      <section className={`${GLOBAL_CONTAINER} py-12 sm:py-14`}>
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl font-bold text-primary">How TalentSphere AI Works</h2>
          <p className="text-sm text-text-secondary mt-2">
            Transparent, responsible AI that empowers candidates and streamlines hiring decisions.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: <Brain className="w-6 h-6 text-secondary" />,
              title: '1. AI Resume Parsing & Scoring',
              desc: 'Upload PDF or DOCX resumes for instant NLP skill extraction, structure scoring, and ATS readiness heuristics.',
            },
            {
              icon: <Target className="w-6 h-6 text-accent" />,
              title: '2. Explainable Job Matching',
              desc: 'Our weighted TF-IDF & semantic similarity engine calculates transparent match breakdowns and identifies skill gaps.',
            },
            {
              icon: <CheckCircle2 className="w-6 h-6 text-secondary" />,
              title: '3. End-to-End ATS & Hiring',
              desc: 'Track applications in real time, complete online assessments, attend scheduled interviews, and accept digital offers.',
            },
          ].map((step) => (
            <Card key={step.title} className="p-6">
              <div className="w-11 h-11 rounded-xl bg-slate-50 border border-surface-border flex items-center justify-center mb-4">
                {step.icon}
              </div>
              <h3 className="font-semibold text-primary text-base">{step.title}</h3>
              <p className="text-sm text-text-secondary mt-2 leading-relaxed">{step.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Top Hiring Companies */}
      <section className="bg-white border-y border-surface-border py-12 sm:py-14">
        <div className={GLOBAL_CONTAINER}>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-primary">Top Hiring Companies</h2>
            <Link to="/companies" className="text-sm font-medium text-secondary hover:underline flex items-center gap-1">
              View All Companies <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {topCompanies.map((c) => (
              <Link key={c._id} to={`/companies/${c.slug}`}>
                <Card className="p-5 hover:border-secondary transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-lg bg-primary text-white font-bold flex items-center justify-center">
                      {c.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-semibold text-primary text-sm">{c.name}</h3>
                      <p className="text-xs text-text-secondary">{c.industry} • {c.headquarters}</p>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Career Resources & Testimonials */}
      <section className={`${GLOBAL_CONTAINER} py-12 sm:py-14 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10`}>
        <div>
          <h2 className="text-xl font-bold text-primary mb-5 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-secondary" /> Career Resources
          </h2>
          <div className="space-y-4">
            {articles.map((art: { _id: string; slug: string; title: string; summary: string; category: string }) => (
              <Card key={art._id} className="p-4">
                <span className="text-xs font-medium text-secondary">{art.category}</span>
                <h3 className="font-semibold text-primary text-sm mt-1">{art.title}</h3>
                <p className="text-xs text-text-secondary mt-1 line-clamp-2">{art.summary}</p>
              </Card>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold text-primary mb-5">What Our Users Say</h2>
          <div className="space-y-4">
            {testimonials.slice(0, 3).map((t: { _id: string; quote: string; authorName: string; authorRole: string; rating: number }) => (
              <Card key={t._id} className="p-4">
                <div className="flex items-center gap-1 text-amber-500 mb-2">
                  {Array.from({ length: t.rating || 5 }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-text-primary italic">"{t.quote}"</p>
                <p className="text-xs font-semibold text-primary mt-2">
                  {t.authorName} <span className="font-normal text-text-secondary">— {t.authorRole}</span>
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className={`${GLOBAL_CONTAINER} pb-10`}>
        <Card className="bg-primary text-white p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 border-none">
          <div>
            <h2 className="text-xl text-black sm:text-2xl font-bold">Ready to Accelerate Your Career or Hiring?</h2>
            <p className="text-slate-600 text-sm mt-2">
              Join thousands of professionals and verified companies on TalentSphere AI.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0 w-full md:w-auto">
            <Button onClick={() => navigate('/register')} className="bg-accent hover:bg-accent-hover text-white flex-1 sm:flex-none">
              Create Candidate Account
            </Button>
            <Button variant="outline" onClick={() => navigate('/register?role=employer')} className="text-primary flex-1 sm:flex-none">
              Hire Talent
            </Button>
          </div>
        </Card>
      </section>
    </div>
  );
};
