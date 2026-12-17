import { withNegativeWarnings, type BalanceWarning } from '../../common/balances.js';
import { badRequest, notFound } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { writeAudit } from '../auth/audit.js';
import type { CreateTransferInput, ListTransfersQuery, UpdateTransferInput } from './transfers.validation.js';

const select = {
  id: true, sourceAccountId: true, destinationAccountId: true, amount: true, transferDate: true,
  description: true, createdAt: true, updatedAt: true,
} as const;
type Row = Prisma.TransferGetPayload<{ select: typeof select }>;
export type TransferDto = Omit<Row, 'amount'> & { amount: string };
const toDto = (r: Row): TransferDto => ({ ...r, amount: r.amount.toFixed(2) });

export interface RequestMeta { ipAddress?: string | undefined }
export interface Saved { data: TransferDto; warnings: BalanceWarning[] }

/** All reads/writes are scoped by the session's userId; soft-deleted rows are invisible. */
export class TransfersService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string, q: ListTransfersQuery): Promise<{ items: TransferDto[]; total: number }> {
    const where: Prisma.TransferWhereInput = {
      userId,
      deletedAt: null,
      ...(q.accountId ? { OR: [{ sourceAccountId: q.accountId }, { destinationAccountId: q.accountId }] } : {}),
      ...(q.startDate || q.endDate
        ? { transferDate: { ...(q.startDate ? { gte: q.startDate } : {}), ...(q.endDate ? { lte: q.endDate } : {}) } }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.transfer.findMany({
        where, select, orderBy: [{ transferDate: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.transfer.count({ where }),
    ]);
    return { items: rows.map(toDto), total };
  }

  async get(userId: string, id: string): Promise<TransferDto> {
    const row = await this.prisma.transfer.findFirst({ where: { id, userId, deletedAt: null }, select });
    if (!row) throw notFound('Transfer not found');
    return toDto(row);
  }

  async create(userId: string, input: CreateTransferInput, meta: RequestMeta): Promise<Saved> {
    await this.assertAccounts(userId, input.sourceAccountId, input.destinationAccountId, true, true);
    const { result: row, warnings } = await withNegativeWarnings(
      this.prisma, userId, [input.sourceAccountId, input.destinationAccountId], (tx) =>
        tx.transfer.create({
          data: {
            userId,
            sourceAccountId: input.sourceAccountId,
            destinationAccountId: input.destinationAccountId,
            amount: input.amount,
            transferDate: input.transferDate,
            description: input.description ?? null,
          },
          select,
        }));
    await writeAudit(this.prisma, {
      userId, action: 'transfer.create', entityType: 'Transfer', entityId: row.id,
      ipAddress: meta.ipAddress, metadata: { amount: row.amount.toFixed(2) },
    });
    return { data: toDto(row), warnings };
  }

  async update(userId: string, id: string, input: UpdateTransferInput, meta: RequestMeta): Promise<Saved> {
    const cur = await this.prisma.transfer.findFirst({
      where: { id, userId, deletedAt: null }, select: { sourceAccountId: true, destinationAccountId: true },
    });
    if (!cur) throw notFound('Transfer not found');
    const src = input.sourceAccountId ?? cur.sourceAccountId;
    const dst = input.destinationAccountId ?? cur.destinationAccountId;
    // Only newly chosen accounts must be active; an existing side may have been deactivated since.
    await this.assertAccounts(userId, src, dst, src !== cur.sourceAccountId, dst !== cur.destinationAccountId);
    const { result: count, warnings } = await withNegativeWarnings(
      this.prisma, userId, [cur.sourceAccountId, cur.destinationAccountId, src, dst], async (tx) =>
        (await tx.transfer.updateMany({ where: { id, userId, deletedAt: null }, data: input })).count);
    if (count === 0) throw notFound('Transfer not found');
    await writeAudit(this.prisma, {
      userId, action: 'transfer.update', entityType: 'Transfer', entityId: id,
      ipAddress: meta.ipAddress, metadata: { fields: Object.keys(input) },
    });
    return { data: await this.get(userId, id), warnings };
  }

  /** Soft delete: the transfer stops counting toward both balances. */
  async remove(userId: string, id: string, meta: RequestMeta): Promise<void> {
    const { count } = await this.prisma.transfer.updateMany({
      where: { id, userId, deletedAt: null }, data: { deletedAt: new Date() },
    });
    if (count === 0) throw notFound('Transfer not found');
    await writeAudit(this.prisma, {
      userId, action: 'transfer.delete', entityType: 'Transfer', entityId: id, ipAddress: meta.ipAddress,
    });
  }

  /** Foreign/missing accounts share one message so existence is not revealed. */
  private async assertAccounts(
    userId: string, srcId: string, dstId: string, checkSrcActive: boolean, checkDstActive: boolean,
  ): Promise<void> {
    if (srcId === dstId) throw badRequest('Source and destination accounts must differ');
    const accounts = await this.prisma.account.findMany({
      where: { id: { in: [srcId, dstId] }, userId, deletedAt: null },
      select: { id: true, currency: true, isActive: true },
    });
    const src = accounts.find((a) => a.id === srcId);
    const dst = accounts.find((a) => a.id === dstId);
    if (!src || !dst) throw badRequest('Account not found or inactive');
    if ((checkSrcActive && !src.isActive) || (checkDstActive && !dst.isActive)) {
      throw badRequest('Account not found or inactive');
    }
    if (src.currency !== dst.currency) throw badRequest('Accounts must use the same currency');
  }
}
