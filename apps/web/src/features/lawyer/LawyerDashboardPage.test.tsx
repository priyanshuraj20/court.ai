import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LawyerDashboardPage } from './LawyerDashboardPage';

vi.mock('./api', () => ({
  fetchLawyerStatus: vi.fn().mockResolvedValue({
    id: 'lp-1',
    userId: 'u-1',
    name: 'Adv. Priya',
    email: 'lawyer@court.local',
    enrolmentNumber: 'KAR/1234/2021',
    verificationStatus: 'pending',
    reviewedBy: null,
    reviewedAt: null,
    rejectionReason: null,
    createdAt: '2026-12-13T00:00:00.000Z',
    updatedAt: '2026-12-13T00:00:00.000Z',
  }),
  fetchLawyerDashboard: vi.fn(),
}));

describe('LawyerDashboardPage', () => {
  it('shows pending verification banner when lawyer is not yet approved', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <LawyerDashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Verification Pending/i)).toBeInTheDocument();
    expect(screen.getByText(/KAR\/1234\/2021/)).toBeInTheDocument();
  });
});
