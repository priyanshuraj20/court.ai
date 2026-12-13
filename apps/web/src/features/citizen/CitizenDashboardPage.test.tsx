import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CitizenDashboardPage } from './CitizenDashboardPage';

vi.mock('../../lib/auth-context', () => ({
  useAuth: () => ({
    user: {
      id: 'cit-1',
      name: 'Asha Verma',
      email: 'asha@example.com',
      role: 'CITIZEN',
      preferredLanguage: 'en',
      court: null,
    },
  }),
}));

vi.mock('./api', () => ({
  listTrackedCases: vi.fn().mockResolvedValue([]),
  listCitizenDocuments: vi.fn().mockResolvedValue([]),
  listNotifications: vi.fn().mockResolvedValue({ notifications: [], unreadCount: 2 }),
  updateCitizenPreferences: vi.fn().mockResolvedValue({ preferredLanguage: 'hi' }),
  untrackPublicCase: vi.fn().mockResolvedValue(undefined),
}));

describe('CitizenDashboardPage', () => {
  it('renders citizen greeting, language selector, and unread notification summary', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CitizenDashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Welcome, Asha Verma')).toBeInTheDocument();
    expect(screen.getByLabelText('Preferred Language')).toBeInTheDocument();
    expect(await screen.findByText('2 unread update(s) from your tracked cases.')).toBeInTheDocument();
  });
});
