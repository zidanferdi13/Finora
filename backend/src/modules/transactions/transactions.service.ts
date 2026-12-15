import { badRequest, notFound } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { writeAudit } from '../auth/audit.js';
import {
  SORTS, type CreateTransactionInput, type ListTransactionsQuery, type UpdateTransactionInput,
} from './transactions.validation.js';

const select = {
  id: true, accountId: true, categoryId: true, type: true, amount: true, transactionDate: true,
  description: true, notes: true, createdAt: true, updatedAt: true,
} as const;
type Row = Prisma.TransactionGetPayload<{ select: typeof select }>;
export type TransactionDto = Omit<Row, 'amount'> & { amount: string };
const toDto = (r: Row): TransactionDto => ({ ...r, amount: r.amount.toFixed(2) });

/** Prisma's `contains` does not escape LIKE wildcards; make user input literal (Postgres escape char is `\`). */
const escapeLike = (v: string): string => v.replace(/[\\%_]/g, (c) => `\\${c}`);

export interface RequestMeta { ipAddress?: string | undefined }

/** All reads/writes are scoped by the session's userId; soft-deleted rows are invisible. */
export class TransactionsService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string, q: ListTransactionsQuery): Promise<{ items: TransactionDto[]; total: number }> {
    const where: Prisma.TransactionWhereInput = {
      userId,
      deletedAt: null,
      ...(q.accountId ? { accountId: q.accountId } : {}),
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.type ? { type: q.type } : {}),
      ...(q.startDate || q.endDate
        ? { transactionDate: { ...(q.startDate ? { gte: q.startDate } : {}), ...(q.endDate ? { lte: q.endDate } : {}) } }
        : {}),
      ...(q.minAmount || q.maxAmount
        ? { amount: { ...(q.minAmount ? { gte: q.minAmount } : {}), ...(q.maxAmount ? { lte: q.maxAmount } : {}) } }
        : {}),
      ...(q.q
        ? {
            OR: [
              { description: { contains: escapeLike(q.q), mode: 'insensitive' } },
              { notes: { contains: escapeLike(q.q), mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where, select, orderBy: [...SORTS[q.sort]], skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.transaction.count({ where }),
    ]);
    return { items: rows.map(toDto), total };
  }

  async get(userId: string, id: string): Promise<TransactionDto> {
    const row = await this.prisma.transaction.findFirst({ where: { id, userId, deletedAt: null }, select });
    if (!row) throw notFound('Transaction not found');
    return toDto(row);
  }

  async create(userId: string, input: CreateTransactionInput, meta: RequestMeta): Promise<TransactionDto> {
    await this.assertReferences(userId, input.accountId, input.categoryId, input.type);
    const row = await this.prisma.transaction.create({
      data: {
        userId,
        accountId: input.accountId,
        categoryId: input.categoryId,
        type: input.type,
        amount: input.amount,
        transactionDate: input.transactionDate,
        description: input.description ?? null,
        notes: input.notes ?? null,
      },
      select,
    });
    await writeAudit(this.prisma, {
      userId, action: 'transaction.create', entityType: 'Transaction', entityId: row.id,
      ipAddress: meta.ipAddress, metadata: { type: row.type, amount: row.amount.toFixed(2) },
    });
    return toDto(row);
  }

  async update(userId: string, id: string, input: UpdateTransactionInput, meta: RequestMeta): Promise<TransactionDto> {
    const current = await this.prisma.transaction.findFirst({
      where: { id, userId, deletedAt: null }, select: { accountId: true, categoryId: true, type: true },
    });
    if (!current) throw notFound('Transaction not found');
    // Re-validate only what changed; type and category must stay consistent with each other.
    const accountId = input.accountId ?? current.accountId;
    const categoryId = input.categoryId ?? current.categoryId;
    const type = input.type ?? current.type;
    await this.assertReferences(userId, accountId, categoryId, type, {
      checkAccount: input.accountId !== undefined && input.accountId !== current.accountId,
    });
    const { count } = await this.prisma.transaction.updateMany({
      where: { id, userId, deletedAt: null },
      data: input,
    });
    if (count === 0) throw notFound('Transaction not found');
    await writeAudit(this.prisma, {
      userId, action: 'transaction.update', entityType: 'Transaction', entityId: id,
      ipAddress: meta.ipAddress, metadata: { fields: Object.keys(input) },
    });
    return this.get(userId, id);
  }

  /** Soft delete keeps financial history; the row simply stops counting toward balances. */
  async remove(userId: string, id: string, meta: RequestMeta): Promise<void> {
    const { count } = await this.prisma.transaction.updateMany({
      where: { id, userId, deletedAt: null }, data: { deletedAt: new Date() },
    });
    if (count === 0) throw notFound('Transaction not found');
    await writeAudit(this.prisma, {
      userId, action: 'transaction.delete', entityType: 'Transaction', entityId: id, ipAddress: meta.ipAddress,
    });
  }

  /**
   * Foreign accounts/categories are reported as 404-style validation failures without revealing existence.
   * An existing transaction may keep an account that was later deactivated; only newly chosen ones are checked.
   */
  private async assertReferences(
    userId: string, accountId: string, categoryId: string, type: 'INCOME' | 'EXPENSE',
    opts: { checkAccount: boolean } = { checkAccount: true },
  ): Promise<void> {
    if (opts.checkAccount) {
      const account = await this.prisma.account.findFirst({
        where: { id: accountId, userId, deletedAt: null, isActive: true }, select: { id: true },
      });
      if (!account) throw badRequest('Account not found or inactive');
    }
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, isActive: true, OR: [{ userId }, { userId: null, isSystem: true }] },
      select: { type: true },
    });
    if (!category) throw badRequest('Category not found or inactive');
    if (category.type !== type) throw badRequest('Category type does not match transaction type');
  }
}
