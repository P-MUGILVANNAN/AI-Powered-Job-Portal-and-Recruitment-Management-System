import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, Shield, KeyRound } from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Button, Card, EmptyState, Pagination, Skeleton, StatusBadge, useToast } from '../../components/ui';
import { ConfirmDialog } from '../../components/AdminDataTable';

export const NotificationsPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', page],
    queryFn: async () => (await api.get(`/notifications?page=${page}&limit=15`)).data,
  });

  const markRead = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => {
      toast.success('All notifications marked as read');
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const deleteNotif = useMutation({
    mutationFn: (id: string) => api.delete(`/notifications/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const notifications = data?.data?.notifications || [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-primary">Notifications</h2>
          <p className="text-xs text-text-secondary">Real-time updates on applications, interviews, and offers</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()}>
          <CheckCheck className="w-4 h-4" /> Mark All Read
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-48" />
      ) : notifications.length === 0 ? (
        <EmptyState icon={<Bell className="w-6 h-6" />} title="No notifications" description="You are all caught up." />
      ) : (
        <Card className="divide-y divide-surface-border">
          {notifications.map((n: { _id: string; title: string; message: string; link?: string; isRead: boolean; createdAt: string }) => (
            <div
              key={n._id}
              className={`p-4 flex items-start justify-between gap-4 ${n.isRead ? 'bg-white' : 'bg-blue-50/40'}`}
            >
              <div
                className="flex-1 cursor-pointer"
                onClick={() => {
                  if (!n.isRead) markRead.mutate(n._id);
                  if (n.link) navigate(n.link);
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-primary">{n.title}</span>
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-secondary" />}
                </div>
                <p className="text-xs text-text-secondary mt-1">{n.message}</p>
                <p className="text-[11px] text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
              </div>
              <button onClick={() => deleteNotif.mutate(n._id)} className="text-slate-400 hover:text-red-600 p-1">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </Card>
      )}
      <Pagination pagination={data?.pagination} onPageChange={setPage} />
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const { user, clearAuth } = useAuthStore();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: sessionData } = useQuery({
    queryKey: ['auth-sessions'],
    queryFn: async () => (await api.get('/auth/sessions')).data.data,
  });

  const changePwdMutation = useMutation({
    mutationFn: () => api.post('/auth/change-password', { currentPassword, newPassword }),
    onSuccess: () => {
      toast.success('Password updated successfully');
      setCurrentPassword('');
      setNewPassword('');
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to change password'),
  });

  const revokeMutation = useMutation({
    mutationFn: (sessionId: string) => api.delete(`/auth/sessions/${sessionId}`),
    onSuccess: () => {
      toast.success('Session revoked');
      queryClient.invalidateQueries({ queryKey: ['auth-sessions'] });
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => api.post('/candidates/account-deletion'),
    onSuccess: () => {
      toast.success('Account deactivated per deletion request');
      clearAuth();
      navigate('/');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-primary">Account & Security Settings</h2>
        <p className="text-xs text-text-secondary mt-0.5">Manage your password, active sessions, login activity, and account privacy</p>
      </div>

      <Card className="p-6">
        <h3 className="font-semibold text-primary flex items-center gap-2 mb-4">
          <KeyRound className="w-4 h-4 text-secondary" /> Change Password
        </h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            changePwdMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Current Password</label>
            <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">New Password</label>
            <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 text-sm border border-surface-border rounded-lg" />
          </div>
          <Button type="submit" loading={changePwdMutation.isPending}>Update Password</Button>
        </form>
      </Card>

      <Card className="p-6">
        <h3 className="font-semibold text-primary flex items-center gap-2 mb-4">
          <Shield className="w-4 h-4 text-accent" /> Active Sessions & Login History
        </h3>
        <div className="space-y-2 mb-5">
          {(sessionData?.sessions || []).map((s: { _id: string; ipAddress?: string; userAgent?: string; createdAt: string }) => (
            <div key={s._id} className="flex items-center justify-between p-3 border border-surface-border rounded-lg text-xs">
              <div>
                <p className="font-medium text-primary truncate max-w-md">{s.userAgent || 'Browser Session'}</p>
                <p className="text-text-secondary">IP: {s.ipAddress || 'local'} • Started {new Date(s.createdAt).toLocaleString()}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => revokeMutation.mutate(s._id)}>Revoke</Button>
            </div>
          ))}
        </div>

        <h4 className="text-xs font-semibold uppercase text-text-secondary mb-2">Recent Login Activity</h4>
        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {(sessionData?.loginHistory || []).slice(0, 6).map((h: { loggedInAt: string; ip?: string; success: boolean }, idx: number) => (
            <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-surface-border">
              <span>{new Date(h.loggedInAt).toLocaleString()} ({h.ip || 'local'})</span>
              <StatusBadge status={h.success ? 'active' : 'rejected'} />
            </div>
          ))}
        </div>
      </Card>

      {user?.role === 'job_seeker' && (
        <Card className="p-6 border-red-200">
          <h3 className="font-semibold text-red-700">Danger Zone</h3>
          <p className="text-xs text-text-secondary mt-1 mb-3">Request account deactivation and deletion.</p>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            Request Account Deletion
          </Button>
        </Card>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={() => deleteAccountMutation.mutate()}
        title="Request Account Deletion"
        message="Are you sure you want to request account deactivation and deletion? This will sign you out immediately."
        confirmLabel="Confirm Deletion"
        variant="danger"
        loading={deleteAccountMutation.isPending}
      />
    </div>
  );
};
