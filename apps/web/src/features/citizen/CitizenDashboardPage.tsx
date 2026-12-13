import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BookmarkMinus, ExternalLink, FileText, Globe, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { LanguageCode } from '@court-ai/shared-types';
import { ErrorBanner } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../lib/auth-context';
import {
  listCitizenDocuments,
  listNotifications,
  listTrackedCases,
  untrackPublicCase,
  updateCitizenPreferences,
} from './api';

export function CitizenDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [lang, setLang] = useState<LanguageCode>(user?.preferredLanguage ?? 'en');

  const trackedQuery = useQuery({
    queryKey: ['citizen-tracked-cases'],
    queryFn: listTrackedCases,
  });
  const docsQuery = useQuery({
    queryKey: ['citizen-documents'],
    queryFn: listCitizenDocuments,
  });
  const notifQuery = useQuery({
    queryKey: ['citizen-notifications'],
    queryFn: listNotifications,
  });

  const langMutation = useMutation({
    mutationFn: (preferredLanguage: LanguageCode) =>
      updateCitizenPreferences({ preferredLanguage }),
    onSuccess: (res) => {
      setLang(res.preferredLanguage);
    },
  });

  const untrackMutation = useMutation({
    mutationFn: (caseId: string) => untrackPublicCase(caseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['citizen-tracked-cases'] });
    },
  });

  const tracked = trackedQuery.data ?? [];
  const docs = docsQuery.data ?? [];
  const unreadCount = notifQuery.data?.unreadCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Welcome, {user?.name ?? 'Citizen'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track public court cases, read notifications, and get plain-language explanations of your uploaded orders.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-slate-500" />
          <select
            aria-label="Preferred Language"
            value={lang}
            onChange={(e) => langMutation.mutate(e.target.value as LanguageCode)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-800"
          >
            <option value="en">English</option>
            <option value="hi">Hindi (हिन्दी)</option>
          </select>
          <Link
            to="/cases"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D4574A] px-3.5 text-sm font-medium text-[#FFF8F0] hover:bg-[#E36B5D]"
          >
            <Search className="h-4 w-4" />
            Search Cases
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Tracked Public Cases</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{tracked.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Uploaded Orders</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{docs.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Unread Notifications</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{unreadCount}</p>
        </div>
      </div>

      {trackedQuery.isError ? (
        <ErrorBanner message="Unable to load your tracked cases." />
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Tracked Public Cases</h2>
            <Link to="/cases" className="text-xs font-medium text-[#D4574A] hover:underline">
              Find another case
            </Link>
          </div>

          {tracked.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              You are not tracking any public cases yet. Search the public registry to follow a case.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {tracked.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#D4574A]">
                        {t.caseRecord.caseNumber}
                      </span>
                      <StatusBadge status={t.caseRecord.status} />
                    </div>
                    <p className="mt-0.5 text-sm font-medium text-slate-900">
                      {t.caseRecord.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t.caseRecord.courtName} ·{' '}
                      {t.caseRecord.nextHearingAt
                        ? `Next hearing: ${new Date(t.caseRecord.nextHearingAt).toLocaleDateString()}`
                        : 'No upcoming hearing'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/cases/${t.caseId}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Public View
                    </Link>
                    <button
                      type="button"
                      disabled={untrackMutation.isPending}
                      onClick={() => untrackMutation.mutate(t.caseId)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <BookmarkMinus className="h-3.5 w-3.5" />
                      Untrack
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Link
          to="/citizen/documents"
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 hover:border-[#D4574A]"
        >
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Plain-Language Order Explainer</h3>
            <p className="mt-1 text-xs text-slate-600">
              Upload a court order or notice PDF to get a plain English or Hindi summary with citations.
            </p>
          </div>
          <FileText className="h-5 w-5 text-[#D4574A]" />
        </Link>

        <Link
          to="/citizen/notifications"
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 hover:border-[#D4574A]"
        >
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Case Update Notifications</h3>
            <p className="mt-1 text-xs text-slate-600">
              {unreadCount > 0
                ? `${unreadCount} unread update(s) from your tracked cases.`
                : 'All caught up on your tracked case updates.'}
            </p>
          </div>
          <Bell className="h-5 w-5 text-[#D4574A]" />
        </Link>
      </div>
    </div>
  );
}
