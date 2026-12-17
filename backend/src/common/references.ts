import { AppError, badRequest } from './errors.js';
import type { PrismaClient } from './prisma.js';
import type { SYSTEM_CATEGORIES } from './system-categories.js';

/**
 * Shared ownership + consistency rules for anything that books an income/expense.
 * Foreign accounts/categories look like missing ones (no existence leak).
 * An existing record may keep an account that was later deactivated; only newly chosen ones are checked.
 */
export async function assertTransactionReferences(
  prisma: PrismaClient, userId: string, accountId: string, categoryId: string, type: 'INCOME' | 'EXPENSE',
  opts: { checkAccount: boolean } = { checkAccount: true },
): Promise<void> {
  if (opts.checkAccount) {
    const account = await prisma.account.findFirst({
      where: { id: accountId, userId, deletedAt: null, isActive: true }, select: { id: true },
    });
    if (!account) throw badRequest('Account not found or inactive');
  }
  const category = await prisma.category.findFirst({
    where: { id: categoryId, isActive: true, OR: [{ userId }, { userId: null, isSystem: true }] },
    select: { type: true },
  });
  if (!category) throw badRequest('Category not found or inactive');
  if (category.type !== type) throw badRequest('Category type does not match transaction type');
}

/** Id of a seeded system category. A missing one means the seed was not run: say so (the 500 logger keeps only the error name). */
export async function systemCategoryId(
  db: Pick<PrismaClient, 'category'>, spec: (typeof SYSTEM_CATEGORIES)[keyof typeof SYSTEM_CATEGORIES],
): Promise<string> {
  const c = await db.category.findFirst({
    where: { userId: null, isSystem: true, type: spec.type, name: spec.name }, select: { id: true },
  });
  if (!c) throw new AppError('INTERNAL_ERROR', `System category "${spec.name}" is missing; run the database seed`);
  return c.id;
}
