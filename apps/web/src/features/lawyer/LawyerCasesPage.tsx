import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { CaseDTO } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { TextInput } from '../../components/FormField';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchLawyerCases } from './api';

export function LawyerCasesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['lawyer', 'cases', page, search],
    queryFn: () => fetchLawyerCases({ page, pageSize: 10, search }),
  });

  const columns: ColumnDef<CaseDTO>[] = [
    {
      key: 'caseNumber',
      header: 'Case Number',
      render: (row) => (
        <Link
          to={`/lawyer/cases/${row.id}`}
          className="font-mono text-xs font-medium text-[#111111] hover:underline"
        >
          {row.caseNumber}
        </Link>
      ),
    },
    {
      key: 'title',
      header: 'Title',
      render: (row) => <span className="text-sm text-slate-800">{row.title}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => <span className="text-xs text-slate-600">{row.caseType}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Workspace',
      render: (row) => (
        <Link
          to={`/lawyer/cases/${row.id}`}
          className="text-xs font-medium text-[var(--accent)] hover:underline"
        >
          Open Case →
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">Granted Cases</h1>
        <p className="mt-1 text-sm text-slate-600">
          Cases where Court Staff have granted your representation or read-only access.
        </p>
      </div>

      <div className="max-w-sm">
        <TextInput
          placeholder="Search case number or title..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load granted cases.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title="No granted cases"
          description="Ask Court Staff to grant your verified Lawyer account access to a case."
        />
      ) : (
        <div className="space-y-4">
          <DataTable columns={columns} items={data.data} getKey={(r) => r.id} />
          <Pagination meta={data.meta} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
