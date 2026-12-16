import { z } from 'zod';

export const PERIODS = ['this_month', 'last_month', 'last_30_days', 'this_year', 'all'] as const;
const currency = z.string().regex(/^[A-Z]{3}$/).default('IDR');

export const summaryQuery = z.object({ period: z.enum(PERIODS).default('this_month'), currency });
export const breakdownQuery = z.object({
  period: z.enum(PERIODS).default('this_month'),
  currency,
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
export const cashflowQuery = z.object({ months: z.coerce.number().int().min(1).max(24).default(6), currency });
export const recentQuery = z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) });

export type Period = (typeof PERIODS)[number];

// ponytail: fixed WIB (UTC+7, no DST). Add a per-user timezone setting when needed.
export const TZ = 'Asia/Jakarta';
const OFFSET_MS = 7 * 3_600_000;

/** Half-open [from, to) instant range for a period, with month/year boundaries in WIB. `null` = unbounded. */
export function periodRange(period: Period, now = new Date()): { from: Date | null; to: Date | null } {
  const w = new Date(now.getTime() + OFFSET_MS); // WIB wall clock held in UTC fields
  const y = w.getUTCFullYear();
  const m = w.getUTCMonth();
  const at = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 1) - OFFSET_MS);
  switch (period) {
    case 'this_month': return { from: at(y, m), to: at(y, m + 1) };
    case 'last_month': return { from: at(y, m - 1), to: at(y, m) };
    case 'this_year': return { from: at(y, 0), to: at(y + 1, 0) };
    case 'last_30_days': return { from: new Date(now.getTime() - 30 * 86_400_000), to: new Date(now.getTime() + 1) };
    case 'all': return { from: null, to: null };
  }
}
