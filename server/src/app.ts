import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import type { AvatarUploadFn } from './lib/cloudinary.js';
import { verifyOrigin } from './middleware/csrf.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import type { AuthRouterRateLimitOverrides } from './routes/auth.routes.js';
import { createApiRouter } from './routes/index.js';
import { AppError } from './utils/errors.js';

export interface CreateAppOptions {
  authRateLimits?: AuthRouterRateLimitOverrides;
  avatarUploadFn?: AvatarUploadFn;
}

export function createApp(options?: CreateAppOptions) {
  const app = express();

  if (env.isProduction) {
    // Respect X-Forwarded-* headers behind managed reverse proxies (e.g., Railway)
    app.set('trust proxy', 1);
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.trim().replace(/\/+$/, '');
        if (env.ALLOWED_ORIGINS.includes(normalized)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'INVALID_ORIGIN', 'Origin not allowed by CORS'));
      },
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());

  app.use(
    '/api',
    verifyOrigin,
    createApiRouter({
      authRateLimits: options?.authRateLimits,
      avatarUploadFn: options?.avatarUploadFn,
    }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
