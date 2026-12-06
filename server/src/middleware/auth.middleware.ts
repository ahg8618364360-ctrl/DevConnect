import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { getPrismaClient } from '../lib/prisma.js';
import { verifyAuthToken } from '../utils/auth.js';
import { AppError } from '../utils/errors.js';

function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[env.AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken.length > 0) {
      return bearerToken;
    }
  }

  return null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const payload = verifyAuthToken(token);
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured');
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, username: true },
  });

  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authenticated user no longer exists');
  }

  req.user = user;
  next();
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    next();
    return;
  }

  try {
    const payload = verifyAuthToken(token);
    const prisma = getPrismaClient();
    if (!prisma) {
      next();
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, username: true },
    });

    if (user) {
      req.user = user;
    }
  } catch (error) {
    if (!(error instanceof AppError && error.statusCode === 401)) {
      throw error;
    }
  }

  next();
}
