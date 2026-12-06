import { z } from 'zod';
import { uuidParam } from './common.js';

export const createEndorsementSchema = z.object({
  skillId: uuidParam('skill'),
});

export const skillIdParamSchema = z.object({
  skillId: uuidParam('skill'),
});

export const endorsementIdParamSchema = z.object({
  endorsementId: uuidParam('endorsement'),
});

export const developerTargetParamSchema = z.object({
  target: z
    .string({ error: 'Target developer identifier is required' })
    .trim()
    .min(1, 'Target developer identifier is required')
    .max(64, 'Invalid target developer identifier'),
});

export const popularSkillsQuerySchema = z.object({
  limit: z.coerce
    .number({ error: 'Limit must be a number' })
    .int('Limit must be a whole number')
    .min(1, 'Limit must be at least 1')
    .max(25, 'Limit cannot exceed 25')
    .default(8),
});

export type ValidatedCreateEndorsementInput = z.infer<typeof createEndorsementSchema>;
