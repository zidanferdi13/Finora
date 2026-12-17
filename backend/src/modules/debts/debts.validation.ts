import { z } from 'zod';
import { amountSchema, dateOnly, dateTime, optionalText, pageQuery } from '../../common/schemas.js';

const name = z.string().trim().min(1).max(100);
const TYPE = z.enum(['PERSONAL', 'INSTALLMENT', 'CREDIT', 'OTHER']);
const STATUS = z.enum(['ACTIVE', 'PAID', 'CANCELLED']);

export const createDebtBody = z.strictObject({
  name, type: TYPE, principalAmount: amountSchema, startDate: dateOnly, dueDate: dateOnly.nullish(), notes: optionalText(500).nullish(),
});
// PAID is derived from payments; only ACTIVE/CANCELLED may be set by hand.
export const updateDebtBody = z
  .strictObject({
    name, type: TYPE, principalAmount: amountSchema, startDate: dateOnly, dueDate: dateOnly.nullable(),
    notes: optionalText(500).nullable(), status: z.enum(['ACTIVE', 'CANCELLED']),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');
export const listDebtsQuery = z.object({ status: STATUS.optional(), ...pageQuery });
// `createExpense` books the money leaving an account in the same step; it is the alternative to linking an existing `transactionId`.
export const createPaymentBody = z
  .strictObject({
    amount: amountSchema, paymentDate: dateTime, transactionId: z.uuid().nullish(), notes: optionalText(500).nullish(),
    createExpense: z.strictObject({ accountId: z.uuid(), categoryId: z.uuid().optional() }).optional(),
  })
  .refine((v) => !(v.transactionId && v.createExpense), 'Use either transactionId or createExpense, not both');
export const updatePaymentBody = z
  .strictObject({ amount: amountSchema, paymentDate: dateTime, transactionId: z.uuid().nullable(), notes: optionalText(500).nullable() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');
export const listPaymentsQuery = z.object({ ...pageQuery });
export const paymentParams = z.object({ id: z.uuid(), paymentId: z.uuid() });

export type CreateDebtInput = z.infer<typeof createDebtBody>;
export type UpdateDebtInput = z.infer<typeof updateDebtBody>;
export type CreatePaymentInput = z.infer<typeof createPaymentBody>;
export type UpdatePaymentInput = z.infer<typeof updatePaymentBody>;
