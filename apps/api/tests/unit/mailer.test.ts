import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetEnvCache } from '../../src/config/env.js';

const mockSendMail = vi.fn();
vi.mock('nodemailer', () => ({
  default: {
    createTransport: vi.fn(() => ({
      sendMail: mockSendMail,
    })),
  },
}));

import { sendOnboardingEmail } from '../../src/config/mailer.js';

describe('Production Onboarding Mailer (Resend + SMTP)', () => {
  const baseEnv = {
    DATABASE_URL: 'postgresql://courtai:test@localhost:5432/courtai',
    ACCESS_TOKEN_SECRET: 'test-access-secret-must-be-at-least-32-chars',
    REFRESH_TOKEN_SECRET: 'test-refresh-secret-must-be-at-least-32-chars',
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    mockSendMail.mockReset();
    delete process.env.EMAIL_ENABLED;
    delete process.env.EMAIL_PROVIDER;
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    resetEnvCache();
  });

  it('returns disabled status when EMAIL_ENABLED=false', async () => {
    Object.assign(process.env, baseEnv, { EMAIL_ENABLED: 'false' });
    resetEnvCache();

    const res = await sendOnboardingEmail({
      to: 'admin@court.local',
      recipientRole: 'COURT_ADMIN',
      courtName: 'Alpha Court',
      actionUrl: 'http://localhost:5173/accept-invitation?token=abc',
      oneTimeSecret: 'abc',
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });

    expect(res).toEqual({ sent: false, provider: 'disabled' });
  });

  it('sends HTML onboarding email via Resend when configured', async () => {
    Object.assign(process.env, baseEnv, {
      EMAIL_ENABLED: 'true',
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_mock_key',
      EMAIL_FROM: 'COURT AI <onboarding@resend.dev>',
    });
    resetEnvCache();

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'email-123' }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const res = await sendOnboardingEmail({
      to: 'priyanshuraj2011005@gmail.com',
      recipientRole: 'JUDGE',
      courtName: 'District Court Bengaluru',
      actionUrl: 'http://localhost:5173/register/license?key=ABCD-2345-EFGH-6789',
      oneTimeSecret: 'ABCD-2345-EFGH-6789',
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });

    expect(res).toEqual({ sent: true, provider: 'resend' });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('falls back to SMTP when Resend rejects sandbox recipient and SMTP is configured', async () => {
    Object.assign(process.env, baseEnv, {
      EMAIL_ENABLED: 'true',
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_mock_key',
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_USER: 'sender@gmail.com',
      SMTP_PASS: 'app-password-16-ch',
    });
    resetEnvCache();

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ message: 'You can only send testing emails to your own email address.' }),
    });
    vi.stubGlobal('fetch', mockFetch);
    mockSendMail.mockResolvedValue({ messageId: 'smtp-1' });

    const res = await sendOnboardingEmail({
      to: 'code.priyanshu20@gmail.com',
      recipientRole: 'COURT_ADMIN',
      courtName: 'District Court Bengaluru',
      actionUrl: 'http://localhost:5173/accept-invitation?token=abc',
      oneTimeSecret: 'abc',
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });

    expect(res).toEqual({ sent: true, provider: 'smtp' });
    expect(mockSendMail).toHaveBeenCalledTimes(1);
  });

  it('returns non-fatal delivery failure reason when Resend rejects and no SMTP fallback exists', async () => {
    Object.assign(process.env, baseEnv, {
      EMAIL_ENABLED: 'true',
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_mock_key',
    });
    resetEnvCache();

    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ message: 'You can only send testing emails to your own email address.' }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const res = await sendOnboardingEmail({
      to: 'unverified@court.local',
      recipientRole: 'COURT_STAFF',
      courtName: 'Alpha Court',
      actionUrl: 'http://localhost:5173/register/license',
      oneTimeSecret: 'WXYZ-2345-ABCD-6789',
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });

    expect(res).toEqual({
      sent: false,
      provider: 'resend',
      reason: 'You can only send testing emails to your own email address.',
    });
  });
});
