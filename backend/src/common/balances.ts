import type { PrismaClient } from './prisma.js';
import { Prisma } from '../generated/prisma/client.js';

type Db = Pick<PrismaClient, 'transaction' | 'transfer'>;
type BalanceDb = Db & Pick<PrismaClient, 'account'>;

/** Income minus expense plus net transfers per account, aggregated in the database and summed with exact decimals. */
export async function netByAccount(db: Db, userId: string, ids: string[]): Promise<Map<string, Prisma.Decimal>> {
  const net = new Map<string, Prisma.Decimal>();
  if (ids.length === 0) return net;
  const groups = await db.transaction.groupBy({
    by: ['accountId', 'type'],
    where: { userId, accountId: { in: ids }, deletedAt: null },
    _sum: { amount: true },
  });
  for (const g of groups) {
    const amount = g._sum.amount ?? new Prisma.Decimal(0);
    const signed = g.type === 'INCOME' ? amount : amount.negated();
    net.set(g.accountId, (net.get(g.accountId) ?? new Prisma.Decimal(0)).plus(signed));
  }
  const add = (id: string, v: Prisma.Decimal) => net.set(id, (net.get(id) ?? new Prisma.Decimal(0)).plus(v));
  const [out, inc] = await Promise.all([
    db.transfer.groupBy({
      by: ['sourceAccountId'], where: { userId, sourceAccountId: { in: ids }, deletedAt: null }, _sum: { amount: true },
    }),
    db.transfer.groupBy({
      by: ['destinationAccountId'], where: { userId, destinationAccountId: { in: ids }, deletedAt: null }, _sum: { amount: true },
    }),
  ]);
  for (const g of out) add(g.sourceAccountId, (g._sum.amount ?? new Prisma.Decimal(0)).negated());
  for (const g of inc) add(g.destinationAccountId, g._sum.amount ?? new Prisma.Decimal(0));
  return net;
}

export interface BalanceWarning { code: 'NEGATIVE_BALANCE'; accountId: string; balance: string }

/**
 * Runs `write` and reports accounts it pushed from >= 0 to < 0. Warn, never block: negative balances are legitimate
 * (credit cards). Balances are read inside the caller's transaction, so the warning matches what was saved.
 * ponytail: unlocked reads, so two concurrent writes may both warn or both miss; fine for an advisory message.
 */
export async function withNegativeWarnings<T>(
  prisma: PrismaClient, userId: string, accountIds: string[], write: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<{ result: T; warnings: BalanceWarning[] }> {
  const ids = [...new Set(accountIds)];
  return prisma.$transaction(async (tx) => {
    const balances = async () => {
      const [rows, net] = await Promise.all([
        (tx as BalanceDb).account.findMany({ where: { id: { in: ids }, userId }, select: { id: true, openingBalance: true } }),
        netByAccount(tx, userId, ids),
      ]);
      return new Map(rows.map((r) => [r.id, r.openingBalance.plus(net.get(r.id) ?? new Prisma.Decimal(0))]));
    };
    const before = await balances();
    const result = await write(tx);
    const after = await balances();
    const warnings = [...after].flatMap(([accountId, bal]): BalanceWarning[] =>
      bal.lt(0) && (before.get(accountId)?.gte(0) ?? false) ? [{ code: 'NEGATIVE_BALANCE', accountId, balance: bal.toFixed(2) }] : []);
    return { result, warnings };
  });
}

/** `meta` stays null unless there is something to warn about, so existing clients see no change. */
export const warningsMeta = (warnings: BalanceWarning[]) => (warnings.length ? { warnings } : null);
