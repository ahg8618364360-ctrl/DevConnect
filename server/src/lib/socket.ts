import type { Server as HttpServer } from 'node:http';
import { SOCKET_EVENTS, type NotificationRealtimePayload } from '@devconnect/shared';
import { Server, type Socket } from 'socket.io';
import { env } from '../config/env.js';
import { getPrismaClient } from './prisma.js';
import { verifyAuthToken } from '../utils/auth.js';

let ioInstance: Server | null = null;

export function getUserNotificationRoom(userId: string): string {
  return `user:${userId}`;
}

function parseCookieValue(cookieHeader: string | undefined, targetName: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key !== targetName) continue;
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!rawValue) return null;
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return rawValue;
    }
  }
  return null;
}

function extractSocketToken(socket: Socket): string | null {
  const cookieToken = parseCookieValue(socket.handshake.headers.cookie, env.AUTH_COOKIE_NAME);
  if (cookieToken && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  const authHeader = socket.handshake.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length > 0) {
      return bearer;
    }
  }

  return null;
}

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  return env.ALLOWED_ORIGINS.includes(normalized);
}

export function initSocketServer(httpServer: HttpServer): Server {
  if (ioInstance) {
    return ioInstance;
  }

  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by Socket CORS'));
      },
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const origin = socket.handshake.headers.origin;
      if (!isOriginAllowed(origin)) {
        next(new Error('INVALID_ORIGIN'));
        return;
      }

      const token = extractSocketToken(socket);
      if (!token) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      const payload = verifyAuthToken(token);
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new Error('DATABASE_UNAVAILABLE'));
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, username: true },
      });

      if (!user) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      socket.data.userId = user.id;
      socket.data.username = user.username;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const userId = typeof socket.data.userId === 'string' ? socket.data.userId : null;
    if (!userId) {
      socket.disconnect(true);
      return;
    }

    void socket.join(getUserNotificationRoom(userId));
  });

  ioInstance = io;
  return io;
}

export function getSocketServer(): Server | null {
  return ioInstance;
}

export async function closeSocketServer(): Promise<void> {
  if (!ioInstance) return;
  const current = ioInstance;
  ioInstance = null;
  await new Promise<void>((resolve) => {
    current.close(() => resolve());
  });
}

export function emitNewNotification(
  recipientId: string,
  payload: NotificationRealtimePayload,
): void {
  ioInstance
    ?.to(getUserNotificationRoom(recipientId))
    .emit(SOCKET_EVENTS.NOTIFICATION_NEW, payload);
}

export function emitNotificationRead(
  recipientId: string,
  notificationId: string,
  unreadCount: number,
): void {
  ioInstance
    ?.to(getUserNotificationRoom(recipientId))
    .emit(SOCKET_EVENTS.NOTIFICATION_READ, { notificationId, unreadCount });
}

export function emitAllNotificationsRead(recipientId: string, unreadCount: number): void {
  ioInstance
    ?.to(getUserNotificationRoom(recipientId))
    .emit(SOCKET_EVENTS.NOTIFICATION_READ_ALL, { unreadCount });
}
