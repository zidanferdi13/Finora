import { AppError, badRequest, conflict, notFound } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import { assertTransactionReferences } from '../../common/references.js';
import { ymd } from '../../common/schemas.js';
import { SYSTEM_CATEGORIES } from '../../common/system-categories.js';
import { Prisma } from '../../generated/prisma/client.js';
import { writeAudit } from '../auth/audit.js';
import type { CreateDebtInput, CreatePaymentInput, UpdateDebtInput, UpdatePaymentInput } from './debts.validation.js';

const ZERO = new Prisma.Decimal(0);
type Meta = { ipAddress?: string | undefined };

const debtSelect = { id: true, name: true, type: true, principalAmount: true, startDate: true, dueDate: true, status: true, notes: true, createdAt: true, updatedAt: true } as const;
type DebtRow = Prisma.DebtGetPayload<{ select: typeof debtSelect }>;
const paySelect = { id: true, debtId: true, transactionId: true, amount: true, paymentDate: true, notes: true, createdAt: true } as const;
type PayRow = Prisma.DebtPaymentGetPayload<{ select: typeof paySelect }>;
const payDto = (r: PayRow) => ({ ...r, amount: r.amount.toFixed(2) });
const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

/**
 * A debt payment is bookkeeping against the debt only. If money actually left an account it is already an EXPENSE
 * transaction; `transactionId` links to that row (at most once) instead of creating a second expense.
 */
export class DebtsService {
  constructor(private readonly prisma: PrismaClient) {}

  private dto(r: DebtRow, paid: Prisma.Decimal) {
    return {
      ...r, principalAmount: r.principalAmount.toFixed(2), startDate: ymd(r.startDate), dueDate: r.dueDate ? ymd(r.dueDate) : null,
      paidAmount: paid.toFixed(2), remainingAmount: Prisma.Decimal.max(r.principalAmount.minus(paid), ZERO).toFixed(2),
    };
  }
  private async paidByDebt(userId: string, ids: string[]): Promise<Map<string, Prisma.Decimal>> {
    if (ids.length === 0) return new Map();
    const g = await this.prisma.debtPayment.groupBy({ by: ['debtId'], _sum: { amount: true }, where: { userId, debtId: { in: ids }, deletedAt: null } });
    return new Map(g.map((x) => [x.debtId, x._sum.amount ?? ZERO]));
  }
  private async debtRow(userId: string, id: string): Promise<DebtRow> {
    const row = await this.prisma.debt.findFirst({ where: { id, userId, deletedAt: null }, select: debtSelect });
    if (!row) throw notFound('Debt not found');
    return row;
  }

  async list(userId: string, q: { status?: 'ACTIVE' | 'PAID' | 'CANCELLED' | undefined; page: number; limit: number }) {
    const where = { userId, deletedAt: null, ...(q.status ? { status: q.status } : {}) };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.debt.findMany({ where, select: debtSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.debt.count({ where }),
    ]);
    const paid = await this.paidByDebt(userId, rows.map((r) => r.id));
    return { items: rows.map((r) => this.dto(r, paid.get(r.id) ?? ZERO)), total };
  }
  async get(userId: string, id: string) {
    const row = await this.debtRow(userId, id);
    return this.dto(row, (await this.paidByDebt(userId, [id])).get(id) ?? ZERO);
  }

  async create(userId: string, input: CreateDebtInput, meta: Meta) {
    if (input.dueDate && input.dueDate < input.startDate) throw badRequest('dueDate must not be before startDate');
    const row = await this.prisma.debt.create({
      data: { userId, name: input.name, type: input.type, principalAmount: input.principalAmount, startDate: input.startDate, dueDate: input.dueDate ?? null, notes: input.notes ?? null },
      select: debtSelect,
    });
    await writeAudit(this.prisma, { userId, action: 'debt.create', entityType: 'Debt', entityId: row.id, ipAddress: meta.ipAddress });
    return this.dto(row, ZERO);
  }

  async update(userId: string, id: string, input: UpdateDebtInput, meta: Meta) {
    const cur = await this.debtRow(userId, id);
    const start = input.startDate ?? cur.startDate;
    const due = input.dueDate === undefined ? cur.dueDate : input.dueDate;
    if (due && due < start) throw badRequest('dueDate must not be before startDate');
    if (input.principalAmount !== undefined) {
      const paid = (await this.paidByDebt(userId, [id])).get(id) ?? ZERO;
      if (new Prisma.Decimal(input.principalAmount).lt(paid)) throw badRequest('Principal cannot be less than the amount already paid');
    }
    const { count } = await this.prisma.debt.updateMany({ where: { id, userId, deletedAt: null }, data: input });
    if (count === 0) throw notFound('Debt not found');
    await this.syncStatus(userId, id);
    await writeAudit(this.prisma, { userId, action: 'debt.update', entityType: 'Debt', entityId: id, ipAddress: meta.ipAddress, metadata: { fields: Object.keys(input) } });
    return this.get(userId, id);
  }

  async remove(userId: string, id: string, meta: Meta): Promise<void> {
    const { count } = await this.prisma.debt.updateMany({ where: { id, userId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (count === 0) throw notFound('Debt not found');
    await writeAudit(this.prisma, { userId, action: 'debt.delete', entityType: 'Debt', entityId: id, ipAddress: meta.ipAddress });
  }

  /** ACTIVE <-> PAID follows the remaining balance; CANCELLED is a manual state and is left alone. */
  private async syncStatus(userId: string, id: string): Promise<void> {
    const d = await this.debtRow(userId, id);
    if (d.status === 'CANCELLED') return;
    const paid = (await this.paidByDebt(userId, [id])).get(id) ?? ZERO;
    const status = paid.gte(d.principalAmount) ? 'PAID' : 'ACTIVE';
    if (status !== d.status) await this.prisma.debt.updateMany({ where: { id, userId }, data: { status } });
  }

  async listPayments(userId: string, debtId: string, page: number, limit: number) {
    await this.debtRow(userId, debtId);
    const where = { userId, debtId, deletedAt: null };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.debtPayment.findMany({ where, select: paySelect, orderBy: [{ paymentDate: 'desc' }, { id: 'desc' }], skip: (page - 1) * limit, take: limit }),
      this.prisma.debtPayment.count({ where }),
    ]);
    return { items: rows.map(payDto), total };
  }

  /** The linked transaction must be the user's own live EXPENSE no smaller than the payment. */
  private async assertTransaction(userId: string, transactionId: string, amount: Prisma.Decimal): Promise<void> {
    const t = await this.prisma.transaction.findFirst({ where: { id: transactionId, userId, deletedAt: null }, select: { type: true, amount: true } });
    if (!t) throw badRequest('Transaction not found');
    if (t.type !== 'EXPENSE') throw badRequest('Linked transaction must be an expense');
    if (amount.gt(t.amount)) throw badRequest('Payment amount exceeds the linked transaction amount');
  }

  async addPayment(userId: string, debtId: string, input: CreatePaymentInput, meta: Meta) {
    const debt = await this.debtRow(userId, debtId);
    if (debt.status !== 'ACTIVE') throw badRequest('Payments can only be added to an active debt');
    const amount = new Prisma.Decimal(input.amount);
    const paid = (await this.paidByDebt(userId, [debtId])).get(debtId) ?? ZERO;
    if (paid.plus(amount).gt(debt.principalAmount)) throw badRequest('Payment exceeds the remaining debt');
    if (input.transactionId) await this.assertTransaction(userId, input.transactionId, amount);
    try {
      let row: PayRow;
      if (input.createExpense) {
        const made = await this.createWithExpense(userId, debt, input, input.createExpense);
        row = made.payment;
        await writeAudit(this.prisma, { userId, action: 'transaction.create', entityType: 'Transaction', entityId: made.transactionId, ipAddress: meta.ipAddress, metadata: { type: 'EXPENSE', amount: row.amount.toFixed(2), source: 'debt.payment' } });
      } else {
        row = await this.prisma.debtPayment.create({
          data: { userId, debtId, transactionId: input.transactionId ?? null, amount: input.amount, paymentDate: input.paymentDate, notes: input.notes ?? null },
          select: paySelect,
        });
      }
      await this.syncStatus(userId, debtId);
      await writeAudit(this.prisma, { userId, action: 'debt.payment.create', entityType: 'DebtPayment', entityId: row.id, ipAddress: meta.ipAddress, metadata: { amount: row.amount.toFixed(2) } });
      return payDto(row);
    } catch (e) {
      if (isUnique(e)) throw conflict('This transaction is already linked to a debt payment');
      throw e;
    }
  }

  /**
   * Books the EXPENSE and the payment that links to it in one database transaction: both exist or neither does,
   * so a failure can never leave an orphan expense or a payment with no money movement.
   */
  private async createWithExpense(
    userId: string, debt: DebtRow, input: CreatePaymentInput, expense: { accountId: string; categoryId?: string | undefined },
  ): Promise<{ payment: PayRow; transactionId: string }> {
    const categoryId = expense.categoryId ?? (await this.debtCategoryId());
    await assertTransactionReferences(this.prisma, userId, expense.accountId, categoryId, 'EXPENSE');
    return this.prisma.$transaction(async (tx) => {
      const t = await tx.transaction.create({
        data: {
          userId, accountId: expense.accountId, categoryId, type: 'EXPENSE', amount: input.amount,
          transactionDate: input.paymentDate, description: `Bayar utang: ${debt.name}`.slice(0, 255),
        },
        select: { id: true },
      });
      const payment = await tx.debtPayment.create({
        data: { userId, debtId: debt.id, transactionId: t.id, amount: input.amount, paymentDate: input.paymentDate, notes: input.notes ?? null },
        select: paySelect,
      });
      return { payment, transactionId: t.id };
    });
  }

  private async debtCategoryId(): Promise<string> {
    const { name, type } = SYSTEM_CATEGORIES.debtPayment;
    const c = await this.prisma.category.findFirst({ where: { userId: null, isSystem: true, type, name }, select: { id: true } });
    if (!c) throw new AppError('INTERNAL_ERROR', 'System category for debt payments is missing; run the database seed'); // the 500 logger keeps only the error name, so the message must reach the client
    return c.id;
  }

  async updatePayment(userId: string, debtId: string, paymentId: string, input: UpdatePaymentInput, meta: Meta) {
    const debt = await this.debtRow(userId, debtId);
    if (debt.status === 'CANCELLED') throw badRequest('Debt is cancelled');
    const cur = await this.prisma.debtPayment.findFirst({ where: { id: paymentId, debtId, userId, deletedAt: null }, select: paySelect });
    if (!cur) throw notFound('Payment not found');
    const amount = new Prisma.Decimal(input.amount ?? cur.amount);
    const txId = input.transactionId === undefined ? cur.transactionId : input.transactionId;
    const paidOthers = ((await this.paidByDebt(userId, [debtId])).get(debtId) ?? ZERO).minus(cur.amount);
    if (paidOthers.plus(amount).gt(debt.principalAmount)) throw badRequest('Payment exceeds the remaining debt');
    if (txId) await this.assertTransaction(userId, txId, amount);
    try {
      await this.prisma.debtPayment.updateMany({ where: { id: paymentId, userId, deletedAt: null }, data: input });
    } catch (e) {
      if (isUnique(e)) throw conflict('This transaction is already linked to a debt payment');
      throw e;
    }
    await this.syncStatus(userId, debtId);
    await writeAudit(this.prisma, { userId, action: 'debt.payment.update', entityType: 'DebtPayment', entityId: paymentId, ipAddress: meta.ipAddress, metadata: { fields: Object.keys(input) } });
    const row = await this.prisma.debtPayment.findFirstOrThrow({ where: { id: paymentId }, select: paySelect });
    return payDto(row);
  }

  async removePayment(userId: string, debtId: string, paymentId: string, meta: Meta): Promise<void> {
    await this.debtRow(userId, debtId);
    const { count } = await this.prisma.debtPayment.updateMany({ where: { id: paymentId, debtId, userId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (count === 0) throw notFound('Payment not found');
    await this.syncStatus(userId, debtId);
    await writeAudit(this.prisma, { userId, action: 'debt.payment.delete', entityType: 'DebtPayment', entityId: paymentId, ipAddress: meta.ipAddress });
  }
}
