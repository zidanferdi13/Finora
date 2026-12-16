import { badRequest, notFound } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import { ymd } from '../../common/schemas.js';
import { Prisma } from '../../generated/prisma/client.js';
import { writeAudit } from '../auth/audit.js';
import type { CreateContributionInput, CreateGoalInput, UpdateGoalInput } from './savings.validation.js';

const ZERO = new Prisma.Decimal(0);
type Meta = { ipAddress?: string | undefined };

const goalSelect = { id: true, name: true, targetAmount: true, targetDate: true, description: true, status: true, createdAt: true, updatedAt: true } as const;
type GoalRow = Prisma.SavingsGoalGetPayload<{ select: typeof goalSelect }>;
const contribSelect = { id: true, savingsGoalId: true, accountId: true, amount: true, contributionDate: true, notes: true, createdAt: true } as const;
type ContribRow = Prisma.SavingsContributionGetPayload<{ select: typeof contribSelect }>;
const contribDto = (r: ContribRow) => ({ ...r, amount: r.amount.toFixed(2) });

/**
 * A contribution is an allocation toward a goal. It never changes an account balance and is never an expense;
 * moving real money between accounts is recorded as a Transfer.
 */
export class SavingsService {
  constructor(private readonly prisma: PrismaClient) {}

  private goalDto(r: GoalRow, saved: Prisma.Decimal) {
    const pct = saved.div(r.targetAmount).times(100);
    return {
      ...r, targetAmount: r.targetAmount.toFixed(2), targetDate: r.targetDate ? ymd(r.targetDate) : null,
      savedAmount: saved.toFixed(2), remainingAmount: Prisma.Decimal.max(r.targetAmount.minus(saved), ZERO).toFixed(2),
      percent: pct.toFixed(1),
    };
  }

  private async savedByGoal(userId: string, ids: string[]): Promise<Map<string, Prisma.Decimal>> {
    if (ids.length === 0) return new Map();
    const g = await this.prisma.savingsContribution.groupBy({
      by: ['savingsGoalId'], _sum: { amount: true }, where: { userId, savingsGoalId: { in: ids }, deletedAt: null },
    });
    return new Map(g.map((x) => [x.savingsGoalId, x._sum.amount ?? ZERO]));
  }

  async list(userId: string, q: { status?: 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | undefined; page: number; limit: number }) {
    const where = { userId, deletedAt: null, ...(q.status ? { status: q.status } : {}) };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.savingsGoal.findMany({ where, select: goalSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.savingsGoal.count({ where }),
    ]);
    const saved = await this.savedByGoal(userId, rows.map((r) => r.id));
    return { items: rows.map((r) => this.goalDto(r, saved.get(r.id) ?? ZERO)), total };
  }

  private async goalRow(userId: string, id: string): Promise<GoalRow> {
    const row = await this.prisma.savingsGoal.findFirst({ where: { id, userId, deletedAt: null }, select: goalSelect });
    if (!row) throw notFound('Savings goal not found');
    return row;
  }
  async get(userId: string, id: string) {
    const row = await this.goalRow(userId, id);
    return this.goalDto(row, (await this.savedByGoal(userId, [id])).get(id) ?? ZERO);
  }

  async create(userId: string, input: CreateGoalInput, meta: Meta) {
    const row = await this.prisma.savingsGoal.create({
      data: { userId, name: input.name, targetAmount: input.targetAmount, targetDate: input.targetDate ?? null, description: input.description ?? null },
      select: goalSelect,
    });
    await writeAudit(this.prisma, { userId, action: 'savings.goal.create', entityType: 'SavingsGoal', entityId: row.id, ipAddress: meta.ipAddress });
    return this.goalDto(row, ZERO);
  }

  async update(userId: string, id: string, input: UpdateGoalInput, meta: Meta) {
    const { count } = await this.prisma.savingsGoal.updateMany({ where: { id, userId, deletedAt: null }, data: input });
    if (count === 0) throw notFound('Savings goal not found');
    await writeAudit(this.prisma, { userId, action: 'savings.goal.update', entityType: 'SavingsGoal', entityId: id, ipAddress: meta.ipAddress, metadata: { fields: Object.keys(input) } });
    return this.get(userId, id);
  }

  async remove(userId: string, id: string, meta: Meta): Promise<void> {
    const { count } = await this.prisma.savingsGoal.updateMany({ where: { id, userId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (count === 0) throw notFound('Savings goal not found');
    await writeAudit(this.prisma, { userId, action: 'savings.goal.delete', entityType: 'SavingsGoal', entityId: id, ipAddress: meta.ipAddress });
  }

  async listContributions(userId: string, goalId: string, page: number, limit: number) {
    await this.goalRow(userId, goalId);
    const where = { userId, savingsGoalId: goalId, deletedAt: null };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.savingsContribution.findMany({ where, select: contribSelect, orderBy: [{ contributionDate: 'desc' }, { id: 'desc' }], skip: (page - 1) * limit, take: limit }),
      this.prisma.savingsContribution.count({ where }),
    ]);
    return { items: rows.map(contribDto), total };
  }

  async addContribution(userId: string, goalId: string, input: CreateContributionInput, meta: Meta) {
    const goal = await this.goalRow(userId, goalId);
    if (goal.status !== 'ACTIVE') throw badRequest('Contributions can only be added to an active goal');
    if (input.accountId) {
      const acc = await this.prisma.account.findFirst({ where: { id: input.accountId, userId, deletedAt: null }, select: { id: true } });
      if (!acc) throw badRequest('Account not found');
    }
    const row = await this.prisma.savingsContribution.create({
      data: { userId, savingsGoalId: goalId, accountId: input.accountId ?? null, amount: input.amount, contributionDate: input.contributionDate, notes: input.notes ?? null },
      select: contribSelect,
    });
    await writeAudit(this.prisma, { userId, action: 'savings.contribution.create', entityType: 'SavingsContribution', entityId: row.id, ipAddress: meta.ipAddress, metadata: { amount: row.amount.toFixed(2) } });
    return contribDto(row);
  }

  async removeContribution(userId: string, id: string, meta: Meta): Promise<void> {
    const { count } = await this.prisma.savingsContribution.updateMany({ where: { id, userId, deletedAt: null }, data: { deletedAt: new Date() } });
    if (count === 0) throw notFound('Contribution not found');
    await writeAudit(this.prisma, { userId, action: 'savings.contribution.delete', entityType: 'SavingsContribution', entityId: id, ipAddress: meta.ipAddress });
  }
}
