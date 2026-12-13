import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { HearingDTO, HearingStatus } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { SelectInput } from '../../components/FormField';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchJudgeHearings } from './api';

export function JudgeHearingsPage() {
  const [page, setPage] = useState(1);
  const [scope, setScope] = useState<'all' | 'today' | 'upcoming' | 'past'>('all');
  const [status, setStatus] = useState<HearingStatus | ''>('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['judge', 'hearings', page, scope, status],
    queryFn: () => fetchJudgeHearings({ page, pageSize: 10, scope, status }),
  });

  const columns: ColumnDef<HearingDTO>[] = [
    {
      key: 'scheduledAt',
      header: 'Scheduled Time',
      render: (row) => (
        <span className="text-xs font-medium text-[#111111]">
          {new Date(row.scheduledAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'case',
      header: 'Case',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-medium text-[#111111]">{row.caseNumber}</p>
          <p className="text-xs text-slate-500 truncate max-w-xs">{row.caseTitle}</p>
        </div>
      ),
    },
    {
      key: 'courtroom',
      header: 'Courtroom / Purpose',
      render: (row) => (
        <div>
          <p className="text-xs font-medium text-slate-800">{row.courtroom}</p>
          <p className="text-xs text-slate-500 truncate max-w-xs">{row.purpose}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'workspace',
      header: 'Audio & Transcript',
      render: (row) => (
        <Link
          to={`/judge/hearings/${row.id}`}
          className="text-xs font-medium text-[var(--accent)] hover:underline"
        >
          Open Workspace →
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">
          Hearings &amp; Audio Transcripts
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload hearing audio, review Groq Whisper transcripts, and approve judicial summaries.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-md">
        <SelectInput
          value={scope}
          onChange={(e) => {
            setPage(1);
            setScope(e.target.value as 'all' | 'today' | 'upcoming' | 'past');
          }}
        >
          <option value="all">All dates</option>
          <option value="today">Today</option>
          <option value="upcoming">Upcoming</option>
          <option value="past">Past</option>
        </SelectInput>
        <SelectInput
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value as HearingStatus | '');
          }}
        >
          <option value="">All statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="completed">Completed</option>
          <option value="adjourned">Adjourned</option>
          <option value="rescheduled">Rescheduled</option>
          <option value="cancelled">Cancelled</option>
        </SelectInput>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load hearings.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title="No hearings found"
          description="Hearings assigned to you will appear here."
        />
      ) : (
        <div className="space-y-4">
          <DataTable columns={columns} items={data.data} getKey={(r) => r.id} />
          <Pagination meta={data.meta} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
