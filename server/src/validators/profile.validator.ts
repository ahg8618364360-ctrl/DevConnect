import { z } from 'zod';
import { optionalHttpUrlSchema, uuidParam } from './common.js';

const optionalTextSchema = (maxLen: number, fieldName: string) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      if (value === null) return null;
      const trimmed = value.trim();
      return trimmed === '' ? null : trimmed;
    })
    .refine((value) => value === undefined || value === null || value.length <= maxLen, {
      message: `${fieldName} must be at most ${maxLen} characters`,
    });

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name must be at most 80 characters')
      .optional(),
    bio: optionalTextSchema(500, 'Bio'),
    location: optionalTextSchema(100, 'Location'),
    githubUrl: optionalHttpUrlSchema,
    linkedinUrl: optionalHttpUrlSchema,
    portfolioUrl: optionalHttpUrlSchema,
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one profile field must be provided',
  });

export const skillBodySchema = z.object({
  name: z
    .string({ error: 'Skill name is required' })
    .trim()
    .min(1, 'Skill name is required')
    .max(50, 'Skill name must be at most 50 characters'),
});

export const skillIdParamSchema = z.object({
  skillId: uuidParam('skill'),
});

export type ValidatedUpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ValidatedSkillInput = z.infer<typeof skillBodySchema>;
