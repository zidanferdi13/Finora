import { z } from 'zod';

const TYPES = ['INCOME', 'EXPENSE'] as const;
const nameSchema = z.string().trim().min(1).max(100);
const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a #RRGGBB color');
const iconSchema = z
  .string()
  .trim()
  .max(50)
  .transform((v) => (v === '' ? null : v));

export const createCategoryBody = z.strictObject({
  name: nameSchema,
  type: z.enum(TYPES),
  icon: iconSchema.nullish(),
  color: colorSchema.nullish(),
});

// type is immutable: existing transactions rely on category type matching.
export const updateCategoryBody = z
  .strictObject({
    name: nameSchema,
    icon: iconSchema.nullable(),
    color: colorSchema.nullable(),
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');

const boolFromQuery = z.enum(['true', 'false']).transform((v) => v === 'true');

export const listCategoriesQuery = z.object({
  type: z.enum(TYPES).optional(),
  includeSystem: boolFromQuery.default(true),
  isActive: boolFromQuery.optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type CreateCategoryInput = z.infer<typeof createCategoryBody>;
export type UpdateCategoryInput = z.infer<typeof updateCategoryBody>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuery>;
