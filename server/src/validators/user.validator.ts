import { z } from 'zod';

const optionalSearchTerm = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((value) => {
      if (!value) return undefined;
      const cleaned = value.replace(/^@+/, '').trim();
      return cleaned.length > 0 ? cleaned : undefined;
    });

const optionalFilterText = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const userDiscoveryQuerySchema = z.object({
  q: optionalSearchTerm(100),
  skill: optionalFilterText(50),
  location: optionalFilterText(100),
  page: z.coerce
    .number({ error: 'Page must be a valid number' })
    .int('Page must be an integer')
    .min(1, 'Page must be at least 1')
    .max(10000, 'Page must be at most 10000')
    .default(1),
  limit: z.coerce
    .number({ error: 'Limit must be a valid number' })
    .int('Limit must be an integer')
    .min(1, 'Limit must be at least 1')
    .max(50, 'Limit must be at most 50')
    .default(9),
  sort: z.enum(['newest', 'oldest', 'name_asc', 'name_desc']).default('newest'),
});

export type ValidatedUserDiscoveryQuery = z.infer<typeof userDiscoveryQuerySchema>;
