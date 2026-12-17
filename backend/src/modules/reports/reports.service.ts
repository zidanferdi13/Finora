import { z } from 'zod';
import type { PrismaClient } from '../../common/prisma.js';
import { dateOnly, wibDayRange, ymd } from '../../common/schemas.js';
import { Prisma } from '../../generated/prisma/client.js';

const ZERO = new Prisma.Decimal(0);
const MAX_CSV_ROWS = 50_000;

export const reportQuery = z
  .object({ startDate: dateOnly, endDate: dateOnly, currency: z.string().regex(/^[A-Z]{3}$/).default('IDR') })
  .refine((v) => v.startDate <= v.endDate, 'startDate must not be after endDate')
  .refine((v) => v.endDate.getTime() - v.startDate.getTime() <= 366 * 86_400_000, 'Range must not exceed 366 days');
export type ReportQuery = z.infer<typeof reportQuery>;

/** Spreadsheet formula injection guard (OWASP): neutralise cells a spreadsheet would execute, then CSV-quote. */
export function csvCell(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export class ReportsService {
  constructor(private readonly prisma: PrismaClient) {}

  /** Income/expense only; transfers are reported separately and never inside income or expense. Excluded categories are omitted (the CSV below keeps every row). */
  async period(userId: string, q: ReportQuery) {
    const range = wibDayRange(q.startDate, q.endDate);
    const tx = { userId, deletedAt: null, transactionDate: range, account: { currency: q.currency }, category: { excludeFromReports: false } };
    const [byCat, byAcc, tin, tout] = await Promise.all([
      this.prisma.transaction.groupBy({ by: ['categoryId', 'type'], _sum: { amount: true }, where: tx }),
      this.prisma.transaction.groupBy({ by: ['accountId', 'type'], _sum: { amount: true }, where: tx }),
      this.prisma.transfer.groupBy({
        by: ['destinationAccountId'], _sum: { amount: true },
        where: { userId, deletedAt: null, transferDate: range, destinationAccount: { currency: q.currency } },
      }),
      this.prisma.transfer.groupBy({
        by: ['sourceAccountId'], _sum: { amount: true },
        where: { userId, deletedAt: null, transferDate: range, sourceAccount: { currency: q.currency } },
      }),
    ]);
    const [cats, accs] = await Promise.all([
      this.prisma.category.findMany({ where: { id: { in: byCat.map((g) => g.categoryId) } }, select: { id: true, name: true } }),
      this.prisma.account.findMany({
        where: { userId, id: { in: [...byAcc.map((g) => g.accountId), ...tin.map((g) => g.destinationAccountId), ...tout.map((g) => g.sourceAccountId)] } },
        select: { id: true, name: true },
      }),
    ]);
    const sum = (v: Prisma.Decimal | null | undefined) => v ?? ZERO;
    const total = (type: 'INCOME' | 'EXPENSE') => byCat.filter((g) => g.type === type).reduce((a, g) => a.plus(sum(g._sum.amount)), ZERO);
    const income = total('INCOME');
    const expense = total('EXPENSE');
    const catName = new Map(cats.map((c) => [c.id, c.name]));
    const accName = new Map(accs.map((a) => [a.id, a.name]));
    const accIds = [...new Set([...byAcc.map((g) => g.accountId), ...tin.map((g) => g.destinationAccountId), ...tout.map((g) => g.sourceAccountId)])];
    const pick = <T extends { _sum: { amount: Prisma.Decimal | null } }>(rows: T[], f: (r: T) => boolean) => sum(rows.find(f)?._sum.amount);
    return {
      currency: q.currency, startDate: ymd(q.startDate), endDate: ymd(q.endDate),
      totalIncome: income.toFixed(2), totalExpense: expense.toFixed(2), netCashflow: income.minus(expense).toFixed(2),
      byCategory: byCat
        .map((g) => ({ categoryId: g.categoryId, name: catName.get(g.categoryId) ?? '', type: g.type, total: sum(g._sum.amount) }))
        .sort((a, b) => b.total.comparedTo(a.total) || a.name.localeCompare(b.name))
        .map((g) => ({ ...g, total: g.total.toFixed(2) })),
      byAccount: accIds
        .map((id) => ({
          accountId: id, name: accName.get(id) ?? '',
          income: pick(byAcc, (r) => r.accountId === id && r.type === 'INCOME').toFixed(2),
          expense: pick(byAcc, (r) => r.accountId === id && r.type === 'EXPENSE').toFixed(2),
          transferIn: pick(tin, (r) => r.destinationAccountId === id).toFixed(2),
          transferOut: pick(tout, (r) => r.sourceAccountId === id).toFixed(2),
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  }

  async transactionsCsv(userId: string, q: ReportQuery): Promise<string> {
    const rows = await this.prisma.transaction.findMany({
      where: { userId, deletedAt: null, transactionDate: wibDayRange(q.startDate, q.endDate), account: { currency: q.currency } },
      orderBy: [{ transactionDate: 'asc' }, { id: 'asc' }], take: MAX_CSV_ROWS,
      select: { transactionDate: true, type: true, amount: true, description: true, notes: true, account: { select: { name: true } }, category: { select: { name: true } } },
    });
    const lines = [['date', 'type', 'account', 'category', 'amount', 'description', 'notes'].join(',')];
    for (const r of rows) {
      lines.push([
        r.transactionDate.toISOString(), r.type, r.account.name, r.category.name, r.amount.toFixed(2), r.description ?? '', r.notes ?? '',
      ].map(csvCell).join(','));
    }
    return `${lines.join('\r\n')}\r\n`;
  }
}
