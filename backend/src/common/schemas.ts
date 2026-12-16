import { z } from 'zod';

/** Strictly positive decimal string, at most 18 integer digits and 2 fraction digits. */
export const amountSchema = z
  .string()
  .trim()
  .regex(/^\d{1,18}(\.\d{1,2})?$/, 'Must be a decimal string with at most 2 fraction digits')
  .refine((v) => /[1-9]/.test(v), 'Must be greater than zero');

export const dateTime = z.iso
  .datetime({ offset: true })
  .transform((v) => new Date(v))
  .refine((d) => d.getUTCFullYear() >= 1970 && d.getUTCFullYear() <= 2100, 'Date out of supported range');

/** Calendar date `YYYY-MM-DD` -> Date at UTC midnight (what Postgres DATE columns round-trip as). */
export const dateOnly = z.iso
  .date()
  .transform((v) => new Date(`${v}T00:00:00.000Z`))
  .refine((d) => d.getUTCFullYear() >= 1970 && d.getUTCFullYear() <= 2100, 'Date out of supported range');

export const optionalText = (max: number) =>
  z.string().trim().max(max).transform((v) => (v === '' ? null : v));

export const pageQuery = {
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

export const ymd = (d: Date): string => d.toISOString().slice(0, 10);

const WIB_MS = 7 * 3_600_000;
/** Half-open instant range covering the WIB calendar days [from, to]. */
export const wibDayRange = (from: Date, to: Date): { gte: Date; lt: Date } => ({
  gte: new Date(from.getTime() - WIB_MS),
  lt: new Date(to.getTime() + 86_400_000 - WIB_MS),
});
