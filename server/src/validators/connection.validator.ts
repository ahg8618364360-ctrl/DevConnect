import { z } from 'zod';
import { uuidParam } from './common.js';

export const sendConnectionSchema = z
  .object({
    receiverId: z.string().uuid('Invalid target user ID format').optional(),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(30, 'Username must be at most 30 characters')
      .regex(/^[a-zA-Z0-9_]+$/, 'Invalid username format')
      .transform((value) => value.toLowerCase())
      .optional(),
  })
  .refine((data) => Boolean(data.receiverId || data.username), {
    message: 'Either receiverId or username is required',
  });

export const connectionIdParamSchema = z.object({
  connectionId: uuidParam('connection'),
});

export const targetUserParamSchema = z.object({
  target: z
    .string({ error: 'Target developer identifier is required' })
    .trim()
    .min(1, 'Target developer identifier is required')
    .max(64, 'Invalid target developer identifier'),
});

export type ValidatedSendConnectionInput = z.infer<typeof sendConnectionSchema>;
