import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { AuditLogDTO } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { SelectInput, TextInput } from '../../components/FormField';
import { fetchAuditLogs } from './api';

export function AuditLogsPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [targetType, setTargetType] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['super-admin', 'audit-logs', page, action, targetType],
    queryFn: () => fetchAuditLogs({ page, pageSize: 20, action, targetType }),
  });

  const columns: ColumnDef<AuditLogDTO>[] = [
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (a) => <span className="text-xs text-slate-500">{new Date(a.createdAt).toLocaleString()}</span>,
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
      key: 'court',
      header: 'Court',
      render: (a) => a.courtName ?? 'Platform',
    },
    {
      key: 'target',
      header: 'Target',
      render: (a) => <span className="text-xs">{a.targetType}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Platform Audit Log</h1>
        <p className="text-sm text-slate-600">
          Read-only append-only trace of administrative platform events.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <TextInput
          aria-label="Filter by action"
          placeholder="Filter by action (e.g. COURT_CREATED)..."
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
          <option value="court">Court</option>
          <option value="court_invitation">Invitation</option>
          <option value="user">User</option>
        </SelectInput>
      </div>

      {isLoading ? <LoadingSkeleton rows={6} /> : null}
      {isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load audit logs'}
          onRetry={() => void refetch()}
        />
      ) : null}

      {!isLoading && !isError && data && data.data.length === 0 ? (
        <EmptyState
          title="No matching audit events"
          description="Try clearing filters or performing an administrative action."
        />
      ) : null}

      {!isLoading && !isError && data && data.data.length > 0 ? (
        <>
          <DataTable columns={columns} items={data.data} getKey={(a) => a.id} />
          <Pagination meta={data.meta} onPageChange={setPage} />
        </>
      ) : null}
    </div>
  );
}
