import { z } from 'zod';
import { amountSchema, dateOnly, pageQuery } from '../../common/schemas.js';

const name = z.string().trim().min(1).max(100);
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/);

export const createBudgetBody = z
  .strictObject({ name, currency: currency.default('IDR'), periodStart: dateOnly, periodEnd: dateOnly, totalLimit: amountSchema })
  .refine((v) => v.periodEnd >= v.periodStart, { message: 'periodEnd must not be before periodStart', path: ['periodEnd'] });

// currency is immutable after creation (progress is computed per currency).
export const updateBudgetBody = z
  .strictObject({ name, periodStart: dateOnly, periodEnd: dateOnly, totalLimit: amountSchema })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');

export const listBudgetsQuery = z.object({ ...pageQuery });
export const createItemBody = z.strictObject({ categoryId: z.uuid(), limitAmount: amountSchema });
export const updateItemBody = z.strictObject({ limitAmount: amountSchema });
export const itemParams = z.object({ id: z.uuid(), itemId: z.uuid() });

export type CreateBudgetInput = z.infer<typeof createBudgetBody>;
export type UpdateBudgetInput = z.infer<typeof updateBudgetBody>;
