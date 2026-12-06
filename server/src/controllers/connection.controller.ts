import { createApiResponse } from '@devconnect/shared';
import type { Request, Response } from 'express';
import {
  acceptConnectionRequest,
  cancelPendingRequest,
  getAcceptedConnections,
  getConnectionStatusWithTarget,
  getMutualConnections,
  getReceivedRequests,
  getSentRequests,
  rejectConnectionRequest,
  removeConnection,
  sendConnectionRequest,
} from '../services/connection.service.js';
import { AppError } from '../utils/errors.js';
import {
  connectionIdParamSchema,
  sendConnectionSchema,
  targetUserParamSchema,
} from '../validators/connection.validator.js';

function requireAuthUser(req: Request): string {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export async function sendRequest(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const input = sendConnectionSchema.parse(req.body);
  const connection = await sendConnectionRequest(userId, input);
  res.status(201).json(createApiResponse({ connection }, 'Connection request sent successfully'));
}

export async function acceptRequest(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { connectionId } = connectionIdParamSchema.parse(req.params);
  const connection = await acceptConnectionRequest(userId, connectionId);
  res.status(200).json(createApiResponse({ connection }, 'Connection request accepted'));
}

export async function rejectRequest(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { connectionId } = connectionIdParamSchema.parse(req.params);
  const connection = await rejectConnectionRequest(userId, connectionId);
  res.status(200).json(createApiResponse({ connection }, 'Connection request rejected'));
}

export async function cancelRequest(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { connectionId } = connectionIdParamSchema.parse(req.params);
  await cancelPendingRequest(userId, connectionId);
  res.status(200).json(createApiResponse({}, 'Pending connection request canceled'));
}

export async function remove(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { connectionId } = connectionIdParamSchema.parse(req.params);
  await removeConnection(userId, connectionId);
  res.status(200).json(createApiResponse({}, 'Connection removed successfully'));
}

export async function listReceived(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const requests = await getReceivedRequests(userId);
  res.status(200).json(createApiResponse({ requests }, 'Received connection requests retrieved'));
}

export async function listSent(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const requests = await getSentRequests(userId);
  res.status(200).json(createApiResponse({ requests }, 'Sent connection requests retrieved'));
}

export async function listAccepted(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const connections = await getAcceptedConnections(userId);
  res.status(200).json(createApiResponse({ connections }, 'Connections retrieved successfully'));
}

export async function listMutual(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { target } = targetUserParamSchema.parse(req.params);
  const payload = await getMutualConnections(userId, target);
  res.status(200).json(createApiResponse(payload, 'Mutual connections retrieved successfully'));
}

export async function getStatus(req: Request, res: Response): Promise<void> {
  const userId = requireAuthUser(req);
  const { target } = targetUserParamSchema.parse(req.params);
  const payload = await getConnectionStatusWithTarget(userId, target);
  res.status(200).json(createApiResponse(payload, 'Connection status retrieved successfully'));
}
