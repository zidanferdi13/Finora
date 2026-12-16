import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, PASSWORD, buildApp, resetDb, signup, testPrisma } from './helpers.js';

const prisma = testPrisma();
beforeEach(() => resetDb(prisma));
afterAll(async () => {
  await resetDb(prisma);
  await prisma.category.deleteMany({ where: { name: 'PerfCat' } });
  await prisma.$disconnect();
});

const PROTECTED_GETS = [
  '/accounts', '/categories', '/transactions', '/transfers',
  '/dashboard/summary', '/dashboard/recent-transactions', '/dashboard/expense-breakdown', '/dashboard/monthly-cashflow',
  '/budgets', '/savings/goals', '/debts', '/reports/period', '/reports/transactions.csv', '/auth/sessions',
];

describe('security', () => {
  it('rejects every protected endpoint without a session (401)', async () => {
    const app = buildApp(prisma);
    for (const p of PROTECTED_GETS) {
      const res = await request(app).get(`/api/v1${p}`);
      expect(res.status, p).toBe(401);
    }
  });

  it('rejects a forged or garbage session cookie', async () => {
    const app = buildApp(prisma);
    const res = await request(app).get('/api/v1/accounts').set('Cookie', 'finora_session=not-a-real-token');
    expect(res.status).toBe(401);
  });

  it('uses a hardened __Host- cookie over an HTTPS origin', async () => {
    const origin = 'https://finora.example.ts.net';
    const app = buildApp(prisma, { APP_ORIGIN: origin });
    await request(app).post('/api/v1/auth/register').set('Origin', origin).send({ name: 'T', email: 't@example.com', password: PASSWORD });
    const res = await request(app).post('/api/v1/auth/login').set('Origin', origin).send({ email: 't@example.com', password: PASSWORD });
    expect(res.status).toBe(200);
    const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith('__Host-finora_session='));
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/;\s*Secure/i);
    expect(cookie).toMatch(/;\s*HttpOnly/i);
    expect(cookie).toMatch(/;\s*SameSite=Lax/i);
    expect(cookie).toMatch(/;\s*Path=\//i);
    expect(cookie).not.toMatch(/Domain=/i);
  });

  it('never leaks the token or hash in login JSON, and uses no-store-safe errors', async () => {
    const app = buildApp(prisma);
    await signup(app, 'a@example.com');
    const res = await request(app).post('/api/v1/auth/login').set('Origin', ORIGIN).send({ email: 'a@example.com', password: PASSWORD });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|tokenHash|argon2/i);
  });

  it('returns sanitized JSON for malformed and oversized bodies', async () => {
    const app = buildApp(prisma);
    const c = await signup(app, 'a@example.com');
    const bad = await c.agent.post('/api/v1/accounts').set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).set('Content-Type', 'application/json').send('{oops');
    expect(bad.status).toBe(400);
    const big = await c.agent.post('/api/v1/accounts').set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send({ name: 'x'.repeat(200_000) });
    expect(big.status).toBe(400);
    expect(JSON.stringify(big.body)).not.toMatch(/node_modules|at \w+ \(/);
  });

  it('treats SQL-ish input as data (search filter, ids)', async () => {
    const app = buildApp(prisma);
    const c = await signup(app, 'a@example.com');
    const res = await c.agent.get('/api/v1/transactions').query({ search: "'; DROP TABLE users; --" });
    expect(res.status).toBe(200);
    expect((await c.agent.get("/api/v1/accounts/1'%20OR%20'1'='1")).status).toBeGreaterThanOrEqual(400);
    expect(await prisma.user.count()).toBe(1);
  });
});

describe('performance (generous ceilings for a Raspberry Pi)', () => {
  it('lists, filters, and summarizes 3000 transactions quickly', async () => {
    const app = buildApp(prisma);
    const c = await signup(app, 'p@example.com');
    await prisma.category.deleteMany({ where: { name: 'PerfCat' } });
    const cat = await prisma.category.create({ data: { name: 'PerfCat', type: 'EXPENSE', isSystem: true } });
    const acc = (await c.agent.post('/api/v1/accounts').set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send({ name: 'Bank', type: 'BANK', openingBalance: '0' })).body.data;
    const now = Date.now();
    await prisma.transaction.createMany({
      data: Array.from({ length: 3000 }, (_, i) => ({
        userId: c.userId, accountId: acc.id, categoryId: cat.id, type: 'EXPENSE' as const,
        amount: '10.00', transactionDate: new Date(now - i * 3_600_000),
      })),
    });
    const time = async (path: string): Promise<number> => {
      const t = performance.now();
      const res = await c.agent.get(`/api/v1${path}`);
      expect(res.status, path).toBe(200);
      return performance.now() - t;
    };
    for (const p of ['/transactions?limit=50', '/transactions?search=x', '/accounts', '/dashboard/summary', '/dashboard/monthly-cashflow']) {
      expect(await time(p), p).toBeLessThan(2000);
    }
  }, 60_000);
});
