import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseOriginHeader(rawHeader: string): string | null {
  try {
    return new URL(rawHeader).origin;
  } catch {
    return null;
  }
}

/**
 * Validates Origin/Referer headers on state-changing requests against ALLOWED_ORIGINS
 * to mitigate CSRF attacks on cookie-authenticated endpoints.
 */
export function verifyOrigin(req: Request, _res: Response, next: NextFunction): void {
  if (!STATE_CHANGING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  if (originHeader !== undefined) {
    const normalizedOrigin = originHeader.trim().replace(/\/+$/, '');
    if (normalizedOrigin === 'null' || !env.ALLOWED_ORIGINS.includes(normalizedOrigin)) {
      throw new AppError(403, 'INVALID_ORIGIN', 'Request origin is not allowed');
    }
    next();
    return;
  }

  const refererHeader = req.get('referer');
  if (refererHeader !== undefined) {
    const refererOrigin = parseOriginHeader(refererHeader);
    if (!refererOrigin || !env.ALLOWED_ORIGINS.includes(refererOrigin)) {
      throw new AppError(403, 'INVALID_ORIGIN', 'Request referer origin is not allowed');
    }
    next();
    return;
  }

  next();
}
