import { Router } from 'express';
import { createAuthRouter, type AuthRouterRateLimitOverrides } from './auth.routes.js';
import { healthRouter } from './health.routes.js';

export function createApiRouter(authRateLimitOverrides?: AuthRouterRateLimitOverrides) {
  const router = Router();

  router.use('/health', healthRouter);
  router.use('/auth', createAuthRouter(authRateLimitOverrides));

  return router;
}
