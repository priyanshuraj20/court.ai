import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarPlus, Download, RefreshCw, Upload } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  CaseStatus,
  DocumentDTO,
  DocumentType,
  DocumentVisibility,
  HearingDTO,
} from '@court-ai/shared-types';
import { DataTable, type ColumnDef } from '../../components/DataTable';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  SuccessBanner,
} from '../../components/FeedbackStates';
import { FormField, SelectInput, TextInput } from '../../components/FormField';
import { ConfirmModal } from '../../components/Modals';
import { StatusBadge } from '../../components/StatusBadge';
import { CaseAccessPanel } from './CaseAccessPanel';
import {
  assignCaseJudge,
  downloadDocument,
  fetchCaseDetail,
  fetchCourtJudges,
  retryDocumentIngestion,
  updateCaseStatus,
  updateHearing,
  uploadCaseDocument,
} from './api';
import { ScheduleHearingModal } from './ScheduleHearingModal';
import { useDocumentSocket } from './useDocumentSocket';

const NEXT_STATUSES: Record<CaseStatus, readonly CaseStatus[]> = {
  filed: ['scrutiny', 'listed', 'adjourned'],
  scrutiny: ['listed', 'adjourned', 'disposed'],
  listed: ['heard', 'adjourned', 'disposed'],
  heard: ['order_reserved', 'listed', 'adjourned', 'disposed'],
  order_reserved: ['disposed', 'listed', 'adjourned'],
  adjourned: ['listed', 'heard', 'scrutiny', 'disposed'],
  disposed: [],
};

export function CaseDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  useDocumentSocket(id);

  const [banner, setBanner] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<CaseStatus | ''>('');
  const [statusNotes, setStatusNotes] = useState('');
  const [selectedJudgeId, setSelectedJudgeId] = useState<string>('');

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<HearingDTO | null>(null);
  const [cancelTarget, setCancelTarget] = useState<HearingDTO | null>(null);

  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState<DocumentType>('pleading');
  const [docVisibility, setDocVisibility] = useState<DocumentVisibility>('private');
  const [docFile, setDocFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['staff', 'case', id],
    queryFn: () => fetchCaseDetail(id),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const docs = query.state.data?.documents ?? [];
      const hasInFlight = docs.some((d) => d.status === 'queued' || d.status === 'processing');
      return hasInFlight ? 3000 : false;
    },
  });

  const judgesQuery = useQuery({
    queryKey: ['staff', 'judges'],
    queryFn: fetchCourtJudges,
  });

  const statusMutation = useMutation({
    mutationFn: () =>
      updateCaseStatus(id, {
        status: nextStatus as CaseStatus,
        notes: statusNotes.trim() || undefined,
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      setNextStatus('');
      setStatusNotes('');
      setActionError(null);
      setBanner(`Case status updated to "${updated.status.replace(/_/g, ' ')}".`);
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Unable to update status.');
    },
  });

  const judgeMutation = useMutation({
    mutationFn: (judgeId: string | null) => assignCaseJudge(id, judgeId),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      setSelectedJudgeId('');
      setActionError(null);
      setBanner(
        updated.assignedJudgeName
          ? `Assigned Judge ${updated.assignedJudgeName} to case.`
          : 'Cleared Judge assignment for case.',
      );
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Unable to assign Judge.');
    },
  });

  const uploadMutation = useMutation({
    mutationFn: () =>
      uploadCaseDocument({
        caseId: id,
        title: docTitle.trim(),
        documentType: docType,
        visibility: docVisibility,
        file: docFile!,
      }),
    onSuccess: (doc) => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      setDocTitle('');
      setDocFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setActionError(null);
      setBanner(`Uploaded "${doc.title}" (${doc.status}).`);
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Upload failed.');
    },
  });

  const retryMutation = useMutation({
    mutationFn: retryDocumentIngestion,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      setActionError(null);
      setBanner('Document re-queued for processing.');
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Unable to retry document.');
    },
  });

  const cancelHearingMutation = useMutation({
    mutationFn: (hearingId: string) => updateHearing(hearingId, { status: 'cancelled' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['staff'] });
      setCancelTarget(null);
      setBanner('Hearing cancelled.');
    },
    onError: (err) => {
      setCancelTarget(null);
      setActionError(err instanceof Error ? err.message : 'Unable to cancel hearing.');
    },
  });

  const handleUploadSubmit = (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    if (!docTitle.trim() || docTitle.trim().length < 2) {
      setActionError('Please enter a document title.');
      return;
    }
    if (!docFile) {
      setActionError('Please select a PDF file to upload.');
      return;
    }
    uploadMutation.mutate();
  };

  if (isLoading) {
    return <LoadingSkeleton rows={6} />;
  }

  if (isError || !data) {
    return (
      <ErrorBanner
        message={error instanceof Error ? error.message : 'Failed to load case details'}
        onRetry={() => void refetch()}
      />
    );
  }

  const allowedNext = NEXT_STATUSES[data.status];
  const currentJudgeSelectValue =
    selectedJudgeId !== '' ? selectedJudgeId : (data.assignedJudgeId ?? '');

  const hearingColumns: ColumnDef<HearingDTO>[] = [
    {
      key: 'scheduledAt',
      header: 'Scheduled At',
      render: (h) => <span className="text-xs">{new Date(h.scheduledAt).toLocaleString()}</span>,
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

  const docColumns: ColumnDef<DocumentDTO>[] = [
    {
      key: 'title',
      header: 'Title',
      render: (d) => <span className="font-medium text-slate-900">{d.title}</span>,
    },
    {
      key: 'documentType',
      header: 'Type',
      render: (d) => <span className="text-xs capitalize">{d.documentType}</span>,
    },
    {
      key: 'size',
      header: 'Size',
      render: (d) => (
        <span className="text-xs text-slate-500">{Math.max(1, Math.round(d.sizeBytes / 1024))} KB</span>
      ),
    },
    { key: 'visibility', header: 'Visibility', render: (d) => <StatusBadge status={d.visibility} /> },
    { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (d) => (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              void downloadDocument(d.id, d.title).catch((err: unknown) =>
                setActionError(err instanceof Error ? err.message : 'Download failed.'),
              )
            }
            className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] hover:underline"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download
          </button>
          {d.status === 'failed' ? (
            <button
              type="button"
              onClick={() => retryMutation.mutate(d.id)}
              disabled={retryMutation.isPending}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <Link
          to="/court-staff/cases"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Cases
        </Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-sm font-semibold text-slate-700">
                {data.caseNumber}
              </span>
              <StatusBadge status={data.status} />
              <StatusBadge status={data.visibility} />
            </div>
            <h1 className="heading-editorial mt-1 text-3xl text-[#111111]">{data.title}</h1>
            <p className="mt-1 text-sm text-slate-600">
              {data.caseType} · Filed {data.filingDate} · {data.parties.petitioner} v.{' '}
              {data.parties.respondent}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            disabled={data.status === 'disposed'}
            className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-[#21201D] disabled:opacity-40 transition-colors"
          >
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Schedule Hearing
          </button>
        </div>
      </div>

      {banner ? <SuccessBanner message={banner} /> : null}
      {actionError ? <ErrorBanner message={actionError} /> : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          <h2 className="heading-editorial text-base text-[#111111]">Case Status Transition</h2>
          {allowedNext.length === 0 ? (
            <p className="text-xs text-slate-500">
              This case is in terminal state (disposed). No further transitions are permitted.
            </p>
          ) : (
            <div className="space-y-3">
              <FormField label="Next Status" htmlFor="case-next-status">
                <SelectInput
                  id="case-next-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as CaseStatus | '')}
                >
                  <option value="">Select next status...</option>
                  {allowedNext.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
              <FormField label="Notes (optional)" htmlFor="case-status-notes">
                <TextInput
                  id="case-status-notes"
                  placeholder="Reason or order reference..."
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                />
              </FormField>
              <button
                type="button"
                disabled={!nextStatus || statusMutation.isPending}
                onClick={() => statusMutation.mutate()}
                className="rounded-full bg-black px-4 py-2 text-xs font-medium text-white hover:bg-[#21201D] disabled:opacity-40"
              >
                {statusMutation.isPending ? 'Updating...' : 'Update Status'}
              </button>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          <h2 className="heading-editorial text-base text-[#111111]">Assigned Case Judge</h2>
          <FormField
            label="Primary Judge"
            htmlFor="case-assign-judge"
            hint="Explicitly grants case-level visibility to the selected Judge"
          >
            <SelectInput
              id="case-assign-judge"
              value={currentJudgeSelectValue}
              onChange={(e) => setSelectedJudgeId(e.target.value)}
            >
              <option value="">Unassigned</option>
              {(judgesQuery.data ?? []).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name} ({j.email})
                </option>
              ))}
            </SelectInput>
          </FormField>
          <button
            type="button"
            disabled={judgeMutation.isPending}
            onClick={() => judgeMutation.mutate(currentJudgeSelectValue || null)}
            className="rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-medium text-[#111111] hover:bg-slate-50"
          >
            {judgeMutation.isPending ? 'Saving...' : 'Save Judge Assignment'}
          </button>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="heading-editorial text-lg text-[#111111]">Hearings</h2>
        {data.hearings.length === 0 ? (
          <EmptyState
            title="No hearings scheduled"
            description="Schedule a hearing for this case using the button above."
          />
        ) : (
          <DataTable columns={hearingColumns} items={data.hearings} getKey={(h) => h.id} />
        )}
      </section>

      <section className="space-y-4">
        <h2 className="heading-editorial text-lg text-[#111111]">
          Case Documents (Private Storage)
        </h2>
        <form
          onSubmit={handleUploadSubmit}
          className="rounded-xl border border-black/10 bg-white p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <FormField label="Document Title" htmlFor="doc-title">
            <TextInput
              id="doc-title"
              placeholder="e.g. Plaint Petition PDF"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
            />
          </FormField>
          <FormField label="Type" htmlFor="doc-type">
            <SelectInput
              id="doc-type"
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocumentType)}
            >
              <option value="pleading">Pleading</option>
              <option value="order">Order</option>
              <option value="judgment">Judgment</option>
              <option value="evidence">Evidence</option>
              <option value="other">Other</option>
            </SelectInput>
          </FormField>
          <FormField label="Visibility" htmlFor="doc-visibility">
            <SelectInput
              id="doc-visibility"
              value={docVisibility}
              onChange={(e) => setDocVisibility(e.target.value as DocumentVisibility)}
            >
              <option value="private">Private (Default)</option>
              <option value="case_shared">Case Shared</option>
              <option value="public">Public-Safe</option>
            </SelectInput>
          </FormField>
          <div className="space-y-1.5">
            <label htmlFor="doc-file" className="block text-xs font-medium text-slate-700">
              PDF File (max 25 MB)
            </label>
            <input
              ref={fileInputRef}
              id="doc-file"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-full file:border file:border-black/15 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium"
            />
          </div>
          <div className="md:col-span-4 flex justify-end">
            <button
              type="submit"
              disabled={uploadMutation.isPending}
              className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2 text-xs font-medium text-white hover:bg-[#21201D] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {uploadMutation.isPending ? 'Uploading...' : 'Upload PDF'}
            </button>
          </div>
        </form>

        {data.documents.length === 0 ? (
          <EmptyState
            title="No documents uploaded"
            description="Upload a PDF to store it in private MinIO storage and enqueue processing."
          />
        ) : (
          <DataTable columns={docColumns} items={data.documents} getKey={(d) => d.id} />
        )}
      </section>

      <CaseAccessPanel caseId={data.id} onChanged={(msg) => setBanner(msg)} />

      <section className="space-y-3">
        <h2 className="heading-editorial text-lg text-[#111111]">Case History &amp; Timeline</h2>
        {data.events.length === 0 ? (
          <EmptyState title="No events yet" description="Case actions will be recorded here." />
        ) : (
          <div className="rounded-xl border border-black/10 bg-white divide-y divide-black/10">
            {data.events.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <div>
                  <span className="font-mono text-xs font-medium text-slate-900">
                    {ev.eventType}
                  </span>
                  {ev.actorName ? (
                    <span className="ml-2 text-xs text-slate-500">by {ev.actorName}</span>
                  ) : null}
                </div>
                <span className="text-xs text-slate-500">
                  {new Date(ev.eventTime).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <ScheduleHearingModal
        open={scheduleOpen}
        fixedCaseId={id}
        onClose={() => setScheduleOpen(false)}
        onSaved={() => {
          setScheduleOpen(false);
          setBanner('Hearing scheduled.');
        }}
      />

      <ScheduleHearingModal
        open={Boolean(rescheduleTarget)}
        rescheduleFrom={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onSaved={() => {
          setRescheduleTarget(null);
          setBanner('Hearing rescheduled.');
        }}
      />

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel Hearing?"
        description="Cancelling this hearing frees the Judge's time slot and records a cancellation event on the case timeline."
        confirmLabel="Cancel Hearing"
        isDestructive
        isSubmitting={cancelHearingMutation.isPending}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) cancelHearingMutation.mutate(cancelTarget.id);
        }}
      />
    </div>
  );
}
