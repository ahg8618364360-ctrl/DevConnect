import { z } from 'zod';
import { optionalHttpUrlSchema, uuidParam } from './common.js';

const techStackSchema = z
  .array(
    z
      .string({ error: 'Tech stack items must be strings' })
      .trim()
      .min(1, 'Tech stack items cannot be empty')
      .max(40, 'Each tech stack item must be at most 40 characters'),
  )
  .min(1, 'At least one technology is required in techStack')
  .max(20, 'techStack may contain at most 20 items')
  .transform((items) => {
    const seen = new Set<string>();
    const deduped: string[] = [];
    for (const item of items) {
      const key = item.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(item);
      }
    }
    return deduped;
  });

export const createProjectSchema = z.object({
  title: z
    .string({ error: 'Project title is required' })
    .trim()
    .min(2, 'Project title must be at least 2 characters')
    .max(120, 'Project title must be at most 120 characters'),
  description: z
    .string({ error: 'Project description is required' })
    .trim()
    .min(10, 'Project description must be at least 10 characters')
    .max(2000, 'Project description must be at most 2000 characters'),
  techStack: techStackSchema,
  githubUrl: optionalHttpUrlSchema,
  liveUrl: optionalHttpUrlSchema,
});

export const updateProjectSchema = createProjectSchema
  .partial()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one project field must be provided',
  });

export const projectIdParamSchema = z.object({
  projectId: uuidParam('project'),
});

export type ValidatedCreateProjectInput = z.infer<typeof createProjectSchema>;
export type ValidatedUpdateProjectInput = z.infer<typeof updateProjectSchema>;
