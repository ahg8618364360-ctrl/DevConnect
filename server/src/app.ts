import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { verifyOrigin } from './middleware/csrf.middleware.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import type { AuthRouterRateLimitOverrides } from './routes/auth.routes.js';
import { createApiRouter } from './routes/index.js';
import { AppError } from './utils/errors.js';

export interface CreateAppOptions {
  authRateLimits?: AuthRouterRateLimitOverrides;
}

export function createApp(options?: CreateAppOptions) {
  const app = express();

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

  app.use('/api', verifyOrigin, createApiRouter(options?.authRateLimits));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
