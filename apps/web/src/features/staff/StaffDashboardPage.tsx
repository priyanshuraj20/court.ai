import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { CaseDTO, DocumentDTO, HearingDTO } from '@court-ai/shared-types';
import { DataTable, type ColumnDef } from '../../components/DataTable';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchStaffDashboard } from './api';
import { useDocumentSocket } from './useDocumentSocket';

export function StaffDashboardPage() {
  useDocumentSocket();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['staff', 'dashboard'],
    queryFn: fetchStaffDashboard,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="heading-editorial text-3xl text-[#111111]">Court Staff Desk</h1>
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-6">
        <h1 className="heading-editorial text-3xl text-[#111111]">Court Staff Desk</h1>
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load staff dashboard'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const statCards = [
    { label: 'Total Cases', value: data.counts.totalCases },
    { label: 'Active Cases', value: data.counts.activeCases },
    { label: 'Pending Scrutiny', value: data.counts.pendingScrutinyCases },
    { label: "Today's Hearings", value: data.counts.todayHearings },
    { label: 'Upcoming Hearings', value: data.counts.upcomingHearings },
    { label: 'Pending / Failed Docs', value: data.counts.pendingOrFailedDocuments },
  ];

  const hearingColumns: ColumnDef<HearingDTO>[] = [
    {
      key: 'time',
      header: 'Scheduled At',
      render: (h) => (
        <span className="text-xs text-slate-600">{new Date(h.scheduledAt).toLocaleString()}</span>
      ),
    },
    {
      key: 'caseNumber',
      header: 'Case',
      render: (h) => (
        <Link
          to={`/court-staff/cases/${h.caseId}`}
          className="font-mono text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]"
        >
          {h.caseNumber}
        </Link>
      ),
    },
    { key: 'judgeName', header: 'Judge', render: (h) => h.judgeName },
    { key: 'courtroom', header: 'Courtroom', render: (h) => h.courtroom },
    { key: 'status', header: 'Status', render: (h) => <StatusBadge status={h.status} /> },
  ];

  const caseColumns: ColumnDef<CaseDTO>[] = [
    {
      key: 'caseNumber',
      header: 'Case Number',
      render: (c) => (
        <Link
          to={`/court-staff/cases/${c.id}`}
          className="font-mono text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]"
        >
          {c.caseNumber}
        </Link>
      ),
    },
    { key: 'title', header: 'Title', render: (c) => <span className="font-medium">{c.title}</span> },
    { key: 'caseType', header: 'Type', render: (c) => <span className="text-xs">{c.caseType}</span> },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
  ];

  const docColumns: ColumnDef<DocumentDTO>[] = [
    {
      key: 'title',
      header: 'Document',
      render: (d) =>
        d.caseId ? (
          <Link
            to={`/court-staff/cases/${d.caseId}`}
            className="font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]"
          >
            {d.title}
          </Link>
        ) : (
          d.title
        ),
    },
    { key: 'type', header: 'Type', render: (d) => <span className="text-xs capitalize">{d.documentType}</span> },
    { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
    {
      key: 'error',
      header: 'Note',
      render: (d) => (
        <span className="text-xs text-slate-500">{d.errorMessageSafe ?? 'In processing queue'}</span>
      ),
    },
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
            to="/court-staff/hearings"
            className="rounded-full border border-black/15 bg-white px-4 py-2 text-sm font-medium text-[#111111] hover:bg-slate-50 transition-colors"
          >
            Hearings Schedule
          </Link>
          <Link
            to="/court-staff/cases"
            className="rounded-full bg-black px-4 py-2 text-sm font-medium text-white hover:bg-[#21201D] transition-colors"
          >
            Manage Cases
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-black/10 border-t-2 border-t-[var(--accent)] bg-white p-5"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {card.label}
            </p>
            <p className="heading-editorial mt-2 text-3xl tabular-nums text-[#111111]">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="heading-editorial text-lg text-[#111111]">Today&apos;s Hearings</h2>
          <Link
            to="/court-staff/hearings"
            className="text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]"
          >
            View all hearings
          </Link>
        </div>
        {data.todayHearingsList.length === 0 ? (
          <EmptyState
            title="No hearings scheduled for today"
            description="Scheduled hearings for today will appear here."
          />
        ) : (
          <DataTable columns={hearingColumns} items={data.todayHearingsList} getKey={(h) => h.id} />
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="heading-editorial text-lg text-[#111111]">Recently Updated Cases</h2>
            <Link
              to="/court-staff/cases"
              className="text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]"
            >
              View all cases
            </Link>
          </div>
          {data.recentCases.length === 0 ? (
            <EmptyState
              title="No cases registered yet"
              description="Register your first case from the Cases workspace."
            />
          ) : (
            <DataTable columns={caseColumns} items={data.recentCases} getKey={(c) => c.id} />
          )}
        </section>

        <section className="space-y-3">
          <h2 className="heading-editorial text-lg text-[#111111]">
            Pending Operational Document Tasks
          </h2>
          {data.pendingDocuments.length === 0 ? (
            <EmptyState
              title="No pending or failed documents"
              description="All uploaded case documents are ready."
            />
          ) : (
            <DataTable columns={docColumns} items={data.pendingDocuments} getKey={(d) => d.id} />
          )}
        </section>
      </div>
    </div>
  );
}
