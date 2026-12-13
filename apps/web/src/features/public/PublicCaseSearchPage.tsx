import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookmarkCheck, BookmarkPlus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ErrorBanner } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import { listTrackedCases, trackPublicCase } from '../citizen/api';
import { listPublicCourts, searchPublicCases } from './api';

export function PublicCaseSearchPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [q, setQ] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [courtId, setCourtId] = useState('');
  const [caseType, setCaseType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const courtsQuery = useQuery({
    queryKey: ['public-courts'],
    queryFn: listPublicCourts,
  });

  const casesQuery = useQuery({
    queryKey: ['public-cases', appliedQ, courtId, caseType, status, page],
    queryFn: () =>
      searchPublicCases({
        q: appliedQ || undefined,
        courtId: courtId || undefined,
        caseType: caseType || undefined,
        status: status || undefined,
        page,
        limit: 12,
      }),
  });

  const trackedQuery = useQuery({
    queryKey: ['citizen-tracked-cases'],
    queryFn: listTrackedCases,
    enabled: user?.role === 'CITIZEN',
  });

  const trackMutation = useMutation({
    mutationFn: (caseId: string) => trackPublicCase({ caseId, inApp: true, email: false }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['citizen-tracked-cases'] });
    },
  });

  const trackedIds = new Set((trackedQuery.data ?? []).map((t) => t.caseId));

  const handleTrack = (caseId: string) => {
    if (!user) {
      navigate('/register/citizen');
      return;
    }
    if (user.role === 'CITIZEN') {
      trackMutation.mutate(caseId);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0A08] text-[#F3ECDD]">
      <header className="border-b border-[#2A221B] bg-[#0D0A08]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-3">
            <img src="/court-ai-mark-on-dark.svg" alt="COURT AI" className="h-10 w-10 object-contain" />
            <span className="heading-editorial text-xl tracking-[-0.02em] text-[#F3ECDD]">court ai</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link to="/" className="text-[#B9AE9A] hover:text-[#F3ECDD]">
              Home
            </Link>
            {user?.role === 'CITIZEN' ? (
              <Link
                to="/citizen/dashboard"
                className="rounded-lg bg-[#D4574A] px-4 py-2 font-medium text-[#FFF8F0] hover:bg-[#E36B5D]"
              >
                Citizen Portal
              </Link>
            ) : (
              <>
                <Link to="/register/citizen" className="text-[#B9AE9A] hover:text-[#F3ECDD]">
                  Citizen Sign up
                </Link>
                <Link
                  to="/login"
                  className="rounded-lg bg-[#D4574A] px-4 py-2 font-medium text-[#FFF8F0] hover:bg-[#E36B5D]"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#D4574A]">
            Public Case Registry
          </p>
          <h1 className="mt-2 text-3xl font-medium tracking-tight text-[#FFF8F0]">
            Search Public Court Cases
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#B9AE9A]">
            Look up publicly listed cases, hearing dates, and status timelines without logging in.
            Restricted or sealed records never appear here.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setAppliedQ(q.trim());
          }}
          className="mb-6 grid gap-3 rounded-xl border border-[#2A221B] bg-[#16110D] p-4 md:grid-cols-12"
        >
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#7E7364]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by case number, title, or public parties..."
              className="h-10 w-full rounded-lg border border-[#3A3026] bg-[#0D0A08] pl-9 pr-3 text-sm text-[#F3ECDD] placeholder-[#7E7364] focus:border-[#D4574A] focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={courtId}
              onChange={(e) => {
                setCourtId(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#3A3026] bg-[#0D0A08] px-3 text-sm text-[#F3ECDD]"
            >
              <option value="">All active courts</option>
              {(courtsQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={caseType}
              onChange={(e) => {
                setCaseType(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#3A3026] bg-[#0D0A08] px-3 text-sm text-[#F3ECDD]"
            >
              <option value="">All types</option>
              <option value="CIVIL">Civil</option>
              <option value="CRIMINAL">Criminal</option>
              <option value="WRIT">Writ</option>
              <option value="FAMILY">Family</option>
              <option value="COMMERCIAL">Commercial</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div className="flex gap-2 md:col-span-2">
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="h-10 w-full rounded-lg border border-[#3A3026] bg-[#0D0A08] px-2 text-sm text-[#F3ECDD]"
            >
              <option value="">Any status</option>
              <option value="filed">Filed</option>
              <option value="scrutiny">Scrutiny</option>
              <option value="listed">Listed</option>
              <option value="heard">Heard</option>
              <option value="order_reserved">Order Reserved</option>
              <option value="adjourned">Adjourned</option>
              <option value="disposed">Disposed</option>
            </select>
            <button
              type="submit"
              className="h-10 shrink-0 rounded-lg bg-[#D4574A] px-4 text-sm font-medium text-[#FFF8F0] hover:bg-[#E36B5D]"
            >
              Search
            </button>
          </div>
        </form>

        {casesQuery.isError ? (
          <ErrorBanner message="Unable to load public cases right now." />
        ) : casesQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-xl border border-[#2A221B] bg-[#16110D]"
              />
            ))}
          </div>
        ) : (casesQuery.data?.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-[#2A221B] bg-[#16110D] p-10 text-center">
            <p className="text-base font-medium text-[#F3ECDD]">No public cases matched your search</p>
            <p className="mt-1 text-sm text-[#B9AE9A]">
              Try clearing filters or searching with a different case number.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {(casesQuery.data?.data ?? []).map((c) => {
              const isTracked = trackedIds.has(c.id);
              return (
                <div
                  key={c.id}
                  className="flex flex-col justify-between rounded-xl border border-[#2A221B] bg-[#16110D] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-mono text-xs text-[#D4574A]">{c.caseNumber}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <h2 className="mt-2 text-lg font-medium text-[#FFF8F0]">
                      <Link to={`/cases/${c.id}`} className="hover:text-[#E36B5D] hover:underline">
                        {c.title}
                      </Link>
                    </h2>
                    <p className="mt-1 text-xs text-[#B9AE9A]">
                      {c.courtName} · {c.caseType} · Filed {c.filingDate}
                    </p>
                    {c.publicPartiesSummary ? (
                      <p className="mt-2 text-sm text-[#CFC4B0]">{c.publicPartiesSummary}</p>
                    ) : null}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[#2A221B] pt-3 text-xs">
                    <span className="text-[#B9AE9A]">
                      {c.nextHearingAt
                        ? `Next hearing: ${new Date(c.nextHearingAt).toLocaleDateString()}`
                        : 'No upcoming hearing listed'}
                    </span>
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/cases/${c.id}`}
                        className="font-medium text-[#E08A7E] hover:underline"
                      >
                        View details
                      </Link>
                      {(!user || user.role === 'CITIZEN') && (
                        <button
                          type="button"
                          disabled={isTracked || trackMutation.isPending}
                          onClick={() => handleTrack(c.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#4A3F33] px-2.5 py-1 text-xs font-medium text-[#F3ECDD] hover:border-[#D4574A] disabled:opacity-60"
                        >
                          {isTracked ? (
                            <>
                              <BookmarkCheck className="h-3.5 w-3.5 text-[#D4574A]" />
                              Tracked
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3.5 w-3.5" />
                              Track
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {(casesQuery.data?.meta.totalPages ?? 1) > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-[#3A3026] px-3 py-1.5 text-sm text-[#F3ECDD] disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm text-[#B9AE9A]">
              Page {page} of {casesQuery.data?.meta.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= (casesQuery.data?.meta.totalPages ?? 1)}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-[#3A3026] px-3 py-1.5 text-sm text-[#F3ECDD] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
