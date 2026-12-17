import { badRequest, conflict, notFound } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import { systemCategoryId } from '../../common/references.js';
import { SYSTEM_CATEGORIES } from '../../common/system-categories.js';
import { Prisma } from '../../generated/prisma/client.js';
import { writeAudit } from '../auth/audit.js';
import type { CreateAccountInput, ListAccountsQuery, ReconcileInput, UpdateAccountInput } from './accounts.validation.js';

export interface AccountDto {
  id: string;
  name: string;
  type: string;
  institution: string | null;
  accountNumber: string | null;
  currency: string;
  openingBalance: string;
  /** Opening balance + income - expense - outgoing + incoming transfers (active only), as a decimal string. */
  currentBalance: string;
  /** Live contributions to ACTIVE savings goals that name this account. Earmarked, not spent: balances are unchanged. */
  allocatedToSavings: string;
  /** currentBalance minus allocatedToSavings. */
  availableBalance: string;
  color: string | null;
  icon: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const select = {
  id: true, name: true, type: true, institution: true, accountNumber: true, currency: true,
  openingBalance: true, color: true, icon: true, isActive: true, createdAt: true, updatedAt: true,
} as const;

type Row = Prisma.AccountGetPayload<{ select: typeof select }>;
const toDto = (
  r: Row, net: Prisma.Decimal = new Prisma.Decimal(0), allocated: Prisma.Decimal = new Prisma.Decimal(0),
): AccountDto => {
  const current = r.openingBalance.plus(net);
  return {
    ...r,
    openingBalance: r.openingBalance.toFixed(2),
    currentBalance: current.toFixed(2),
    allocatedToSavings: allocated.toFixed(2),
    availableBalance: current.minus(allocated).toFixed(2),
  };
};

const NAME_TAKEN = 'You already have an account with this name';
const isUniqueViolation = (e: unknown): boolean =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

export interface RequestMeta { ipAddress?: string | undefined }

/** Every query is scoped by userId taken from the session; foreign ids look like missing ones (404). */
export class AccountsService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string, q: ListAccountsQuery): Promise<{ items: AccountDto[]; total: number }> {
    // Deleted accounts are never listed; deactivated ones are, unless filtered.
    const where: Prisma.AccountWhereInput = {
      userId,
      deletedAt: null,
      ...(q.type ? { type: q.type } : {}),
      ...(q.isActive !== undefined ? { isActive: q.isActive } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.account.findMany({
        where, select, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.account.count({ where }),
    ]);
    const ids = rows.map((r) => r.id);
    const [net, allocated] = await Promise.all([this.netByAccount(userId, ids), this.allocatedByAccount(userId, ids)]);
    return { items: rows.map((r) => toDto(r, net.get(r.id), allocated.get(r.id))), total };
  }

  async get(userId: string, id: string): Promise<AccountDto> {
    const row = await this.prisma.account.findFirst({ where: { id, userId, deletedAt: null }, select });
    if (!row) throw notFound('Account not found');
    const [net, allocated] = await Promise.all([this.netByAccount(userId, [id]), this.allocatedByAccount(userId, [id])]);
    return toDto(row, net.get(id), allocated.get(id));
  }

  /** Savings contributions are allocations (see SavingsService); sum the live ones on ACTIVE goals per account. */
  private async allocatedByAccount(userId: string, ids: string[]): Promise<Map<string, Prisma.Decimal>> {
    if (ids.length === 0) return new Map();
    const groups = await this.prisma.savingsContribution.groupBy({
      by: ['accountId'],
      where: { userId, accountId: { in: ids }, deletedAt: null, goal: { status: 'ACTIVE', deletedAt: null } },
      _sum: { amount: true },
    });
    return new Map(groups.flatMap((g) => (g.accountId ? [[g.accountId, g._sum.amount ?? new Prisma.Decimal(0)] as const] : [])));
  }

  /** Income minus expense plus net transfers per account, aggregated in the database and summed with exact decimals. */
  private async netByAccount(
    userId: string, ids: string[], db: Pick<PrismaClient, 'transaction' | 'transfer'> = this.prisma,
  ): Promise<Map<string, Prisma.Decimal>> {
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

  async create(userId: string, input: CreateAccountInput, meta: RequestMeta): Promise<AccountDto> {
    try {
      const row = await this.prisma.account.create({
        data: {
          userId,
          name: input.name,
          type: input.type,
          institution: input.institution ?? null,
          accountNumber: input.accountNumber ?? null,
          currency: input.currency,
          openingBalance: input.openingBalance,
          color: input.color ?? null,
          icon: input.icon ?? null,
        },
        select,
      });
      await writeAudit(this.prisma, {
        userId, action: 'account.create', entityType: 'Account', entityId: row.id, ipAddress: meta.ipAddress,
      });
      return toDto(row);
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict(NAME_TAKEN);
      throw err;
    }
  }

  async update(userId: string, id: string, input: UpdateAccountInput, meta: RequestMeta): Promise<AccountDto> {
    try {
      // updateMany scopes by owner atomically; no check-then-write race on ownership/deletion.
      const { count } = await this.prisma.account.updateMany({
        where: { id, userId, deletedAt: null },
        data: input,
      });
      if (count === 0) throw notFound('Account not found');
      await writeAudit(this.prisma, {
        userId, action: 'account.update', entityType: 'Account', entityId: id,
        ipAddress: meta.ipAddress, metadata: { fields: Object.keys(input) },
      });
      return await this.get(userId, id);
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict(NAME_TAKEN);
      throw err;
    }
  }

  /**
   * Brings the recorded balance in line with the real one by booking the difference as a correction
   * (income or expense in a system category that analytics ignore). History is never rewritten.
   * The account row is locked so two concurrent reconciles cannot both act on the same stale balance.
   */
  async reconcile(userId: string, id: string, input: ReconcileInput, meta: RequestMeta) {
    const actual = new Prisma.Decimal(input.actualBalance);
    const out = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Account" WHERE "id" = ${id}::uuid AND "userId" = ${userId}::uuid AND "deletedAt" IS NULL FOR UPDATE`;
      if (locked.length === 0) throw notFound('Account not found');
      const acc = await tx.account.findUniqueOrThrow({ where: { id }, select: { openingBalance: true, isActive: true } });
      if (!acc.isActive) throw badRequest('Account is inactive');
      const current = acc.openingBalance.plus((await this.netByAccount(userId, [id], tx)).get(id) ?? new Prisma.Decimal(0));
      const diff = actual.minus(current);
      if (diff.isZero()) return { adjustment: null, before: current, diff };
      const spec = diff.gt(0) ? SYSTEM_CATEGORIES.reconcileIn : SYSTEM_CATEGORIES.reconcileOut;
      const row = await tx.transaction.create({
        data: {
          userId, accountId: id, categoryId: await systemCategoryId(tx, spec), type: spec.type,
          amount: diff.abs(), transactionDate: input.date ?? new Date(), description: 'Rekonsiliasi saldo',
        },
        select: { id: true, accountId: true, categoryId: true, type: true, amount: true, transactionDate: true, description: true, notes: true, createdAt: true, updatedAt: true },
      });
      return { adjustment: { ...row, amount: row.amount.toFixed(2) }, before: current, diff };
    });
    if (out.adjustment) {
      await writeAudit(this.prisma, {
        userId, action: 'account.reconcile', entityType: 'Account', entityId: id, ipAddress: meta.ipAddress,
        metadata: { before: out.before.toFixed(2), after: actual.toFixed(2), diff: out.diff.toFixed(2) },
      });
    }
    return { adjustment: out.adjustment, currentBalance: actual.toFixed(2) };
  }

  /** Soft delete: financial history must survive. The row is kept, deactivated and stamped. */
  async remove(userId: string, id: string, meta: RequestMeta): Promise<void> {
    const { count } = await this.prisma.account.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date(), isActive: false },
    });
    if (count === 0) throw notFound('Account not found');
    await writeAudit(this.prisma, {
      userId, action: 'account.delete', entityType: 'Account', entityId: id, ipAddress: meta.ipAddress,
    });
  }
}
