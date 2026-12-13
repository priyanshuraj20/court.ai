import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CourtAdminDashboardPage } from './CourtAdminDashboardPage';

vi.mock('./api', () => ({
  fetchCourtAdminDashboard: vi.fn().mockResolvedValue({
    court: {
      id: 'court-1',
      name: 'District Court of Bengaluru',
      code: 'BLR-DC-01',
      location: 'Bengaluru, Karnataka',
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    counts: {
      totalJudges: 4,
      activeJudges: 4,
      totalStaff: 6,
      activeStaff: 5,
      activeUsers: 9,
      inactiveUsers: 1,
      pendingLicenses: 2,
      expiredLicenses: 0,
    },
    recentAuditLogs: [
      {
        id: 'audit-1',
        actorUserId: 'ca-1',
        actorEmail: 'ca@court.local',
        courtId: 'court-1',
        courtName: 'District Court of Bengaluru',
        action: 'LICENSE_CREATED',
        targetType: 'license',
        targetId: 'lic-1',
        metadata: { role: 'JUDGE' },
        createdAt: '2026-01-02T00:00:00.000Z',
      },
    ],
  }),
}));

describe('CourtAdminDashboardPage', () => {
  it('renders court details, live statistics, and recent audit activity', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CourtAdminDashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('District Court of Bengaluru')).toBeInTheDocument();
    expect(screen.getByText('Total Judges')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('Total Court Staff')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('Pending Licenses')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('LICENSE_CREATED')).toBeInTheDocument();
  });
});
