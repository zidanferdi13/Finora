import { z } from 'zod';

const TYPES = ['INCOME', 'EXPENSE'] as const;

/** Strictly positive decimal string, at most 18 integer digits and 2 fraction digits. */
const amountSchema = z
  .string()
  .trim()
  .regex(/^\d{1,18}(\.\d{1,2})?$/, 'Must be a decimal string with at most 2 fraction digits')
  .refine((v) => /[1-9]/.test(v), 'Must be greater than zero');

const dateTime = z.iso
  .datetime({ offset: true })
  .transform((v) => new Date(v))
  .refine((d) => d.getUTCFullYear() >= 1970 && d.getUTCFullYear() <= 2100, 'Date out of supported range');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v));

export const createTransactionBody = z.strictObject({
  accountId: z.uuid(),
  categoryId: z.uuid(),
  type: z.enum(TYPES),
  amount: amountSchema,
  transactionDate: dateTime,
  description: optionalText(255).nullish(),
  notes: optionalText(1000).nullish(),
});

export const updateTransactionBody = z
  .strictObject({
    accountId: z.uuid(),
    categoryId: z.uuid(),
    type: z.enum(TYPES),
    amount: amountSchema,
    transactionDate: dateTime,
    description: optionalText(255).nullable(),
    notes: optionalText(1000).nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');

export const SORTS = {
  date_desc: [{ transactionDate: 'desc' }, { id: 'desc' }],
  date_asc: [{ transactionDate: 'asc' }, { id: 'asc' }],
  amount_desc: [{ amount: 'desc' }, { id: 'desc' }],
  amount_asc: [{ amount: 'asc' }, { id: 'asc' }],
} as const;

const positiveAmountQuery = z.string().regex(/^\d{1,18}(\.\d{1,2})?$/, 'Must be a decimal string');

export const listTransactionsQuery = z
  .object({
    startDate: dateTime.optional(),
    endDate: dateTime.optional(),
    accountId: z.uuid().optional(),
    categoryId: z.uuid().optional(),
    type: z.enum(TYPES).optional(),
    minAmount: positiveAmountQuery.optional(),
    maxAmount: positiveAmountQuery.optional(),
    q: z.string().trim().min(1).max(100).optional(),
    sort: z.enum(['date_desc', 'date_asc', 'amount_desc', 'amount_asc']).default('date_desc'),
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((v) => !v.startDate || !v.endDate || v.startDate <= v.endDate, 'startDate must not be after endDate');

export type CreateTransactionInput = z.infer<typeof createTransactionBody>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionBody>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuery>;
