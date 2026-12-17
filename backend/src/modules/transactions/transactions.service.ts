import { withNegativeWarnings, type BalanceWarning } from '../../common/balances.js';
import { notFound } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import { assertTransactionReferences } from '../../common/references.js';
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
export interface Saved { data: TransactionDto; warnings: BalanceWarning[] }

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

  async create(userId: string, input: CreateTransactionInput, meta: RequestMeta): Promise<Saved> {
    await assertTransactionReferences(this.prisma, userId, input.accountId, input.categoryId, input.type);
    const { result: row, warnings } = await withNegativeWarnings(this.prisma, userId, [input.accountId], (tx) =>
      tx.transaction.create({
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
      }));
    await writeAudit(this.prisma, {
      userId, action: 'transaction.create', entityType: 'Transaction', entityId: row.id,
      ipAddress: meta.ipAddress, metadata: { type: row.type, amount: row.amount.toFixed(2) },
    });
    return { data: toDto(row), warnings };
  }

  async update(userId: string, id: string, input: UpdateTransactionInput, meta: RequestMeta): Promise<Saved> {
    const current = await this.prisma.transaction.findFirst({
      where: { id, userId, deletedAt: null }, select: { accountId: true, categoryId: true, type: true },
    });
    if (!current) throw notFound('Transaction not found');
    // Re-validate only what changed; type and category must stay consistent with each other.
    const accountId = input.accountId ?? current.accountId;
    const categoryId = input.categoryId ?? current.categoryId;
    const type = input.type ?? current.type;
    await assertTransactionReferences(this.prisma, userId, accountId, categoryId, type, {
      checkAccount: input.accountId !== undefined && input.accountId !== current.accountId,
    });
    const { result: count, warnings } = await withNegativeWarnings(this.prisma, userId, [current.accountId, accountId], async (tx) =>
      (await tx.transaction.updateMany({ where: { id, userId, deletedAt: null }, data: input })).count);
    if (count === 0) throw notFound('Transaction not found');
    await writeAudit(this.prisma, {
      userId, action: 'transaction.update', entityType: 'Transaction', entityId: id,
      ipAddress: meta.ipAddress, metadata: { fields: Object.keys(input) },
    });
    return { data: await this.get(userId, id), warnings };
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
}
