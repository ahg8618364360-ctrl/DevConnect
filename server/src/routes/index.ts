import { Router } from 'express';
import type { AvatarUploadFn } from '../lib/cloudinary.js';
import { createAuthRouter, type AuthRouterRateLimitOverrides } from './auth.routes.js';
import { healthRouter } from './health.routes.js';
import { createProfileRouter } from './profile.routes.js';
import { createProjectRouter } from './project.routes.js';
import { createBlogRouter } from './blog.routes.js';
import { createConnectionRouter } from './connection.routes.js';
import { createDashboardRouter } from './dashboard.routes.js';
import { createEndorsementRouter } from './endorsement.routes.js';
import { createNotificationRouter } from './notification.routes.js';
import { createUserRouter } from './user.routes.js';

export interface ApiRouterOptions {
  authRateLimits?: AuthRouterRateLimitOverrides;
  avatarUploadFn?: AvatarUploadFn;
}

export function createApiRouter(options?: ApiRouterOptions) {
  const router = Router();

  router.use('/health', healthRouter);
  router.use('/auth', createAuthRouter(options?.authRateLimits));
  router.use('/profiles', createProfileRouter(options?.avatarUploadFn));
  router.use('/projects', createProjectRouter());
  router.use('/blogs', createBlogRouter());
  router.use('/users', createUserRouter());
  router.use('/connections', createConnectionRouter());
  router.use('/endorsements', createEndorsementRouter());
  router.use('/notifications', createNotificationRouter());
  router.use('/dashboard', createDashboardRouter());

  return router;
}
