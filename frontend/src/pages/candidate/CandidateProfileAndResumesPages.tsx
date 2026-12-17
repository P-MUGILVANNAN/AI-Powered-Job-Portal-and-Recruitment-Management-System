import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Download, Trash2, CheckCircle2, FileText, Sparkles, User, GraduationCap, Briefcase, Code2, Award, SlidersHorizontal, Eye } from 'lucide-react';
import { api, downloadWithAuth } from '../../services/api';
import { Button, Card, EmptyState, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { AdminDataTable, ColumnDef, ConfirmDialog } from '../../components/AdminDataTable';

const PROFILE_TABS = [
  { id: 'personal', label: 'Personal Info', icon: User },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'experience', label: 'Work & Internships', icon: Briefcase },
  { id: 'skills_projects', label: 'Skills & Projects', icon: Code2 },
  { id: 'certs_links', label: 'Certifications & Links', icon: Award },
  { id: 'preferences', label: 'Job Preferences', icon: SlidersHorizontal },
] as const;

type ProfileTab = (typeof PROFILE_TABS)[number]['id'];

export const CandidateProfilePage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');

  const { data: profile, isLoading, isError, refetch } = useQuery({
    queryKey: ['candidate-profile'],
    queryFn: async () => (await api.get('/candidates/profile')).data.data,
  });

  const [form, setForm] = useState<any>(null);
  const [techSkillInput, setTechSkillInput] = useState('');
  const [softSkillInput, setSoftSkillInput] = useState('');

  useEffect(() => {
    if (profile) {
      setForm({
        fullName: profile.fullName || '',
        mobileNumber: profile.mobileNumber || '',
        currentLocation: profile.currentLocation || '',
        headline: profile.headline || '',
        careerObjective: profile.careerObjective || '',
        professionalSummary: profile.professionalSummary || '',
        technicalSkills: profile.technicalSkills || [],
        softSkills: profile.softSkills || [],
        education: profile.education || [],
        workExperience: profile.workExperience || [],
        internships: profile.internships || [],
        projects: profile.projects || [],
        certifications: profile.certifications || [],
        languages: (profile.languages || []).join(', '),
        preferredJobRoles: (profile.preferredJobRoles || []).join(', '),
        preferredJobLocations: (profile.preferredJobLocations || []).join(', '),
        totalExperienceYears: profile.totalExperienceYears ?? 0,
        noticePeriod: profile.noticePeriod || '',
        workModePreference: profile.workModePreference || '',
        employmentTypePreference: profile.employmentTypePreference || '',
        linkedinUrl: profile.linkedinUrl || '',
        githubUrl: profile.githubUrl || '',
        portfolioUrl: profile.portfolioUrl || '',
        profileVisibility: profile.profileVisibility || 'recruiters_only',
        expectedSalaryMin: profile.expectedSalary?.min || '',
        expectedSalaryMax: profile.expectedSalary?.max || '',
      });
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: () =>
      api.put('/candidates/profile', {
        ...form,
        preferredJobRoles: form.preferredJobRoles.split(',').map((s: string) => s.trim()).filter(Boolean),
        preferredJobLocations: form.preferredJobLocations.split(',').map((s: string) => s.trim()).filter(Boolean),
        languages: form.languages.split(',').map((s: string) => s.trim()).filter(Boolean),
        workModePreference: form.workModePreference || undefined,
        employmentTypePreference: form.employmentTypePreference || undefined,
        totalExperienceYears: Number(form.totalExperienceYears) || 0,
        expectedSalary: {
          min: form.expectedSalaryMin ? Number(form.expectedSalaryMin) : undefined,
          max: form.expectedSalaryMax ? Number(form.expectedSalaryMax) : undefined,
          currency: 'USD',
        },
      }),
    onSuccess: () => {
      toast.success('Profile updated & completion recalculated');
      queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
      queryClient.invalidateQueries({ queryKey: ['candidate-dashboard'] });
    },
    onError: () => toast.error('Failed to update profile'),
  });

  if (isLoading || !form) return <Skeleton className="h-96" />;
  if (isError) {
    return (
      <EmptyState
        title="Unable to load profile"
        description="Please verify your connection and try again."
        action={<Button onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  const completion = profile?.profileCompletionPercentage ?? 0;

  return (
    <div className="space-y-6">
      {/* CRM Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-primary">My Professional Profile</h2>
          <p className="text-xs text-text-secondary">
            Manage your candidate profile, credentials, skills, and job preferences
          </p>
        </div>
        <Button onClick={() => updateMutation.mutate()} loading={updateMutation.isPending}>
          Save Profile Changes
        </Button>
      </div>

      {/* Profile Completion Summary Card */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-secondary text-white flex items-center justify-center text-base font-bold shrink-0">
              {(form.fullName || 'C').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-primary">{form.fullName || 'Candidate Profile'}</h3>
                <StatusBadge status={form.profileVisibility} />
              </div>
              <p className="text-xs text-text-secondary">
                {form.headline || 'Add a professional headline to stand out to recruiters'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-text-secondary uppercase tracking-wider">Profile Completion</p>
            <p className="text-xl font-bold text-secondary">{completion}%</p>
          </div>
        </div>
        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
          <div className="bg-accent h-full transition-all" style={{ width: `${completion}%` }} />
        </div>
        {Array.isArray(profile?.missingItems) && profile.missingItems.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs font-medium text-amber-800">Missing for 100%:</span>
            {profile.missingItems.map((item: string | { label: string; section?: string }, idx: number) => {
              const label = typeof item === 'string' ? item : item.label;
              const key = typeof item === 'string' ? item : `${item.section || idx}-${item.label}`;
              return (
                <span key={key} className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                  {label}
                </span>
              );
            })}
          </div>
        )}
      </Card>

      {/* CRM Tab Navigation */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {PROFILE_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                active
                  ? 'bg-secondary text-white'
                  : 'bg-white border border-surface-border text-text-secondary hover:bg-slate-50 hover:text-primary'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <Card className="p-6 space-y-5">
        {activeTab === 'personal' && (
          <div className="space-y-4">
            <div className="border-b border-surface-border pb-3">
              <h3 className="text-sm font-semibold text-primary">Personal & Contact Information</h3>
              <p className="text-xs text-text-secondary">Basic details visible to authorized employers based on your visibility setting</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Full Name</label>
                <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Professional Headline</label>
                <input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} placeholder="e.g. Full Stack TypeScript & AI Engineer" className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Mobile Number</label>
                <input value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Current Location</label>
                <input value={form.currentLocation} onChange={(e) => setForm({ ...form, currentLocation: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Total Experience (Years)</label>
                <input type="number" step="0.5" value={form.totalExperienceYears} onChange={(e) => setForm({ ...form, totalExperienceYears: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Profile Visibility</label>
                <select value={form.profileVisibility} onChange={(e) => setForm({ ...form, profileVisibility: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg bg-white">
                  <option value="public">Public</option>
                  <option value="recruiters_only">Recruiters Only</option>
                  <option value="private">Private</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-text-primary mb-1">Career Objective</label>
              <input value={form.careerObjective} onChange={(e) => setForm({ ...form, careerObjective: e.target.value })} placeholder="e.g. Seeking a backend or full-stack engineering role" className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-primary mb-1">Professional Summary</label>
              <textarea rows={4} value={form.professionalSummary} onChange={(e) => setForm({ ...form, professionalSummary: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-text-primary mb-1">Languages (comma-separated)</label>
              <input value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} placeholder="e.g. English, Hindi" className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
            </div>
          </div>
        )}

        {activeTab === 'education' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-3">
              <div>
                <h3 className="text-sm font-semibold text-primary">Educational Qualifications</h3>
                <p className="text-xs text-text-secondary">Add your degrees, institutions, and fields of study</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setForm({
                    ...form,
                    education: [...form.education, { institution: '', degree: '', fieldOfStudy: '' }],
                  })
                }
              >
                + Add Education
              </Button>
            </div>
            {form.education.length === 0 ? (
              <p className="text-xs text-text-secondary py-6 text-center">No educational qualifications added yet.</p>
            ) : (
              <div className="space-y-3">
                {form.education.map((edu: any, idx: number) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center p-3.5 bg-surface-bg rounded-lg border border-surface-border">
                    <input placeholder="Institution" value={edu.institution || ''} onChange={(e) => { const next = [...form.education]; next[idx] = { ...edu, institution: e.target.value }; setForm({ ...form, education: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                    <input placeholder="Degree" value={edu.degree || ''} onChange={(e) => { const next = [...form.education]; next[idx] = { ...edu, degree: e.target.value }; setForm({ ...form, education: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                    <input placeholder="Field of Study" value={edu.fieldOfStudy || ''} onChange={(e) => { const next = [...form.education]; next[idx] = { ...edu, fieldOfStudy: e.target.value }; setForm({ ...form, education: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                    <div className="flex justify-end">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, education: form.education.filter((_: any, i: number) => i !== idx) })}>Remove</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'experience' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-border pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-primary">Work Experience</h3>
                  <p className="text-xs text-text-secondary">Full-time, part-time, or contract employment history</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setForm({
                      ...form,
                      workExperience: [...form.workExperience, { company: '', title: '', description: '' }],
                    })
                  }
                >
                  + Add Experience
                </Button>
              </div>
              {form.workExperience.length === 0 ? (
                <p className="text-xs text-text-secondary py-4 text-center">No work experience added yet. Freshers can add internships or projects.</p>
              ) : (
                form.workExperience.map((exp: any, idx: number) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center p-3.5 bg-surface-bg rounded-lg border border-surface-border">
                    <input placeholder="Company" value={exp.company || ''} onChange={(e) => { const next = [...form.workExperience]; next[idx] = { ...exp, company: e.target.value }; setForm({ ...form, workExperience: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                    <input placeholder="Job Title" value={exp.title || ''} onChange={(e) => { const next = [...form.workExperience]; next[idx] = { ...exp, title: e.target.value }; setForm({ ...form, workExperience: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                    <input placeholder="Summary" value={exp.description || ''} onChange={(e) => { const next = [...form.workExperience]; next[idx] = { ...exp, description: e.target.value }; setForm({ ...form, workExperience: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                    <div className="flex justify-end">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, workExperience: form.workExperience.filter((_: any, i: number) => i !== idx) })}>Remove</Button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-surface-border">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-primary">Internships</h3>
                  <p className="text-xs text-text-secondary">Industrial training, summer internships, and apprenticeships</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setForm({
                      ...form,
                      internships: [...form.internships, { organization: '', role: '', description: '' }],
                    })
                  }
                >
                  + Add Internship
                </Button>
              </div>
              {form.internships.length === 0 ? (
                <p className="text-xs text-text-secondary py-4 text-center">No internships added yet.</p>
              ) : (
                form.internships.map((intern: any, idx: number) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center p-3.5 bg-surface-bg rounded-lg border border-surface-border">
                    <input placeholder="Organization" value={intern.organization || ''} onChange={(e) => { const next = [...form.internships]; next[idx] = { ...intern, organization: e.target.value }; setForm({ ...form, internships: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                    <input placeholder="Role" value={intern.role || ''} onChange={(e) => { const next = [...form.internships]; next[idx] = { ...intern, role: e.target.value }; setForm({ ...form, internships: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                    <input placeholder="Description" value={intern.description || ''} onChange={(e) => { const next = [...form.internships]; next[idx] = { ...intern, description: e.target.value }; setForm({ ...form, internships: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                    <div className="flex justify-end">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, internships: form.internships.filter((_: any, i: number) => i !== idx) })}>Remove</Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'skills_projects' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-semibold text-primary mb-1.5">Technical Skills</label>
                <div className="flex gap-2 mb-2.5">
                  <input
                    value={techSkillInput}
                    onChange={(e) => setTechSkillInput(e.target.value)}
                    placeholder="Add skill (e.g. React, Python, Docker)"
                    className="flex-1 px-3 py-2 text-sm border border-surface-border rounded-lg"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (techSkillInput.trim()) {
                        setForm({ ...form, technicalSkills: Array.from(new Set([...form.technicalSkills, techSkillInput.trim()])) });
                        setTechSkillInput('');
                      }
                    }}
                  >
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {form.technicalSkills.map((sk: string) => (
                    <span key={sk} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-secondary border border-blue-200 text-xs rounded-full font-medium">
                      {sk}
                      <button type="button" onClick={() => setForm({ ...form, technicalSkills: form.technicalSkills.filter((s: string) => s !== sk) })}>×</button>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1.5">Soft Skills</label>
                <div className="flex gap-2 mb-2.5">
                  <input
                    value={softSkillInput}
                    onChange={(e) => setSoftSkillInput(e.target.value)}
                    placeholder="Add soft skill (e.g. Leadership)"
                    className="flex-1 px-3 py-2 text-sm border border-surface-border rounded-lg"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (softSkillInput.trim()) {
                        setForm({ ...form, softSkills: Array.from(new Set([...form.softSkills, softSkillInput.trim()])) });
                        setSoftSkillInput('');
                      }
                    }}
                  >
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {form.softSkills.map((sk: string) => (
                    <span key={sk} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-200 text-xs rounded-full font-medium">
                      {sk}
                      <button type="button" onClick={() => setForm({ ...form, softSkills: form.softSkills.filter((s: string) => s !== sk) })}>×</button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-surface-border space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-primary">Projects</h3>
                  <p className="text-xs text-text-secondary">Showcase academic, open-source, or production projects</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => setForm({ ...form, projects: [...form.projects, { title: '', description: '' }] })}>+ Add Project</Button>
              </div>
              {form.projects.map((p: any, idx: number) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center p-3 bg-surface-bg rounded-lg border border-surface-border">
                  <input placeholder="Project Title" value={p.title || ''} onChange={(e) => { const next = [...form.projects]; next[idx] = { ...p, title: e.target.value }; setForm({ ...form, projects: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                  <input placeholder="Project Description" value={p.description || ''} onChange={(e) => { const next = [...form.projects]; next[idx] = { ...p, description: e.target.value }; setForm({ ...form, projects: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                  <div className="flex justify-end">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, projects: form.projects.filter((_: any, i: number) => i !== idx) })}>Remove</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'certs_links' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-surface-border pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-primary">Certifications</h3>
                  <p className="text-xs text-text-secondary">Verified technical and professional credentials</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => setForm({ ...form, certifications: [...form.certifications, { name: '', issuer: '' }] })}>+ Add Certification</Button>
              </div>
              {form.certifications.map((c: any, idx: number) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center p-3 bg-surface-bg rounded-lg border border-surface-border">
                  <input placeholder="Certification Name" value={c.name || ''} onChange={(e) => { const next = [...form.certifications]; next[idx] = { ...c, name: e.target.value }; setForm({ ...form, certifications: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                  <input placeholder="Issuing Organization" value={c.issuer || ''} onChange={(e) => { const next = [...form.certifications]; next[idx] = { ...c, issuer: e.target.value }; setForm({ ...form, certifications: next }); }} className="px-3 py-2 text-xs border border-surface-border rounded-lg bg-white" />
                  <div className="flex justify-end">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, certifications: form.certifications.filter((_: any, i: number) => i !== idx) })}>Remove</Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-surface-border grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">LinkedIn URL</label>
                <input value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">GitHub URL</label>
                <input value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Portfolio URL</label>
                <input value={form.portfolioUrl} onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'preferences' && (
          <div className="space-y-4">
            <div className="border-b border-surface-border pb-3">
              <h3 className="text-sm font-semibold text-primary">Job & Compensation Preferences</h3>
              <p className="text-xs text-text-secondary">Used by the AI Recommendation Engine to personalize your job matches</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Preferred Roles (comma-separated)</label>
                <input value={form.preferredJobRoles} onChange={(e) => setForm({ ...form, preferredJobRoles: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Preferred Locations (comma-separated)</label>
                <input value={form.preferredJobLocations} onChange={(e) => setForm({ ...form, preferredJobLocations: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Notice Period</label>
                <input value={form.noticePeriod} onChange={(e) => setForm({ ...form, noticePeriod: e.target.value })} placeholder="e.g. Immediate / 30 days" className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Work Mode Preference</label>
                <select value={form.workModePreference} onChange={(e) => setForm({ ...form, workModePreference: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg bg-white">
                  <option value="">Any</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">Onsite</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-text-primary mb-1">Employment Type Preference</label>
                <select value={form.employmentTypePreference} onChange={(e) => setForm({ ...form, employmentTypePreference: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg bg-white">
                  <option value="">Any</option>
                  <option value="full_time">Full Time</option>
                  <option value="part_time">Part Time</option>
                  <option value="contract">Contract</option>
                  <option value="internship">Internship</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-text-primary mb-1">Min Salary (USD)</label>
                  <input type="number" value={form.expectedSalaryMin} onChange={(e) => setForm({ ...form, expectedSalaryMin: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-primary mb-1">Max Salary (USD)</label>
                  <input type="number" value={form.expectedSalaryMax} onChange={(e) => setForm({ ...form, expectedSalaryMax: e.target.value })} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export const CandidateResumesPage: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [previewResume, setPreviewResume] = useState<any | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: resumes, isLoading, isError } = useQuery({
    queryKey: ['my-resumes'],
    queryFn: async () => (await api.get('/resumes')).data.data,
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('No file selected');
      const fd = new FormData();
      fd.append('file', file);
      return api.post('/resumes/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: (res) => {
      const warn = res.data.data?.aiParseWarning;
      toast.success(warn ? `Uploaded (${warn})` : 'Resume uploaded & parsed with AI!');
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['my-resumes'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Upload failed'),
  });

  const syncMutation = useMutation({
    mutationFn: (id: string) => api.post(`/resumes/${id}/sync-profile`, {}),
    onSuccess: () => {
      toast.success('Confirmed extracted skills & details synced to your profile!');
      queryClient.invalidateQueries({ queryKey: ['my-resumes'] });
      queryClient.invalidateQueries({ queryKey: ['candidate-profile'] });
    },
  });

  const setPrimaryMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/resumes/${id}/primary`),
    onSuccess: () => {
      toast.success('Primary resume updated');
      queryClient.invalidateQueries({ queryKey: ['my-resumes'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/resumes/${id}`),
    onSuccess: () => {
      toast.success('Resume deleted');
      setDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ['my-resumes'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    {
      key: 'originalName',
      header: 'Resume File',
      render: (r) => (
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-secondary shrink-0" />
            <span className="font-semibold text-primary">{r.originalName}</span>
            {r.isPrimary && <StatusBadge status="active" />}
          </div>
          <p className="text-[11px] text-text-secondary mt-0.5">
            {(r.fileSize / 1024).toFixed(1)} KB
          </p>
        </div>
      ),
    },
    {
      key: 'createdAt',
      header: 'Uploaded Date',
      render: (r) => <span className="text-xs text-text-secondary">{new Date(r.createdAt).toLocaleDateString()}</span>,
    },
    {
      key: 'aiStatus',
      header: 'AI Parsing',
      render: (r) =>
        r.isParsed ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-700 border border-teal-200">
            <Sparkles className="w-3 h-3" /> Parsed ({r.parsedData?.technicalSkills?.length || 0} skills)
          </span>
        ) : (
          <StatusBadge status="pending" />
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {r.parsedData?.technicalSkills?.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setPreviewResume(r)}>
              <Eye className="w-3.5 h-3.5" /> Extracted
            </Button>
          )}
          {r.isParsed && !r.profileSynced && (
            <Button size="sm" onClick={() => syncMutation.mutate(r._id)} loading={syncMutation.isPending}>
              <CheckCircle2 className="w-3.5 h-3.5" /> Sync Profile
            </Button>
          )}
          {!r.isPrimary && (
            <Button variant="outline" size="sm" onClick={() => setPrimaryMutation.mutate(r._id)}>
              Set Primary
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadWithAuth(`/resumes/${r._id}/download`, r.originalName).catch(() => toast.error('Download failed'))}
          >
            <Download className="w-3.5 h-3.5" />
          </Button>
          <Button variant="danger" size="sm" onClick={() => setDeleteId(r._id)}>
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-primary">Upload New Resume</h3>
            <p className="text-xs text-text-secondary">Supported formats: PDF or DOCX (max 10 MB). Automatic local NLP skill extraction.</p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              type="file"
              accept=".pdf,.docx"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-surface-border file:text-xs file:font-medium file:bg-surface-bg file:text-primary hover:file:bg-slate-100"
            />
            <Button onClick={() => uploadMutation.mutate()} loading={uploadMutation.isPending} disabled={!file}>
              <Upload className="w-4 h-4" /> Upload & Parse
            </Button>
          </div>
        </div>
      </Card>

      <AdminDataTable
        title="My Resumes & AI Parsing"
        subtitle="Manage uploaded resumes, sync extracted skills to your profile, and select your default resume"
        columns={columns}
        data={resumes || []}
        isLoading={isLoading}
        isError={isError}
        emptyTitle="No resumes uploaded"
        emptyDescription="Upload a PDF or DOCX resume above to unlock AI Resume Analysis and instant job applications."
      />

      <Modal open={Boolean(previewResume)} onClose={() => setPreviewResume(null)} title="Extracted Resume Information">
        {previewResume && (
          <div className="space-y-4 text-xs">
            <p className="font-semibold text-sm text-primary">{previewResume.originalName}</p>
            <div>
              <p className="font-medium text-text-secondary mb-2">Extracted Technical Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {(previewResume.parsedData?.technicalSkills || []).map((sk: string) => (
                  <span key={sk} className="px-2.5 py-1 bg-blue-50 text-secondary border border-blue-200 rounded-full font-medium">
                    {sk}
                  </span>
                ))}
              </div>
            </div>
            {previewResume.parsedData?.softSkills?.length > 0 && (
              <div>
                <p className="font-medium text-text-secondary mb-2">Extracted Soft Skills</p>
                <div className="flex flex-wrap gap-1.5">
                  {previewResume.parsedData.softSkills.map((sk: string) => (
                    <span key={sk} className="px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-200 rounded-full font-medium">
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
        title="Delete Resume"
        message="Are you sure you want to remove this resume from your active list? Historical job applications that used this resume remain intact."
        confirmLabel="Delete Resume"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
};
