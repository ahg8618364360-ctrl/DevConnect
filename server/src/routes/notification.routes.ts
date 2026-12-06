import { Router } from 'express';
import {
  getUnreadCount,
  listNotifications,
  markAllRead,
  markRead,
} from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export function createNotificationRouter() {
  const router = Router();

  router.use(requireAuth);

  router.get('/', listNotifications);
  router.get('/unread-count', getUnreadCount);
  router.patch('/read-all', markAllRead);
  router.patch('/:notificationId/read', markRead);

  return router;
}
