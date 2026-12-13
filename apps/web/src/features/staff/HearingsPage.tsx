import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { HearingDTO, HearingStatus } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  SuccessBanner,
} from '../../components/FeedbackStates';
import { SelectInput } from '../../components/FormField';
import { ConfirmModal } from '../../components/Modals';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchHearings, updateHearing } from './api';
import { ScheduleHearingModal } from './ScheduleHearingModal';

type HearingBucket = 'all' | 'today' | 'upcoming' | 'past';

export function HearingsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [bucket, setBucket] = useState<HearingBucket>('all');
  const [statusFilter, setStatusFilter] = useState<HearingStatus | ''>('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<HearingDTO | null>(null);
  const [cancelTarget, setCancelTarget] = useState<HearingDTO | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['staff', 'hearings', page, bucket, statusFilter],
    queryFn: () =>
      fetchHearings({
        page,
        pageSize: 15,
        bucket,
        status: statusFilter,
      }),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => updateHearing(id, { status: 'cancelled' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      setCancelTarget(null);
      setActionError(null);
      setBanner('Hearing cancelled and recorded on the case timeline.');
    },
    onError: (err) => {
      setCancelTarget(null);
      setActionError(err instanceof Error ? err.message : 'Unable to cancel hearing.');
    },
  });

  const columns: ColumnDef<HearingDTO>[] = [
    {
      key: 'scheduledAt',
      header: 'Scheduled At',
      render: (h) => (
        <span className="text-xs text-slate-700">{new Date(h.scheduledAt).toLocaleString()}</span>
      ),
    },
    {
      key: 'case',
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
    { key: 'purpose', header: 'Purpose', render: (h) => h.purpose },
    { key: 'status', header: 'Status', render: (h) => <StatusBadge status={h.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (h) =>
        h.status === 'scheduled' ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRescheduleTarget(h)}
              className="text-xs font-medium text-[#111111] hover:underline"
            >
              Reschedule
            </button>
            <button
              type="button"
              onClick={() => setCancelTarget(h)}
              className="text-xs font-medium text-red-600 hover:underline"
            >
              Cancel
            </button>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
  ];

  const buckets: Array<{ key: HearingBucket; label: string }> = [
    { key: 'all', label: 'All' },
    { key: 'today', label: 'Today' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'past', label: 'Previous' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-editorial text-3xl text-[#111111]">Hearings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Schedule, reschedule, and track hearings across your court.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScheduleOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-[#21201D] transition-colors"
        >
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          Schedule Hearing
        </button>
      </div>

      {banner ? <SuccessBanner message={banner} /> : null}
      {actionError ? <ErrorBanner message={actionError} /> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-black/10 bg-white p-1">
          {buckets.map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => {
                setBucket(b.key);
                setPage(1);
              }}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                bucket === b.key ? 'bg-black text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        <SelectInput
          aria-label="Filter by hearing status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as HearingStatus | '');
            setPage(1);
          }}
          className="max-w-[180px]"
        >
          <option value="">All statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="completed">Completed</option>
          <option value="adjourned">Adjourned</option>
          <option value="rescheduled">Rescheduled</option>
          <option value="cancelled">Cancelled</option>
        </SelectInput>
      </div>

      {isLoading ? <LoadingSkeleton rows={6} /> : null}
      {isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load hearings'}
          onRetry={() => void refetch()}
        />
      ) : null}

      {!isLoading && !isError && data ? (
        data.data.length === 0 ? (
          <EmptyState
            title="No hearings found"
            description="Schedule a hearing for an active case and available Judge."
            action={
              <button
                type="button"
                onClick={() => setScheduleOpen(true)}
                className="rounded-full bg-black px-4 py-2 text-xs font-medium text-white hover:bg-[#21201D]"
              >
                Schedule Hearing
              </button>
            }
          />
        ) : (
          <div className="space-y-4">
            <DataTable columns={columns} items={data.data} getKey={(h) => h.id} />
            <Pagination meta={data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}

      <ScheduleHearingModal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onSaved={(saved) => {
          setScheduleOpen(false);
          setBanner(`Scheduled hearing for ${saved.caseNumber}.`);
        }}
      />

      <ScheduleHearingModal
        open={Boolean(rescheduleTarget)}
        rescheduleFrom={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onSaved={(saved) => {
          setRescheduleTarget(null);
          setBanner(`Rescheduled hearing for ${saved.caseNumber}.`);
        }}
      />

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Hearing?"
        description={`Cancelling this hearing frees the Judge's time slot and records a cancellation event on case ${cancelTarget?.caseNumber ?? ''}.`}
        confirmLabel="Cancel Hearing"
        isDestructive
        isSubmitting={cancelMutation.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) cancelMutation.mutate(cancelTarget.id);
        }}
      />
    </div>
  );
}
