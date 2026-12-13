import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { AuditLogDTO } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { SelectInput, TextInput } from '../../components/FormField';
import { fetchCourtAuditLogs } from './api';

export function CourtAuditLogsPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [targetType, setTargetType] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['court-admin', 'audit-logs', page, action, targetType],
    queryFn: () => fetchCourtAuditLogs({ page, pageSize: 20, action, targetType }),
  });

  const columns: ColumnDef<AuditLogDTO>[] = [
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (a) => (
        <span className="text-xs text-slate-500">{new Date(a.createdAt).toLocaleString()}</span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (a) => <span className="font-mono text-xs font-medium text-slate-900">{a.action}</span>,
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (a) => a.actorEmail ?? 'System',
    },
    {
      key: 'target',
      header: 'Target',
      render: (a) => <span className="text-xs">{a.targetType}</span>,
    },
    {
      key: 'metadata',
      header: 'Details',
      render: (a) => {
        const entries = Object.entries(a.metadata ?? {});
        if (entries.length === 0) return <span className="text-xs text-slate-400">—</span>;
        return (
          <span className="font-mono text-xs text-slate-600">
            {entries
              .slice(0, 3)
              .map(([k, v]) => `${k}: ${String(v)}`)
              .join(' · ')}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-editorial text-3xl text-[#111111]">Court Audit Log</h1>
        <p className="mt-1 text-sm text-slate-600">
          Append-only trace of administrative events scoped to your court.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <TextInput
          aria-label="Filter by action"
          placeholder="Filter by action (e.g. LICENSE_CREATED)..."
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />
        <SelectInput
          aria-label="Filter by target type"
          value={targetType}
          onChange={(e) => {
            setTargetType(e.target.value);
            setPage(1);
          }}
          className="max-w-[180px]"
        >
          <option value="">All targets</option>
          <option value="license">License</option>
          <option value="user">User</option>
        </SelectInput>
      </div>

      {isLoading ? <LoadingSkeleton rows={6} /> : null}
      {isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load court audit logs'}
          onRetry={() => void refetch()}
        />
      ) : null}

      {!isLoading && !isError && data ? (
        data.data.length === 0 ? (
          <EmptyState
            title="No matching audit events"
            description="Administrative actions within your court will appear here."
          />
        ) : (
          <div className="space-y-4">
            <DataTable columns={columns} items={data.data} getKey={(a) => a.id} />
            <Pagination meta={data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}
    </div>
  );
}
