import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit, Trash2, Download, Send, Eye } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api, downloadWithAuth } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Button, Card, Modal, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { AdminDataTable, ColumnDef } from '../../components/AdminDataTable';

// ======================== CONTENT MANAGEMENT ========================
export const AdminCareerResourcesPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', category: 'Resume Tips', summary: '', content: '', authorName: 'TalentSphere Editorial', isPublished: true });
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-articles', page],
    queryFn: async () => (await api.get(`/admin/career-articles?page=${page}`)).data,
  });

  const saveMutation = useMutation({
    mutationFn: () => (editId ? api.put(`/admin/career-articles/${editId}`, form) : api.post('/admin/career-articles', form)),
    onSuccess: () => {
      toast.success(editId ? 'Article updated' : 'Article created');
      setModalOpen(false);
      setEditId(null);
      queryClient.invalidateQueries({ queryKey: ['admin-articles'] });
    },
  });

  const delMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/career-articles/${id}`),
    onSuccess: () => {
      toast.success('Article deleted');
      queryClient.invalidateQueries({ queryKey: ['admin-articles'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    { key: 'title', header: 'Title', render: (a) => <span className="font-semibold text-primary">{a.title}</span> },
    { key: 'category', header: 'Category', render: (a) => <span className="text-xs">{a.category}</span> },
    { key: 'author', header: 'Author', render: (a) => <span className="text-xs">{a.authorName}</span> },
    { key: 'published', header: 'Published', render: (a) => <StatusBadge status={a.isPublished ? 'active' : 'draft'} /> },
    { key: 'date', header: 'Created', render: (a) => <span className="text-xs">{new Date(a.createdAt).toLocaleDateString()}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => { setEditId(a._id); setForm({ title: a.title, category: a.category, summary: a.summary, content: a.content, authorName: a.authorName, isPublished: a.isPublished }); setModalOpen(true); }}><Edit className="w-3.5 h-3.5" /></Button>
          <Button size="sm" variant="ghost" onClick={() => delMutation.mutate(a._id)}><Trash2 className="w-3.5 h-3.5 text-red-600" /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Career Resources Management"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        headerActions={<Button size="sm" onClick={() => { setEditId(null); setForm({ title: '', category: 'Resume Tips', summary: '', content: '', authorName: 'TalentSphere Editorial', isPublished: true }); setModalOpen(true); }}><Plus className="w-4 h-4" /> Add Article</Button>}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Article' : 'Create Article'} maxWidth="max-w-xl">
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-3">
          <input required placeholder="Article Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <div className="grid grid-cols-2 gap-2">
            <input required placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
            <input required placeholder="Author" value={form.authorName} onChange={(e) => setForm({ ...form, authorName: e.target.value })} className="px-3 py-2 text-sm border rounded-lg" />
          </div>
          <textarea required rows={2} placeholder="Short Summary" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <textarea required rows={4} placeholder="Full Content" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} /> Published on Public Site
          </label>
          <Button type="submit" loading={saveMutation.isPending} className="w-full">Save Article</Button>
        </form>
      </Modal>
    </>
  );
};

export const AdminTestimonialsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ authorName: '', authorRole: '', companyName: '', quote: '', rating: 5, status: 'active' });
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-testimonials', page],
    queryFn: async () => (await api.get(`/admin/testimonials?page=${page}`)).data,
  });

  const saveMutation = useMutation({
    mutationFn: () => (editId ? api.put(`/admin/testimonials/${editId}`, form) : api.post('/admin/testimonials', form)),
    onSuccess: () => {
      toast.success(editId ? 'Testimonial updated' : 'Testimonial added');
      setModalOpen(false);
      setEditId(null);
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
    },
  });

  const delMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/testimonials/${id}`),
    onSuccess: () => {
      toast.success('Testimonial deleted');
      queryClient.invalidateQueries({ queryKey: ['admin-testimonials'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    { key: 'author', header: 'Author Name', render: (t) => <span className="font-semibold text-primary">{t.authorName}</span> },
    { key: 'role', header: 'Designation', render: (t) => <span className="text-xs">{t.authorRole}</span> },
    { key: 'quote', header: 'Testimonial Message', render: (t) => <span className="text-xs line-clamp-2 max-w-md">{t.quote}</span> },
    { key: 'rating', header: 'Rating', render: (t) => <span className="text-xs font-semibold">{t.rating}/5</span> },
    { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (t) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => { setEditId(t._id); setForm({ authorName: t.authorName, authorRole: t.authorRole, companyName: t.companyName || '', quote: t.quote, rating: t.rating, status: t.status }); setModalOpen(true); }}><Edit className="w-3.5 h-3.5" /></Button>
          <Button size="sm" variant="ghost" onClick={() => delMutation.mutate(t._id)}><Trash2 className="w-3.5 h-3.5 text-red-600" /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="Testimonials Management"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        headerActions={<Button size="sm" onClick={() => { setEditId(null); setForm({ authorName: '', authorRole: '', companyName: '', quote: '', rating: 5, status: 'active' }); setModalOpen(true); }}><Plus className="w-4 h-4" /> Add Testimonial</Button>}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit Testimonial' : 'Add Testimonial'}>
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-3">
          <input required placeholder="Author Name" value={form.authorName} onChange={(e) => setForm({ ...form, authorName: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input required placeholder="Designation" value={form.authorRole} onChange={(e) => setForm({ ...form, authorRole: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <textarea required rows={3} placeholder="Testimonial Message" value={form.quote} onChange={(e) => setForm({ ...form, quote: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={saveMutation.isPending} className="w-full">Save</Button>
        </form>
      </Modal>
    </>
  );
};

export const AdminFaqsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ question: '', answer: '', category: 'General', order: 1, status: 'active' });
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-faqs', page],
    queryFn: async () => (await api.get(`/admin/faqs?page=${page}`)).data,
  });

  const saveMutation = useMutation({
    mutationFn: () => (editId ? api.put(`/admin/faqs/${editId}`, form) : api.post('/admin/faqs', form)),
    onSuccess: () => {
      toast.success(editId ? 'FAQ updated' : 'FAQ added');
      setModalOpen(false);
      setEditId(null);
      queryClient.invalidateQueries({ queryKey: ['admin-faqs'] });
    },
  });

  const delMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/faqs/${id}`),
    onSuccess: () => {
      toast.success('FAQ deleted');
      queryClient.invalidateQueries({ queryKey: ['admin-faqs'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    { key: 'question', header: 'Question', render: (f) => <span className="font-semibold text-primary text-xs">{f.question}</span> },
    { key: 'category', header: 'Category', render: (f) => <span className="text-xs">{f.category}</span> },
    { key: 'order', header: 'Order', render: (f) => <span className="text-xs">{f.order}</span> },
    { key: 'status', header: 'Status', render: (f) => <StatusBadge status={f.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (f) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" onClick={() => { setEditId(f._id); setForm({ question: f.question, answer: f.answer, category: f.category, order: f.order, status: f.status }); setModalOpen(true); }}><Edit className="w-3.5 h-3.5" /></Button>
          <Button size="sm" variant="ghost" onClick={() => delMutation.mutate(f._id)}><Trash2 className="w-3.5 h-3.5 text-red-600" /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable
        title="FAQs Management"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        headerActions={<Button size="sm" onClick={() => { setEditId(null); setForm({ question: '', answer: '', category: 'General', order: 1, status: 'active' }); setModalOpen(true); }}><Plus className="w-4 h-4" /> Add FAQ</Button>}
      />
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editId ? 'Edit FAQ' : 'Add FAQ'}>
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-3">
          <input required placeholder="Question" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <textarea required rows={3} placeholder="Answer" value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <input placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={saveMutation.isPending} className="w-full">Save</Button>
        </form>
      </Modal>
    </>
  );
};

// ======================== ENQUIRIES, COMPLAINTS, NOTIFICATIONS ========================
export const AdminEnquiriesPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<any>(null);
  const [form, setForm] = useState({ status: 'in_progress', adminNotes: '', nextAction: '', followUpDate: '' });
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-enquiries', page],
    queryFn: async () => (await api.get(`/admin/enquiries?page=${page}`)).data,
  });

  const updateMutation = useMutation({
    mutationFn: () => api.patch(`/admin/enquiries/${selected._id}`, form),
    onSuccess: (res) => {
      toast.success('Enquiry updated');
      setSelected(res.data.data);
      setForm({ ...form, adminNotes: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-enquiries'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    { key: 'name', header: 'Name', render: (e) => <span className="font-semibold text-primary">{e.name}</span> },
    { key: 'email', header: 'Email', render: (e) => <span className="text-xs text-text-secondary">{e.email}</span> },
    { key: 'subject', header: 'Subject', render: (e) => <span className="text-xs font-medium">{e.subject}</span> },
    { key: 'date', header: 'Received', render: (e) => <span className="text-xs">{new Date(e.createdAt).toLocaleDateString()}</span> },
    { key: 'status', header: 'Status', render: (e) => <StatusBadge status={e.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (e) => (
        <Button size="sm" variant="outline" onClick={() => { setSelected(e); setForm({ status: e.status, adminNotes: '', nextAction: e.nextAction || '', followUpDate: e.followUpDate ? new Date(e.followUpDate).toISOString().slice(0, 10) : '' }); }}>
          <Eye className="w-3.5 h-3.5" /> View
        </Button>
      ),
    },
  ];

  return (
    <>
      <AdminDataTable title="Contact Enquiries" columns={columns} data={data?.data || []} isLoading={isLoading} isError={isError} pagination={data?.pagination} page={page} onPageChange={setPage} />
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Enquiry — ${selected?.subject}`} maxWidth="max-w-3xl">
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-surface-bg rounded-lg border border-surface-border space-y-1">
              <p><strong>From:</strong> {selected.name} ({selected.email})</p>
              <p><strong>Message:</strong> {selected.message}</p>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); updateMutation.mutate(); }} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 border rounded-lg bg-white">
                <option value="new">New</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="archived">Archived</option>
              </select>
              <input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} className="px-3 py-2 border rounded-lg" />
              <input placeholder="Next Action" value={form.nextAction} onChange={(e) => setForm({ ...form, nextAction: e.target.value })} className="px-3 py-2 border rounded-lg sm:col-span-2" />
              <textarea rows={2} placeholder="Internal Admin Note..." value={form.adminNotes} onChange={(e) => setForm({ ...form, adminNotes: e.target.value })} className="px-3 py-2 border rounded-lg sm:col-span-2" />
              <Button type="submit" loading={updateMutation.isPending} className="sm:col-span-2">Update Enquiry</Button>
            </form>
            <div>
              <h4 className="font-semibold text-primary mb-2">Internal Notes History</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left border">
                  <thead className="bg-slate-50 border-b">
                    <tr><th className="p-2">Admin</th><th className="p-2">Status Change</th><th className="p-2">Note</th><th className="p-2">Next Action</th><th className="p-2">Updated</th></tr>
                  </thead>
                  <tbody className="divide-y">
                    {(selected.notesHistory || []).map((nh: any, i: number) => (
                      <tr key={i}>
                        <td className="p-2">{nh.adminName}</td>
                        <td className="p-2">{nh.updatedStatus ? `${nh.previousStatus} → ${nh.updatedStatus}` : '—'}</td>
                        <td className="p-2">{nh.note || '—'}</td>
                        <td className="p-2">{nh.nextAction || '—'}</td>
                        <td className="p-2">{new Date(nh.updatedAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};

export const AdminComplaintsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<any>(null);
  const [status, setStatus] = useState('resolved');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-complaints', page],
    queryFn: async () => (await api.get(`/admin/complaints?page=${page}`)).data,
  });

  const resolveMutation = useMutation({
    mutationFn: () => api.patch(`/admin/complaints/${selected._id}`, { status, resolutionNotes }),
    onSuccess: () => {
      toast.success('Complaint updated');
      setSelected(null);
      queryClient.invalidateQueries({ queryKey: ['admin-complaints'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    { key: 'subject', header: 'Subject', render: (c) => <span className="font-semibold text-primary">{c.subject}</span> },
    { key: 'by', header: 'Submitted By', render: (c) => <span className="text-xs">{c.reportedBy?.fullName}</span> },
    { key: 'type', header: 'Target', render: (c) => <span className="text-xs capitalize">{c.targetType}</span> },
    { key: 'priority', header: 'Priority', render: (c) => <StatusBadge status={c.priority} /> },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => <Button size="sm" variant="outline" onClick={() => { setSelected(c); setResolutionNotes(c.resolutionNotes || ''); }}>Resolve</Button>,
    },
  ];

  return (
    <>
      <AdminDataTable title="Complaints & Reports" columns={columns} data={data?.data || []} isLoading={isLoading} isError={isError} pagination={data?.pagination} page={page} onPageChange={setPage} />
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={`Complaint — ${selected?.subject}`}>
        {selected && (
          <form onSubmit={(e) => { e.preventDefault(); resolveMutation.mutate(); }} className="space-y-3 text-xs">
            <p className="p-3 bg-surface-bg rounded-lg">{selected.description}</p>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full px-3 py-2 border rounded-lg bg-white">
              <option value="investigating">Investigating</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
            <textarea required rows={3} placeholder="Resolution notes..." value={resolutionNotes} onChange={(e) => setResolutionNotes(e.target.value)} className="w-full px-3 py-2 border rounded-lg" />
            <Button type="submit" loading={resolveMutation.isPending} className="w-full">Save Resolution</Button>
          </form>
        )}
      </Modal>
    </>
  );
};

export const AdminNotificationsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ audience: 'job_seeker', title: '', message: '' });
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-notifications', page],
    queryFn: async () => (await api.get(`/admin/notifications?page=${page}`)).data,
  });

  const announceMutation = useMutation({
    mutationFn: () => api.post('/admin/notifications/announce', form),
    onSuccess: (res) => {
      toast.success(res.data.message);
      setOpen(false);
      setForm({ audience: 'job_seeker', title: '', message: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
    },
  });

  const columns: ColumnDef<any>[] = [
    { key: 'user', header: 'Recipient', render: (n) => <span className="text-xs font-medium">{n.userId?.fullName || 'User'} ({n.userId?.role})</span> },
    { key: 'title', header: 'Title', render: (n) => <span className="text-xs font-semibold text-primary">{n.title}</span> },
    { key: 'msg', header: 'Message', render: (n) => <span className="text-xs line-clamp-1 max-w-md">{n.message}</span> },
    { key: 'read', header: 'Read', render: (n) => <StatusBadge status={n.isRead ? 'active' : 'pending'} /> },
    { key: 'date', header: 'Sent At', render: (n) => <span className="text-xs">{new Date(n.createdAt).toLocaleString()}</span> },
  ];

  return (
    <>
      <AdminDataTable
        title="Notification Management"
        columns={columns}
        data={data?.data || []}
        isLoading={isLoading}
        isError={isError}
        pagination={data?.pagination}
        page={page}
        onPageChange={setPage}
        headerActions={<Button size="sm" onClick={() => setOpen(true)}><Send className="w-4 h-4" /> Send Announcement</Button>}
      />
      <Modal open={open} onClose={() => setOpen(false)} title="Send Platform Announcement">
        <form onSubmit={(e) => { e.preventDefault(); announceMutation.mutate(); }} className="space-y-3">
          <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg bg-white">
            <option value="job_seeker">All Active Candidates</option>
            <option value="employer">All Active Employers</option>
            <option value="all">All Active Users</option>
          </select>
          <input required placeholder="Announcement Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <textarea required rows={3} placeholder="Message..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 text-sm border rounded-lg" />
          <Button type="submit" loading={announceMutation.isPending} className="w-full">Send Announcement</Button>
        </form>
      </Modal>
    </>
  );
};

// ======================== REPORTS, AUDIT LOGS, SETTINGS, PROFILE ========================
export const AdminReportsPage: React.FC = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const toast = useToast();

  const { data } = useQuery({
    queryKey: ['admin-system-reports', startDate, endDate],
    queryFn: async () => (await api.get(`/reports/system?startDate=${startDate}&endDate=${endDate}`)).data.data,
  });

  const appChart = (data?.applicationsByStatus || []).map((x: { _id: string; count: number }) => ({
    status: x._id.replace(/_/g, ' '),
    count: x.count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-primary">Reports & Analytics</h2>
        <div className="flex flex-wrap gap-2 items-center">
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white" />
          <Button variant="outline" size="sm" onClick={() => downloadWithAuth('/reports/export/applications?format=csv', 'system-applications.csv').catch(() => toast.error('Export failed'))}>
            <Download className="w-4 h-4" /> CSV
          </Button>
          <Button size="sm" onClick={() => downloadWithAuth('/reports/export/applications?format=xlsx', 'system-applications.xlsx').catch(() => toast.error('Export failed'))}>
            <Download className="w-4 h-4" /> Excel
          </Button>
        </div>
      </div>

      <Card className="p-5">
        <h3 className="font-semibold text-primary mb-4">Applications by Status</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={appChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="status" tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};

export const AdminAuditLogsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [resourceType, setResourceType] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-audit-logs', page, search, resourceType],
    queryFn: async () => (await api.get(`/admin/audit-logs?page=${page}&search=${search}&resourceType=${resourceType}`)).data,
  });

  const columns: ColumnDef<any>[] = [
    { key: 'actor', header: 'Admin / Actor', render: (l) => <span className="text-xs font-semibold text-primary">{l.actorId?.fullName || 'System'}</span> },
    { key: 'action', header: 'Action', render: (l) => <span className="text-xs font-mono">{l.action}</span> },
    { key: 'module', header: 'Module', render: (l) => <span className="text-xs">{l.resourceType}</span> },
    { key: 'ref', header: 'Record Ref', render: (l) => <span className="text-xs text-text-secondary">{l.resourceId || '—'}</span> },
    { key: 'date', header: 'Timestamp', render: (l) => <span className="text-xs">{new Date(l.createdAt).toLocaleString()}</span> },
  ];

  return (
    <AdminDataTable
      title="Admin Audit Logs"
      columns={columns}
      data={data?.data || []}
      isLoading={isLoading}
      isError={isError}
      pagination={data?.pagination}
      page={page}
      onPageChange={setPage}
      search={search}
      onSearchChange={(v) => { setSearch(v); setPage(1); }}
      filters={
        <select value={resourceType} onChange={(e) => { setResourceType(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border rounded-lg bg-white">
          <option value="">All Modules</option>
          <option value="User">User</option>
          <option value="Company">Company</option>
          <option value="Job">Job</option>
          <option value="Application">Application</option>
          <option value="SystemSetting">SystemSetting</option>
        </select>
      }
      onResetFilters={() => { setResourceType(''); setSearch(''); setPage(1); }}
    />
  );
};

export const AdminSettingsPage: React.FC = () => {
  const [keyInput, setKeyInput] = useState('platform_name');
  const [valInput, setValInput] = useState('TalentSphere AI');
  const [catInput, setCatInput] = useState('general');
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await api.get('/settings')).data.data,
  });

  const saveMutation = useMutation({
    mutationFn: () => api.put('/settings', { key: keyInput, value: valInput, category: catInput }),
    onSuccess: () => {
      toast.success('Setting saved');
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
    },
  });

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold text-primary">System Settings</h2>
      <Card className="p-5">
        <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input required placeholder="Setting Key" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} className="px-3 py-2 text-sm border rounded-lg" />
          <input required placeholder="Value" value={valInput} onChange={(e) => setValInput(e.target.value)} className="px-3 py-2 text-sm border rounded-lg" />
          <select value={catInput} onChange={(e) => setCatInput(e.target.value)} className="px-3 py-2 text-sm border rounded-lg bg-white">
            <option value="general">General</option>
            <option value="recruitment">Recruitment</option>
            <option value="notifications">Notifications</option>
            <option value="ai">AI Weights</option>
          </select>
          <Button type="submit" loading={saveMutation.isPending}>Save Setting</Button>
        </form>
      </Card>

      {isLoading ? <Skeleton className="h-40" /> : (
        <Card className="divide-y divide-surface-border">
          {(settings || []).map((s: any) => (
            <div key={s._id} className="p-4 flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold text-primary">{s.key} <span className="text-text-secondary font-normal">({s.category})</span></p>
                <p className="text-text-secondary mt-0.5">{typeof s.value === 'object' ? JSON.stringify(s.value) : String(s.value)}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => { setKeyInput(s.key); setValInput(typeof s.value === 'object' ? JSON.stringify(s.value) : String(s.value)); setCatInput(s.category); }}>Edit</Button>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};

export const AdminProfilePage: React.FC = () => {
  const { user, updateUser } = useAuthStore();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const toast = useToast();

  const saveMutation = useMutation({
    mutationFn: () => api.put(`/admin/users/${user?.id}`, { fullName }),
    onSuccess: () => {
      updateUser({ fullName });
      toast.success('Admin profile updated');
    },
  });

  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-xl font-bold text-primary">Admin Profile</h2>
      <Card className="p-6 space-y-4 text-sm">
        <div>
          <label className="block text-xs font-medium mb-1">Full Name</label>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 border rounded-lg" />
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Email</label>
          <input disabled value={user?.email || ''} className="w-full px-3 py-2 border rounded-lg bg-slate-50 text-text-secondary" />
        </div>
        <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>Update Profile</Button>
      </Card>
    </div>
  );
};
