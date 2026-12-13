import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, Download, FileSearch, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { CaseAiQaResponseDTO } from '@court-ai/shared-types';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { TextAreaInput } from '../../components/FormField';
import { StatusBadge } from '../../components/StatusBadge';
import { askLawyerQuestion, downloadLawyerDocument, fetchLawyerCaseDetail } from './api';

export function LawyerCaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [question, setQuestion] = useState('');
  const [qaRes, setQaRes] = useState<CaseAiQaResponseDTO | null>(null);
  const [dlError, setDlError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['lawyer', 'case', id],
    queryFn: () => fetchLawyerCaseDetail(id!),
    enabled: Boolean(id),
  });

  const qaMutation = useMutation({
    mutationFn: () => askLawyerQuestion({ caseId: id, question: question.trim() }),
    onSuccess: (res) => setQaRes(res),
  });

  if (isLoading) return <LoadingSkeleton rows={6} />;

  if (isError || !data) {
    return (
      <div className="space-y-4">
        <Link to="/lawyer/cases" className="inline-flex items-center gap-1.5 text-xs text-slate-600">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Granted Cases
        </Link>
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Unable to load case details.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const handleQa = (e: FormEvent) => {
    e.preventDefault();
    if (question.trim().length < 2) return;
    qaMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <Link to="/lawyer/cases" className="inline-flex items-center gap-1.5 text-xs text-slate-600 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Granted Cases
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">
            {data.caseNumber}
          </h1>
          <StatusBadge status={data.status} />
        </div>
        <p className="mt-1 text-sm text-slate-700">{data.title}</p>
      </div>

      {dlError ? <ErrorBanner message={dlError} /> : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#111111]">
            Accessible Case Documents ({data.documents.length})
          </h2>
          {data.documents.length === 0 ? (
            <EmptyState
              title="No accessible documents"
              description="Court-shared orders/pleadings or your own private uploads for this case appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.documents.map((doc) => (
                <li key={doc.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111111] truncate">{doc.title}</p>
                    <p className="text-xs text-slate-500">
                      {doc.documentType} · {doc.visibility.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={doc.status} />
                    <button
                      type="button"
                      onClick={() =>
                        void downloadLawyerDocument(doc.id, doc.title).catch((err: unknown) =>
                          setDlError(err instanceof Error ? err.message : 'Download failed.'),
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-black/15 px-3 py-1 text-xs font-medium text-[#111111]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#111111]">Case AI Research (Cited)</h2>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>AI assistance only. Verify every cited page; not legal advice.</span>
          </div>

          <form onSubmit={handleQa} className="space-y-3">
            <TextAreaInput
              rows={3}
              placeholder="Ask a question across your accessible documents in this case..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button
              type="submit"
              disabled={qaMutation.isPending || question.trim().length < 2}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--on-accent)] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {qaMutation.isPending ? 'Searching...' : 'Ask Case Documents'}
            </button>
          </form>

          {qaMutation.isError ? (
            <ErrorBanner
              message={
                qaMutation.error instanceof Error ? qaMutation.error.message : 'AI query failed.'
              }
            />
          ) : null}

          {qaRes ? (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
              <p className="text-sm text-[#111111] whitespace-pre-wrap">{qaRes.answer}</p>
              {qaRes.citations.length > 0 ? (
                <ul className="space-y-1.5 border-t border-slate-200 pt-2">
                  {qaRes.citations.map((c, idx) => (
                    <li key={idx} className="text-slate-600">
                      <span className="font-medium text-[#111111]">
                        {c.documentTitle ?? 'Document'} · p.{c.pageNumber ?? '?'}
                      </span>
                      : {c.snippet}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
