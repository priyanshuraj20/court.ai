import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { DataTable, type ColumnDef } from '../../components/DataTable';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import type { AuditLogDTO, CourtDTO } from '@court-ai/shared-types';
import { fetchSuperAdminDashboard, fetchSystemDiagnostics } from './api';

export function SuperAdminDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['super-admin', 'dashboard'],
    queryFn: fetchSuperAdminDashboard,
  });

  const diagQuery = useQuery({
    queryKey: ['super-admin', 'diagnostics'],
    queryFn: fetchSystemDiagnostics,
    staleTime: 30_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Platform Overview</h1>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-slate-900">Platform Overview</h1>
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load platform dashboard'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const statCards = [
    { label: 'Total Courts', value: data.counts.totalCourts },
    { label: 'Active Courts', value: data.counts.activeCourts },
    { label: 'Active Court Admins', value: data.counts.activeCourtAdmins },
    { label: 'Pending Invitations', value: data.counts.pendingInvitations },
  ];

  const courtColumns: ColumnDef<CourtDTO>[] = [
    { key: 'name', header: 'Court Name', render: (c) => <span className="font-medium text-slate-900">{c.name}</span> },
    { key: 'code', header: 'Code', render: (c) => <span className="font-mono text-xs">{c.code}</span> },
    { key: 'location', header: 'Location', render: (c) => c.location },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
  ];

  const auditColumns: ColumnDef<AuditLogDTO>[] = [
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (a) => <span className="text-xs text-slate-500">{new Date(a.createdAt).toLocaleString()}</span>,
    },
    { key: 'action', header: 'Action', render: (a) => <span className="font-mono text-xs font-medium">{a.action}</span> },
    { key: 'actor', header: 'Actor', render: (a) => a.actorEmail ?? 'System' },
    { key: 'target', header: 'Target', render: (a) => `${a.targetType}` },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="heading-editorial text-3xl text-[#111111]">
              Platform Overview
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              Live Database
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Court organisations, Court Admin onboarding status, and platform activity.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/super-admin/courts"
            className="rounded-full border border-black/15 bg-white px-4 py-2 text-sm font-medium text-[#111111] hover:bg-slate-50 transition-colors"
          >
            Manage Courts
          </Link>
          <Link
            to="/super-admin/invitations"
            className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#21201D] transition-colors"
          >
            Invite Court Admin
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
          <h2 className="heading-editorial text-lg text-[#111111]">Recent Court Organisations</h2>
          <Link to="/super-admin/courts" className="text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]">
            View all
          </Link>
        </div>
        {data.recentCourts.length === 0 ? (
          <EmptyState
            title="No courts created yet"
            description="Create your first court organisation to begin onboarding Court Admins."
          />
        ) : (
          <DataTable columns={courtColumns} items={data.recentCourts} getKey={(c) => c.id} />
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="heading-editorial text-lg text-[#111111]">Recent Platform Activity</h2>
          <Link to="/super-admin/audit-logs" className="text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]">
            View full audit log
          </Link>
        </div>
        {data.recentAuditLogs.length === 0 ? (
          <EmptyState title="No audit events yet" description="Administrative actions will appear here." />
        ) : (
          <DataTable columns={auditColumns} items={data.recentAuditLogs} getKey={(a) => a.id} />
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="heading-editorial text-lg text-[#111111]">System Diagnostics</h2>
          <button
            type="button"
            onClick={() => void diagQuery.refetch()}
            className="text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]"
          >
            Refresh health
          </button>
        </div>
        {diagQuery.isLoading ? (
          <LoadingSkeleton rows={2} />
        ) : diagQuery.isError || !diagQuery.data ? (
          <ErrorBanner message="Unable to load infrastructure diagnostics." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-xl border border-black/10 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">PostgreSQL</p>
              <div className="mt-2 flex items-center justify-between">
                <StatusBadge status={diagQuery.data.postgres.status === 'ok' ? 'active' : 'inactive'} />
                <span className="text-xs tabular-nums text-slate-600">
                  {diagQuery.data.postgres.latencyMs !== null ? `${diagQuery.data.postgres.latencyMs} ms` : '—'}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-black/10 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Redis & Queues</p>
              <div className="mt-2 flex items-center justify-between">
                <StatusBadge status={diagQuery.data.redis.status === 'ok' ? 'active' : 'inactive'} />
                <span className="text-xs tabular-nums text-slate-600">
                  {diagQuery.data.queues
                    ? `${Object.values(diagQuery.data.queues).reduce((s, q) => s + q.failed, 0)} failed`
                    : '—'}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-black/10 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Storage ({diagQuery.data.storage.provider})
              </p>
              <div className="mt-2">
                <StatusBadge status={diagQuery.data.storage.status === 'ok' ? 'active' : 'inactive'} />
              </div>
            </div>
            <div className="rounded-xl border border-black/10 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">FastAPI AI</p>
              <div className="mt-2 flex items-center justify-between">
                <StatusBadge status={diagQuery.data.aiService.status === 'ok' ? 'active' : 'inactive'} />
                <span className="text-xs tabular-nums text-slate-600">
                  {diagQuery.data.aiService.latencyMs !== null ? `${diagQuery.data.aiService.latencyMs} ms` : '—'}
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-black/10 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Email SMTP</p>
              <div className="mt-2">
                <StatusBadge status={diagQuery.data.email.enabled ? 'active' : 'inactive'} />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
