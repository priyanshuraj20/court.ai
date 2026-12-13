import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { StaffDashboardPage } from './StaffDashboardPage';

vi.mock('./useDocumentSocket', () => ({
  useDocumentSocket: vi.fn(),
}));

vi.mock('./api', () => ({
  fetchStaffDashboard: vi.fn().mockResolvedValue({
    court: {
      id: 'court-1',
      name: 'District Court of Bengaluru',
      code: 'BLR-DC-01',
      location: 'Bengaluru, Karnataka',
      status: 'active',
    },
    counts: {
      totalCases: 12,
      activeCases: 10,
      pendingScrutinyCases: 3,
      todayHearings: 2,
      upcomingHearings: 5,
      pendingOrFailedDocuments: 1,
    },
    todayHearingsList: [
      {
        id: 'h-1',
        caseId: 'c-1',
        caseNumber: 'BLR-DC-01/CIVIL/2026/00001',
        caseTitle: 'Ramesh v. State',
        judgeId: 'j-1',
        judgeName: 'Justice Meera Nair',
        scheduledAt: '2026-12-13T10:30:00.000Z',
        courtroom: 'Courtroom 1',
        purpose: 'Arguments',
        status: 'scheduled',
        rescheduledFromId: null,
        visibility: 'restricted',
        createdAt: '2026-12-13T00:00:00.000Z',
        updatedAt: '2026-12-13T00:00:00.000Z',
      },
    ],
    upcomingHearingsList: [],
    recentCases: [],
    pendingDocuments: [],
  }),
}));

describe('StaffDashboardPage', () => {
  it('renders court details, live case/hearing/document counts, and today hearings', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <StaffDashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('District Court of Bengaluru')).toBeInTheDocument();
    expect(screen.getByText('Total Cases')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('BLR-DC-01/CIVIL/2026/00001')).toBeInTheDocument();
    expect(screen.getByText('Justice Meera Nair')).toBeInTheDocument();
  });
});
