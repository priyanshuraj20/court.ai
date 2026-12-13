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
  it('renders hero, problem, workflow, capabilities, four frictions, safety, CTA, and footer', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        name: /case records, documents and hearings\. all connected\./i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: /five challenges that make court workflows harder\./i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Fragmented case records')).toBeInTheDocument();
    expect(screen.getByText('Limited citizen visibility')).toBeInTheDocument();
    expect(screen.getByText('Hearing records are hard to search.')).toBeInTheDocument();
    expect(screen.getByText('Register the case.')).toBeInTheDocument();
    expect(screen.getByText('Role-based workspaces')).toBeInTheDocument();
    expect(screen.getByText('People make decisions. AI assists.')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Explore the workspace' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.getByRole('link', { name: 'Accept invitation' })).toHaveAttribute(
      'href',
      '/accept-invitation',
    );
  });
});
