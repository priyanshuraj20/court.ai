import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { HearingDTO } from '@court-ai/shared-types';
import { ScheduleHearingModal } from './ScheduleHearingModal';

vi.mock('./api', () => ({
  createHearing: vi.fn(),
  updateHearing: vi.fn(),
  fetchCourtJudges: vi.fn().mockResolvedValue([
    { id: 'judge-1', name: 'Justice Meera Nair', email: 'meera@court.local' },
  ]),
  fetchCases: vi.fn().mockResolvedValue({ data: [], meta: { page: 1, pageSize: 50, total: 0, totalPages: 1 } }),
}));

describe('ScheduleHearingModal', () => {
  it('syncs form fields when rescheduleFrom changes across opens', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const hearing: HearingDTO = {
      id: 'h-1',
      caseId: 'c-1',
      caseNumber: 'BLR-DC-01/CIVIL/2026/00001',
      caseTitle: 'Ramesh v. State',
      judgeId: 'judge-1',
      judgeName: 'Justice Meera Nair',
      scheduledAt: '2026-12-20T05:00:00.000Z',
      courtroom: 'Hall 4B',
      purpose: 'Final Arguments',
      status: 'scheduled',
      rescheduledFromId: null,
      visibility: 'public',
      createdAt: '2026-12-13T00:00:00.000Z',
      updatedAt: '2026-12-13T00:00:00.000Z',
    };

    const { rerender } = render(
      <QueryClientProvider client={qc}>
        <ScheduleHearingModal
          open={false}
          rescheduleFrom={null}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />
      </QueryClientProvider>,
    );

    rerender(
      <QueryClientProvider client={qc}>
        <ScheduleHearingModal
          open
          rescheduleFrom={hearing}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByDisplayValue('Hall 4B')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Final Arguments')).toBeInTheDocument();
    const judgeSelect = screen.getByLabelText('Presiding Judge') as HTMLSelectElement;
    await waitFor(() => {
      expect(judgeSelect.value).toBe('judge-1');
    });
  });
});
