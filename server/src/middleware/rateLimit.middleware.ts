import type { ApiErrorResponse } from '@devconnect/shared';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

interface AuthRateLimiterOptions {
  windowMs?: number;
  max: number;
  message: string;
}

export function createAuthRateLimiter({
  windowMs = env.RATE_LIMIT_WINDOW_MS,
  max,
  message,
}: AuthRateLimiterOptions) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      const body: ApiErrorResponse = {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message,
        },
      };
      res.status(429).json(body);
    },
  });
}
