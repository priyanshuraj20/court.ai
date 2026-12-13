import type { ReactNode } from 'react';
import type { PaginationMeta } from '@court-ai/shared-types';

export interface ColumnDef<T> {
  key: string;
  header: string;
  render: (item: T) => ReactNode;
  className?: string;
}

export function DataTable<T>({
  columns,
  items,
  getKey,
}: {
  columns: ColumnDef<T>[];
  items: T[];
  getKey: (item: T) => string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-black/10 bg-white">
      <table className="min-w-full divide-y divide-black/10 text-left text-sm">
        <thead className="bg-[#FAFAFA] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col" className={`px-4 py-3.5 ${col.className ?? ''}`}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {items.map((item) => (
            <tr key={getKey(item)} className="hover:bg-slate-50/70 transition-colors">
              {columns.map((col) => (
                <td key={col.key} className={`px-4 py-3.5 text-slate-700 ${col.className ?? ''}`}>
                  {col.render(item)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({
  meta,
  onPageChange,
}: {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
}) {
  if (meta.totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm text-slate-600">
      <span>
        Page <strong className="font-medium text-slate-900">{meta.page}</strong> of{' '}
        <strong className="font-medium text-slate-900">{meta.totalPages}</strong> ({meta.total}{' '}
        total)
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
          className="rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-medium text-[#111111] hover:bg-slate-50 disabled:opacity-40 transition-colors"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
          className="rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-medium text-[#111111] hover:bg-slate-50 disabled:opacity-40 transition-colors"
        >
          Next
        </button>
      </div>
    </div>
  );
}
