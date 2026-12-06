import { createApiResponse } from '@devconnect/shared';
import type { Request, Response } from 'express';
import { discoverUsers } from '../services/user.service.js';
import { userDiscoveryQuerySchema } from '../validators/user.validator.js';

export async function listUsers(req: Request, res: Response): Promise<void> {
  const query = userDiscoveryQuerySchema.parse(req.query);
  const payload = await discoverUsers(query);
  res.status(200).json(createApiResponse(payload, 'Developers retrieved successfully'));
}
