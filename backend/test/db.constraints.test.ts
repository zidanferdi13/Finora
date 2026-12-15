import { config as loadDotenv } from 'dotenv';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPrismaClient, type PrismaClient } from '../src/common/prisma.js';

loadDotenv({ path: '../.env', quiet: true });

let prisma: PrismaClient;

beforeAll(() => {
  prisma = createPrismaClient(process.env['TEST_DATABASE_URL'] ?? '');
});
afterAll(async () => {
  await prisma.$disconnect();
});
beforeEach(async () => {
  await prisma.transaction.deleteMany();
  await prisma.account.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
});

const newUser = (email: string) =>
  prisma.user.create({ data: { email, passwordHash: 'x', name: 'T' } });

describe('database constraints', () => {
  it('rejects non-lowercase emails', async () => {
    await expect(newUser('Upper@Example.com')).rejects.toThrow();
  });

  it('rejects duplicate account names per user (case-insensitive) but allows across users', async () => {
    const a = await newUser('a@example.com');
    const b = await newUser('b@example.com');
    await prisma.account.create({ data: { userId: a.id, name: 'Dompet', type: 'CASH' } });
    await expect(
      prisma.account.create({ data: { userId: a.id, name: 'dompet', type: 'CASH' } }),
    ).rejects.toThrow();
    await expect(
      prisma.account.create({ data: { userId: b.id, name: 'Dompet', type: 'CASH' } }),
    ).resolves.toBeTruthy();
  });

  it('allows reusing a name after the account is soft-deleted', async () => {
    const a = await newUser('a@example.com');
    await prisma.account.create({
      data: { userId: a.id, name: 'Lama', type: 'BANK', isActive: false, deletedAt: new Date() },
    });
    await expect(
      prisma.account.create({ data: { userId: a.id, name: 'Lama', type: 'BANK' } }),
    ).resolves.toBeTruthy();
  });

  it('rejects invalid currency, color, and deleted-but-active accounts', async () => {
    const a = await newUser('a@example.com');
    const base = { userId: a.id, type: 'CASH' as const };
    await expect(prisma.account.create({ data: { ...base, name: 'c1', currency: 'idr' } })).rejects.toThrow();
    await expect(prisma.account.create({ data: { ...base, name: 'c2', color: 'blue' } })).rejects.toThrow();
    await expect(
      prisma.account.create({ data: { ...base, name: 'c3', deletedAt: new Date(), isActive: true } }),
    ).rejects.toThrow();
  });

  it('stores money as exact decimals', async () => {
    const a = await newUser('a@example.com');
    const acc = await prisma.account.create({
      data: { userId: a.id, name: 'Presisi', type: 'BANK', openingBalance: '12345678901234567.89' },
    });
    expect(acc.openingBalance.toFixed(2)).toBe('12345678901234567.89');
  });

  it('enforces system vs personal category ownership and uniqueness', async () => {
    const a = await newUser('a@example.com');
    await expect(
      prisma.category.create({ data: { name: 'Orphan', type: 'EXPENSE', isSystem: false } }),
    ).rejects.toThrow();
    await expect(
      prisma.category.create({ data: { name: 'Owned', type: 'EXPENSE', isSystem: true, userId: a.id } }),
    ).rejects.toThrow();
    await prisma.category.create({ data: { name: 'Sys', type: 'INCOME', isSystem: true } });
    await expect(
      prisma.category.create({ data: { name: 'sys', type: 'INCOME', isSystem: true } }),
    ).rejects.toThrow();
  });

  it('restricts deleting a user that owns accounts', async () => {
    const a = await newUser('a@example.com');
    await prisma.account.create({ data: { userId: a.id, name: 'Keep', type: 'CASH' } });
    await expect(prisma.user.delete({ where: { id: a.id } })).rejects.toThrow();
  });
});
