import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { JudgeDashboardPage } from './JudgeDashboardPage';

vi.mock('./api', () => ({
  fetchJudgeDashboard: vi.fn().mockResolvedValue({
    court: {
      id: 'court-1',
      name: 'District Court Bengaluru',
      code: 'BLR-DC-01',
      location: 'Bengaluru',
      status: 'active',
    },
    counts: {
      assignedCases: 4,
      todayHearings: 2,
      upcomingHearings: 3,
      pendingTranscriptReviews: 1,
      pendingSummaryReviews: 1,
    },
    todayHearingsList: [
      {
        id: 'h-1',
        caseId: 'c-1',
        caseNumber: 'BLR-DC-01/CIVIL/2026/00001',
        caseTitle: 'State vs. Verma',
        judgeId: 'j-1',
        judgeName: 'Hon. Judge',
        scheduledAt: '2026-12-13T10:30:00.000Z',
        courtroom: 'Hall 1',
        purpose: 'Arguments',
        status: 'scheduled',
        rescheduledFromId: null,
        visibility: 'restricted',
        createdAt: '2026-12-12T00:00:00.000Z',
        updatedAt: '2026-12-12T00:00:00.000Z',
      },
    ],
    upcomingHearingsList: [],
    recentAssignedCases: [],
  }),
}));

describe('JudgeDashboardPage', () => {
  it('renders court header, Judge KPI counts, and today hearings', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <JudgeDashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Judicial Workspace/i)).toBeInTheDocument();
    expect(screen.getByText(/District Court Bengaluru/)).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText(/BLR-DC-01\/CIVIL\/2026\/00001/)).toBeInTheDocument();
  });
});
