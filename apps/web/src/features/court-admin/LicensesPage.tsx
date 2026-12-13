import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import type {
  CreateLicenseResponseDTO,
  LicenseDTO,
  LicenseRole,
  LicenseStatus,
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
import { fetchLicenses, revokeLicense } from './api';
import { IssueLicenseModal } from './IssueLicenseModal';

export function LicensesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState<LicenseRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<LicenseStatus | ''>('');
  const [search, setSearch] = useState('');
  const [issueOpen, setIssueOpen] = useState(false);
  const [createdSecret, setCreatedSecret] = useState<CreateLicenseResponseDTO | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<LicenseDTO | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['court-admin', 'licenses', page, roleFilter, statusFilter, search],
    queryFn: () =>
      fetchLicenses({
        role: roleFilter,
        status: statusFilter,
        search,
        page,
        pageSize: 15,
      }),
  });

  const revokeMutation = useMutation({
    mutationFn: revokeLicense,
    onSuccess: (revoked) => {
      void queryClient.invalidateQueries({ queryKey: ['court-admin'] });
      setRevokeTarget(null);
      setActionError(null);
      setBanner(`License for ${revoked.intendedEmail} has been revoked.`);
    },
    onError: (err) => {
      setRevokeTarget(null);
      setActionError(err instanceof Error ? err.message : 'Unable to revoke license.');
    },
  });

  const columns: ColumnDef<LicenseDTO>[] = [
    {
      key: 'intendedEmail',
      header: 'Recipient Email',
      render: (l) => <span className="font-medium text-slate-900">{l.intendedEmail}</span>,
    },
    {
      key: 'role',
      header: 'Role',
      render: (l) => (
        <span className="font-mono text-xs text-slate-700">
          {l.role === 'JUDGE' ? 'Judge' : 'Court Staff'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (l) => <StatusBadge status={l.status} />,
    },
    {
      key: 'expiresAt',
      header: 'Expires',
      render: (l) => (
        <span className="text-xs text-slate-500">{new Date(l.expiresAt).toLocaleString()}</span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Issued',
      render: (l) => (
        <span className="text-xs text-slate-500">{new Date(l.createdAt).toLocaleDateString()}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (l) =>
        l.status === 'pending' ? (
          <button
            type="button"
            onClick={() => setRevokeTarget(l)}
            className="text-xs font-medium text-red-600 hover:underline"
          >
            Revoke
          </button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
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
          <h1 className="heading-editorial text-3xl text-[#111111]">Licenses & Invitations</h1>
          <p className="mt-1 text-sm text-slate-600">
            Issue, track, and revoke one-time Judge and Court Staff license keys for your court.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIssueOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-[#21201D] transition-colors"
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Issue License Key
        </button>
      </div>

      {banner ? <SuccessBanner message={banner} /> : null}
      {actionError ? <ErrorBanner message={actionError} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <TextInput
          aria-label="Search licenses by email"
          placeholder="Search by recipient email..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />
        <SelectInput
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as LicenseRole | '');
            setPage(1);
          }}
          className="max-w-[170px]"
        >
          <option value="">All roles</option>
          <option value="JUDGE">Judge</option>
          <option value="COURT_STAFF">Court Staff</option>
        </SelectInput>
        <SelectInput
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as LicenseStatus | '');
            setPage(1);
          }}
          className="max-w-[170px]"
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
        </SelectInput>
      </div>

      {isLoading ? <LoadingSkeleton rows={6} /> : null}
      {isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load licenses'}
          onRetry={() => void refetch()}
        />
      ) : null}

      {!isLoading && !isError && data ? (
        data.data.length === 0 ? (
          <EmptyState
            title="No license keys match these filters"
            description="Issue a one-time license key to invite a Judge or Court Staff member."
            action={
              <button
                type="button"
                onClick={() => setIssueOpen(true)}
                className="rounded-full bg-black px-4 py-2 text-xs font-medium text-white hover:bg-[#21201D]"
              >
                Issue License Key
              </button>
            }
          />
        ) : (
          <div className="space-y-4">
            <DataTable columns={columns} items={data.data} getKey={(l) => l.id} />
            <Pagination meta={data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}

      <IssueLicenseModal
        open={issueOpen}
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
        open={Boolean(revokeTarget)}
        title="Revoke License Key?"
        description={`Revoking the license for ${revokeTarget?.intendedEmail ?? ''} immediately blocks future registration with this key.`}
        confirmLabel="Revoke License"
        isDestructive
        isSubmitting={revokeMutation.isPending}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) revokeMutation.mutate(revokeTarget.id);
        }}
      />
    </div>
  );
}
