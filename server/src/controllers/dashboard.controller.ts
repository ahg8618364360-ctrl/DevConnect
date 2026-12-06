import { createApiResponse } from '@devconnect/shared';
import type { Request, Response } from 'express';
import { getPersonalizedDashboard } from '../services/dashboard.service.js';
import { AppError } from '../utils/errors.js';

export async function getDashboard(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const payload = await getPersonalizedDashboard(req.user.id);
  res.status(200).json(createApiResponse(payload, 'Dashboard data retrieved successfully'));
}
