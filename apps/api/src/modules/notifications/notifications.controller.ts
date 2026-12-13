import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notifications.service.js';

const notificationIdParamsSchema = z.object({
  id: z.string().uuid('Invalid notification ID'),
});

export async function listNotificationsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await listUserNotifications(req.auth!.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationReadHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = notificationIdParamsSchema.parse(req.params);
    const data = await markNotificationRead(req.auth!.id, id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsReadHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await markAllNotificationsRead(req.auth!.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
