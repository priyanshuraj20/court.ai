import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Sparkles, Trash2, Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CitizenOrderExplainResponseDTO, LanguageCode } from '@court-ai/shared-types';
import { ErrorBanner } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import {
  deleteCitizenDocument,
  explainCitizenOrder,
  listCitizenDocuments,
  uploadCitizenDocument,
} from './api';

export function CitizenDocumentsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [explainLang, setExplainLang] = useState<LanguageCode>(user?.preferredLanguage ?? 'en');
  const [explanation, setExplanation] = useState<CitizenOrderExplainResponseDTO | null>(null);

  const docsQuery = useQuery({
    queryKey: ['citizen-documents'],
    queryFn: listCitizenDocuments,
    refetchInterval: (q) => {
      const items = q.state.data ?? [];
      return items.some((d) => ['uploaded', 'queued', 'processing'].includes(d.status))
        ? 3000
        : false;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: () => uploadCitizenDocument({ title: title.trim(), file: file! }),
    onSuccess: () => {
      setTitle('');
      setFile(null);
      setUploadError(null);
      queryClient.invalidateQueries({ queryKey: ['citizen-documents'] });
    },
    onError: (err: Error) => {
      setUploadError(err.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCitizenDocument(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['citizen-documents'] });
    },
  });

  const explainMutation = useMutation({
    mutationFn: (documentId: string) =>
      explainCitizenOrder({ documentId, language: explainLang }),
    onSuccess: (res) => {
      setExplanation(res);
    },
  });

  const handleUpload = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !file) {
      setUploadError('Please enter a title and choose a PDF file.');
      return;
    }
    uploadMutation.mutate();
  };

  const docs = docsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            My Orders & Plain-Language Explainer
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload your court notice or order PDF to read a plain-language summary with page citations.
          </p>
        </div>
        <select
          aria-label="Explanation Language"
          value={explainLang}
          onChange={(e) => setExplainLang(e.target.value as LanguageCode)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
        >
          <option value="en">Explain in English</option>
          <option value="hi">Explain in Hindi (हिन्दी)</option>
        </select>
      </div>

      <form
        onSubmit={handleUpload}
        className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-12"
      >
        <div className="md:col-span-5">
          <label htmlFor="cit-doc-title" className="block text-xs font-medium text-slate-700">
            Document Title
          </label>
          <input
            id="cit-doc-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Hearing Notice Order"
            className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
          />
        </div>
        <div className="md:col-span-5">
          <label htmlFor="cit-doc-file" className="block text-xs font-medium text-slate-700">
            PDF File
          </label>
          <input
            id="cit-doc-file"
            type="file"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-medium"
          />
        </div>
        <div className="flex items-end md:col-span-2">
          <button
            type="submit"
            disabled={uploadMutation.isPending}
            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#D4574A] px-3 text-sm font-medium text-[#FFF8F0] hover:bg-[#E36B5D] disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            {uploadMutation.isPending ? 'Uploading...' : 'Upload'}
          </button>
        </div>
        {uploadError ? (
          <div className="md:col-span-12">
            <ErrorBanner message={uploadError} />
          </div>
        ) : null}
      </form>

      {explainMutation.isError ? (
        <ErrorBanner
          message={
            explainMutation.error instanceof Error
              ? explainMutation.error.message
              : 'Unable to explain this document right now.'
          }
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">Uploaded Orders</h2>
          {docs.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No private documents uploaded yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {docs.map((d) => (
                <div key={d.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                      <p className="truncate text-sm font-medium text-slate-900">{d.title}</p>
                      <StatusBadge status={d.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {Math.round(d.sizeBytes / 1024)} KB ·{' '}
                      {d.pageCount ? `${d.pageCount} pages` : 'Indexing...'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={d.status !== 'ready' || explainMutation.isPending}
                      onClick={() => explainMutation.mutate(d.id)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#D4574A] px-2.5 py-1.5 text-xs font-medium text-[#FFF8F0] hover:bg-[#E36B5D] disabled:opacity-40"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Explain
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(d.id)}
                      aria-label={`Delete ${d.title}`}
                      className="rounded-md border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">Plain-Language Explanation</h2>
          {explainMutation.isPending ? (
            <p className="mt-4 text-sm text-slate-600">Reading your document and generating plain-language summary...</p>
          ) : !explanation ? (
            <p className="mt-4 text-sm text-slate-600">
              Select a ready PDF and click Explain to view a plain-language summary, important dates, and page citations.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {explanation.disclaimer}
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Summary ({explanation.model})
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-800">
                  {explanation.plainSummary}
                </p>
              </div>
              {explanation.importantDates.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Important Dates
                  </h3>
                  <ul className="mt-1 list-disc pl-5 text-sm text-slate-800">
                    {explanation.importantDates.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {explanation.nextSteps.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Practical Next Steps
                  </h3>
                  <ul className="mt-1 list-disc pl-5 text-sm text-slate-800">
                    {explanation.nextSteps.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {explanation.citations.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Page Citations
                  </h3>
                  <ul className="mt-1 space-y-1.5 text-xs text-slate-600">
                    {explanation.citations.map((c, idx) => (
                      <li key={idx} className="rounded border border-slate-200 bg-slate-50 p-2">
                        <span className="font-semibold text-slate-800">
                          Page {c.pageNumber ?? '?'}
                        </span>
                        : {c.snippet}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
