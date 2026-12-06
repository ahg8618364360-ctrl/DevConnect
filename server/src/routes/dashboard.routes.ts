import { Router } from 'express';
import { getDashboard } from '../controllers/dashboard.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export function createDashboardRouter() {
  const router = Router();

  router.use(requireAuth);
  router.get('/', getDashboard);

  return router;
}
