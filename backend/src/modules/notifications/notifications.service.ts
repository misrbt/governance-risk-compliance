import type { NotificationType } from '@prisma/client';
import { prisma } from '../../db/prisma.js';

interface NotifyUsersInput {
  userIds: number[];
  type: NotificationType;
  message: string;
  link?: string;
}

export async function notifyUsers({ userIds, type, message, link }: NotifyUsersInput): Promise<void> {
  const uniqueUserIds = [...new Set(userIds)];
  if (uniqueUserIds.length === 0) return;

  await prisma.notification.createMany({
    data: uniqueUserIds.map((userId) => ({ userId, type, message, link: link ?? null })),
  });
}

export function listNotifications(userId: number, unreadOnly: boolean) {
  return prisma.notification.findMany({
    where: { userId, read: unreadOnly ? false : undefined },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export function unreadCount(userId: number): Promise<number> {
  return prisma.notification.count({ where: { userId, read: false } });
}

export async function markAsRead(id: number, userId: number): Promise<void> {
  await prisma.notification.updateMany({ where: { id, userId }, data: { read: true } });
}

export async function markAllAsRead(userId: number): Promise<void> {
  await prisma.notification.updateMany({ where: { userId, read: false }, data: { read: true } });
}
