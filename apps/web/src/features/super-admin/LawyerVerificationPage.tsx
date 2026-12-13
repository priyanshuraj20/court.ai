import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { LawyerProfileDTO, LawyerVerificationStatus } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  SuccessBanner,
} from '../../components/FeedbackStates';
import { SelectInput, TextInput } from '../../components/FormField';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchLawyers, verifyLawyer } from './api';

export function LawyerVerificationPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<LawyerVerificationStatus | ''>('');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['super-admin', 'lawyers', page, statusFilter, search],
    queryFn: () => fetchLawyers({ page, pageSize: 10, status: statusFilter, search }),
  });

  const verifyMut = useMutation({
    mutationFn: (params: { id: string; verificationStatus: 'approved' | 'rejected'; rejectionReason?: string }) =>
      verifyLawyer(params.id, {
        verificationStatus: params.verificationStatus,
        rejectionReason: params.rejectionReason,
      }),
    onSuccess: (updated) => {
      setErrMsg(null);
      setMsg(`Lawyer ${updated.name} (${updated.enrolmentNumber}) ${updated.verificationStatus}.`);
      void queryClient.invalidateQueries({ queryKey: ['super-admin', 'lawyers'] });
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : 'Verification failed.'),
  });

  const columns: ColumnDef<LawyerProfileDTO>[] = [
    {
      key: 'name',
      header: 'Lawyer',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.name}</p>
          <p className="text-xs text-slate-500">{r.email}</p>
        </div>
      ),
    },
    {
      key: 'enrolmentNumber',
      header: 'Bar Enrolment',
      render: (r) => <span className="font-mono text-xs">{r.enrolmentNumber}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.verificationStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2">
          {r.verificationStatus !== 'approved' ? (
            <button
              type="button"
              disabled={verifyMut.isPending}
              onClick={() => verifyMut.mutate({ id: r.id, verificationStatus: 'approved' })}
              className="rounded-full bg-[#111111] px-3 py-1 text-xs font-medium text-white hover:bg-[#2A221B]"
            >
              Approve
            </button>
          ) : null}
          {r.verificationStatus !== 'rejected' ? (
            <button
              type="button"
              disabled={verifyMut.isPending}
              onClick={() =>
                verifyMut.mutate({
                  id: r.id,
                  verificationStatus: 'rejected',
                  rejectionReason: 'Enrolment details could not be verified.',
                })
              }
              className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              Reject
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">
          Lawyer Verification
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Review Bar Council enrolment numbers and approve or reject platform-wide Lawyer accounts.
        </p>
      </div>

      {msg ? <SuccessBanner message={msg} /> : null}
      {errMsg ? <ErrorBanner message={errMsg} /> : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-lg">
        <TextInput
          placeholder="Search name, email, or enrolment..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
        <SelectInput
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value as LawyerVerificationStatus | '');
          }}
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </SelectInput>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load lawyers.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title="No lawyer registrations"
          description="Lawyers who register via /register/lawyer will appear here for verification."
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
