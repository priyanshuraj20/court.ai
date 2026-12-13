import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LandingPage } from './LandingPage';

vi.mock('../../lib/auth-context', () => ({
  useAuth: () => ({
    user: null,
  }),
}));

describe('LandingPage', () => {
  it('renders hero, problem, four frictions, workflow, staircase metrics, safety, CTA, and footer', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { name: /case files, hearings and orders\. in one place\./i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /court work is slow because information is scattered\./i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Late hearing records')).toBeInTheDocument();
    expect(screen.getByText('Register the case.')).toBeInTheDocument();
    expect(screen.getByText('19 of 19')).toBeInTheDocument();
    expect(screen.getAllByText('Measuring')).toHaveLength(2);
    expect(screen.getByText('People decide, AI drafts.')).toBeInTheDocument();

    const workspaceLinks = screen.getAllByRole('link', { name: 'Open workspace' });
    expect(workspaceLinks[0]).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Accept invitation' })).toHaveAttribute(
      'href',
      '/accept-invitation',
    );
  });
});
