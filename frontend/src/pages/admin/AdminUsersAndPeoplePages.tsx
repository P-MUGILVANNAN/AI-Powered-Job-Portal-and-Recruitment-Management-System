import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, Edit, KeyRound, Archive, Download, CheckCircle2, XCircle } from 'lucide-react';
import { api, downloadWithAuth } from '../../services/api';
import { Button, Card, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { AdminDataTable, ColumnDef, ConfirmDialog } from '../../components/AdminDataTable';

// ======================== ALL USERS ========================
export const AdminUsersPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [viewUserId, setViewUserId] = useState<string | null>(null);
  const [editUser, setEditUser] = useState<any>(null);
  const [confirmArchive, setConfirmArchive] = useState<any>(null);

  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-users', page, limit, role, status, search, sortBy, sortOrder],
    queryFn: async () =>
      (
        await api.get(
          `/admin/users?page=${page}&limit=${limit}&role=${role}&status=${status}&search=${search}&sortBy=${sortBy}&sortOrder=${sortOrder}`
        )
      ).data,
  });

  const { data: userDetail } = useQuery({
    queryKey: ['admin-user-detail', viewUserId],
    enabled: Boolean(viewUserId),
    queryFn: async () => (await api.get(`/admin/users/${viewUserId}`)).data.data,
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: string }) =>
      api.patch(`/admin/users/${id}/status`, { status: nextStatus }),
    onSuccess: () => {
      toast.success('User status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Status update failed'),
  });

  const editMutation = useMutation({
    mutationFn: () =>
      api.put(`/admin/users/${editUser._id}`, {
        fullName: editUser.fullName,
        phone: editUser.phone,
        status: editUser.status,
        isEmailVerified: editUser.isEmailVerified,
      }),
    onSuccess: () => {
      toast.success('User updated');
      setEditUser(null);
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Update failed'),
  });

  const resetPwdMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/users/${id}/password-reset`),
    onSuccess: (res) => toast.success(res.data.message || 'Password reset link sent'),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      toast.success('User archived');
      setConfirmArchive(null);
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Archive failed'),
  });

  const columns: ColumnDef<any>[] = [
    {
      key: 'fullName',
      header: 'User Name',
      sortable: true,
      render: (u) => <span className="font-medium text-primary">{u.fullName}</span>,
    },
    { key: 'email', header: 'Email Address', sortable: true, render: (u) => <span className="text-xs text-text-secondary">{u.email}</span> },
    { key: 'phone', header: 'Mobile', render: (u) => <span className="text-xs">{u.phone || 'Not Provided'}</span> },
    { key: 'role', header: 'Role', sortable: true, render: (u) => <span className="capitalize text-xs font-medium">{u.role.replace('_', ' ')}</span> },
    {
      key: 'isEmailVerified',
      header: 'Email Verified',
      render: (u) => <StatusBadge status={u.isEmailVerified ? 'active' : 'pending'} />,
    },
    { key: 'status', header: 'Account Status', sortable: true, render: (u) => <StatusBadge status={u.status} /> },
    { key: 'createdAt', header: 'Registered', sortable: true, render: (u) => <span className="text-xs">{new Date(u.createdAt).toLocaleDateString()}</span> },
    {
      key: 'lastLoginAt',
      header: 'Last Login',
      sortable: true,
      render: (u) => <span className="text-xs">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : 'Never'}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (u) => (
        <div className="flex items-center justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => setViewUserId(u._id)} title="View Details">
            <Eye className="w-3.5 h-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditUser({ ...u })} title="Edit User">
            <Edit className="w-3.5 h-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => resetPwdMutation.mutate(u._id)} title="Send Password Reset">
            <KeyRound className="w-3.5 h-3.5" />
          </Button>
          {u.status !== 'active' ? (
            <Button size="sm" onClick={() => statusMutation.mutate({ id: u._id, nextStatus: 'active' })}>Activate</Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ id: u._id, nextStatus: 'suspended' })}>Suspend</Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setConfirmArchive(u)} title="Archive User">
            <Archive className="w-3.5 h-3.5 text-red-600" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="All Users Management"
        subtitle="Manage platform accounts, verification status, and security actions"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Search by name, email, or mobile..."
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={(k) => {
          if (sortBy === k) setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
          else { setSortBy(k); setSortOrder('asc'); }
        }}
        filters={
          <>
            <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
              <option value="">All Roles</option>
              <option value="job_seeker">Job Seeker</option>
              <option value="employer">Employer</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>
          </>
        }
        onResetFilters={() => { setRole(''); setStatus(''); setSearch(''); setPage(1); }}
      />

      <Modal open={Boolean(viewUserId)} onClose={() => setViewUserId(null)} title="User Details" maxWidth="max-w-2xl">
        {userDetail?.user ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3 bg-surface-bg rounded-lg border border-surface-border">
              <div><span className="text-text-secondary">Full Name:</span> <strong>{userDetail.user.fullName}</strong></div>
              <div><span className="text-text-secondary">Email:</span> <strong>{userDetail.user.email}</strong></div>
              <div><span className="text-text-secondary">Mobile:</span> <strong>{userDetail.user.phone || 'Not Provided'}</strong></div>
              <div><span className="text-text-secondary">Role:</span> <strong className="capitalize">{userDetail.user.role.replace('_', ' ')}</strong></div>
              <div><span className="text-text-secondary">Status:</span> <StatusBadge status={userDetail.user.status} /></div>
              <div><span className="text-text-secondary">Email Verified:</span> <strong>{userDetail.user.isEmailVerified ? 'Yes' : 'No'}</strong></div>
              <div><span className="text-text-secondary">Registered:</span> <strong>{new Date(userDetail.user.createdAt).toLocaleString()}</strong></div>
              <div><span className="text-text-secondary">Last Login:</span> <strong>{userDetail.user.lastLoginAt ? new Date(userDetail.user.lastLoginAt).toLocaleString() : 'Never'}</strong></div>
            </div>
            {userDetail.company && (
              <div className="p-3 border border-surface-border rounded-lg">
                <p className="font-semibold text-primary mb-1">Associated Company</p>
                <p>{userDetail.company.name} ({userDetail.company.industry}) — <StatusBadge status={userDetail.company.verificationStatus} /></p>
              </div>
            )}
            {userDetail.user.loginHistory?.length > 0 && (
              <div>
                <p className="font-semibold text-primary mb-1">Recent Login Activity</p>
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {userDetail.user.loginHistory.map((h: any, i: number) => (
                    <div key={i} className="flex justify-between border-b border-surface-border py-1">
                      <span>{new Date(h.loggedInAt).toLocaleString()} ({h.ip || 'local'})</span>
                      <StatusBadge status={h.success ? 'active' : 'rejected'} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <Skeleton className="h-32" />
        )}
      </Modal>

      <Modal open={Boolean(editUser)} onClose={() => setEditUser(null)} title="Edit User">
        {editUser && (
          <form onSubmit={(e) => { e.preventDefault(); editMutation.mutate(); }} className="space-y-3">
            <div>
              <label className="block text-xs font-medium mb-1">Full Name</label>
              <input required value={editUser.fullName} onChange={(e) => setEditUser({ ...editUser, fullName: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Mobile Number</label>
              <input value={editUser.phone || ''} onChange={(e) => setEditUser({ ...editUser, phone: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Account Status</label>
              <select value={editUser.status} onChange={(e) => setEditUser({ ...editUser, status: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={Boolean(editUser.isEmailVerified)} onChange={(e) => setEditUser({ ...editUser, isEmailVerified: e.target.checked })} />
              Email Verified
            </label>
            <Button type="submit" loading={editMutation.isPending} className="w-full">Save Changes</Button>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmArchive)}
        onClose={() => setConfirmArchive(null)}
        onConfirm={() => archiveMutation.mutate(confirmArchive._id)}
        title="Archive User Account"
        message={`Are you sure you want to archive ${confirmArchive?.fullName}? They will no longer be able to log in.`}
        confirmLabel="Archive"
        loading={archiveMutation.isPending}
      />
    </>
  );
};

// ======================== JOB SEEKERS ========================
export const AdminJobSeekersPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-job-seekers', page, limit, status, search],
    queryFn: async () => (await api.get(`/admin/job-seekers?page=${page}&limit=${limit}&status=${status}&search=${search}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'fullName', header: 'Candidate Name', render: (c) => <Link to={`/admin/job-seekers/${c._id}`} className="font-semibold text-secondary hover:underline">{c.fullName}</Link> },
    { key: 'email', header: 'Email', render: (c) => <span className="text-xs text-text-secondary">{c.email}</span> },
    { key: 'mobile', header: 'Mobile', render: (c) => <span className="text-xs">{c.mobileNumber || 'Not Provided'}</span> },
    { key: 'location', header: 'Location', render: (c) => <span className="text-xs">{c.location || 'Not Provided'}</span> },
    { key: 'qualification', header: 'Qualification', render: (c) => <span className="text-xs">{c.qualification || 'Not Provided'}</span> },
    { key: 'exp', header: 'Experience', render: (c) => <span className="text-xs">{c.experienceYears} yrs</span> },
    { key: 'skills', header: 'Primary Skills', render: (c) => <span className="text-xs">{c.primarySkills?.length ? c.primarySkills.join(', ') : 'None'}</span> },
    { key: 'completion', header: 'Profile %', render: (c) => <span className="text-xs font-semibold">{c.profileCompletion}%</span> },
    { key: 'resume', header: 'Resume', render: (c) => <StatusBadge status={c.hasResume ? 'active' : 'pending'} /> },
    { key: 'score', header: 'Resume Score', render: (c) => <span className="text-xs font-semibold">{c.resumeScore != null ? `${c.resumeScore}%` : 'N/A'}</span> },
    { key: 'apps', header: 'Applications', render: (c) => <span className="text-xs font-semibold">{c.totalApplications}</span> },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
    { key: 'createdAt', header: 'Registered', render: (c) => <span className="text-xs">{new Date(c.createdAt).toLocaleDateString()}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <Link to={`/admin/job-seekers/${c._id}`}>
          <Button size="sm" variant="outline"><Eye className="w-3.5 h-3.5" /> View</Button>
        </Link>
      ),
    },
  ];

  return (
    <AdminDataTable
      title="Job Seeker Management"
      subtitle="Recently registered candidates sorted first with profile, resume, and application summaries"
      columns={columns}
      data={data?.data || []}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.pagination}
      page={page}
      limit={limit}
      onPageChange={setPage}
      onLimitChange={(l) => { setLimit(l); setPage(1); }}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      filters={
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
      }
      onResetFilters={() => { setStatus(''); setSearch(''); setPage(1); }}
    />
  );
};

// ======================== 10-TAB CANDIDATE DETAILS PAGE ========================
const CANDIDATE_TABS = [
  'Basic Information',
  'Education',
  'Experience',
  'Skills & Projects',
  'Job Preferences',
  'Resume & AI Analysis',
  'Job Applications',
  'Assessments',
  'Interviews',
  'Offers & Hiring',
];

export const AdminJobSeekerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState(0);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-job-seeker-detail', id],
    queryFn: async () => (await api.get(`/admin/job-seekers/${id}`)).data.data,
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (isError || !data) return <div className="p-8 text-center">Candidate not found</div>;

  const { user, profile, resumes, resumeAnalyses, applications, assessmentResults, interviews, offers } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs text-text-secondary mb-1">
            <Link to="/admin" className="hover:underline">Dashboard</Link> /{' '}
            <Link to="/admin/job-seekers" className="hover:underline">Job Seekers</Link> / {user.fullName}
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => navigate('/admin/job-seekers')}>
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            <h2 className="text-xl font-bold text-primary">{user.fullName}</h2>
            <StatusBadge status={user.status} />
          </div>
        </div>
        <span className="text-xs text-text-secondary">
          Registered: {new Date(user.createdAt).toLocaleDateString()} • Completion: {profile?.profileCompletionPercentage ?? 0}%
        </span>
      </div>

      {/* Responsive Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-2 border-b border-surface-border">
        {CANDIDATE_TABS.map((tab, idx) => (
          <button
            key={tab}
            onClick={() => setActiveTab(idx)}
            className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === idx ? 'bg-secondary text-white' : 'bg-white text-text-secondary hover:bg-slate-100 border border-surface-border'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <Card className="p-5">
        {activeTab === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div><span className="text-text-secondary text-xs block">Full Name</span><strong>{user.fullName}</strong></div>
            <div><span className="text-text-secondary text-xs block">Email</span><strong>{user.email}</strong></div>
            <div><span className="text-text-secondary text-xs block">Mobile</span><strong>{profile?.mobileNumber || user.phone || 'Not Provided'}</strong></div>
            <div><span className="text-text-secondary text-xs block">Location</span><strong>{profile?.currentLocation || 'Not Provided'}</strong></div>
            <div><span className="text-text-secondary text-xs block">Headline</span><strong>{profile?.headline || 'Not Provided'}</strong></div>
            <div><span className="text-text-secondary text-xs block">Profile Completion</span><strong>{profile?.profileCompletionPercentage ?? 0}%</strong></div>
            <div className="md:col-span-2"><span className="text-text-secondary text-xs block">Career Objective</span><p>{profile?.careerObjective || 'Not Provided'}</p></div>
            <div className="md:col-span-2"><span className="text-text-secondary text-xs block">Professional Summary</span><p>{profile?.professionalSummary || 'Not Provided'}</p></div>
          </div>
        )}

        {activeTab === 1 && (
          <div className="space-y-3">
            {!profile?.education?.length ? <p className="text-sm text-text-secondary">No education records provided.</p> :
              profile.education.map((edu: any, i: number) => (
                <div key={i} className="p-3 border border-surface-border rounded-lg text-sm">
                  <p className="font-semibold text-primary">{edu.degree} {edu.fieldOfStudy ? `in ${edu.fieldOfStudy}` : ''}</p>
                  <p className="text-xs text-text-secondary">{edu.institution} {edu.grade ? `• Grade: ${edu.grade}` : ''}</p>
                </div>
              ))}
          </div>
        )}

        {activeTab === 2 && (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-text-secondary">Total Experience: {profile?.totalExperienceYears ?? 0} years</p>
            {!profile?.workExperience?.length ? <p className="text-sm text-text-secondary">No work experience entries provided.</p> :
              profile.workExperience.map((exp: any, i: number) => (
                <div key={i} className="p-3 border border-surface-border rounded-lg text-sm">
                  <p className="font-semibold text-primary">{exp.title} — {exp.company}</p>
                  <p className="text-xs text-text-secondary">{exp.employmentType || 'Full Time'} {exp.isCurrent ? '• Current' : ''}</p>
                  {exp.description && <p className="text-xs mt-1">{exp.description}</p>}
                </div>
              ))}
          </div>
        )}

        {activeTab === 3 && (
          <div className="space-y-4 text-sm">
            <div>
              <h4 className="font-semibold text-primary mb-1">Technical Skills</h4>
              <p className="text-xs">{profile?.technicalSkills?.join(', ') || 'None'}</p>
            </div>
            <div>
              <h4 className="font-semibold text-primary mb-1">Soft Skills</h4>
              <p className="text-xs">{profile?.softSkills?.join(', ') || 'None'}</p>
            </div>
            <div>
              <h4 className="font-semibold text-primary mb-1">Projects ({profile?.projects?.length || 0})</h4>
              {profile?.projects?.map((p: any, i: number) => (
                <div key={i} className="text-xs p-2 border rounded mb-1"><strong>{p.title}</strong> — {p.description || 'No description'}</div>
              ))}
            </div>
            <div>
              <h4 className="font-semibold text-primary mb-1">Certifications ({profile?.certifications?.length || 0})</h4>
              {profile?.certifications?.map((c: any, i: number) => (
                <div key={i} className="text-xs p-2 border rounded mb-1"><strong>{c.name}</strong> {c.issuer ? `(${c.issuer})` : ''}</div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 4 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div><span className="text-text-secondary text-xs block">Preferred Roles</span><strong>{profile?.preferredJobRoles?.join(', ') || 'Not Provided'}</strong></div>
            <div><span className="text-text-secondary text-xs block">Preferred Locations</span><strong>{profile?.preferredJobLocations?.join(', ') || 'Not Provided'}</strong></div>
            <div><span className="text-text-secondary text-xs block">Work Mode</span><strong>{profile?.workModePreference?.join(', ') || 'Not Provided'}</strong></div>
            <div><span className="text-text-secondary text-xs block">Notice Period</span><strong>{profile?.noticePeriod || 'Not Provided'}</strong></div>
          </div>
        )}

        {activeTab === 5 && (
          <div className="space-y-4">
            <h4 className="font-semibold text-primary text-sm">Uploaded Resumes ({resumes?.length || 0})</h4>
            {resumes?.map((r: any) => (
              <div key={r._id} className="flex items-center justify-between p-3 border rounded-lg text-xs">
                <div>
                  <strong>{r.originalName}</strong> • {new Date(r.createdAt).toLocaleDateString()}
                </div>
                <Button size="sm" variant="outline" onClick={() => downloadWithAuth(`/resumes/${r._id}/download`, r.originalName).catch(() => toast.error('Download failed'))}>
                  <Download className="w-3.5 h-3.5" /> Download
                </Button>
              </div>
            ))}
            <h4 className="font-semibold text-primary text-sm pt-2">AI Resume Analyses ({resumeAnalyses?.length || 0})</h4>
            {resumeAnalyses?.map((a: any) => (
              <div key={a._id} className="p-3 border rounded-lg text-xs space-y-1">
                <div className="flex justify-between">
                  <strong>Score: {a.overallScore}% (ATS Estimate: {a.atsCompatibilityEstimate}%)</strong>
                  <span>{new Date(a.createdAt).toLocaleDateString()}</span>
                </div>
                <p>Skills: {a.identifiedTechnicalSkills?.join(', ')}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === 6 && (
          <div className="space-y-2">
            {!applications?.length ? <p className="text-sm text-text-secondary">No applications yet.</p> :
              applications.map((app: any) => (
                <div key={app._id} className="flex items-center justify-between p-3 border rounded-lg text-xs">
                  <div>
                    <Link to={`/admin/applications/${app._id}`} className="font-semibold text-secondary hover:underline">{app.jobId?.title}</Link>
                    <p className="text-text-secondary">{app.companyId?.name} • {new Date(app.submittedAt).toLocaleDateString()}</p>
                  </div>
                  <StatusBadge status={app.status} />
                </div>
              ))}
          </div>
        )}

        {activeTab === 7 && (
          <div className="space-y-2">
            {!assessmentResults?.length ? <p className="text-sm text-text-secondary">No completed assessments.</p> :
              assessmentResults.map((r: any) => (
                <div key={r._id} className="flex items-center justify-between p-3 border rounded-lg text-xs">
                  <div>
                    <strong>{r.assessmentId?.title}</strong> ({r.assessmentId?.category})
                    <p className="text-text-secondary">
                      Questions: {r.totalQuestions} | Attempted: {r.attemptedQuestions} | Correct: {r.correctAnswers} | Marks: {r.obtainedMarks}/{r.totalMarks} ({r.percentage}%)
                    </p>
                  </div>
                  <StatusBadge status={r.passed ? 'completed' : 'rejected'} />
                </div>
              ))}
          </div>
        )}

        {activeTab === 8 && (
          <div className="space-y-2">
            {!interviews?.length ? <p className="text-sm text-text-secondary">No interviews scheduled.</p> :
              interviews.map((iv: any) => (
                <div key={iv._id} className="p-3 border rounded-lg text-xs space-y-1">
                  <div className="flex justify-between">
                    <strong>{iv.jobId?.title} — {iv.companyId?.name}</strong>
                    <StatusBadge status={iv.status} />
                  </div>
                  <p>{iv.interviewType.toUpperCase()} ({iv.interviewMode}) • {new Date(iv.interviewDate).toLocaleDateString()} ({iv.startTime}-{iv.endTime})</p>
                  {iv.feedback && <p className="text-primary">Feedback: Rating {iv.feedback.rating}/5 — {iv.feedback.comments}</p>}
                </div>
              ))}
          </div>
        )}

        {activeTab === 9 && (
          <div className="space-y-2">
            {!offers?.length ? <p className="text-sm text-text-secondary">No offers issued.</p> :
              offers.map((o: any) => (
                <div key={o._id} className="flex items-center justify-between p-3 border rounded-lg text-xs">
                  <div>
                    <strong>{o.designation} — {o.companyName}</strong>
                    <p className="text-text-secondary">
                      {o.salaryPackage?.currency} {o.salaryPackage?.amount?.toLocaleString()} • Joining: {new Date(o.joiningDate).toLocaleDateString()}
                    </p>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
              ))}
          </div>
        )}
      </Card>
    </div>
  );
};

// ======================== EMPLOYERS & DETAIL ========================
export const AdminEmployersPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-employers', page, limit, status, search],
    queryFn: async () => (await api.get(`/admin/employers?page=${page}&limit=${limit}&status=${status}&search=${search}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'fullName', header: 'Employer Name', render: (e) => <Link to={`/admin/employers/${e._id}`} className="font-semibold text-secondary hover:underline">{e.fullName}</Link> },
    { key: 'companyName', header: 'Company', render: (e) => e.companyId ? <Link to={`/admin/companies/${e.companyId}`} className="hover:underline font-medium">{e.companyName}</Link> : 'Not Assigned' },
    { key: 'email', header: 'Email', render: (e) => <span className="text-xs text-text-secondary">{e.email}</span> },
    { key: 'designation', header: 'Designation', render: (e) => <span className="text-xs">{e.designation || 'Not Provided'}</span> },
    { key: 'industry', header: 'Industry', render: (e) => <span className="text-xs">{e.industry || 'Not Provided'}</span> },
    { key: 'verification', header: 'Company Status', render: (e) => <StatusBadge status={e.verificationStatus} /> },
    { key: 'jobs', header: 'Jobs', render: (e) => <span className="text-xs font-semibold">{e.totalJobsPosted}</span> },
    { key: 'apps', header: 'Apps', render: (e) => <span className="text-xs font-semibold">{e.totalApplications}</span> },
    { key: 'hires', header: 'Hires', render: (e) => <span className="text-xs font-semibold">{e.totalHires}</span> },
    { key: 'status', header: 'Account', render: (e) => <StatusBadge status={e.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (e) => (
        <Link to={`/admin/employers/${e._id}`}>
          <Button size="sm" variant="outline"><Eye className="w-3.5 h-3.5" /> View</Button>
        </Link>
      ),
    },
  ];

  return (
    <AdminDataTable
      title="Employer Management"
      subtitle="Recruiter accounts, associated companies, and hiring performance"
      columns={columns}
      data={data?.data || []}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.pagination}
      page={page}
      limit={limit}
      onPageChange={setPage}
      onLimitChange={(l) => { setLimit(l); setPage(1); }}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      filters={
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
      }
      onResetFilters={() => { setStatus(''); setSearch(''); setPage(1); }}
    />
  );
};

export const AdminEmployerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<any>({});

  const { data, isLoading } = useQuery({
    queryKey: ['admin-employer-detail', id],
    queryFn: async () => (await api.get(`/admin/employers/${id}`)).data.data,
  });

  const updateMutation = useMutation({
    mutationFn: () => api.put(`/admin/employers/${id}`, editForm),
    onSuccess: () => {
      toast.success('Employer updated');
      setEditOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-employer-detail', id] });
    },
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (!data) return <div className="p-8 text-center">Employer not found</div>;

  const { user, employerProfile, company, team, jobs, applications, interviews, offers, hires } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/admin/employers')}>
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <h2 className="text-xl font-bold text-primary">{user.fullName}</h2>
          <StatusBadge status={user.status} />
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditForm({
              fullName: user.fullName,
              phone: user.phone || '',
              designation: employerProfile?.designation || '',
              department: employerProfile?.department || '',
              status: user.status,
            });
            setEditOpen(true);
          }}
        >
          <Edit className="w-3.5 h-3.5" /> Edit Employer
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-2 text-sm">
          <h3 className="font-semibold text-primary">Employer Profile</h3>
          <p className="text-xs"><span className="text-text-secondary">Email:</span> {user.email}</p>
          <p className="text-xs"><span className="text-text-secondary">Designation:</span> {employerProfile?.designation || 'Not Provided'}</p>
          <p className="text-xs"><span className="text-text-secondary">Department:</span> {employerProfile?.department || 'Not Provided'}</p>
          <p className="text-xs"><span className="text-text-secondary">Team Members:</span> {team?.length || 0}</p>
        </Card>

        <Card className="p-5 space-y-2 text-sm">
          <h3 className="font-semibold text-primary">Associated Company</h3>
          {company ? (
            <>
              <div className="flex items-center justify-between">
                <Link to={`/admin/companies/${company._id}`} className="font-semibold text-secondary hover:underline">{company.name}</Link>
                <StatusBadge status={company.verificationStatus} />
              </div>
              <p className="text-xs text-text-secondary">{company.industry} • {company.headquarters}</p>
              <p className="text-xs">Jobs: {jobs?.length || 0} | Applications: {applications?.length || 0} | Interviews: {interviews?.length || 0} | Offers: {offers?.length || 0} | Hires: {hires?.length || 0}</p>
            </>
          ) : (
            <p className="text-xs text-text-secondary">No company linked.</p>
          )}
        </Card>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Employer">
        <form onSubmit={(e) => { e.preventDefault(); updateMutation.mutate(); }} className="space-y-3">
          <input required placeholder="Full Name" value={editForm.fullName || ''} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input placeholder="Designation" value={editForm.designation || ''} onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input placeholder="Department" value={editForm.department || ''} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <select value={editForm.status || 'active'} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
          <Button type="submit" loading={updateMutation.isPending} className="w-full">Save</Button>
        </form>
      </Modal>
    </div>
  );
};

// ======================== COMPANIES & VERIFICATION ========================
export const AdminCompaniesPage: React.FC<{ pendingOnly?: boolean }> = ({ pendingOnly = false }) => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [verificationStatus, setVerificationStatus] = useState(pendingOnly ? 'pending' : 'approved');
  const [search, setSearch] = useState('');
  const [reasonModal, setReasonModal] = useState<{ id: string; status: string; name: string } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const toast = useToast();
  const queryClient = useQueryClient();

  React.useEffect(() => {
    setVerificationStatus(pendingOnly ? 'pending' : 'approved');
    setPage(1);
  }, [pendingOnly]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-companies', page, limit, verificationStatus, search, pendingOnly],
    queryFn: async () =>
      (
        await api.get(
          `/admin/companies?page=${page}&limit=${limit}&verificationStatus=${verificationStatus}&search=${search}`
        )
      ).data,
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: string; reason?: string }) =>
      api.patch(`/admin/companies/${id}/verify`, { verificationStatus: status, reason }),
    onSuccess: (_res, variables) => {
      toast.success('Company verification updated');
      setReasonModal(null);
      setReasonText('');
      queryClient.invalidateQueries({ queryKey: ['admin-companies'] });
      queryClient.invalidateQueries({ queryKey: ['admin-company-detail', variables.id] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['public-companies'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Verification failed'),
  });

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Company Name', render: (c) => <Link to={`/admin/companies/${c._id}`} className="font-semibold text-secondary hover:underline">{c.name}</Link> },
    { key: 'industry', header: 'Industry', render: (c) => <span className="text-xs">{c.industry}</span> },
    { key: 'size', header: 'Size', render: (c) => <span className="text-xs">{c.companySize}</span> },
    { key: 'hq', header: 'Headquarters', render: (c) => <span className="text-xs">{c.headquarters}</span> },
    { key: 'email', header: 'Contact Email', render: (c) => <span className="text-xs text-text-secondary">{c.contactEmail}</span> },
    { key: 'jobs', header: 'Total Jobs', render: (c) => <span className="text-xs font-semibold">{c.totalJobs ?? 0}</span> },
    { key: 'verification', header: 'Verification', render: (c) => <StatusBadge status={c.verificationStatus} /> },
    { key: 'createdAt', header: 'Registered', render: (c) => <span className="text-xs">{new Date(c.createdAt).toLocaleDateString()}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="flex items-center justify-end gap-1.5">
          <Link to={`/admin/companies/${c._id}`}>
            <Button size="sm" variant="outline"><Eye className="w-3.5 h-3.5" /></Button>
          </Link>
          {c.verificationStatus !== 'approved' && (
            <Button size="sm" onClick={() => verifyMutation.mutate({ id: c._id, status: 'approved' })}>
              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
            </Button>
          )}
          {c.verificationStatus !== 'rejected' && (
            <Button size="sm" variant="danger" onClick={() => setReasonModal({ id: c._id, status: 'rejected', name: c.name })}>
              <XCircle className="w-3.5 h-3.5" /> Reject
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title={pendingOnly ? 'Company Verification Queue' : 'Company Management'}
        subtitle="Verify company registrations, inspect documents, and manage publishing permissions"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => { setLimit(l); setPage(1); }}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        filters={
          <select value={verificationStatus} onChange={(e) => { setVerificationStatus(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
            <option value="">All Verification Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="info_requested">Info Requested</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
          </select>
        }
        onResetFilters={() => { setVerificationStatus(pendingOnly ? 'pending' : 'approved'); setSearch(''); setPage(1); }}
      />

      <Modal open={Boolean(reasonModal)} onClose={() => setReasonModal(null)} title={`${reasonModal?.status?.toUpperCase()} — ${reasonModal?.name}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (reasonModal) verifyMutation.mutate({ id: reasonModal.id, status: reasonModal.status, reason: reasonText });
          }}
          className="space-y-3"
        >
          <textarea
            required
            rows={3}
            placeholder="Enter required reason for rejection/suspension..."
            value={reasonText}
            onChange={(e) => setReasonText(e.target.value)}
            className="w-full px-3 py-2 text-sm border rounded-lg"
          />
          <Button type="submit" variant="danger" loading={verifyMutation.isPending} className="w-full">
            Confirm {reasonModal?.status}
          </Button>
        </form>
      </Modal>
    </>
  );
};

export const AdminCompanyDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [reasonAction, setReasonAction] = useState<string | null>(null);
  const [reasonText, setReasonText] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-company-detail', id],
    queryFn: async () => (await api.get(`/admin/companies/${id}`)).data.data,
  });

  const verifyMutation = useMutation({
    mutationFn: ({ status, reason }: { status: string; reason?: string }) =>
      api.patch(`/admin/companies/${id}/verify`, { verificationStatus: status, reason }),
    onSuccess: () => {
      toast.success('Verification status updated');
      setReasonAction(null);
      setReasonText('');
      queryClient.invalidateQueries({ queryKey: ['admin-company-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-companies'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['public-companies'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Action failed'),
  });

  if (isLoading) return <Skeleton className="h-96" />;
  if (!data) return <div className="p-8 text-center">Company not found</div>;

  const { company, employers, jobs, stats } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate('/admin/companies')}>
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <h2 className="text-xl font-bold text-primary">{company.name}</h2>
          <StatusBadge status={company.verificationStatus} />
        </div>
        <div className="flex flex-wrap gap-2">
          {company.verificationStatus !== 'approved' && (
            <Button size="sm" onClick={() => verifyMutation.mutate({ status: 'approved' })}>Approve Company</Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setReasonAction('info_requested')}>Request Info</Button>
          <Button size="sm" variant="danger" onClick={() => setReasonAction('rejected')}>Reject</Button>
          <Button size="sm" variant="danger" onClick={() => setReasonAction('suspended')}>Suspend</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="p-5 lg:col-span-2 space-y-3 text-sm">
          <h3 className="font-semibold text-primary">Company Overview</h3>
          <p className="text-xs text-text-primary">{company.description}</p>
          <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-surface-border">
            <div><span className="text-text-secondary">Industry:</span> <strong>{company.industry}</strong></div>
            <div><span className="text-text-secondary">Size:</span> <strong>{company.companySize}</strong></div>
            <div><span className="text-text-secondary">Headquarters:</span> <strong>{company.headquarters}</strong></div>
            <div><span className="text-text-secondary">Website:</span> <strong>{company.website || 'Not Provided'}</strong></div>
            <div><span className="text-text-secondary">Contact Email:</span> <strong>{company.contactEmail}</strong></div>
            <div><span className="text-text-secondary">Founded:</span> <strong>{company.foundedYear || 'Not Provided'}</strong></div>
            <div className="flex items-center gap-1.5"><span className="text-text-secondary">Verification:</span> <StatusBadge status={company.verificationStatus} /></div>
            {company.verifiedAt && (
              <div><span className="text-text-secondary">Verified At:</span> <strong>{new Date(company.verifiedAt).toLocaleString()}</strong></div>
            )}
          </div>
        </Card>

        <Card className="p-5 space-y-2 text-xs">
          <h3 className="font-semibold text-primary text-sm">Recruitment Statistics</h3>
          <p>Total Jobs: <strong>{stats.totalJobs}</strong></p>
          <p>Active Vacancies: <strong>{stats.activeJobs}</strong></p>
          <p>Total Applications: <strong>{stats.totalApplications}</strong></p>
          <p>Total Hires: <strong>{stats.totalHires}</strong></p>
          <p>Associated Recruiters: <strong>{employers?.length || 0}</strong></p>
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="font-semibold text-primary text-sm mb-3">Verification History</h3>
        {!company.verificationHistory?.length ? (
          <p className="text-xs text-text-secondary">No verification actions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="px-3 py-2">Previous</th>
                  <th className="px-3 py-2">Updated</th>
                  <th className="px-3 py-2">Admin</th>
                  <th className="px-3 py-2">Reason</th>
                  <th className="px-3 py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {company.verificationHistory.map((h: any, i: number) => (
                  <tr key={i}>
                    <td className="px-3 py-2"><StatusBadge status={h.previousStatus} /></td>
                    <td className="px-3 py-2"><StatusBadge status={h.updatedStatus} /></td>
                    <td className="px-3 py-2">{h.adminName}</td>
                    <td className="px-3 py-2">{h.reason || '—'}</td>
                    <td className="px-3 py-2">{new Date(h.changedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={Boolean(reasonAction)} onClose={() => setReasonAction(null)} title={`Confirm ${reasonAction?.replace('_', ' ')}`}>
        <form onSubmit={(e) => { e.preventDefault(); if (reasonAction) verifyMutation.mutate({ status: reasonAction, reason: reasonText }); }} className="space-y-3">
          <textarea required rows={3} placeholder="Enter required reason..." value={reasonText} onChange={(e) => setReasonText(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" variant="danger" loading={verifyMutation.isPending} className="w-full">Submit</Button>
        </form>
      </Modal>
    </div>
  );
};
