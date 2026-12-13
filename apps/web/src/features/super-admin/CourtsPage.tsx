import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CourtDTO } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  SuccessBanner,
} from '../../components/FeedbackStates';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../../components/FormField';
import { ConfirmModal, Modal } from '../../components/Modals';
import { StatusBadge } from '../../components/StatusBadge';
import { ApiClientError } from '../../lib/api-client';
import { activateCourt, createCourt, deactivateCourt, fetchCourts, updateCourt } from './api';

export function CourtsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | ''>('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCourt, setEditingCourt] = useState<CourtDTO | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [modalError, setModalError] = useState<string | null>(null);

  const [deactivatingCourt, setDeactivatingCourt] = useState<CourtDTO | null>(null);
  const [activatingCourt, setActivatingCourt] = useState<CourtDTO | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['super-admin', 'courts', page, search, statusFilter],
    queryFn: () => fetchCourts({ page, pageSize: 10, search, status: statusFilter }),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingCourt) {
        return updateCourt(editingCourt.id, {
          name: name.trim(),
          code: code.trim(),
          location: location.trim(),
          description: description.trim() || null,
        });
      }
      return createCourt({
        name: name.trim(),
        code: code.trim(),
        location: location.trim(),
        description: description.trim() || undefined,
      });
    },
    onSuccess: () => {
      setActionError(null);
      setFormOpen(false);
      setSuccessMsg(editingCourt ? 'Court updated.' : 'Court created successfully.');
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
        setModalError('Failed to save court.');
      }
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (courtId: string) => deactivateCourt(courtId),
    onSuccess: () => {
      setActionError(null);
      setDeactivatingCourt(null);
      setSuccessMsg('Court deactivated and court user sessions revoked.');
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err) => {
      setSuccessMsg(null);
      setDeactivatingCourt(null);
      setActionError(err instanceof Error ? err.message : 'Failed to deactivate court.');
    },
  });

  const activateMutation = useMutation({
    mutationFn: (courtId: string) => activateCourt(courtId),
    onSuccess: () => {
      setActionError(null);
      setActivatingCourt(null);
      setSuccessMsg('Court reactivated.');
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err) => {
      setSuccessMsg(null);
      setActivatingCourt(null);
      setActionError(err instanceof Error ? err.message : 'Failed to activate court.');
    },
  });

  const openCreate = () => {
    setEditingCourt(null);
    setName('');
    setCode('');
    setLocation('');
    setDescription('');
    setFieldErrors({});
    setModalError(null);
    setFormOpen(true);
  };

  const openEdit = (court: CourtDTO) => {
    setEditingCourt(court);
    setName(court.name);
    setCode(court.code);
    setLocation(court.location);
    setDescription(court.description ?? '');
    setFieldErrors({});
    setModalError(null);
    setFormOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const errors: Record<string, string> = {};
    if (name.trim().length < 2) errors.name = 'Court name must be at least 2 characters.';
    if (code.trim().length < 2) errors.code = 'Court code is required.';
    if (location.trim().length < 2) errors.location = 'Location is required.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    saveMutation.mutate();
  };

  const columns: ColumnDef<CourtDTO>[] = [
    {
      key: 'name',
      header: 'Court',
      render: (c) => (
        <div>
          <div className="font-medium text-slate-900">{c.name}</div>
          {c.description ? <div className="text-xs text-slate-500">{c.description}</div> : null}
        </div>
      ),
    },
    { key: 'code', header: 'Code', render: (c) => <span className="font-mono text-xs">{c.code}</span> },
    { key: 'location', header: 'Location', render: (c) => c.location },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (c) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openEdit(c)}
            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Edit
          </button>
          {c.status === 'active' ? (
            <button
              type="button"
              onClick={() => setDeactivatingCourt(c)}
              className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              Deactivate
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActivatingCourt(c)}
              className="rounded-md border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
            >
              Activate
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-editorial text-3xl text-[#111111]">Court Organisations</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, update, activate, and deactivate court tenants.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-[#21201D] transition-colors"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Court
        </button>
      </div>

      {successMsg ? <SuccessBanner message={successMsg} /> : null}
      {actionError ? <ErrorBanner message={actionError} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <TextInput
          aria-label="Search courts"
          placeholder="Search by name, code, or location..."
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
            setStatusFilter(e.target.value as 'active' | 'inactive' | '');
            setPage(1);
          }}
          className="max-w-[160px]"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </SelectInput>
      </div>

      {isLoading ? <LoadingSkeleton rows={5} /> : null}

      {isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load courts'}
          onRetry={() => void refetch()}
        />
      ) : null}

      {!isLoading && !isError && data && data.data.length === 0 ? (
        <EmptyState
          title="No matching courts"
          description="Create a new court or adjust your search filters."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white hover:bg-[#21201D]"
            >
              Create Court
            </button>
          }
        />
      ) : null}

      {!isLoading && !isError && data && data.data.length > 0 ? (
        <>
          <DataTable columns={columns} items={data.data} getKey={(c) => c.id} />
          <Pagination meta={data.meta} onPageChange={setPage} />
        </>
      ) : null}

      <Modal
        open={formOpen}
        title={editingCourt ? 'Edit Court' : 'Create Court'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4" noValidate>
          {modalError ? <ErrorBanner message={modalError} /> : null}
          <FormField label="Court Name" htmlFor="court-name" error={fieldErrors.name}>
            <TextInput
              id="court-name"
              placeholder="e.g. Delhi District Court"
              value={name}
              hasError={Boolean(fieldErrors.name)}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>
          <FormField
            label="Court Code"
            htmlFor="court-code"
            error={fieldErrors.code}
            hint="Alphanumeric, hyphens, or underscores (e.g. DDC-01)"
          >
            <TextInput
              id="court-code"
              placeholder="DDC-01"
              value={code}
              hasError={Boolean(fieldErrors.code)}
              onChange={(e) => setCode(e.target.value)}
            />
          </FormField>
          <FormField label="Location" htmlFor="court-location" error={fieldErrors.location}>
            <TextInput
              id="court-location"
              placeholder="e.g. New Delhi"
              value={location}
              hasError={Boolean(fieldErrors.location)}
              onChange={(e) => setLocation(e.target.value)}
            />
          </FormField>
          <FormField label="Description (optional)" htmlFor="court-desc">
            <TextAreaInput
              id="court-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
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
              disabled={saveMutation.isPending}
              className="rounded-full bg-black px-5 py-2 text-sm font-medium text-white hover:bg-[#21201D] disabled:opacity-50"
            >
              {saveMutation.isPending ? 'Saving...' : 'Save Court'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deactivatingCourt)}
        title="Deactivate Court"
        description={`Deactivating "${deactivatingCourt?.name ?? ''}" immediately blocks login and API access for all users in this court while preserving historical records.`}
        confirmLabel="Deactivate Court"
        isDestructive
        isSubmitting={deactivateMutation.isPending}
        onCancel={() => setDeactivatingCourt(null)}
        onConfirm={() => {
          if (deactivatingCourt) deactivateMutation.mutate(deactivatingCourt.id);
        }}
      />

      <ConfirmModal
        open={Boolean(activatingCourt)}
        title="Activate Court"
        description={`Reactivating "${activatingCourt?.name ?? ''}" restores access for active users in this court and allows new Court Admin invitations.`}
        confirmLabel="Activate Court"
        isSubmitting={activateMutation.isPending}
        onCancel={() => setActivatingCourt(null)}
        onConfirm={() => {
          if (activatingCourt) activateMutation.mutate(activatingCourt.id);
        }}
      />
    </div>
  );
}
