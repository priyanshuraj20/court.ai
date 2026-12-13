import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import { CaseAiWorkspace } from './CaseAiWorkspace';
import { downloadJudgeDocument, fetchJudgeCaseDetail } from './api';
import { useJudgeSocket } from './useJudgeSocket';

type TabKey = 'overview' | 'documents' | 'ai' | 'hearings';

export function JudgeCaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  useJudgeSocket({ caseId: id });
  const [tab, setTab] = useState<TabKey>('overview');
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['judge', 'case', id],
    queryFn: () => fetchJudgeCaseDetail(id!),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return <LoadingSkeleton rows={6} />;
  }

  if (isError || !data) {
    return (
      <div className="space-y-4">
        <Link to="/judge/cases" className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-black">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Assigned Cases
        </Link>
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Unable to load case details.'}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const handleDownload = async (docId: string, title: string) => {
    setDownloadError(null);
    try {
      await downloadJudgeDocument(docId, title);
    } catch (err) {
      setDownloadError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to="/judge/cases"
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-black mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Assigned Cases
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">
              {data.caseNumber}
            </h1>
            <StatusBadge status={data.status} />
          </div>
          <p className="mt-1 text-sm text-slate-700">{data.title}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-black/10 pb-2">
        {(
          [
            { key: 'overview', label: 'Overview & Timeline' },
            { key: 'documents', label: `Documents (${data.documents.length})` },
            { key: 'ai', label: 'AI Q&A & Compare' },
            { key: 'hearings', label: `Hearings (${data.hearings.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              tab === item.key
                ? 'bg-[#111111] text-white'
                : 'bg-white border border-black/10 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {downloadError ? <ErrorBanner message={downloadError} /> : null}

      {tab === 'overview' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-black/10 bg-white p-5 space-y-3 text-sm">
            <h2 className="font-semibold text-[#111111]">Parties & Metadata</h2>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-500">Petitioner / Plaintiff</dt>
                <dd className="font-medium text-[#111111]">{data.parties.petitioner}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Respondent / Defendant</dt>
                <dd className="font-medium text-[#111111]">{data.parties.respondent}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Case Type</dt>
                <dd className="font-medium text-[#111111]">{data.caseType}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Filing Date</dt>
                <dd className="font-medium text-[#111111]">{data.filingDate}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-black/10 bg-white p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#111111]">Case Timeline</h2>
            {data.events.length === 0 ? (
              <EmptyState title="No events yet" description="Case timeline events will appear here." />
            ) : (
              <ul className="space-y-2.5 text-xs">
                {data.events.map((ev) => (
                  <li key={ev.id} className="border-l-2 border-[var(--accent)] pl-3 py-0.5">
                    <p className="font-medium text-[#111111]">{ev.eventType.replace(/_/g, ' ')}</p>
                    <p className="text-slate-500">
                      {new Date(ev.eventTime).toLocaleString()}
                      {ev.actorName ? ` · ${ev.actorName}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {tab === 'documents' ? (
        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          {data.documents.length === 0 ? (
            <EmptyState
              title="No documents uploaded"
              description="Documents uploaded by Court Staff for this case will appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.documents.map((doc) => (
                <li key={doc.id} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-[#111111]">{doc.title}</p>
                    <p className="text-xs text-slate-500">
                      {doc.documentType} · {Math.round(doc.sizeBytes / 1024)} KB
                      {doc.pageCount ? ` · ${doc.pageCount} pages` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={doc.status} />
                    <button
                      type="button"
                      onClick={() => void handleDownload(doc.id, doc.title)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-slate-50"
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
      ) : null}

      {tab === 'ai' ? <CaseAiWorkspace caseId={data.id} documents={data.documents} /> : null}

      {tab === 'hearings' ? (
        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          {data.hearings.length === 0 ? (
            <EmptyState
              title="No hearings scheduled"
              description="Hearings scheduled for this case will appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.hearings.map((h) => (
                <li key={h.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#111111]">
                      {new Date(h.scheduledAt).toLocaleString()} · {h.courtroom}
                    </p>
                    <p className="text-xs text-slate-500">{h.purpose}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={h.status} />
                    <Link
                      to={`/judge/hearings/${h.id}`}
                      className="text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      Audio & Transcript →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
