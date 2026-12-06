import { z } from 'zod';

export const createBlogSchema = z.object({
  title: z
    .string({ error: 'Post title is required' })
    .trim()
    .min(3, 'Post title must be at least 3 characters')
    .max(160, 'Post title must be at most 160 characters'),
  content: z
    .string({ error: 'Article content is required' })
    .trim()
    .min(20, 'Article content must be at least 20 characters')
    .max(50000, 'Article content must be at most 50,000 characters'),
  excerpt: z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      if (value === null) return null;
      const trimmed = value.trim();
      return trimmed === '' ? null : trimmed;
    })
    .refine((value) => value === undefined || value === null || value.length <= 320, {
      message: 'Excerpt must be at most 320 characters',
    }),
  published: z.boolean().optional().default(false),
});

export const updateBlogSchema = createBlogSchema
  .partial()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one blog post field must be provided',
  });

export const blogIdentifierParamSchema = z.object({
  idOrSlug: z
    .string({ error: 'Blog post identifier is required' })
    .trim()
    .min(1, 'Blog post identifier is required')
    .max(220, 'Invalid blog post identifier'),
});

export type ValidatedCreateBlogInput = z.infer<typeof createBlogSchema>;
export type ValidatedUpdateBlogInput = z.infer<typeof updateBlogSchema>;
