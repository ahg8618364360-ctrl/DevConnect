import { Router } from 'express';
import {
  create,
  getById,
  listByUsername,
  listMine,
  remove,
  update,
} from '../controllers/project.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export function createProjectRouter() {
  const router = Router();

  router.get('/me', requireAuth, listMine);
  router.get('/user/:username', listByUsername);
  router.post('/', requireAuth, create);
  router.get('/:projectId', getById);
  router.patch('/:projectId', requireAuth, update);
  router.delete('/:projectId', requireAuth, remove);

  return router;
}
