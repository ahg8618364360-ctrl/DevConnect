import { Router } from 'express';
import { env } from '../config/env.js';
import {
  githubAuth,
  githubCallback,
  login,
  logout,
  me,
  register,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { createAuthRateLimiter } from '../middleware/rateLimit.middleware.js';

export interface AuthRouterRateLimitOverrides {
  windowMs?: number;
  registerMax?: number;
  loginMax?: number;
  oauthMax?: number;
}

export function createAuthRouter(overrides?: AuthRouterRateLimitOverrides) {
  const router = Router();

  const registerLimiter = createAuthRateLimiter({
    windowMs: overrides?.windowMs,
    max: overrides?.registerMax ?? env.RATE_LIMIT_REGISTER_MAX,
    message: 'Too many registration attempts. Please try again later.',
  });

  const loginLimiter = createAuthRateLimiter({
    windowMs: overrides?.windowMs,
    max: overrides?.loginMax ?? env.RATE_LIMIT_LOGIN_MAX,
    message: 'Too many login attempts. Please try again later.',
  });

  const oauthLimiter = createAuthRateLimiter({
    windowMs: overrides?.windowMs,
    max: overrides?.oauthMax ?? env.RATE_LIMIT_OAUTH_MAX,
    message: 'Too many OAuth requests. Please try again later.',
  });

  router.post('/register', registerLimiter, register);
  router.post('/login', loginLimiter, login);
  router.post('/logout', logout);
  router.get('/me', requireAuth, me);
  router.get('/github', oauthLimiter, githubAuth);
  router.get('/github/callback', oauthLimiter, githubCallback);

  return router;
}
