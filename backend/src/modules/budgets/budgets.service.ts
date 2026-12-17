import { badRequest, conflict, notFound } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import { ymd, wibDayRange } from '../../common/schemas.js';
import { Prisma } from '../../generated/prisma/client.js';
import { writeAudit } from '../auth/audit.js';
import type { CreateBudgetInput, UpdateBudgetInput } from './budgets.validation.js';

const ZERO = new Prisma.Decimal(0);
const WARN_PERCENT = 80;
export type Meta = { ipAddress?: string | undefined };

const itemSelect = { id: true, categoryId: true, limitAmount: true, category: { select: { name: true } } } satisfies Prisma.BudgetItemSelect;
const select = {
  id: true, name: true, currency: true, periodStart: true, periodEnd: true, totalLimit: true, createdAt: true, updatedAt: true,
  items: { select: itemSelect, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.BudgetSelect;
type Row = Prisma.BudgetGetPayload<{ select: typeof select }>;

const toDto = (r: Row) => ({
  id: r.id, name: r.name, currency: r.currency, periodStart: ymd(r.periodStart), periodEnd: ymd(r.periodEnd),
  totalLimit: r.totalLimit.toFixed(2), createdAt: r.createdAt, updatedAt: r.updatedAt,
  items: r.items.map((i) => ({ id: i.id, categoryId: i.categoryId, categoryName: i.category.name, limitAmount: i.limitAmount.toFixed(2) })),
});

/** limit/actual/remaining/percent plus OK | WARNING (>= 80%) | OVER (> 100%). Exact decimals; percent is display-only. */
function measure(limit: Prisma.Decimal, actual: Prisma.Decimal) {
  const percent = limit.isZero() ? ZERO : actual.div(limit).times(100);
  const status = percent.gt(100) ? 'OVER' : percent.gte(WARN_PERCENT) ? 'WARNING' : 'OK';
  return { limit: limit.toFixed(2), actual: actual.toFixed(2), remaining: limit.minus(actual).toFixed(2), percent: percent.toFixed(1), status };
}

export class BudgetsService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string, page: number, limit: number) {
    const where = { userId, deletedAt: null };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.budget.findMany({ where, select, orderBy: [{ periodStart: 'desc' }, { id: 'desc' }], skip: (page - 1) * limit, take: limit }),
      this.prisma.budget.count({ where }),
    ]);
    return { items: rows.map(toDto), total };
  }

  private async row(userId: string, id: string): Promise<Row> {
    const row = await this.prisma.budget.findFirst({ where: { id, userId, deletedAt: null }, select });
    if (!row) throw notFound('Budget not found');
    return row;
  }
  async get(userId: string, id: string) { return toDto(await this.row(userId, id)); }

  async create(userId: string, input: CreateBudgetInput, meta: Meta) {
    const row = await this.prisma.budget.create({ data: { userId, ...input }, select });
    await writeAudit(this.prisma, { userId, action: 'budget.create', entityType: 'Budget', entityId: row.id, ipAddress: meta.ipAddress });
    return toDto(row);
  }

  async update(userId: string, id: string, input: UpdateBudgetInput, meta: Meta) {
    const cur = await this.row(userId, id);
    const start = input.periodStart ?? cur.periodStart;
    const end = input.periodEnd ?? cur.periodEnd;
    if (end < start) throw badRequest('periodEnd must not be before periodStart');
    const { count } = await this.prisma.budget.updateMany({ where: { id, userId, deletedAt: null }, data: input });
    if (count === 0) throw notFound('Budget not found');
    await writeAudit(this.prisma, { userId, action: 'budget.update', entityType: 'Budget', entityId: id, ipAddress: meta.ipAddress, metadata: { fields: Object.keys(input) } });
    return this.get(userId, id);
  }

  async remove(userId: string, id: string, meta: Meta): Promise<void> {
    const { count } = await this.prisma.budget.updateMany({ where: { id, userId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (count === 0) throw notFound('Budget not found');
    await writeAudit(this.prisma, { userId, action: 'budget.delete', entityType: 'Budget', entityId: id, ipAddress: meta.ipAddress });
  }

  /** Actual spend = EXPENSE transactions (never transfers, savings or debt payments) in the period, same currency. */
  async progress(userId: string, id: string) {
    const b = await this.row(userId, id);
    const range = wibDayRange(b.periodStart, b.periodEnd);
    const groups = await this.prisma.transaction.groupBy({
      by: ['categoryId'], _sum: { amount: true },
      where: { userId, deletedAt: null, type: 'EXPENSE', transactionDate: range, account: { currency: b.currency }, category: { excludeFromReports: false } },
    });
    const spent = new Map(groups.map((g) => [g.categoryId, g._sum.amount ?? ZERO]));
    const total = groups.reduce((a, g) => a.plus(g._sum.amount ?? ZERO), ZERO);
    return {
      budgetId: b.id, name: b.name, currency: b.currency, periodStart: ymd(b.periodStart), periodEnd: ymd(b.periodEnd),
      total: measure(b.totalLimit, total),
      items: b.items.map((i) => ({ itemId: i.id, categoryId: i.categoryId, categoryName: i.category.name, ...measure(i.limitAmount, spent.get(i.categoryId) ?? ZERO) })),
    };
  }

  async addItem(userId: string, id: string, input: { categoryId: string; limitAmount: string }, meta: Meta) {
    await this.row(userId, id);
    const cat = await this.prisma.category.findFirst({
      where: { id: input.categoryId, isActive: true, OR: [{ userId }, { userId: null, isSystem: true }] }, select: { type: true },
    });
    if (!cat) throw badRequest('Category not found or inactive');
    if (cat.type !== 'EXPENSE') throw badRequest('Budget categories must be expense categories');
    try {
      await this.prisma.budgetItem.create({ data: { budgetId: id, ...input } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw conflict('Category already has a limit in this budget');
      throw e;
    }
    await writeAudit(this.prisma, { userId, action: 'budget.item.create', entityType: 'Budget', entityId: id, ipAddress: meta.ipAddress });
    return this.get(userId, id);
  }

  async updateItem(userId: string, id: string, itemId: string, limitAmount: string, meta: Meta) {
    await this.row(userId, id);
    const { count } = await this.prisma.budgetItem.updateMany({ where: { id: itemId, budgetId: id }, data: { limitAmount } });
    if (count === 0) throw notFound('Budget item not found');
    await writeAudit(this.prisma, { userId, action: 'budget.item.update', entityType: 'Budget', entityId: id, ipAddress: meta.ipAddress });
    return this.get(userId, id);
  }

  async removeItem(userId: string, id: string, itemId: string, meta: Meta): Promise<void> {
    await this.row(userId, id);
    const { count } = await this.prisma.budgetItem.deleteMany({ where: { id: itemId, budgetId: id } });
    if (count === 0) throw notFound('Budget item not found');
    await writeAudit(this.prisma, { userId, action: 'budget.item.delete', entityType: 'Budget', entityId: id, ipAddress: meta.ipAddress });
  }
}
