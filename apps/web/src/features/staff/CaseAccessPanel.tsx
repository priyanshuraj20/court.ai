import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { EmptyState, ErrorBanner } from '../../components/FeedbackStates';
import { SelectInput } from '../../components/FormField';
import {
  fetchApprovedLawyers,
  fetchCaseAccessGrants,
  grantCaseLawyerAccess,
  revokeCaseAccessGrant,
} from './api';

export function CaseAccessPanel({
  caseId,
  onChanged,
}: {
  caseId: string;
  onChanged?: (msg: string) => void;
}) {
  const queryClient = useQueryClient();
  const [selectedLawyerId, setSelectedLawyerId] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const lawyersQuery = useQuery({
    queryKey: ['staff', 'approved-lawyers'],
    queryFn: fetchApprovedLawyers,
  });

  const grantsQuery = useQuery({
    queryKey: ['staff', 'case-grants', caseId],
    queryFn: () => fetchCaseAccessGrants(caseId),
  });

  const grantMut = useMutation({
    mutationFn: () =>
      grantCaseLawyerAccess(caseId, {
        lawyerUserId: selectedLawyerId,
        accessType: 'lawyer_representation',
      }),
    onSuccess: () => {
      setErrMsg(null);
      setSelectedLawyerId('');
      onChanged?.('Lawyer access granted.');
      void queryClient.invalidateQueries({ queryKey: ['staff', 'case-grants', caseId] });
      void queryClient.invalidateQueries({ queryKey: ['staff', 'case', caseId] });
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : 'Failed to grant access.'),
  });

  const revokeMut = useMutation({
    mutationFn: (grantId: string) => revokeCaseAccessGrant(caseId, grantId),
    onSuccess: () => {
      setErrMsg(null);
      onChanged?.('Lawyer access revoked.');
      void queryClient.invalidateQueries({ queryKey: ['staff', 'case-grants', caseId] });
      void queryClient.invalidateQueries({ queryKey: ['staff', 'case', caseId] });
    },
    onError: (err) => setErrMsg(err instanceof Error ? err.message : 'Failed to revoke access.'),
  });

  const grants = grantsQuery.data ?? [];
  const lawyers = lawyersQuery.data ?? [];

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="heading-editorial text-lg text-[#111111]">Lawyer Case Access</h2>
        <div className="flex items-center gap-2">
          <SelectInput
            value={selectedLawyerId}
            onChange={(e) => setSelectedLawyerId(e.target.value)}
          >
            <option value="">Select approved lawyer...</option>
            {lawyers.map((l) => (
              <option key={l.userId} value={l.userId}>
                {l.name} ({l.enrolmentNumber})
              </option>
            ))}
          </SelectInput>
          <button
            type="button"
            disabled={!selectedLawyerId || grantMut.isPending}
            onClick={() => grantMut.mutate()}
            className="shrink-0 rounded-full bg-[#111111] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            {grantMut.isPending ? 'Granting...' : 'Grant Access'}
          </button>
        </div>
      </div>

      {errMsg ? <ErrorBanner message={errMsg} /> : null}

      {grants.length === 0 ? (
        <EmptyState
          title="No lawyer access grants"
          description="Grant an approved Lawyer access to view shared documents and timeline."
        />
      ) : (
        <div className="rounded-xl border border-black/10 bg-white divide-y divide-black/10">
          {grants.map((g) => (
            <div key={g.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
              <div>
                <p className="font-medium text-slate-900">
                  {g.userName} ({g.userEmail})
                </p>
                <p className="text-slate-500">
                  {g.accessType.replace('_', ' ')} ·{' '}
                  {g.revokedAt ? `Revoked ${new Date(g.revokedAt).toLocaleDateString()}` : 'Active'}
                </p>
              </div>
              {!g.revokedAt ? (
                <button
                  type="button"
                  disabled={revokeMut.isPending}
                  onClick={() => revokeMut.mutate(g.id)}
                  className="rounded-full border border-red-200 px-3 py-1 font-medium text-red-700 hover:bg-red-50"
                >
                  Revoke
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
