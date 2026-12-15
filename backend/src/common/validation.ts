import { z } from 'zod';

export const uuidParam = z.object({ id: z.uuid() });

/** Normalizes email for storage and lookup. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());

/** Password policy: length over composition rules; capped to bound hashing cost. */
export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password must be at most 128 characters');
