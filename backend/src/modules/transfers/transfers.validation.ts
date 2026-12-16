import { z } from 'zod';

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

const optionalText = z
  .string()
  .trim()
  .max(255)
  .transform((v) => (v === '' ? null : v));

export const createTransferBody = z
  .strictObject({
    sourceAccountId: z.uuid(),
    destinationAccountId: z.uuid(),
    amount: amountSchema,
    transferDate: dateTime,
    description: optionalText.nullish(),
  })
  .refine((v) => v.sourceAccountId !== v.destinationAccountId, {
    message: 'Source and destination accounts must differ',
    path: ['destinationAccountId'],
  });

export const updateTransferBody = z
  .strictObject({
    sourceAccountId: z.uuid(),
    destinationAccountId: z.uuid(),
    amount: amountSchema,
    transferDate: dateTime,
    description: optionalText.nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');

export const listTransfersQuery = z
  .object({
    startDate: dateTime.optional(),
    endDate: dateTime.optional(),
    accountId: z.uuid().optional(), // matches either side
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((v) => !v.startDate || !v.endDate || v.startDate <= v.endDate, 'startDate must not be after endDate');

export type CreateTransferInput = z.infer<typeof createTransferBody>;
export type UpdateTransferInput = z.infer<typeof updateTransferBody>;
export type ListTransfersQuery = z.infer<typeof listTransfersQuery>;
