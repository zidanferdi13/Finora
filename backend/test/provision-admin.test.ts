import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { provisionFirstAdmin } from '../src/modules/auth/provision-admin.js';
import { PASSWORD, resetDb, testPrisma } from './helpers.js';

const prisma = testPrisma();
beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

describe('first-admin provisioning', () => {
  it('creates an ADMIN with a hashed password and an audit entry', async () => {
    const u = await provisionFirstAdmin(prisma, { email: 'Root@Example.com', name: 'Root', password: PASSWORD });
    const row = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(row).toMatchObject({ role: 'ADMIN', email: 'root@example.com', isActive: true });
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);
    expect(await prisma.auditLog.count({ where: { action: 'admin.provisioned' } })).toBe(1);
  });

  it('refuses when an admin already exists', async () => {
    await provisionFirstAdmin(prisma, { email: 'root@example.com', name: 'Root', password: PASSWORD });
    await expect(
      provisionFirstAdmin(prisma, { email: 'second@example.com', name: 'Two', password: PASSWORD }),
    ).rejects.toThrow(/already exists/);
    expect(await prisma.user.count({ where: { role: 'ADMIN' } })).toBe(1);
  });

  it('enforces the password policy', async () => {
    await expect(
      provisionFirstAdmin(prisma, { email: 'root@example.com', name: 'Root', password: 'short' }),
    ).rejects.toThrow();
    expect(await prisma.user.count()).toBe(0);
  });
});
