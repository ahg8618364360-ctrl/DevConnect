import type {
  NotificationDto,
  NotificationRealtimePayload,
  NotificationsPayload,
  NotificationType,
} from '@devconnect/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { requireDatabase } from '../lib/prisma.js';
import { emitAllNotificationsRead, emitNotificationRead } from '../lib/socket.js';
import { AppError } from '../utils/errors.js';

const ACTOR_SELECT = {
  id: true,
  name: true,
  username: true,
  avatar: true,
} as const;

type NotificationRowWithActor = {
  id: string;
  recipientId: string;
  actorId: string | null;
  type: NotificationType;
  message: string;
  read: boolean;
  createdAt: Date;
  actor: {
    id: string;
    name: string;
    username: string;
    avatar: string | null;
  } | null;
};

function mapNotification(row: NotificationRowWithActor): NotificationDto {
  return {
    id: row.id,
    recipientId: row.recipientId,
    actorId: row.actorId,
    type: row.type,
    message: row.message,
    read: row.read,
    createdAt: row.createdAt.toISOString(),
    actor: row.actor,
  };
}

export async function createNotificationInTx(
  tx: Prisma.TransactionClient,
  input: {
    recipientId: string;
    actorId: string | null;
    type: NotificationType;
    message: string;
  },
): Promise<NotificationRealtimePayload> {
  const created = await tx.notification.create({
    data: {
      recipientId: input.recipientId,
      actorId: input.actorId,
      type: input.type,
      message: input.message,
    },
    include: {
      actor: { select: ACTOR_SELECT },
    },
  });

  const unreadCount = await tx.notification.count({
    where: { recipientId: input.recipientId, read: false },
  });

  return {
    notification: mapNotification(created),
    unreadCount,
  };
}

export async function getUserNotifications(
  userId: string,
  options?: { unreadOnly?: boolean; limit?: number },
): Promise<NotificationsPayload> {
  const prisma = requireDatabase();
  const limit = options?.limit ?? 50;

  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: {
        recipientId: userId,
        ...(options?.unreadOnly ? { read: false } : {}),
      },
      include: {
        actor: { select: ACTOR_SELECT },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
    prisma.notification.count({
      where: {
        recipientId: userId,
        read: false,
      },
    }),
  ]);

  return {
    notifications: rows.map(mapNotification),
    unreadCount,
  };
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const prisma = requireDatabase();
  return prisma.notification.count({
    where: {
      recipientId: userId,
      read: false,
    },
  });
}

export async function markNotificationAsRead(
  userId: string,
  notificationId: string,
): Promise<{ notification: NotificationDto; unreadCount: number }> {
  const prisma = requireDatabase();

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT 1 FROM "Notification" WHERE "id" = ${notificationId} FOR UPDATE`;

    const existing = await tx.notification.findUnique({
      where: { id: notificationId },
      include: { actor: { select: ACTOR_SELECT } },
    });

    if (!existing) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
    }

    if (existing.recipientId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only mark your own notifications as read');
    }

    const updated = existing.read
      ? existing
      : await tx.notification.update({
          where: { id: notificationId },
          data: { read: true },
          include: { actor: { select: ACTOR_SELECT } },
        });

    const unreadCount = await tx.notification.count({
      where: { recipientId: userId, read: false },
    });

    return {
      notification: mapNotification(updated),
      unreadCount,
    };
  });

  emitNotificationRead(userId, result.notification.id, result.unreadCount);
  return result;
}

export async function markAllNotificationsAsRead(
  userId: string,
): Promise<{ updatedCount: number; unreadCount: number }> {
  const prisma = requireDatabase();

  const updated = await prisma.notification.updateMany({
    where: {
      recipientId: userId,
      read: false,
    },
    data: { read: true },
  });

  emitAllNotificationsRead(userId, 0);
  return {
    updatedCount: updated.count,
    unreadCount: 0,
  };
}
