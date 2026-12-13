import type { EmailDeliveryStatusDTO } from '@court-ai/shared-types';
import nodemailer from 'nodemailer';
import { getEnv, type AppEnv } from './env.js';
import { logger } from './logger.js';

export interface SendOnboardingEmailParams {
  to: string;
  recipientRole: 'COURT_ADMIN' | 'JUDGE' | 'COURT_STAFF';
  courtName: string;
  actionUrl: string;
  oneTimeSecret: string;
  expiresAt: Date;
  correlationId?: string;
}

type MailProviderName = 'resend' | 'smtp';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRoleTitle(role: SendOnboardingEmailParams['recipientRole']): string {
  if (role === 'COURT_ADMIN') return 'Court Admin';
  if (role === 'JUDGE') return 'Judge';
  return 'Court Staff';
}

function buildOnboardingEmailHtml(params: SendOnboardingEmailParams): string {
  const roleLabel = formatRoleTitle(params.recipientRole);
  const secretLabel =
    params.recipientRole === 'COURT_ADMIN' ? 'One-Time Invitation Token' : 'One-Time License Key';
  const ctaLabel =
    params.recipientRole === 'COURT_ADMIN'
      ? 'Accept Court Admin Invitation'
      : 'Complete Registration';

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111111; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 12px;">
      <div style="font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b;">
        COURT AI · Educational Prototype
      </div>
      <h1 style="font-size: 22px; font-weight: 600; margin: 12px 0 8px;">
        ${escapeHtml(roleLabel)} Onboarding — ${escapeHtml(params.courtName)}
      </h1>
      <p style="font-size: 14px; line-height: 1.6; color: #334155;">
        You have been issued a single-use ${escapeHtml(roleLabel)} credential for
        <strong>${escapeHtml(params.courtName)}</strong>.
        This credential expires on <strong>${escapeHtml(params.expiresAt.toUTCString())}</strong>.
      </p>
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(params.actionUrl)}" style="display: inline-block; background: #000000; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 500; padding: 12px 24px; border-radius: 9999px;">
          ${escapeHtml(ctaLabel)}
        </a>
      </p>
      <div style="background: #fafafa; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;">
        <div style="font-size: 11px; font-weight: 600; text-transform: uppercase; color: #64748b; margin-bottom: 4px;">
          ${escapeHtml(secretLabel)}
        </div>
        <code style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; color: #0f172a; word-break: break-all;">
          ${escapeHtml(params.oneTimeSecret)}
        </code>
      </div>
      <p style="font-size: 12px; color: #64748b; line-height: 1.5;">
        If the button does not work, copy this link into your browser:<br />
        <span style="word-break: break-all;">${escapeHtml(params.actionUrl)}</span>
      </p>
    </div>
  `.trim();
}

function buildOnboardingEmailText(params: SendOnboardingEmailParams): string {
  const roleLabel = formatRoleTitle(params.recipientRole);
  return [
    `COURT AI — ${roleLabel} Onboarding (${params.courtName})`,
    `Expires: ${params.expiresAt.toUTCString()}`,
    `Link: ${params.actionUrl}`,
    `Credential: ${params.oneTimeSecret}`,
  ].join('\n');
}

async function sendViaResend(
  env: AppEnv,
  params: SendOnboardingEmailParams,
  subject: string,
  html: string,
  text: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!env.RESEND_API_KEY) {
    return { ok: false, reason: 'RESEND_API_KEY is not configured.' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [params.to],
        subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      const errBody = (await response.json().catch(() => null)) as { message?: string } | null;
      return {
        ok: false,
        reason:
          errBody?.message ?? `Resend returned HTTP ${response.status}. Verify sender/recipient settings.`,
      };
    }

    return { ok: true };
  } catch {
    return { ok: false, reason: 'Unable to reach Resend API.' };
  }
}

async function sendViaSmtp(
  env: AppEnv,
  params: SendOnboardingEmailParams,
  subject: string,
  html: string,
  text: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    return { ok: false, reason: 'SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured.' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });

    const fromAddress = env.EMAIL_FROM.includes('onboarding@resend.dev')
      ? `COURT AI <${env.SMTP_USER}>`
      : env.EMAIL_FROM;

    await transporter.sendMail({
      from: fromAddress,
      to: params.to,
      subject,
      text,
      html,
    });

    return { ok: true };
  } catch (err) {
    logger.warn(
      { err, recipientRole: params.recipientRole, correlationId: params.correlationId },
      'SMTP email delivery failed',
    );
    return { ok: false, reason: 'SMTP delivery failed. Check SMTP host/app-password settings.' };
  }
}

export async function sendOnboardingEmail(
  params: SendOnboardingEmailParams,
): Promise<EmailDeliveryStatusDTO> {
  const env = getEnv();
  if (!env.EMAIL_ENABLED) {
    return { sent: false, provider: 'disabled' };
  }

  const roleLabel = formatRoleTitle(params.recipientRole);
  const subject = `COURT AI: ${roleLabel} onboarding for ${params.courtName}`;
  const html = buildOnboardingEmailHtml(params);
  const text = buildOnboardingEmailText(params);

  const primary: MailProviderName = env.EMAIL_PROVIDER;
  const fallback: MailProviderName = primary === 'resend' ? 'smtp' : 'resend';

  const isConfigured = (p: MailProviderName): boolean =>
    p === 'resend'
      ? Boolean(env.RESEND_API_KEY)
      : Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

  const attemptOrder: MailProviderName[] = [primary];
  if (isConfigured(fallback)) {
    attemptOrder.push(fallback);
  }

  let lastReason = 'No email provider configured.';
  for (const provider of attemptOrder) {
    const result =
      provider === 'resend'
        ? await sendViaResend(env, params, subject, html, text)
        : await sendViaSmtp(env, params, subject, html, text);

    if (result.ok) {
      logger.info(
        { provider, recipientRole: params.recipientRole, correlationId: params.correlationId },
        'Onboarding email sent',
      );
      return { sent: true, provider };
    }

    lastReason = result.reason;
    logger.warn(
      { provider, reason: result.reason, recipientRole: params.recipientRole, correlationId: params.correlationId },
      'Email provider attempt failed',
    );
  }

  return { sent: false, provider: primary, reason: lastReason };
}
