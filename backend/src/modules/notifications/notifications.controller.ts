import type { Response } from 'express';
import { getAuthUserId, type AuthenticatedRequest } from '../../middleware/auth.js';
import { listNotificationsQuerySchema } from './notifications.schema.js';
import * as notificationsService from './notifications.service.js';

export async function list(req: AuthenticatedRequest, res: Response): Promise<void> {
  const parsed = listNotificationsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid query parameters' });
    return;
  }
  const userId = getAuthUserId(req);
  const [notifications, unread] = await Promise.all([
    notificationsService.listNotifications(userId, parsed.data.unreadOnly),
    notificationsService.unreadCount(userId),
  ]);
  res.status(200).json({ notifications, unreadCount: unread });
}

export async function markRead(req: AuthenticatedRequest, res: Response): Promise<void> {
  await notificationsService.markAsRead(Number(req.params.id), getAuthUserId(req));
  res.status(204).send();
}

export async function markAllRead(req: AuthenticatedRequest, res: Response): Promise<void> {
  await notificationsService.markAllAsRead(getAuthUserId(req));
  res.status(204).send();
}
