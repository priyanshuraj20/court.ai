import type { EmailDeliveryStatusDTO } from '@court-ai/shared-types';
import { getEnv } from './env.js';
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

export async function sendOnboardingEmail(
  params: SendOnboardingEmailParams,
): Promise<EmailDeliveryStatusDTO> {
  const env = getEnv();
  if (!env.EMAIL_ENABLED) {
    return { sent: false, provider: 'disabled' };
  }

  if (!env.RESEND_API_KEY) {
    logger.warn(
      { correlationId: params.correlationId, provider: env.EMAIL_PROVIDER },
      'EMAIL_ENABLED=true but RESEND_API_KEY is missing',
    );
    return {
      sent: false,
      provider: 'resend',
      reason: 'Email delivery is enabled, but RESEND_API_KEY is not configured.',
    };
  }

  const roleLabel = formatRoleTitle(params.recipientRole);
  const subject = `COURT AI: ${roleLabel} onboarding for ${params.courtName}`;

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
        html: buildOnboardingEmailHtml(params),
      }),
    });

    if (!response.ok) {
      const errBody = (await response.json().catch(() => null)) as { message?: string } | null;
      const reason =
        errBody?.message ?? `Resend returned HTTP ${response.status}. Verify sender/recipient settings.`;
      logger.warn(
        {
          status: response.status,
          recipientRole: params.recipientRole,
          reason,
          correlationId: params.correlationId,
        },
        'Resend email delivery rejected',
      );
      return { sent: false, provider: 'resend', reason };
    }

    logger.info(
      { recipientRole: params.recipientRole, correlationId: params.correlationId },
      'Onboarding email sent via Resend',
    );
    return { sent: true, provider: 'resend' };
  } catch (err) {
    logger.warn(
      { err, recipientRole: params.recipientRole, correlationId: params.correlationId },
      'Failed to reach Resend email API',
    );
    return {
      sent: false,
      provider: 'resend',
      reason: 'Unable to reach Resend API. Use the copied link below instead.',
    };
  }
}
