import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { RegisterLicensePage } from './RegisterLicensePage';

const mockRegisterWithLicense = vi.fn();

vi.mock('../../lib/auth-context', () => ({
  useAuth: () => ({
    registerWithLicense: mockRegisterWithLicense,
  }),
}));

describe('RegisterLicensePage', () => {
  it('shows inline validation errors when submitting empty form', async () => {
    render(
      <MemoryRouter>
        <RegisterLicensePage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /activate account/i }));

    expect(await screen.findByText('Please enter your full name.')).toBeInTheDocument();
    expect(await screen.findByText('Please enter your invited email address.')).toBeInTheDocument();
    expect(await screen.findByText('Password must be at least 8 characters.')).toBeInTheDocument();
    expect(
      await screen.findByText('Please enter the full 16-character license key.'),
    ).toBeInTheDocument();
  });

  it('handles full 16-character paste into segmented key input and submits', async () => {
    mockRegisterWithLicense.mockResolvedValue({
      id: 'u-1',
      name: 'Justice Meera',
      email: 'judge@court.local',
      role: 'JUDGE',
      courtId: 'c-1',
      courtName: 'Alpha Court',
      status: 'active',
      preferredLanguage: 'en',
    });

    render(
      <MemoryRouter>
        <RegisterLicensePage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Full Name'), {
      target: { value: 'Justice Meera' },
    });
    fireEvent.change(screen.getByLabelText('Invited Email'), {
      target: { value: 'judge@court.local' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPass@123' },
    });

    const firstSegment = screen.getByLabelText('License key segment 1');
    fireEvent.paste(firstSegment, {
      clipboardData: { getData: () => 'ABCD-EFGH-JKLM-2345' },
    });

    fireEvent.click(screen.getByRole('button', { name: /activate account/i }));

    await waitFor(() => {
      expect(mockRegisterWithLicense).toHaveBeenCalledWith({
        licenseKey: 'ABCD-EFGH-JKLM-2345',
        name: 'Justice Meera',
        email: 'judge@court.local',
        password: 'StrongPass@123',
      });
    });
  });
});
