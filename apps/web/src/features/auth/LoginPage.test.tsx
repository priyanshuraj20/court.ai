import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';

vi.mock('../../lib/auth-context', () => ({
  useAuth: () => ({
    login: vi.fn(),
  }),
}));

describe('LoginPage', () => {
  it('shows inline validation errors when submitting empty form', async () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Please enter your email.')).toBeInTheDocument();
    expect(await screen.findByText('Please enter your password.')).toBeInTheDocument();
  });
});
