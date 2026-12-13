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

describe('Production Onboarding Mailer (Nodemailer SMTP)', () => {
  const baseEnv = {
    DATABASE_URL: 'postgresql://courtai:test@localhost:5432/courtai',
    ACCESS_TOKEN_SECRET: 'test-access-secret-must-be-at-least-32-chars',
    REFRESH_TOKEN_SECRET: 'test-refresh-secret-must-be-at-least-32-chars',
  };

  afterEach(() => {
    mockSendMail.mockReset();
    delete process.env.EMAIL_ENABLED;
    delete process.env.EMAIL_PROVIDER;
    delete process.env.EMAIL_FROM;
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

  it('sends HTML onboarding email via Nodemailer SMTP when configured', async () => {
    Object.assign(process.env, baseEnv, {
      EMAIL_ENABLED: 'true',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_USER: 'court.ai.org@gmail.com',
      SMTP_PASS: 'app-password-16-ch',
    });
    resetEnvCache();
    mockSendMail.mockResolvedValue({ messageId: 'smtp-1' });

    const res = await sendOnboardingEmail({
      to: 'code.priyanshu20@gmail.com',
      recipientRole: 'JUDGE',
      courtName: 'District Court Bengaluru',
      actionUrl: 'http://localhost:5173/register/license?key=ABCD-2345-EFGH-6789',
      oneTimeSecret: 'ABCD-2345-EFGH-6789',
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });

    expect(res).toEqual({ sent: true, provider: 'smtp' });
    expect(mockSendMail).toHaveBeenCalledTimes(1);
  });

  it('returns non-fatal delivery failure reason when SMTP credentials are missing', async () => {
    Object.assign(process.env, baseEnv, {
      EMAIL_ENABLED: 'true',
      EMAIL_PROVIDER: 'smtp',
    });
    resetEnvCache();

    const res = await sendOnboardingEmail({
      to: 'staff@court.local',
      recipientRole: 'COURT_STAFF',
      courtName: 'Alpha Court',
      actionUrl: 'http://localhost:5173/register/license',
      oneTimeSecret: 'WXYZ-2345-ABCD-6789',
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });

    expect(res).toEqual({
      sent: false,
      provider: 'smtp',
      reason: 'SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured.',
    });
  });

  it('returns non-fatal delivery failure reason when SMTP transport rejects', async () => {
    Object.assign(process.env, baseEnv, {
      EMAIL_ENABLED: 'true',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_USER: 'court.ai.org@gmail.com',
      SMTP_PASS: 'bad-password',
    });
    resetEnvCache();
    mockSendMail.mockRejectedValue(new Error('Invalid login'));

    const res = await sendOnboardingEmail({
      to: 'staff@court.local',
      recipientRole: 'COURT_STAFF',
      courtName: 'Alpha Court',
      actionUrl: 'http://localhost:5173/register/license',
      oneTimeSecret: 'WXYZ-2345-ABCD-6789',
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });

    expect(res).toEqual({
      sent: false,
      provider: 'smtp',
      reason: 'SMTP delivery failed. Check SMTP host/app-password settings.',
    });
  });
});
