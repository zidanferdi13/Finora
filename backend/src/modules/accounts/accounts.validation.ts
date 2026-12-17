import { z } from 'zod';
import { dateTime } from '../../common/schemas.js';

const ACCOUNT_TYPES = ['CASH', 'BANK', 'EWALLET', 'OTHER'] as const;

/** Monetary values are decimal strings (never floats), max 18 integer digits + 2 fraction digits. */
const moneySchema = z
  .string()
  .trim()
  .regex(/^-?\d{1,18}(\.\d{1,2})?$/, 'Must be a decimal string with at most 2 fraction digits');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v));

const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a #RRGGBB color');
const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Must be a 3-letter currency code');
const nameSchema = z.string().trim().min(1).max(100);

export const createAccountBody = z.strictObject({
  name: nameSchema,
  type: z.enum(ACCOUNT_TYPES),
  institution: optionalText(100).nullish(),
  accountNumber: optionalText(50).nullish(),
  currency: currencySchema.default('IDR'),
  openingBalance: moneySchema.default('0'),
  color: colorSchema.nullish(),
  icon: optionalText(50).nullish(),
});

// currency is immutable after creation (balances and future transactions depend on it).
export const updateAccountBody = z
  .strictObject({
    name: nameSchema,
    type: z.enum(ACCOUNT_TYPES),
    institution: optionalText(100).nullable(),
    accountNumber: optionalText(50).nullable(),
    openingBalance: moneySchema,
    color: colorSchema.nullable(),
    icon: optionalText(50).nullable(),
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');

// The real balance may be negative (credit cards), so this uses the signed moneySchema, not the positive amountSchema.
export const reconcileBody = z.strictObject({ actualBalance: moneySchema, date: dateTime.optional() });

const boolFromQuery = z.enum(['true', 'false']).transform((v) => v === 'true');

export const listAccountsQuery = z.object({
  type: z.enum(ACCOUNT_TYPES).optional(),
  isActive: boolFromQuery.optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateAccountInput = z.infer<typeof createAccountBody>;
export type UpdateAccountInput = z.infer<typeof updateAccountBody>;
export type ReconcileInput = z.infer<typeof reconcileBody>;
export type ListAccountsQuery = z.infer<typeof listAccountsQuery>;
