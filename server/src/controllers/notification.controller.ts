import { createApiResponse } from '@devconnect/shared';
import type { Request, Response } from 'express';
import {
  getUnreadNotificationCount,
  getUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../services/notification.service.js';
import { AppError } from '../utils/errors.js';
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from '../validators/notification.validator.js';

function requireAuthUser(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export async function listNotifications(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const query = listNotificationsQuerySchema.parse(req.query);
  const payload = await getUserNotifications(userId, query);
  res.status(200).json(createApiResponse(payload, 'Notifications retrieved successfully'));
}

export async function getUnreadCount(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const unreadCount = await getUnreadNotificationCount(userId);
  res
    .status(200)
    .json(createApiResponse({ unreadCount }, 'Unread notification count retrieved successfully'));
}

export async function markRead(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { notificationId } = notificationIdParamSchema.parse(req.params);
  const payload = await markNotificationAsRead(userId, notificationId);
  res.status(200).json(createApiResponse(payload, 'Notification marked as read'));
}

export async function markAllRead(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const payload = await markAllNotificationsAsRead(userId);
  res.status(200).json(createApiResponse(payload, 'All notifications marked as read'));
}
