import { useQuery } from '@tanstack/react-query';
import { CalendarClock, FileText, FolderKanban, Mic } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchJudgeDashboard } from './api';

export function JudgeDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['judge', 'dashboard'],
    queryFn: fetchJudgeDashboard,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <LoadingSkeleton rows={5} />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorBanner
        message={error instanceof Error ? error.message : 'Failed to load Judge dashboard.'}
        onRetry={() => void refetch()}
      />
    );
  }

  const statCards = [
    {
      label: 'Assigned Cases',
      value: data.counts.assignedCases,
      icon: <FolderKanban className="h-4 w-4 text-slate-500" aria-hidden="true" />,
    },
    {
      label: "Today's Hearings",
      value: data.counts.todayHearings,
      icon: <CalendarClock className="h-4 w-4 text-slate-500" aria-hidden="true" />,
    },
    {
      label: 'Draft Transcripts',
      value: data.counts.pendingTranscriptReviews,
      icon: <Mic className="h-4 w-4 text-slate-500" aria-hidden="true" />,
    },
    {
      label: 'Draft Summaries',
      value: data.counts.pendingSummaryReviews,
      icon: <FileText className="h-4 w-4 text-slate-500" aria-hidden="true" />,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">
            Judicial Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {data.court.name} ({data.court.code}) · {data.court.location}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/judge/cases"
            className="rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-medium text-[#111111] hover:bg-slate-50 transition-colors"
          >
            View Assigned Cases
          </Link>
          <Link
            to="/judge/hearings"
            className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] transition-colors"
          >
            Hearings & Transcripts
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-black/10 border-t-2 border-t-[var(--accent)] bg-white p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{card.label}</span>
              {card.icon}
            </div>
            <p className="mt-3 heading-editorial text-3xl text-[#111111]">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111111]">Today&apos;s Hearings</h2>
            <Link to="/judge/hearings" className="text-xs font-medium text-[var(--accent)] hover:underline">
              All hearings
            </Link>
          </div>
          {data.todayHearingsList.length === 0 ? (
            <EmptyState
              title="No hearings scheduled today"
              description="Scheduled hearings for today will appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.todayHearingsList.map((h) => (
                <li key={h.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/judge/hearings/${h.id}`}
                      className="text-sm font-medium text-[#111111] hover:underline truncate block"
                    >
                      {h.caseNumber} — {h.caseTitle}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {new Date(h.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {h.courtroom} · {h.purpose}
                    </p>
                  </div>
                  <StatusBadge status={h.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111111]">Recently Updated Assigned Cases</h2>
            <Link to="/judge/cases" className="text-xs font-medium text-[var(--accent)] hover:underline">
              All cases
            </Link>
          </div>
          {data.recentAssignedCases.length === 0 ? (
            <EmptyState
              title="No assigned cases"
              description="Cases assigned to you by Court Staff will appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentAssignedCases.map((c) => (
                <li key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/judge/cases/${c.id}`}
                      className="text-sm font-medium text-[#111111] hover:underline truncate block"
                    >
                      {c.caseNumber}
                    </Link>
                    <p className="text-xs text-slate-500 truncate">{c.title}</p>
                  </div>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
