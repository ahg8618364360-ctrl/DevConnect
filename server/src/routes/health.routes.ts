import { createApiResponse, type HealthStatus } from '@devconnect/shared';
import { Router } from 'express';
import { env } from '../config/env.js';
import { checkDatabaseHealth } from '../lib/prisma.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const database = await checkDatabaseHealth();

  const payload: HealthStatus = {
    status: 'ok',
    service: 'devconnect-server',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database,
  };

  res.status(200).json(createApiResponse(payload, 'DevConnect API is running'));
});
