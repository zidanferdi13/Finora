import { conflict, forbidden, notFound } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { writeAudit } from '../auth/audit.js';
import type { CreateCategoryInput, ListCategoriesQuery, UpdateCategoryInput } from './categories.validation.js';

const select = {
  id: true, name: true, type: true, icon: true, color: true, isSystem: true, isActive: true, excludeFromReports: true,
  createdAt: true, updatedAt: true,
} as const;
export type CategoryDto = Prisma.CategoryGetPayload<{ select: typeof select }>;

const NAME_TAKEN = 'You already have a category with this name and type';
const isUniqueViolation = (e: unknown): boolean =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

export interface RequestMeta { ipAddress?: string | undefined }

/** Visible = system categories plus the caller's own. Mutations only ever touch the caller's own. */
export class CategoriesService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string, q: ListCategoriesQuery): Promise<{ items: CategoryDto[]; total: number }> {
    const where: Prisma.CategoryWhereInput = {
      OR: q.includeSystem ? [{ userId }, { userId: null, isSystem: true }] : [{ userId }],
      ...(q.type ? { type: q.type } : {}),
      ...(q.isActive !== undefined ? { isActive: q.isActive } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({
        where, select, orderBy: [{ type: 'asc' }, { isSystem: 'desc' }, { name: 'asc' }, { id: 'asc' }],
        skip: (q.page - 1) * q.limit, take: q.limit,
      }),
      this.prisma.category.count({ where }),
    ]);
    return { items, total };
  }

  async get(userId: string, id: string): Promise<CategoryDto> {
    const row = await this.prisma.category.findFirst({
      where: { id, OR: [{ userId }, { userId: null, isSystem: true }] }, select,
    });
    if (!row) throw notFound('Category not found');
    return row;
  }

  async create(userId: string, input: CreateCategoryInput, meta: RequestMeta): Promise<CategoryDto> {
    const clash = await this.prisma.category.findFirst({
      where: { userId: null, isSystem: true, type: input.type, name: { equals: input.name, mode: 'insensitive' } },
      select: { id: true },
    });
    if (clash) throw conflict('A system category with this name already exists');
    try {
      const row = await this.prisma.category.create({
        data: { userId, name: input.name, type: input.type, icon: input.icon ?? null, color: input.color ?? null, isSystem: false },
        select,
      });
      await writeAudit(this.prisma, {
        userId, action: 'category.create', entityType: 'Category', entityId: row.id, ipAddress: meta.ipAddress,
      });
      return row;
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict(NAME_TAKEN);
      throw err;
    }
  }

  async update(userId: string, id: string, input: UpdateCategoryInput, meta: RequestMeta): Promise<CategoryDto> {
    await this.assertMutable(userId, id);
    try {
      const { count } = await this.prisma.category.updateMany({ where: { id, userId, isSystem: false }, data: input });
      if (count === 0) throw notFound('Category not found');
      await writeAudit(this.prisma, {
        userId, action: 'category.update', entityType: 'Category', entityId: id,
        ipAddress: meta.ipAddress, metadata: { fields: Object.keys(input) },
      });
      return await this.get(userId, id);
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict(NAME_TAKEN);
      throw err;
    }
  }

  /** Deactivates rather than deletes: transactions keep referencing the category. */
  async remove(userId: string, id: string, meta: RequestMeta): Promise<void> {
    await this.assertMutable(userId, id);
    const { count } = await this.prisma.category.updateMany({
      where: { id, userId, isSystem: false, isActive: true }, data: { isActive: false },
    });
    if (count === 0) throw notFound('Category not found');
    await writeAudit(this.prisma, {
      userId, action: 'category.delete', entityType: 'Category', entityId: id, ipAddress: meta.ipAddress,
    });
  }

  /** System categories are visible but read-only (403); other users' categories do not exist (404). */
  private async assertMutable(userId: string, id: string): Promise<void> {
    const row = await this.prisma.category.findFirst({
      where: { id, OR: [{ userId }, { userId: null, isSystem: true }] }, select: { isSystem: true },
    });
    if (!row) throw notFound('Category not found');
    if (row.isSystem) throw forbidden('System categories cannot be modified');
  }
}
