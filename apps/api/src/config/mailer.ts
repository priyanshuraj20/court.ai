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

    const fromAddress =
      env.EMAIL_FROM === 'COURT AI <no-reply@courtai.local>' || env.EMAIL_FROM.includes('resend.dev')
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

  const result = await sendViaSmtp(env, params, subject, html, text);
  if (result.ok) {
    logger.info(
      { provider: 'smtp', recipientRole: params.recipientRole, correlationId: params.correlationId },
      'Onboarding email sent via Nodemailer SMTP',
    );
    return { sent: true, provider: 'smtp' };
  }

  return { sent: false, provider: 'smtp', reason: result.reason };
}

export async function sendCitizenNotificationEmail(params: {
  to: string;
  subject: string;
  bodyText: string;
}): Promise<boolean> {
  const env = getEnv();
  if (!env.EMAIL_ENABLED || !env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.EMAIL_FROM) {
    return false;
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
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });

    await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: params.to,
      subject: params.subject,
      text: params.bodyText,
      html: `<div style="font-family:sans-serif;max-width:540px;margin:0 auto;padding:20px;border:1px solid #e5e7eb;border-radius:10px;">
        <p style="font-size:12px;text-transform:uppercase;color:#64748b;margin:0 0 8px;">COURT AI · Public Case Update</p>
        <h2 style="font-size:18px;margin:0 0 12px;">${escapeHtml(params.subject)}</h2>
        <p style="font-size:14px;line-height:1.5;color:#1e293b;">${escapeHtml(params.bodyText)}</p>
      </div>`,
    });
    return true;
  } catch (err) {
    logger.warn({ err }, 'Citizen notification email failed');
    return false;
  }
}
