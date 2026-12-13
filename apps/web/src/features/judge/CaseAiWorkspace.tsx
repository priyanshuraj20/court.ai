import { useMutation } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, FileSearch, GitCompareArrows, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  CaseAiCompareResponseDTO,
  CaseAiQaResponseDTO,
  DocumentDTO,
} from '@court-ai/shared-types';
import { ErrorBanner } from '../../components/FeedbackStates';
import { TextAreaInput, TextInput } from '../../components/FormField';
import { askJudgeCaseQuestion, compareJudgeCaseDocuments, downloadJudgeDocument } from './api';

export function CaseAiWorkspace({
  caseId,
  documents,
}: {
  caseId: string;
  documents: DocumentDTO[];
}) {
  const readyDocs = documents.filter((d) => d.status === 'ready');

  const [question, setQuestion] = useState('');
  const [qaResult, setQaResult] = useState<CaseAiQaResponseDTO | null>(null);

  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [focusQuestion, setFocusQuestion] = useState('');
  const [compareResult, setCompareResult] = useState<CaseAiCompareResponseDTO | null>(null);

  const qaMutation = useMutation({
    mutationFn: () => askJudgeCaseQuestion(caseId, { question: question.trim() }),
    onSuccess: (res) => setQaResult(res),
  });

  const compareMutation = useMutation({
    mutationFn: () =>
      compareJudgeCaseDocuments(caseId, {
        documentIds: selectedDocIds,
        focusQuestion: focusQuestion.trim() || undefined,
      }),
    onSuccess: (res) => setCompareResult(res),
  });

  const handleQaSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (question.trim().length < 2) return;
    qaMutation.mutate();
  };

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) => {
      if (prev.includes(docId)) return prev.filter((id) => id !== docId);
      if (prev.length >= 5) return prev;
      return [...prev, docId];
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-semibold">AI-Generated Research Assistance — Human Review Required</p>
          <p className="mt-0.5 text-amber-800">
            Responses are grounded strictly in indexed documents for this case and never decide cases
            or predict judicial outcomes. Verify every cited page before relying on any excerpt.
          </p>
        </div>
      </div>

      {readyDocs.length === 0 ? (
        <div className="rounded-xl border border-black/10 bg-white p-6 text-sm text-slate-600">
          No indexed (ready) documents exist for this case yet. Ask Court Staff to upload and process
          case PDFs before running AI Q&amp;A or multi-document comparison.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Cited Case Q&A */}
          <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <FileSearch className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#111111]">Cited Case Q&amp;A</h3>
            </div>

            <form onSubmit={handleQaSubmit} className="space-y-3">
              <TextAreaInput
                rows={3}
                placeholder="Ask a factual question grounded in this case's indexed documents..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <button
                type="submit"
                disabled={qaMutation.isPending || question.trim().length < 2}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-colors"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {qaMutation.isPending ? 'Searching case index...' : 'Ask Case Documents'}
              </button>
            </form>

            {qaMutation.isError ? (
              <ErrorBanner
                message={
                  qaMutation.error instanceof Error
                    ? qaMutation.error.message
                    : 'Case Q&A request failed.'
                }
              />
            ) : null}

            {qaResult ? (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Model: {qaResult.model}</span>
                  <span>{qaResult.abstained ? 'Abstained (insufficient evidence)' : 'Cited answer'}</span>
                </div>
                <p className="text-sm text-[#111111] whitespace-pre-wrap leading-relaxed">
                  {qaResult.answer}
                </p>

                {qaResult.citations.length > 0 ? (
                  <div className="space-y-2 border-t border-slate-200 pt-3">
                    <p className="text-xs font-semibold text-slate-700">Source Citations</p>
                    <ul className="space-y-2">
                      {qaResult.citations.map((cit, idx) => (
                        <li
                          key={`${cit.documentId}-${cit.pageNumber}-${idx}`}
                          className="rounded-md border border-slate-200 bg-white p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#111111]">
                              {cit.documentTitle ?? 'Document'} · Page {cit.pageNumber ?? '?'}
                            </span>
                            {cit.documentId ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void downloadJudgeDocument(
                                    cit.documentId!,
                                    cit.documentTitle ?? 'document',
                                  )
                                }
                                className="text-[var(--accent)] hover:underline font-medium"
                              >
                                Download PDF
                              </button>
                            ) : null}
                          </div>
                          <p className="mt-1 text-slate-600 line-clamp-3">{cit.snippet}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Bounded Multi-Document Comparison */}
          <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <GitCompareArrows className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#111111]">
                Compare Documents (2–5 ready docs)
              </h3>
            </div>

            <div className="space-y-2 max-h-44 overflow-y-auto rounded-lg border border-slate-200 p-3">
              {readyDocs.map((doc) => {
                const checked = selectedDocIds.includes(doc.id);
                return (
                  <label
                    key={doc.id}
                    className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && selectedDocIds.length >= 5}
                      onChange={() => toggleDocSelection(doc.id)}
                    />
                    <span className="truncate font-medium">{doc.title}</span>
                    <span className="ml-auto text-slate-400">
                      {doc.pageCount ? `${doc.pageCount}p` : doc.documentType}
                    </span>
                  </label>
                );
              })}
            </div>

            <TextInput
              placeholder="Optional focus (e.g. Compare possession dates and relief sought)"
              value={focusQuestion}
              onChange={(e) => setFocusQuestion(e.target.value)}
            />

            <button
              type="button"
              disabled={compareMutation.isPending || selectedDocIds.length < 2}
              onClick={() => compareMutation.mutate()}
              className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-4 py-2 text-xs font-medium text-white hover:bg-[#2A221B] disabled:opacity-50 transition-colors"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {compareMutation.isPending
                ? 'Running LangGraph comparison...'
                : `Compare Selected (${selectedDocIds.length})`}
            </button>

            {compareMutation.isError ? (
              <ErrorBanner
                message={
                  compareMutation.error instanceof Error
                    ? compareMutation.error.message
                    : 'Document comparison failed.'
                }
              />
            ) : null}

            {compareResult ? (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
                <p className="text-sm text-[#111111] leading-relaxed">
                  {compareResult.comparisonSummary}
                </p>
                {compareResult.agreements.length > 0 ? (
                  <div>
                    <p className="font-semibold text-emerald-800">Consistent Points</p>
                    <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-700">
                      {compareResult.agreements.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {compareResult.discrepancies.length > 0 ? (
                  <div>
                    <p className="font-semibold text-amber-800">Discrepancies / Gaps</p>
                    <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-700">
                      {compareResult.discrepancies.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
