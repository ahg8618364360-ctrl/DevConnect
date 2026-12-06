import { Router } from 'express';
import {
  acceptRequest,
  cancelRequest,
  getStatus,
  listAccepted,
  listMutual,
  listReceived,
  listSent,
  rejectRequest,
  remove,
  sendRequest,
} from '../controllers/connection.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export function createConnectionRouter() {
  const router = Router();

  router.use(requireAuth);

  router.get('/', listAccepted);
  router.post('/', sendRequest);
  router.get('/requests/received', listReceived);
  router.get('/requests/sent', listSent);
  router.get('/mutual/:target', listMutual);
  router.get('/status/:target', getStatus);
  router.patch('/:connectionId/accept', acceptRequest);
  router.patch('/:connectionId/reject', rejectRequest);
  router.delete('/:connectionId/cancel', cancelRequest);
  router.delete('/:connectionId', remove);

  return router;
}
