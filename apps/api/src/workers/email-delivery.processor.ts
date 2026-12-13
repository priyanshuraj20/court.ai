import type { Job } from 'bullmq';
import { UnrecoverableError } from 'bullmq';
import { logger } from '../config/logger.js';
import { sendOnboardingEmail } from '../config/mailer.js';
import type { EmailDeliveryJobData } from '../config/queue.js';

export async function processEmailDeliveryJob(job: Job<EmailDeliveryJobData>): Promise<void> {
  const { to, recipientRole, courtName, actionUrl, oneTimeSecret, expiresAtIso, correlationId } =
    job.data;

  logger.info(
    { jobId: job.id, recipientRole, correlationId },
    'Processing onboarding email delivery job',
  );

  const result = await sendOnboardingEmail({
    to,
    recipientRole,
    courtName,
    actionUrl,
    oneTimeSecret,
    expiresAt: new Date(expiresAtIso),
    correlationId,
  });

  if (result.provider === 'disabled') {
    return;
  }

  if (!result.sent) {
    const reason = result.reason ?? 'SMTP delivery failed';
    // Do not retry permanent SMTP authentication/configuration errors
    if (reason.toLowerCase().includes('auth') || reason.toLowerCase().includes('credentials')) {
      throw new UnrecoverableError(reason);
    }
    throw new Error(reason);
  }
}
