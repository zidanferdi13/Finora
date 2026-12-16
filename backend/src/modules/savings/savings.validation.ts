import { z } from 'zod';
import { amountSchema, dateOnly, dateTime, optionalText, pageQuery } from '../../common/schemas.js';

const name = z.string().trim().min(1).max(100);
const STATUS = z.enum(['ACTIVE', 'COMPLETED', 'CANCELLED']);

export const createGoalBody = z.strictObject({
  name, targetAmount: amountSchema, targetDate: dateOnly.nullish(), description: optionalText(500).nullish(),
});
export const updateGoalBody = z
  .strictObject({ name, targetAmount: amountSchema, targetDate: dateOnly.nullable(), description: optionalText(500).nullable(), status: STATUS })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'At least one field must be provided');
export const listGoalsQuery = z.object({ status: STATUS.optional(), ...pageQuery });
export const createContributionBody = z.strictObject({
  amount: amountSchema, contributionDate: dateTime, accountId: z.uuid().nullish(), notes: optionalText(500).nullish(),
});
export const listContributionsQuery = z.object({ ...pageQuery });

export type CreateGoalInput = z.infer<typeof createGoalBody>;
export type UpdateGoalInput = z.infer<typeof updateGoalBody>;
export type CreateContributionInput = z.infer<typeof createContributionBody>;
