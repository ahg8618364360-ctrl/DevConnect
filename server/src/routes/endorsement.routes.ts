import { Router } from 'express';
import {
  createEndorsement,
  deleteEndorsement,
  listDeveloperEndorsements,
  listPopularSkills,
  listSkillEndorsements,
} from '../controllers/endorsement.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';

export function createEndorsementRouter() {
  const router = Router();

  router.get('/popular-skills', listPopularSkills);
  router.get('/skill/:skillId', optionalAuth, listSkillEndorsements);
  router.get('/developer/:target', optionalAuth, listDeveloperEndorsements);
  router.post('/', requireAuth, createEndorsement);
  router.delete('/:endorsementId', requireAuth, deleteEndorsement);

  return router;
}
