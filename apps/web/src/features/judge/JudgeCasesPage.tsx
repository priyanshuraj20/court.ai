import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { CaseDTO, CaseStatus, CaseType } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/FeedbackStates';
import { SelectInput, TextInput } from '../../components/FormField';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchJudgeCases } from './api';

export function JudgeCasesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [caseType, setCaseType] = useState<CaseType | ''>('');
  const [status, setStatus] = useState<CaseStatus | ''>('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['judge', 'cases', page, search, caseType, status],
    queryFn: () => fetchJudgeCases({ page, pageSize: 10, search, caseType, status }),
  });

  const columns: ColumnDef<CaseDTO>[] = [
    {
      key: 'caseNumber',
      header: 'Case Number',
      render: (row) => (
        <Link to={`/judge/cases/${row.id}`} className="font-mono text-xs font-medium text-[#111111] hover:underline">
          {row.caseNumber}
        </Link>
      ),
    },
    {
      key: 'title',
      header: 'Title',
      render: (row) => (
        <div className="max-w-xs truncate text-sm text-slate-800">{row.title}</div>
      ),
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
          to={`/judge/cases/${row.id}`}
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
        <h1 className="heading-editorial text-2xl sm:text-3xl text-[#111111]">Assigned Cases</h1>
        <p className="mt-1 text-sm text-slate-600">
          Only cases explicitly assigned to you or granted by Court Staff are accessible.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <TextInput
          placeholder="Search case number or title..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />
        <SelectInput
          value={caseType}
          onChange={(e) => {
            setPage(1);
            setCaseType(e.target.value as CaseType | '');
          }}
        >
          <option value="">All case types</option>
          <option value="CIVIL">CIVIL</option>
          <option value="CRIMINAL">CRIMINAL</option>
          <option value="WRIT">WRIT</option>
          <option value="FAMILY">FAMILY</option>
          <option value="COMMERCIAL">COMMERCIAL</option>
          <option value="OTHER">OTHER</option>
        </SelectInput>
        <SelectInput
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value as CaseStatus | '');
          }}
        >
          <option value="">All statuses</option>
          <option value="filed">Filed</option>
          <option value="scrutiny">Scrutiny</option>
          <option value="listed">Listed</option>
          <option value="heard">Heard</option>
          <option value="order_reserved">Order Reserved</option>
          <option value="adjourned">Adjourned</option>
          <option value="disposed">Disposed</option>
        </SelectInput>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load assigned cases.'}
          onRetry={() => void refetch()}
        />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title="No matching assigned cases"
          description="Try clearing your filters or ask Court Staff to assign a case."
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
