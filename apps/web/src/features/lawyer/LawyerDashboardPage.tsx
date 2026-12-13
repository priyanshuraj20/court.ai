import { useQuery } from '@tanstack/react-query';
import { Clock, FileText, FolderKanban, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchLawyerDashboard, fetchLawyerStatus } from './api';

export function LawyerDashboardPage() {
  const statusQuery = useQuery({
    queryKey: ['lawyer', 'status'],
    queryFn: fetchLawyerStatus,
  });

  const dashboardQuery = useQuery({
    queryKey: ['lawyer', 'dashboard'],
    queryFn: fetchLawyerDashboard,
    enabled: statusQuery.data?.verificationStatus === 'approved',
  });

  if (statusQuery.isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (statusQuery.isError || !statusQuery.data) {
    return (
      <ErrorBanner
        message={
          statusQuery.error instanceof Error
            ? statusQuery.error.message
            : 'Unable to load Lawyer profile.'
        }
        onRetry={() => void statusQuery.refetch()}
      />
    );
  }

  const profile = statusQuery.data;

  if (profile.verificationStatus !== 'approved') {
    return (
      <div className="max-w-2xl rounded-xl border border-black/10 bg-white p-8 space-y-4">
        <div className="flex items-center gap-3">
          {profile.verificationStatus === 'pending' ? (
            <Clock className="h-6 w-6 text-amber-600" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-6 w-6 text-red-600" aria-hidden="true" />
          )}
          <div>
            <h1 className="heading-editorial text-2xl text-[#111111]">
              {profile.verificationStatus === 'pending'
                ? 'Verification Pending'
                : 'Verification Rejected'}
            </h1>
            <p className="text-xs text-slate-500">Enrolment: {profile.enrolmentNumber}</p>
          </div>
          <div className="ml-auto">
            <StatusBadge status={profile.verificationStatus} />
          </div>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">
          {profile.verificationStatus === 'pending'
            ? 'Your Lawyer account is awaiting Super Admin verification. Case access, private uploads, and AI research tools unlock automatically once approved.'
            : `Your verification request was rejected: ${profile.rejectionReason ?? 'No reason provided.'}`}
        </p>
      </div>
    );
  }

  if (dashboardQuery.isLoading) {
    return <LoadingSkeleton rows={5} />;
  }

  if (dashboardQuery.isError || !dashboardQuery.data) {
    return (
      <ErrorBanner
        message={
          dashboardQuery.error instanceof Error
            ? dashboardQuery.error.message
            : 'Failed to load Lawyer dashboard.'
        }
        onRetry={() => void dashboardQuery.refetch()}
      />
    );
  }

  const data = dashboardQuery.data;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">
            Counsel Workspace
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Bar Enrolment: <span className="font-mono font-medium">{data.enrolmentNumber}</span> ·{' '}
            Verified
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/lawyer/cases"
            className="rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-medium text-[#111111] hover:bg-slate-50"
          >
            Granted Cases
          </Link>
          <Link
            to="/lawyer/documents"
            className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-medium text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
          >
            Upload &amp; Research PDFs
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: 'Granted Cases', value: data.counts.grantedCases, icon: <FolderKanban className="h-4 w-4 text-slate-500" /> },
          { label: 'My Private PDFs', value: data.counts.privateDocuments, icon: <FileText className="h-4 w-4 text-slate-500" /> },
          { label: 'Indexed (Ready) PDFs', value: data.counts.readyDocuments, icon: <FileText className="h-4 w-4 text-slate-500" /> },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-black/10 border-t-2 border-t-[var(--accent)] bg-white p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{card.label}</span>
              {card.icon}
            </div>
            <p className="mt-3 heading-editorial text-3xl text-[#111111]">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#111111]">Recent Granted Cases</h2>
          {data.recentCases.length === 0 ? (
            <EmptyState
              title="No granted cases yet"
              description="Court Staff can grant you access to cases you represent."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentCases.map((c) => (
                <li key={c.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/lawyer/cases/${c.id}`}
                      className="text-sm font-medium text-[#111111] hover:underline block truncate"
                    >
                      {c.caseNumber}
                    </Link>
                    <p className="text-xs text-slate-500 truncate">{c.title}</p>
                  </div>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-black/10 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#111111]">Recent Private Documents</h2>
          {data.recentDocuments.length === 0 ? (
            <EmptyState
              title="No uploaded documents"
              description="Upload private PDFs for cited Q&A, summary, and clause extraction."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentDocuments.map((d) => (
                <li key={d.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111111] truncate">{d.title}</p>
                    <p className="text-xs text-slate-500">{d.documentType}</p>
                  </div>
                  <StatusBadge status={d.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
