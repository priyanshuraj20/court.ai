import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Download,
  FileSearch,
  FileText,
  GitCompareArrows,
  ListChecks,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  CaseAiCompareResponseDTO,
  CaseAiQaResponseDTO,
  DocumentExtractResponseDTO,
  DocumentSummaryResponseDTO,
  DocumentType,
} from '@court-ai/shared-types';
import { EmptyState, ErrorBanner, LoadingSkeleton, SuccessBanner } from '../../components/FeedbackStates';
import { SelectInput, TextAreaInput, TextInput } from '../../components/FormField';
import { StatusBadge } from '../../components/StatusBadge';
import {
  askLawyerQuestion,
  compareLawyerDocuments,
  deleteLawyerDocument,
  downloadLawyerDocument,
  extractLawyerDocument,
  fetchLawyerDocuments,
  summarizeLawyerDocument,
  uploadLawyerDocument,
} from './api';

export function LawyerDocumentsPage() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [docType, setDocType] = useState<DocumentType>('personal_upload');
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [qaRes, setQaRes] = useState<CaseAiQaResponseDTO | null>(null);
  const [summaryRes, setSummaryRes] = useState<DocumentSummaryResponseDTO | null>(null);
  const [extractRes, setExtractRes] = useState<DocumentExtractResponseDTO | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareRes, setCompareRes] = useState<CaseAiCompareResponseDTO | null>(null);

  const docsQuery = useQuery({
    queryKey: ['lawyer', 'documents'],
    queryFn: () => fetchLawyerDocuments({ page: 1, pageSize: 50 }),
    refetchInterval: (q) => {
      const hasPending = q.state.data?.data.some((d) => d.status === 'queued' || d.status === 'processing');
      return hasPending ? 3000 : false;
    },
  });

  const uploadMut = useMutation({
    mutationFn: () =>
      uploadLawyerDocument({
        title: title.trim(),
        documentType: docType,
        file: file!,
      }),
    onSuccess: () => {
      setTitle('');
      setFile(null);
      setErrMsg(null);
      setMsg('Private PDF uploaded and queued for indexing.');
      void queryClient.invalidateQueries({ queryKey: ['lawyer', 'documents'] });
      void queryClient.invalidateQueries({ queryKey: ['lawyer', 'dashboard'] });
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : 'Upload failed.'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteLawyerDocument(id),
    onSuccess: () => {
      setMsg('Document and its vector embeddings deleted.');
      void queryClient.invalidateQueries({ queryKey: ['lawyer', 'documents'] });
      void queryClient.invalidateQueries({ queryKey: ['lawyer', 'dashboard'] });
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : 'Delete failed.'),
  });

  const qaMut = useMutation({
    mutationFn: () => askLawyerQuestion({ question: question.trim() }),
    onSuccess: (res) => setQaRes(res),
  });

  const sumMut = useMutation({
    mutationFn: (docId: string) => summarizeLawyerDocument(docId),
    onSuccess: (res) => {
      setExtractRes(null);
      setSummaryRes(res);
    },
  });

  const extMut = useMutation({
    mutationFn: (docId: string) => extractLawyerDocument(docId),
    onSuccess: (res) => {
      setSummaryRes(null);
      setExtractRes(res);
    },
  });

  const cmpMut = useMutation({
    mutationFn: () => compareLawyerDocuments({ documentIds: compareIds }),
    onSuccess: (res) => setCompareRes(res),
  });

  const handleUpload = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !file) return;
    uploadMut.mutate();
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 5 ? prev : [...prev, id],
    );
  };

  const docs = docsQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">
          My Private Documents &amp; AI Research
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload private PDFs for cited Q&amp;A, structured summary, clause extraction, and comparison.
        </p>
      </div>

      {msg ? <SuccessBanner message={msg} /> : null}
      {errMsg ? <ErrorBanner message={errMsg} /> : null}

      {/* Upload Private PDF */}
      <form
        onSubmit={handleUpload}
        className="rounded-xl border border-black/10 bg-white p-5 grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end"
      >
        <div>
          <label htmlFor="lawyer-doc-title" className="block text-xs font-medium text-slate-700 mb-1">
            Document Title
          </label>
          <TextInput
            id="lawyer-doc-title"
            placeholder="Client Affidavit / Lease Deed"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="lawyer-doc-type" className="block text-xs font-medium text-slate-700 mb-1">
            Type
          </label>
          <SelectInput
            id="lawyer-doc-type"
            value={docType}
            onChange={(e) => setDocType(e.target.value as DocumentType)}
          >
            <option value="personal_upload">Personal Upload</option>
            <option value="pleading">Pleading</option>
            <option value="evidence">Evidence</option>
            <option value="other">Other</option>
          </SelectInput>
        </div>
        <div>
          <label htmlFor="lawyer-doc-file" className="block text-xs font-medium text-slate-700 mb-1">
            PDF File
          </label>
          <input
            id="lawyer-doc-file"
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-slate-700 file:mr-2 file:rounded-full file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs"
          />
        </div>
        <button
          type="submit"
          disabled={!title.trim() || !file || uploadMut.isPending}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 text-xs font-medium text-[var(--on-accent)] disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {uploadMut.isPending ? 'Uploading...' : 'Upload PDF'}
        </button>
      </form>

      {/* Documents List */}
      <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#111111]">Uploaded Documents ({docs.length})</h2>
          {compareIds.length >= 2 ? (
            <button
              type="button"
              disabled={cmpMut.isPending}
              onClick={() => cmpMut.mutate()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-3.5 py-1.5 text-xs font-medium text-white"
            >
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
              {cmpMut.isPending ? 'Comparing...' : `Compare Selected (${compareIds.length})`}
            </button>
          ) : null}
        </div>

        {docsQuery.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : docs.length === 0 ? (
          <EmptyState
            title="No private documents yet"
            description="Upload a selectable PDF above to index it into your private research workspace."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {docs.map((doc) => (
              <li
                key={doc.id}
                className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    disabled={doc.status !== 'ready'}
                    checked={compareIds.includes(doc.id)}
                    onChange={() => toggleCompare(doc.id)}
                    aria-label={`Select ${doc.title} for comparison`}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111111] truncate">{doc.title}</p>
                    <p className="text-xs text-slate-500">
                      {doc.documentType} · {Math.round(doc.sizeBytes / 1024)} KB
                      {doc.pageCount ? ` · ${doc.pageCount} pages` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <StatusBadge status={doc.status} />
                  {doc.status === 'ready' ? (
                    <>
                      <button
                        type="button"
                        disabled={sumMut.isPending}
                        onClick={() => sumMut.mutate(doc.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-black/15 px-2.5 py-1 text-xs font-medium text-[#111111]"
                      >
                        <FileText className="h-3 w-3" aria-hidden="true" />
                        Summarize
                      </button>
                      <button
                        type="button"
                        disabled={extMut.isPending}
                        onClick={() => extMut.mutate(doc.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-black/15 px-2.5 py-1 text-xs font-medium text-[#111111]"
                      >
                        <ListChecks className="h-3 w-3" aria-hidden="true" />
                        Extract
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void downloadLawyerDocument(doc.id, doc.title)}
                    className="inline-flex items-center gap-1 rounded-full border border-black/15 px-2.5 py-1 text-xs text-slate-700"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={deleteMut.isPending}
                    onClick={() => deleteMut.mutate(doc.id)}
                    aria-label={`Delete ${doc.title}`}
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* AI Output Panels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#111111]">Ask Across My Accessible PDFs</h2>
          </div>
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>AI research draft — verify citations; not legal advice.</span>
          </div>
          <TextAreaInput
            rows={2}
            placeholder="Ask a question across your indexed documents..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button
            type="button"
            disabled={qaMut.isPending || question.trim().length < 2}
            onClick={() => qaMut.mutate()}
            className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--on-accent)] disabled:opacity-50"
          >
            {qaMut.isPending ? 'Searching...' : 'Ask AI'}
          </button>
          {qaRes ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2">
              <p className="text-sm text-[#111111]">{qaRes.answer}</p>
              {qaRes.citations.map((c, i) => (
                <p key={i} className="text-slate-600">
                  <strong>
                    {c.documentTitle} p.{c.pageNumber}
                  </strong>
                  : {c.snippet}
                </p>
              ))}
            </div>
          ) : null}
        </section>

        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold text-[#111111]">Summary / Extraction / Comparison</h2>
          {summaryRes ? (
            <div className="space-y-2">
              <p className="font-semibold text-[#111111]">{summaryRes.documentTitle} — Summary</p>
              <p className="text-slate-700">{summaryRes.summary}</p>
              <ul className="list-disc pl-4 space-y-1 text-slate-600">
                {summaryRes.keyPoints.map((k, i) => (
                  <li key={i}>{k}</li>
                ))}
              </ul>
            </div>
          ) : extractRes ? (
            <div className="space-y-2">
              <p className="font-semibold text-[#111111]">{extractRes.documentTitle} — Extracted Fields</p>
              <p><strong>Parties:</strong> {extractRes.parties.join(', ') || 'None'}</p>
              <p><strong>Key Dates:</strong> {extractRes.keyDates.join(', ') || 'None'}</p>
              <p><strong>Relief Sought:</strong> {extractRes.reliefSought.join('; ') || 'None'}</p>
              <p><strong>Key Clauses:</strong> {extractRes.keyClauses.join('; ') || 'None'}</p>
            </div>
          ) : compareRes ? (
            <div className="space-y-2">
              <p className="font-semibold text-[#111111]">Multi-Document Comparison</p>
              <p className="text-slate-700">{compareRes.comparisonSummary}</p>
              <p><strong>Agreements:</strong> {compareRes.agreements.join('; ') || 'None'}</p>
              <p><strong>Discrepancies:</strong> {compareRes.discrepancies.join('; ') || 'None'}</p>
            </div>
          ) : (
            <p className="text-slate-500">
              Select Summarize or Extract on a ready document, or select 2–5 documents to compare.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
