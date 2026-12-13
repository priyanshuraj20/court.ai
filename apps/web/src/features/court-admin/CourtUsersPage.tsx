import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import type {
  CourtUserDTO,
  CreateLicenseResponseDTO,
  EntityStatus,
  LicenseRole,
} from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  SuccessBanner,
} from '../../components/FeedbackStates';
import { SelectInput, TextInput } from '../../components/FormField';
import { ConfirmModal, OneTimeSecretModal } from '../../components/Modals';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchCourtUsers, updateCourtUserStatus } from './api';
import { IssueLicenseModal } from './IssueLicenseModal';

interface CourtUsersPageProps {
  role: LicenseRole;
}

export function CourtUsersPage({ role }: CourtUsersPageProps) {
  const queryClient = useQueryClient();
  const isJudge = role === 'JUDGE';
  const title = isJudge ? 'Judges' : 'Court Staff';
  const subtitle = isJudge
    ? 'Manage registered Judges and issue one-time Judge license keys for your court.'
    : 'Manage registered Court Staff and issue one-time Staff license keys for your court.';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EntityStatus | ''>('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [createdSecret, setCreatedSecret] = useState<CreateLicenseResponseDTO | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<CourtUserDTO | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['court-admin', 'users', role, page, search, statusFilter],
    queryFn: () =>
      fetchCourtUsers({
        role,
        status: statusFilter,
        search,
        page,
        pageSize: 15,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: EntityStatus }) =>
      updateCourtUserStatus(userId, status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['court-admin'] });
      setConfirmTarget(null);
      setActionError(null);
      setBanner(
        `${updated.name} is now ${updated.status === 'active' ? 'active' : 'inactive'}.`,
      );
    },
    onError: (err) => {
      setConfirmTarget(null);
      setActionError(err instanceof Error ? err.message : 'Unable to update user status.');
    },
  });

  const columns: ColumnDef<CourtUserDTO>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (u) => <span className="font-medium text-slate-900">{u.name}</span>,
    },
    { key: 'email', header: 'Email', render: (u) => u.email },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <StatusBadge status={u.status} />,
    },
    {
      key: 'joined',
      header: 'Registered',
      render: (u) => (
        <span className="text-xs text-slate-500">{new Date(u.createdAt).toLocaleDateString()}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (u) => (
        <button
          type="button"
          onClick={() => setConfirmTarget(u)}
          className={`text-xs font-medium hover:underline ${
            u.status === 'active' ? 'text-red-600' : 'text-emerald-700'
          }`}
        >
          {u.status === 'active' ? 'Deactivate' : 'Activate'}
        </button>
      ),
    },
  ];

  const registrationUrl = createdSecret
    ? `${window.location.origin}${createdSecret.registerUrl}`
    : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-editorial text-3xl text-[#111111]">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setIssueOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-[#21201D] transition-colors"
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Issue {isJudge ? 'Judge' : 'Staff'} Key
        </button>
      </div>

      {banner ? <SuccessBanner message={banner} /> : null}
      {actionError ? <ErrorBanner message={actionError} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <TextInput
          aria-label={`Search ${title.toLowerCase()}`}
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />
        <SelectInput
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as EntityStatus | '');
            setPage(1);
          }}
          className="max-w-[180px]"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </SelectInput>
      </div>

      {isLoading ? <LoadingSkeleton rows={6} /> : null}
      {isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : `Failed to load ${title.toLowerCase()}`}
          onRetry={() => void refetch()}
        />
      ) : null}

      {!isLoading && !isError && data ? (
        data.data.length === 0 ? (
          <EmptyState
            title={`No ${title.toLowerCase()} found`}
            description={`Issue a one-time ${isJudge ? 'Judge' : 'Court Staff'} license key to onboard a user to your court.`}
            action={
              <button
                type="button"
                onClick={() => setIssueOpen(true)}
                className="rounded-full bg-black px-4 py-2 text-xs font-medium text-white hover:bg-[#21201D]"
              >
                Issue {isJudge ? 'Judge' : 'Staff'} Key
              </button>
            }
          />
        ) : (
          <div className="space-y-4">
            <DataTable columns={columns} items={data.data} getKey={(u) => u.id} />
            <Pagination meta={data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}

      <IssueLicenseModal
        open={issueOpen}
        defaultRole={role}
        lockRole
        onClose={() => setIssueOpen(false)}
        onCreated={(created) => {
          setIssueOpen(false);
          setCreatedSecret(created);
        }}
      />

      <OneTimeSecretModal
        open={Boolean(createdSecret)}
        title="One-Time License Key Issued"
        warning="Copy this 16-character license key now. Only its SHA-256 hash is stored, so it cannot be displayed again."
        token={createdSecret?.oneTimeKey ?? ''}
        shareUrl={registrationUrl}
        linkLabel="Registration Link"
        tokenLabel="One-Time License Key"
        emailDelivery={createdSecret?.emailDelivery}
        recipientEmail={createdSecret?.license.intendedEmail}
        onClose={() => setCreatedSecret(null)}
      />

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.status === 'active'
            ? `Deactivate ${confirmTarget.name}?`
            : `Activate ${confirmTarget?.name ?? 'user'}?`
        }
        description={
          confirmTarget?.status === 'active'
            ? 'Deactivating this user immediately revokes their active refresh sessions and blocks login until reactivated.'
            : 'Activating this user restores their ability to sign in to this court.'
        }
        confirmLabel={confirmTarget?.status === 'active' ? 'Deactivate' : 'Activate'}
        isDestructive={confirmTarget?.status === 'active'}
        isSubmitting={statusMutation.isPending}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (!confirmTarget) return;
          statusMutation.mutate({
            userId: confirmTarget.id,
            status: confirmTarget.status === 'active' ? 'inactive' : 'active',
          });
        }}
      />
    </div>
  );
}
