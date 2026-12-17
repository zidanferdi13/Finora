import { badRequest } from './errors.js';
import type { PrismaClient } from './prisma.js';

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
