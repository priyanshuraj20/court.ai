import { useQuery } from '@tanstack/react-query';
import { FolderPlus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { CaseDTO, CaseStatus, CaseType } from '@court-ai/shared-types';
import { DataTable, Pagination, type ColumnDef } from '../../components/DataTable';
import {
  EmptyState,
  ErrorBanner,
  LoadingSkeleton,
  SuccessBanner,
} from '../../components/FeedbackStates';
import { SelectInput, TextInput } from '../../components/FormField';
import { StatusBadge } from '../../components/StatusBadge';
import { fetchCases } from './api';
import { RegisterCaseModal } from './RegisterCaseModal';

export function CasesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [caseType, setCaseType] = useState<CaseType | ''>('');
  const [status, setStatus] = useState<CaseStatus | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['staff', 'cases', page, search, caseType, status, fromDate, toDate],
    queryFn: () =>
      fetchCases({
        page,
        pageSize: 15,
        search,
        caseType,
        status,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }),
  });

  const columns: ColumnDef<CaseDTO>[] = [
    {
      key: 'caseNumber',
      header: 'Case Number',
      render: (c) => (
        <Link
          to={`/court-staff/cases/${c.id}`}
          className="font-mono text-xs font-medium text-[#111111] underline underline-offset-4 hover:text-[var(--accent)]"
        >
          {c.caseNumber}
        </Link>
      ),
    },
    { key: 'title', header: 'Title', render: (c) => <span className="font-medium">{c.title}</span> },
    { key: 'caseType', header: 'Type', render: (c) => <span className="text-xs">{c.caseType}</span> },
    {
      key: 'judge',
      header: 'Assigned Judge',
      render: (c) => c.assignedJudgeName ?? <span className="text-xs text-slate-400">Unassigned</span>,
    },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
    {
      key: 'visibility',
      header: 'Visibility',
      render: (c) => <StatusBadge status={c.visibility} />,
    },
    {
      key: 'filingDate',
      header: 'Filed',
      render: (c) => <span className="text-xs text-slate-500">{c.filingDate}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-editorial text-3xl text-[#111111]">Cases</h1>
          <p className="mt-1 text-sm text-slate-600">
            Register, search, and manage cases assigned to your court.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-[#21201D] transition-colors"
        >
          <FolderPlus className="h-4 w-4" aria-hidden="true" />
          Register Case
        </button>
      </div>

      {banner ? <SuccessBanner message={banner} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <TextInput
          aria-label="Search cases"
          placeholder="Search case number or title..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="max-w-xs"
        />
        <SelectInput
          aria-label="Filter by case type"
          value={caseType}
          onChange={(e) => {
            setCaseType(e.target.value as CaseType | '');
            setPage(1);
          }}
          className="max-w-[160px]"
        >
          <option value="">All types</option>
          <option value="CIVIL">CIVIL</option>
          <option value="CRIMINAL">CRIMINAL</option>
          <option value="WRIT">WRIT</option>
          <option value="FAMILY">FAMILY</option>
          <option value="COMMERCIAL">COMMERCIAL</option>
          <option value="OTHER">OTHER</option>
        </SelectInput>
        <SelectInput
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as CaseStatus | '');
            setPage(1);
          }}
          className="max-w-[170px]"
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
        <TextInput
          aria-label="Filing date from"
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          className="max-w-[160px]"
        />
        <TextInput
          aria-label="Filing date to"
          type="date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value);
            setPage(1);
          }}
          className="max-w-[160px]"
        />
      </div>

      {isLoading ? <LoadingSkeleton rows={6} /> : null}
      {isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load cases'}
          onRetry={() => void refetch()}
        />
      ) : null}

      {!isLoading && !isError && data ? (
        data.data.length === 0 ? (
          <EmptyState
            title="No cases match these filters"
            description="Register a new case to begin tracking hearings and documents."
            action={
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="rounded-full bg-black px-4 py-2 text-xs font-medium text-white hover:bg-[#21201D]"
              >
                Register Case
              </button>
            }
          />
        ) : (
          <div className="space-y-4">
            <DataTable columns={columns} items={data.data} getKey={(c) => c.id} />
            <Pagination meta={data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}

      <RegisterCaseModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(created) => {
          setModalOpen(false);
          setBanner(`Registered case ${created.caseNumber}.`);
        }}
      />
    </div>
  );
}
