import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { AuditLogDTO } from '@court-ai/shared-types';
import { DataTable, type ColumnDef } from '../../components/DataTable';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchCourtAdminDashboard } from './api';

export function CourtAdminDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['court-admin', 'dashboard'],
    queryFn: fetchCourtAdminDashboard,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="heading-editorial text-3xl text-[#111111]">Court Administration</h1>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <h1 className="heading-editorial text-3xl text-[#111111]">Court Administration</h1>
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load court dashboard'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const statCards = [
    { label: 'Total Judges', value: data.counts.totalJudges },
    { label: 'Total Court Staff', value: data.counts.totalStaff },
    { label: 'Active Users', value: data.counts.activeUsers },
    { label: 'Inactive Users', value: data.counts.inactiveUsers },
    { label: 'Pending Licenses', value: data.counts.pendingLicenses },
  ];

  const auditColumns: ColumnDef<AuditLogDTO>[] = [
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
      render: (a) => <span className="font-mono text-xs font-medium">{a.action}</span>,
    },
    { key: 'actor', header: 'Actor', render: (a) => a.actorEmail ?? 'System' },
    { key: 'target', header: 'Target', render: (a) => a.targetType },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="heading-editorial text-3xl text-[#111111]">{data.court.name}</h1>
            <StatusBadge status={data.court.status} />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Live Database
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            <span className="font-mono text-xs text-slate-500">{data.court.code}</span>
            {' · '}
            {data.court.location}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/court-admin/judges"
            className="rounded-full border border-black/15 bg-white px-4 py-2 text-sm font-medium text-[#111111] hover:bg-slate-50 transition-colors"
          >
            Manage Judges
          </Link>
          <Link
            to="/court-admin/licenses"
            className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#21201D] transition-colors"
          >
            Issue License Key
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-black/10 border-t-2 border-t-[var(--accent)] bg-white p-5"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {card.label}
            </p>
            <p className="heading-editorial mt-2 text-4xl tabular-nums text-[#111111]">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="heading-editorial text-lg text-[#111111]">
            Recent Court Administrative Activity
          </h2>
          <Link
            to="/court-admin/audit-logs"
            className="text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]"
          >
            View full audit log
          </Link>
        </div>
        {data.recentAuditLogs.length === 0 ? (
          <EmptyState
            title="No court audit events yet"
            description="License issuance, activations, and status updates for this court will appear here."
          />
        ) : (
          <DataTable columns={auditColumns} items={data.recentAuditLogs} getKey={(a) => a.id} />
        )}
      </section>
    </div>
  );
}
