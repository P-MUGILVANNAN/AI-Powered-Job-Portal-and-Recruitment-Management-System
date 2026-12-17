import React from 'react';
import {
  Search,
  RotateCcw,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { PaginationMeta } from '../types';
import { Button, Card, EmptyState, Modal, Skeleton } from './ui';

export interface ColumnDef<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  render: (row: T, index: number) => React.ReactNode;
}

interface AdminDataTableProps<T> {
  title: string;
  subtitle?: string;
  columns: ColumnDef<T>[];
  data: T[];
  isLoading?: boolean;
  isError?: boolean;
  pagination?: PaginationMeta;
  page?: number;
  limit?: number;
  onPageChange?: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  onResetFilters?: () => void;
  headerActions?: React.ReactNode;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  showSerialNumber?: boolean;
}

export function AdminDataTable<T extends { _id?: string }>({
  title,
  subtitle,
  columns,
  data,
  isLoading,
  isError,
  pagination,
  page = 1,
  limit = 10,
  onPageChange,
  onLimitChange,
  search,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filters,
  onResetFilters,
  headerActions,
  sortBy,
  sortOrder,
  onSort,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  showSerialNumber = true,
}: AdminDataTableProps<T>) {
  const total = pagination?.total ?? data.length;
  const startRecord = total === 0 ? 0 : (page - 1) * limit + 1;
  const endRecord = Math.min(total, (page - 1) * limit + data.length);
  const totalPages = pagination?.totalPages ?? 1;

  const pageNumbers: number[] = [];
  const startP = Math.max(1, page - 2);
  const endP = Math.min(totalPages, page + 2);
  for (let p = startP; p <= endP; p++) pageNumbers.push(p);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-primary">{title}</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-secondary border border-blue-200">
              {total} {total === 1 ? 'record' : 'records'}
            </span>
          </div>
          {subtitle && <p className="text-xs text-text-secondary mt-0.5">{subtitle}</p>}
        </div>
        {headerActions && <div className="flex flex-wrap items-center gap-2">{headerActions}</div>}
      </div>

      {(onSearchChange || filters || onResetFilters) && (
        <Card className="p-3.5 flex flex-wrap items-center gap-2.5">
          {onSearchChange && (
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-text-secondary absolute left-3 top-2.5" />
              <input
                value={search || ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-surface-border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              />
            </div>
          )}
          {filters}
          {onResetFilters && (
            <Button variant="outline" size="sm" onClick={onResetFilters}>
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </Button>
          )}
        </Card>
      )}

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : isError ? (
        <EmptyState
          icon={<AlertCircle className="w-6 h-6 text-red-600" />}
          title="Failed to load records"
          description="Please check your connection or permissions and try again."
        />
      ) : data.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-surface-border text-xs text-text-secondary uppercase">
                <tr>
                  {showSerialNumber && <th className="px-4 py-3 w-14">S.No</th>}
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-4 py-3 whitespace-nowrap ${
                        col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                      }`}
                    >
                      {col.sortable && onSort ? (
                        <button
                          type="button"
                          onClick={() => onSort(col.key)}
                          className="inline-flex items-center gap-1 font-semibold hover:text-primary"
                        >
                          {col.header}
                          {sortBy === col.key &&
                            (sortOrder === 'asc' ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ))}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {data.map((row, idx) => (
                  <tr key={row._id || idx} className="hover:bg-slate-50/70 transition-colors">
                    {showSerialNumber && (
                      <td className="px-4 py-3 text-xs text-text-secondary font-medium">
                        {(page - 1) * limit + idx + 1}
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3 ${
                          col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                        }`}
                      >
                        {col.render(row, idx)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-surface-border flex flex-wrap items-center justify-between gap-3 text-xs bg-white">
            <div className="flex items-center gap-3 text-text-secondary">
              <span>
                Showing <strong className="text-primary">{startRecord}</strong> to{' '}
                <strong className="text-primary">{endRecord}</strong> of{' '}
                <strong className="text-primary">{total}</strong> records
              </span>
              {onLimitChange && (
                <select
                  value={limit}
                  onChange={(e) => onLimitChange(Number(e.target.value))}
                  className="px-2 py-1 border border-surface-border rounded bg-white text-xs"
                  aria-label="Records per page"
                >
                  {[10, 25, 50, 100].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz} / page
                    </option>
                  ))}
                </select>
              )}
            </div>

            {onPageChange && totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => onPageChange(page - 1)}
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </Button>
                {pageNumbers.map((p) => (
                  <button
                    key={p}
                    onClick={() => onPageChange(p)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border ${
                      p === page
                        ? 'bg-secondary text-white border-secondary'
                        : 'bg-white text-text-primary border-surface-border hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => onPageChange(page + 1)}
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'primary' | 'danger';
  loading?: boolean;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  variant = 'danger',
  loading = false,
}) => (
  <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
    <div className="space-y-4">
      <p className="text-sm text-text-primary">{message}</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button variant={variant} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  </Modal>
);
