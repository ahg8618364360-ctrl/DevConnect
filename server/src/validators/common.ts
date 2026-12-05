import { z } from 'zod';

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0
    );
  } catch {
    return false;
  }
}

/**
 * Validates optional/nullable HTTP(S) URLs and normalizes empty strings to null.
 */
export const optionalHttpUrlSchema = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  .refine((value) => value === undefined || value === null || isSafeHttpUrl(value), {
    message: 'URL must be a valid http:// or https:// address',
  });

export const usernameParamSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be at most 30 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Invalid username format')
    .transform((value) => value.toLowerCase()),
});

export const uuidParam = (label: string) => z.string().uuid(`Invalid ${label} ID format`);
