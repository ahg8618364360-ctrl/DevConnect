import { Router } from 'express';
import {
  create,
  getByIdOrSlug,
  listByAuthor,
  listMine,
  listPublished,
  remove,
  update,
} from '../controllers/blog.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';

export function createBlogRouter() {
  const router = Router();

  router.get('/', listPublished);
  router.get('/me', requireAuth, listMine);
  router.get('/user/:username', optionalAuth, listByAuthor);
  router.get('/author/:username', optionalAuth, listByAuthor);
  router.post('/', requireAuth, create);
  router.get('/:idOrSlug', optionalAuth, getByIdOrSlug);
  router.patch('/:idOrSlug', requireAuth, update);
  router.delete('/:idOrSlug', requireAuth, remove);

  return router;
}
