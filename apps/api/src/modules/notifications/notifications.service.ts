import type { NotificationDTO } from '@court-ai/shared-types';
import { sendCitizenNotificationEmail } from '../../config/mailer.js';
import { logger } from '../../config/logger.js';
import { prisma } from '../../config/db.js';
import { NotFoundError } from '../../utils/errors.js';

function mapNotification(row: {
  id: string;
  caseId: string | null;
  eventId: string | null;
  channel: 'in_app' | 'email';
  title: string;
  bodySafe: string;
  deliveryStatus: 'pending' | 'sent' | 'failed';
  readAt: Date | null;
  sentAt: Date | null;
  createdAt: Date;
}): NotificationDTO {
  return {
    id: row.id,
    caseId: row.caseId,
    eventId: row.eventId,
    channel: row.channel,
    title: row.title,
    bodySafe: row.bodySafe,
    deliveryStatus: row.deliveryStatus,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    sentAt: row.sentAt ? row.sentAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function dispatchPublicCaseNotifications(params: {
  caseId: string;
  eventId: string;
  title: string;
  bodySafe: string;
}): Promise<void> {
  const caseRecord = await prisma.case.findFirst({
    where: { id: params.caseId, visibility: 'public' },
    select: { id: true, caseNumber: true },
  });
  if (!caseRecord) return;

  const trackers = await prisma.caseTracking.findMany({
    where: {
      caseId: params.caseId,
      citizen: { status: 'active' },
    },
    include: {
      citizen: { select: { id: true, email: true } },
    },
  });

  for (const tracker of trackers) {
    const prefs = (tracker.notificationPreferencesJson ?? {}) as {
      inApp?: boolean;
      email?: boolean;
    };

    if (prefs.inApp !== false) {
      const dedupeKey = `in_app:${params.eventId}:${tracker.citizenUserId}`;
      try {
        await prisma.notification.create({
          data: {
            recipientId: tracker.citizenUserId,
            caseId: params.caseId,
            eventId: params.eventId,
            channel: 'in_app',
            title: params.title.slice(0, 200),
            bodySafe: params.bodySafe.slice(0, 500),
            dedupeKey,
            deliveryStatus: 'sent',
            attemptCount: 1,
            sentAt: new Date(),
          },
        });
      } catch (err) {
        // Ignore duplicate notification key (idempotent)
        logger.debug({ err, dedupeKey }, 'Skipped duplicate in-app notification');
      }
    }

    if (prefs.email === true) {
      const dedupeKey = `email:${params.eventId}:${tracker.citizenUserId}`;
      try {
        const existing = await prisma.notification.findUnique({ where: { dedupeKey } });
        if (!existing) {
          const sent = await sendCitizenNotificationEmail({
            to: tracker.citizen.email,
            subject: params.title.slice(0, 200),
            bodyText: params.bodySafe.slice(0, 500),
          });
          await prisma.notification.create({
            data: {
              recipientId: tracker.citizenUserId,
              caseId: params.caseId,
              eventId: params.eventId,
              channel: 'email',
              title: params.title.slice(0, 200),
              bodySafe: params.bodySafe.slice(0, 500),
              dedupeKey,
              deliveryStatus: sent ? 'sent' : 'failed',
              attemptCount: 1,
              sentAt: sent ? new Date() : null,
            },
          });
        }
      } catch (err) {
        logger.warn({ err, dedupeKey }, 'Failed to record email notification');
      }
    }
  }
}

export async function listUserNotifications(userId: string): Promise<{
  notifications: NotificationDTO[];
  unreadCount: number;
}> {
  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { recipientId: userId, channel: 'in_app' },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.notification.count({
      where: { recipientId: userId, channel: 'in_app', readAt: null },
    }),
  ]);

  return {
    notifications: rows.map(mapNotification),
    unreadCount,
  };
}

export async function markNotificationRead(
  userId: string,
  notificationId: string,
): Promise<NotificationDTO> {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, recipientId: userId },
  });
  if (!existing) {
    throw new NotFoundError('Notification not found');
  }

  const updated = await prisma.notification.update({
    where: { id: notificationId },
    data: { readAt: existing.readAt ?? new Date() },
  });

  return mapNotification(updated);
}

export async function markAllNotificationsRead(userId: string): Promise<{ updatedCount: number }> {
  const res = await prisma.notification.updateMany({
    where: { recipientId: userId, channel: 'in_app', readAt: null },
    data: { readAt: new Date() },
  });
  return { updatedCount: res.count };
}
