import { Router } from 'express';
import {
  createSkill,
  createUploadAvatarHandler,
  editSkill,
  getByUsername,
  getMe,
  removeSkill,
  updateMe,
} from '../controllers/profile.controller.js';
import type { AvatarUploadFn } from '../lib/cloudinary.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { uploadAvatarMiddleware } from '../middleware/upload.middleware.js';

export function createProfileRouter(avatarUploadFn?: AvatarUploadFn) {
  const router = Router();

  router.get('/me', requireAuth, getMe);
  router.patch('/me', requireAuth, updateMe);
  router.post(
    '/me/avatar',
    requireAuth,
    uploadAvatarMiddleware,
    createUploadAvatarHandler(avatarUploadFn),
  );
  router.post('/me/skills', requireAuth, createSkill);
  router.patch('/me/skills/:skillId', requireAuth, editSkill);
  router.delete('/me/skills/:skillId', requireAuth, removeSkill);

  router.get('/:username', getByUsername);

  return router;
}
