import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookmarkCheck, BookmarkPlus, Calendar, Clock } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorBanner } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import { listTrackedCases, trackPublicCase } from '../citizen/api';
import { getPublicCaseDetail } from './api';

export function PublicCaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['public-case-detail', id],
    queryFn: () => getPublicCaseDetail(id!),
    enabled: Boolean(id),
  });

  const trackedQuery = useQuery({
    queryKey: ['citizen-tracked-cases'],
    queryFn: listTrackedCases,
    enabled: user?.role === 'CITIZEN',
  });

  const trackMutation = useMutation({
    mutationFn: () => trackPublicCase({ caseId: id!, inApp: true, email: false }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['citizen-tracked-cases'] });
    },
  });

  const isTracked = (trackedQuery.data ?? []).some((t) => t.caseId === id);

  return (
    <div className="min-h-screen bg-[#0D0A08] text-[#F3ECDD]">
      <header className="border-b border-[#2A221B] bg-[#0D0A08]/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-3">
            <img src="/court-ai-mark-on-dark.svg" alt="COURT AI" className="h-10 w-10 object-contain" />
            <span className="heading-editorial text-xl tracking-[-0.02em] text-[#F3ECDD]">court ai</span>
          </Link>
          <Link to="/cases" className="inline-flex items-center gap-1.5 text-sm text-[#B9AE9A] hover:text-[#F3ECDD]">
            <ArrowLeft className="h-4 w-4" />
            Back to Public Search
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        {detailQuery.isLoading ? (
          <div className="h-64 animate-pulse rounded-xl border border-[#2A221B] bg-[#16110D]" />
        ) : detailQuery.isError || !detailQuery.data ? (
          <ErrorBanner message="Public case record not found or not available publicly." />
        ) : (
          <div className="space-y-6">
            <div className="rounded-xl border border-[#2A221B] bg-[#16110D] p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-xs text-[#D4574A]">
                    {detailQuery.data.caseNumber}
                  </span>
                  <h1 className="mt-1 text-2xl font-medium text-[#FFF8F0]">
                    {detailQuery.data.title}
                  </h1>
                  <p className="mt-1 text-sm text-[#B9AE9A]">
                    {detailQuery.data.courtName} ({detailQuery.data.courtCode}) ·{' '}
                    {detailQuery.data.caseType} · Filed {detailQuery.data.filingDate}
                  </p>
                  {detailQuery.data.publicPartiesSummary ? (
                    <p className="mt-3 text-sm text-[#CFC4B0]">
                      Parties: {detailQuery.data.publicPartiesSummary}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={detailQuery.data.status} />
                  {(!user || user.role === 'CITIZEN') && (
                    <button
                      type="button"
                      disabled={isTracked || trackMutation.isPending}
                      onClick={() => {
                        if (!user) navigate('/register/citizen');
                        else trackMutation.mutate();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4574A] px-3.5 py-2 text-xs font-medium text-[#FFF8F0] hover:bg-[#E36B5D] disabled:opacity-60"
                    >
                      {isTracked ? (
                        <>
                          <BookmarkCheck className="h-4 w-4" />
                          Tracking Case
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-4 w-4" />
                          Track Updates
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <section className="rounded-xl border border-[#2A221B] bg-[#16110D] p-5">
                <h2 className="flex items-center gap-2 text-base font-medium text-[#FFF8F0]">
                  <Calendar className="h-4 w-4 text-[#D4574A]" />
                  Public Hearings
                </h2>
                {detailQuery.data.hearings.length === 0 ? (
                  <p className="mt-3 text-sm text-[#B9AE9A]">No public hearings listed yet.</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {detailQuery.data.hearings.map((h) => (
                      <li key={h.id} className="rounded-lg border border-[#2A221B] bg-[#0D0A08] p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-[#F3ECDD]">
                            {new Date(h.scheduledAt).toLocaleString()}
                          </span>
                          <StatusBadge status={h.status} />
                        </div>
                        <p className="mt-1 text-xs text-[#B9AE9A]">
                          {h.courtroom} · {h.purpose}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-xl border border-[#2A221B] bg-[#16110D] p-5">
                <h2 className="flex items-center gap-2 text-base font-medium text-[#FFF8F0]">
                  <Clock className="h-4 w-4 text-[#D4574A]" />
                  Public Case Timeline
                </h2>
                {detailQuery.data.timeline.length === 0 ? (
                  <p className="mt-3 text-sm text-[#B9AE9A]">No public timeline updates recorded.</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {detailQuery.data.timeline.map((ev) => (
                      <li key={ev.id} className="border-l-2 border-[#D4574A]/60 pl-3">
                        <p className="text-sm text-[#F3ECDD]">{ev.summary}</p>
                        <p className="mt-0.5 text-xs text-[#B9AE9A]">
                          {new Date(ev.eventTime).toLocaleString()}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
