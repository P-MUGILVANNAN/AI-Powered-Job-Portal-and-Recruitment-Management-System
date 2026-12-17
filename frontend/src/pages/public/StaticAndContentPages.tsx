import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '../../services/api';
import { Button, Card, GLOBAL_CONTAINER, Skeleton, useToast } from '../../components/ui';

export const AboutPage: React.FC = () => (
  <div className={`${GLOBAL_CONTAINER} py-10 sm:py-12 space-y-6`}>
    <h1 className="text-3xl font-bold text-primary">About TalentSphere AI</h1>
    <Card className="p-6 space-y-4 text-sm text-text-primary leading-relaxed">
      <p>
        TalentSphere AI is a full-stack, AI-powered Job Portal and Recruitment Management System built to bridge the gap
        between job seekers and hiring organizations using transparent Natural Language Processing and Machine Learning.
      </p>
      <p>
        Our platform combines explainable candidate-job matching, structured resume quality analysis, skill-gap roadmaps,
        online assessments, interview scheduling, and a complete Applicant Tracking System (ATS).
      </p>
      <p className="font-semibold text-primary">
        Responsible AI Commitment: AI acts strictly as a decision-support tool. Sensitive personal attributes are excluded from
        matching algorithms, and final hiring decisions always remain with human recruiters.
      </p>
    </Card>
  </div>
);

export const HowItWorksPage: React.FC = () => (
  <div className={`${GLOBAL_CONTAINER} py-10 sm:py-12 space-y-6`}>
    <h1 className="text-3xl font-bold text-primary">How TalentSphere AI Works</h1>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[
        {
          title: 'For Job Seekers',
          points: [
            'Upload PDF or DOCX resumes for NLP parsing & skill normalization',
            'Review General & Job-Specific AI Resume Analysis reports',
            'Discover personalized job matches with transparent score breakdowns',
            'Take online assessments, schedule interviews & accept digital offers',
          ],
        },
        {
          title: 'For Employers & Recruiters',
          points: [
            'Register and verify your company profile',
            'Publish vacancies with custom screening questions',
            'Screen and rank applicants with explainable AI support',
            'Manage candidates across a 9-stage Kanban ATS pipeline & issue PDF offers',
          ],
        },
        {
          title: 'For Administrators',
          points: [
            'Verify companies and moderate job postings',
            'Monitor AI microservice health and system-wide analytics',
            'Manage skills taxonomy, categories, FAQs, and career articles',
            'Audit recruitment decisions and resolve user complaints',
          ],
        },
      ].map((col) => (
        <Card key={col.title} className="p-6">
          <h2 className="text-lg font-bold text-primary mb-3">{col.title}</h2>
          <ul className="space-y-2 text-sm text-text-secondary list-disc pl-4">
            {col.points.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </Card>
      ))}
    </div>
  </div>
);

export const CareerResourcesPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['career-articles'],
    queryFn: async () => (await api.get('/public/career-articles?limit=20')).data.data,
  });

  return (
    <div className={`${GLOBAL_CONTAINER} py-10 sm:py-12`}>
      <h1 className="text-3xl font-bold text-primary mb-2">Career Resources & Guides</h1>
      <p className="text-sm text-text-secondary mb-8">Actionable advice on resumes, interviews, and career growth.</p>
      {isLoading ? (
        <div className="space-y-4"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {(data || []).map((art: { _id: string; title: string; category: string; summary: string; content: string; readTimeMinutes: number }) => (
            <Card key={art._id} className="p-6 space-y-2">
              <div className="flex items-center justify-between text-xs text-secondary font-semibold">
                <span>{art.category}</span>
                <span className="text-text-secondary font-normal">{art.readTimeMinutes} min read</span>
              </div>
              <h2 className="text-lg font-bold text-primary">{art.title}</h2>
              <p className="text-sm text-text-secondary">{art.summary}</p>
              <p className="text-xs text-text-primary pt-2 border-t border-surface-border">{art.content}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export const FaqsPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['public-faqs'],
    queryFn: async () => (await api.get('/public/faqs')).data.data,
  });

  return (
    <div className={`${GLOBAL_CONTAINER} py-10 sm:py-12`}>
      <h1 className="text-3xl font-bold text-primary mb-6">Frequently Asked Questions</h1>
      {isLoading ? (
        <Skeleton className="h-48" />
      ) : (
        <div className="space-y-4">
          {(data || []).map((faq: { _id: string; question: string; answer: string; category: string }) => (
            <Card key={faq._id} className="p-5">
              <span className="text-xs font-semibold text-secondary">{faq.category}</span>
              <h3 className="font-semibold text-primary mt-1">{faq.question}</h3>
              <p className="text-sm text-text-secondary mt-2">{faq.answer}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: () => api.post('/public/contact', form),
    onSuccess: () => {
      toast.success('Enquiry submitted! Our team will respond shortly.');
      setForm({ name: '', email: '', subject: '', message: '' });
    },
    onError: () => toast.error('Failed to submit enquiry'),
  });

  return (
    <div className={`${GLOBAL_CONTAINER} py-10 sm:py-12`}>
      <div className="max-w-2xl">
      <h1 className="text-3xl font-bold text-primary mb-2">Contact Us</h1>
      <p className="text-sm text-text-secondary mb-6">Have questions or feedback? Send us a message.</p>
      <Card className="p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
          <input required type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
          <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
          <textarea required rows={4} placeholder="Your Message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
          <Button type="submit" loading={mutation.isPending}>Send Message</Button>
        </form>
      </Card>
      </div>
    </div>
  );
};

export const PrivacyPolicyPage: React.FC = () => (
  <div className={`${GLOBAL_CONTAINER} py-10 sm:py-12 space-y-4`}>
    <h1 className="text-3xl font-bold text-primary">Privacy Policy</h1>
    <Card className="p-6 text-sm text-text-primary space-y-3 leading-relaxed max-w-4xl">
      <p>TalentSphere AI collects profile, resume, and application data solely for job matching and recruitment workflows.</p>
      <p>Resumes and internal recruiter notes are strictly access-controlled. Candidates may manage profile visibility or request account deletion at any time.</p>
    </Card>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className={`${GLOBAL_CONTAINER} py-10 sm:py-12 space-y-4`}>
    <h1 className="text-3xl font-bold text-primary">Terms and Conditions</h1>
    <Card className="p-6 text-sm text-text-primary space-y-3 leading-relaxed max-w-4xl">
      <p>By using TalentSphere AI, candidates and employers agree to provide accurate information and comply with fair, non-discriminatory hiring practices.</p>
      <p>AI scores and ATS estimates are decision-support heuristics and do not constitute automated employment decisions.</p>
    </Card>
  </div>
);
