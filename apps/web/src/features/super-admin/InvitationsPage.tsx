import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MailPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CourtInvitationDTO, CreateInvitationResponseDTO } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  SuccessBanner,
} from '../../components/FeedbackStates';
import { FormField, SelectInput, TextInput } from '../../components/FormField';
import { ConfirmModal, Modal, OneTimeSecretModal } from '../../components/Modals';
import { StatusBadge } from '../../components/StatusBadge';
import { ApiClientError } from '../../lib/api-client';
import { createInvitation, fetchCourts, fetchInvitations, revokeInvitation } from './api';

export function InvitationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [courtId, setCourtId] = useState('');
  const [email, setEmail] = useState('');
  const [expiresInHours, setExpiresInHours] = useState('48');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [createdSecret, setCreatedSecret] = useState<CreateInvitationResponseDTO | null>(null);
  const [revokingInvite, setRevokingInvite] = useState<CourtInvitationDTO | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['super-admin', 'invitations', page],
    queryFn: () => fetchInvitations({ page, pageSize: 10 }),
  });

  const activeCourtsQuery = useQuery({
    queryKey: ['super-admin', 'active-courts-dropdown'],
    queryFn: () => fetchCourts({ page: 1, pageSize: 100, status: 'active' }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createInvitation({
        courtId,
        email: email.trim(),
        expiresInHours: Number(expiresInHours) || 48,
      }),
    onSuccess: (res) => {
      setActionError(null);
      setFormOpen(false);
      setEmail('');
      setCreatedSecret(res);
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err) => {
      if (err instanceof ApiClientError) {
        const mapped: Record<string, string> = {};
        for (const d of err.details ?? []) {
          if (d.field) mapped[d.field] = d.message;
        }
        setFieldErrors(mapped);
        setModalError(err.message);
      } else {
        setModalError('Failed to create invitation.');
      }
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => revokeInvitation(id),
    onSuccess: () => {
      setActionError(null);
      setRevokingInvite(null);
      setSuccessMsg('Invitation revoked.');
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err) => {
      setSuccessMsg(null);
      setRevokingInvite(null);
      setActionError(err instanceof Error ? err.message : 'Failed to revoke invitation.');
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const errors: Record<string, string> = {};
    if (!courtId) errors.courtId = 'Please select an active court.';
    if (!email.trim()) errors.email = 'Please enter the Court Admin email.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    createMutation.mutate();
  };

  const columns: ColumnDef<CourtInvitationDTO>[] = [
    { key: 'email', header: 'Invited Email', render: (i) => <span className="font-medium text-slate-900">{i.email}</span> },
    { key: 'court', header: 'Court', render: (i) => i.courtName },
    { key: 'status', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'expiresAt',
      header: 'Expires',
      render: (i) => <span className="text-xs text-slate-500">{new Date(i.expiresAt).toLocaleString()}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (i) =>
        i.status === 'pending' ? (
          <button
            type="button"
            onClick={() => setRevokingInvite(i)}
            className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
          >
            Revoke
          </button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-editorial text-3xl text-[#111111]">
            Court Admin Invitations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Issue single-use, expiring invitations bound to a court and email address.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFieldErrors({});
            setModalError(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-[#21201D] transition-colors"
        >
          <MailPlus className="h-4 w-4" aria-hidden="true" />
          Invite Court Admin
        </button>
      </div>

      {successMsg ? <SuccessBanner message={successMsg} /> : null}
      {actionError ? <ErrorBanner message={actionError} /> : null}
      {isLoading ? <LoadingSkeleton rows={4} /> : null}
      {isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load invitations'}
          onRetry={() => void refetch()}
        />
      ) : null}

      {!isLoading && !isError && data && data.data.length === 0 ? (
        <EmptyState
          title="No invitations sent yet"
          description="Select an active court and invite its local Court Admin."
        />
      ) : null}

      {!isLoading && !isError && data && data.data.length > 0 ? (
        <>
          <DataTable columns={columns} items={data.data} getKey={(i) => i.id} />
          <Pagination meta={data.meta} onPageChange={setPage} />
        </>
      ) : null}

      <Modal open={formOpen} title="Invite Court Admin" onClose={() => setFormOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {modalError ? <ErrorBanner message={modalError} /> : null}
          <FormField
            label="Court Organisation"
            htmlFor="invite-court"
            error={fieldErrors.courtId}
            hint={
              (activeCourtsQuery.data?.data ?? []).length === 0
                ? 'No active courts found. Create or activate a court on the Courts page first.'
                : 'Invitation link and one-time token will appear in a popup modal after generation.'
            }
          >
            <SelectInput
              id="invite-court"
              value={courtId}
              hasError={Boolean(fieldErrors.courtId)}
              onChange={(e) => setCourtId(e.target.value)}
            >
              <option value="">Select an active court...</option>
              {(activeCourtsQuery.data?.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Court Admin Email" htmlFor="invite-admin-email" error={fieldErrors.email}>
            <TextInput
              id="invite-admin-email"
              type="email"
              placeholder="admin@court.gov.example"
              value={email}
              hasError={Boolean(fieldErrors.email)}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>

          <FormField label="Expires In (Hours)" htmlFor="invite-expiry" hint="1 to 168 hours">
            <TextInput
              id="invite-expiry"
              type="number"
              min={1}
              max={168}
              value={expiresInHours}
              onChange={(e) => setExpiresInHours(e.target.value)}
            />
          </FormField>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-full border border-black/15 px-5 py-2 text-sm font-medium text-[#111111] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white hover:bg-[#21201D] disabled:opacity-50"
            >
              {createMutation.isPending ? 'Generating...' : 'Generate Invitation'}
            </button>
          </div>
        </form>
      </Modal>

      <OneTimeSecretModal
        open={Boolean(createdSecret)}
        title="One-Time Court Admin Invitation"
        warning="Copy this invitation link or token now. For security, the raw token is hashed in PostgreSQL and will never be shown again."
        token={createdSecret?.oneTimeToken ?? ''}
        shareUrl={createdSecret?.inviteUrl ?? ''}
        emailDelivery={createdSecret?.emailDelivery}
        recipientEmail={createdSecret?.invitation.email}
        onClose={() => setCreatedSecret(null)}
      />

      <ConfirmModal
        open={Boolean(revokingInvite)}
        title="Revoke Invitation"
        description={`Revoke the pending invitation for ${revokingInvite?.email ?? ''}?`}
        confirmLabel="Revoke"
        isDestructive
        isSubmitting={revokeMutation.isPending}
        onCancel={() => setRevokingInvite(null)}
        onConfirm={() => {
          if (revokingInvite) revokeMutation.mutate(revokingInvite.id);
        }}
      />
    </div>
  );
}
