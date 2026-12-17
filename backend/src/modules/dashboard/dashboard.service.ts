import type { PrismaClient } from '../../common/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { TZ, periodRange, type Period } from './dashboard.validation.js';

const ZERO = new Prisma.Decimal(0);
const sum = (v: Prisma.Decimal | null | undefined): Prisma.Decimal => v ?? ZERO;

/**
 * Read-only aggregates. Transfers are deliberately excluded from income/expense/cashflow/breakdown;
 * they only move money between accounts and so never change the total balance.
 * Categories flagged `excludeFromReports` (balance corrections) are likewise left out of income/expense,
 * but still count in `totalBalance`, which must match the real account.
 */
export class DashboardService {
  constructor(private readonly prisma: PrismaClient) {}

  async summary(userId: string, period: Period, currency: string) {
    const { from, to } = periodRange(period);
    const date = from || to ? { transactionDate: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } : {};
    const live = { isActive: true, deletedAt: null, currency };
    const [groups, accounts, all, tin, tout] = await Promise.all([
      this.prisma.transaction.groupBy({
        by: ['type'], _sum: { amount: true },
        where: { userId, deletedAt: null, account: { currency }, category: { excludeFromReports: false }, ...date },
      }),
      this.prisma.account.aggregate({
        _sum: { openingBalance: true }, where: { userId, ...live },
      }),
      this.prisma.transaction.groupBy({
        by: ['type'], _sum: { amount: true },
        where: { userId, deletedAt: null, account: live },
      }),
      this.prisma.transfer.aggregate({ _sum: { amount: true }, where: { userId, deletedAt: null, destinationAccount: live } }),
      this.prisma.transfer.aggregate({ _sum: { amount: true }, where: { userId, deletedAt: null, sourceAccount: live } }),
    ]);
    const by = (rows: typeof groups, t: 'INCOME' | 'EXPENSE') => sum(rows.find((r) => r.type === t)?._sum.amount);
    const income = by(groups, 'INCOME');
    const expense = by(groups, 'EXPENSE');
    // A transfer between two live accounts nets to zero; one touching an inactive account moves the total.
    const totalBalance = sum(accounts._sum.openingBalance).plus(by(all, 'INCOME')).minus(by(all, 'EXPENSE'))
      .plus(sum(tin._sum.amount)).minus(sum(tout._sum.amount));
    return {
      totalBalance: totalBalance.toFixed(2),
      totalIncome: income.toFixed(2),
      totalExpense: expense.toFixed(2),
      netCashflow: income.minus(expense).toFixed(2),
      currency, period,
    };
  }

  async expenseBreakdown(userId: string, period: Period, currency: string, limit: number) {
    const { from, to } = periodRange(period);
    const rows = await this.prisma.$queryRaw<{ categoryId: string; name: string; total: Prisma.Decimal }[]>`
      SELECT c."id" AS "categoryId", c."name", SUM(t."amount") AS "total"
      FROM "Transaction" t
      JOIN "Category" c ON c."id" = t."categoryId"
      JOIN "Account" a ON a."id" = t."accountId"
      WHERE t."userId" = ${userId}::uuid AND t."deletedAt" IS NULL AND t."type" = 'EXPENSE'
        AND a."currency" = ${currency} AND c."excludeFromReports" = false
        AND (${from}::timestamptz IS NULL OR t."transactionDate" >= ${from}::timestamptz)
        AND (${to}::timestamptz IS NULL OR t."transactionDate" < ${to}::timestamptz)
      GROUP BY c."id", c."name"
      ORDER BY "total" DESC, c."name" ASC
      LIMIT ${limit}`;
    const grand = (await this.summary(userId, period, currency)).totalExpense;
    return {
      currency, period, totalExpense: grand,
      items: rows.map((r) => {
        const total = new Prisma.Decimal(r.total);
        const g = new Prisma.Decimal(grand);
        return { categoryId: r.categoryId, name: r.name, total: total.toFixed(2), percent: g.isZero() ? '0.0' : total.div(g).times(100).toFixed(1) };
      }),
    };
  }

  /** Last N calendar months in WIB, oldest first, zero-filled. */
  async monthlyCashflow(userId: string, months: number, currency: string) {
    const rows = await this.prisma.$queryRaw<{ month: string; income: Prisma.Decimal; expense: Prisma.Decimal }[]>`
      SELECT to_char(date_trunc('month', t."transactionDate" AT TIME ZONE ${TZ}), 'YYYY-MM') AS "month",
        COALESCE(SUM(t."amount") FILTER (WHERE t."type" = 'INCOME'), 0) AS "income",
        COALESCE(SUM(t."amount") FILTER (WHERE t."type" = 'EXPENSE'), 0) AS "expense"
      FROM "Transaction" t
      JOIN "Account" a ON a."id" = t."accountId"
      JOIN "Category" c ON c."id" = t."categoryId"
      WHERE t."userId" = ${userId}::uuid AND t."deletedAt" IS NULL AND a."currency" = ${currency}
        AND c."excludeFromReports" = false
        AND t."transactionDate" >= (date_trunc('month', now() AT TIME ZONE ${TZ}) - make_interval(months => ${months - 1})) AT TIME ZONE ${TZ}
      GROUP BY 1`;
    const byMonth = new Map(rows.map((r) => [r.month, r]));
    const now = new Date(Date.now() + 7 * 3_600_000);
    const items = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const r = byMonth.get(key);
      const income = new Prisma.Decimal(r?.income ?? 0);
      const expense = new Prisma.Decimal(r?.expense ?? 0);
      items.push({ month: key, income: income.toFixed(2), expense: expense.toFixed(2), net: income.minus(expense).toFixed(2) });
    }
    return { currency, items };
  }

  /** Income/expense transactions and transfers merged, newest first. */
  async recent(userId: string, limit: number) {
    const [tx, tr] = await Promise.all([
      this.prisma.transaction.findMany({
        where: { userId, deletedAt: null }, orderBy: [{ transactionDate: 'desc' }, { id: 'desc' }], take: limit,
        select: { id: true, accountId: true, categoryId: true, type: true, amount: true, transactionDate: true, description: true },
      }),
      this.prisma.transfer.findMany({
        where: { userId, deletedAt: null }, orderBy: [{ transferDate: 'desc' }, { id: 'desc' }], take: limit,
        select: { id: true, sourceAccountId: true, destinationAccountId: true, amount: true, transferDate: true, description: true },
      }),
    ]);
    return [
      ...tx.map((t) => ({
        kind: t.type, id: t.id, amount: t.amount.toFixed(2), date: t.transactionDate, description: t.description,
        accountId: t.accountId, categoryId: t.categoryId, destinationAccountId: null as string | null,
      })),
      ...tr.map((t) => ({
        kind: 'TRANSFER' as const, id: t.id, amount: t.amount.toFixed(2), date: t.transferDate, description: t.description,
        accountId: t.sourceAccountId, categoryId: null as string | null, destinationAccountId: t.destinationAccountId as string | null,
      })),
    ]
      .sort((a, b) => b.date.getTime() - a.date.getTime() || (a.id < b.id ? 1 : -1))
      .slice(0, limit);
  }
}
