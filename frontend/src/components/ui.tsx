import React from 'react';
import { create } from 'zustand';
import { X, CheckCircle2, AlertCircle, Info, ChevronLeft, ChevronRight } from 'lucide-react';
import { PaginationMeta } from '../types';

export const GLOBAL_CONTAINER =
  'w-full px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 2xl:px-16';

// Toast Store
export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastStore {
  toasts: ToastItem[];
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
  removeToast: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (type, message) => {
    const id = Math.random().toString(36).slice(2);
    set((s) => ({ toasts: [...s.toasts, { id, type, message }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const useToast = () => {
  const add = useToastStore((s) => s.addToast);
  return {
    success: (msg: string) => add('success', msg),
    error: (msg: string) => add('error', msg),
    info: (msg: string) => add('info', msg),
  };
};

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useToastStore();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-3 px-4 py-3 rounded-lg shadow-lg border text-sm font-medium bg-white ${
            t.type === 'success'
              ? 'border-teal-200 text-teal-900'
              : t.type === 'error'
                ? 'border-red-200 text-red-900'
                : 'border-blue-200 text-blue-900'
          }`}
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />}
          {t.type === 'error' && <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />}
          {t.type === 'info' && <Info className="w-4 h-4 text-secondary shrink-0" />}
          <span className="flex-1">{t.message}</span>
          <button onClick={() => removeToast(t.id)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

// Reusable Button
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed';
  const variants = {
    primary: 'bg-secondary text-white hover:bg-secondary-hover focus:ring-secondary',
    secondary: 'bg-primary text-white hover:bg-primary-light focus:ring-primary',
    outline: 'border border-surface-border bg-white text-text-primary hover:bg-slate-50 focus:ring-slate-300',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
    ghost: 'text-text-secondary hover:bg-slate-100 hover:text-text-primary',
  };
  const sizes = {
    sm: 'text-xs px-3 py-1.5',
    md: 'text-sm px-4 py-2',
    lg: 'text-base px-5 py-2.5',
  };
  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      )}
      {children}
    </button>
  );
};

// Card
export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <div className={`bg-white border border-surface-border rounded-xl shadow-sm ${className}`}>
    {children}
  </div>
);

// KPI Card (strictly for Dashboard overview pages)
export const KpiCard: React.FC<{
  label: string;
  value: string | number;
  icon: React.ReactNode;
  accentColor?: string;
  subtitle?: string;
}> = ({ label, value, icon, accentColor = 'bg-blue-50 text-secondary', subtitle }) => (
  <Card className="p-5 flex items-start justify-between">
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-text-secondary">{label}</p>
      <p className="text-2xl font-bold text-primary mt-1.5">{value}</p>
      {subtitle && <p className="text-xs text-text-secondary mt-1">{subtitle}</p>}
    </div>
    <div className={`p-2.5 rounded-lg ${accentColor}`}>{icon}</div>
  </Card>
);

// Status Badge
export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const s = status.toLowerCase();
  let color = 'bg-slate-100 text-slate-700 border-slate-200';
  if (['published', 'approved', 'active', 'hired', 'accepted', 'offer_accepted', 'joined', 'confirmed', 'completed', 'resolved'].includes(s)) {
    color = 'bg-teal-50 text-teal-700 border-teal-200';
  } else if (['shortlisted', 'selected', 'offer_released', 'sent', 'interview_scheduled', 'assessment_scheduled'].includes(s)) {
    color = 'bg-blue-50 text-blue-700 border-blue-200';
  } else if (['pending', 'pending_verification', 'pending_approval', 'under_review', 'submitted', 'scheduled', 'rescheduled', 'draft', 'in_progress'].includes(s)) {
    color = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (['rejected', 'suspended', 'cancelled', 'closed', 'expired', 'withdrawn', 'inactive'].includes(s)) {
    color = 'bg-red-50 text-red-700 border-red-200';
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${color}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

// Empty State
export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <Card className="p-10 text-center flex flex-col items-center justify-center">
    {icon && <div className="p-3 bg-slate-100 text-slate-500 rounded-full mb-3">{icon}</div>}
    <h3 className="text-base font-semibold text-primary">{title}</h3>
    <p className="text-sm text-text-secondary max-w-md mt-1">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </Card>
);

// Skeleton Loader
export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-24 w-full' }) => (
  <div className={`animate-pulse bg-slate-200 rounded-xl ${className}`} />
);

// Modal
export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, children, maxWidth = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className={`bg-white rounded-xl shadow-xl border border-surface-border w-full ${maxWidth} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border">
          <h3 className="text-base font-semibold text-primary">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

// Pagination
export const Pagination: React.FC<{
  pagination?: PaginationMeta;
  onPageChange: (page: number) => void;
}> = ({ pagination, onPageChange }) => {
  if (!pagination || pagination.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-4 border-t border-surface-border mt-4 text-sm">
      <span className="text-text-secondary">
        Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={!pagination.hasPrevPage}
          onClick={() => onPageChange(pagination.page - 1)}
        >
          <ChevronLeft className="w-4 h-4" /> Prev
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!pagination.hasNextPage}
          onClick={() => onPageChange(pagination.page + 1)}
        >
          Next <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};
