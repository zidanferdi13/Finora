import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { SYSTEM_CATEGORIES } from '../src/common/system-categories.js';
import { ORIGIN, buildApp, resetDb, signup, testPrisma, type Client } from './helpers.js';

const prisma = testPrisma();
const seedCategories = () =>
  prisma.category.createMany({
    data: [
      { ...pick(SYSTEM_CATEGORIES.reconcileIn), isSystem: true },
      { ...pick(SYSTEM_CATEGORIES.reconcileOut), isSystem: true },
      { name: 'Makan', type: 'EXPENSE', isSystem: true },
    ],
  });
const pick = (c: { name: string; type: 'INCOME' | 'EXPENSE'; excludeFromReports: boolean }) =>
  ({ name: c.name, type: c.type, excludeFromReports: c.excludeFromReports });

beforeEach(async () => {
  await resetDb(prisma);
  await prisma.category.deleteMany();
  await seedCategories();
});
afterAll(() => prisma.$disconnect());

const send = (c: Client, path: string, body?: object) => {
  const r = c.agent.post(`/api/v1${path}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf);
  return body ? r.send(body) : r;
};
const reconcile = (c: Client, id: string, body: object) => send(c, `/accounts/${id}/reconcile`, body);

async function setup(email = 'a@example.com') {
  const app = buildApp(prisma);
  const c = await signup(app, email);
  const account = (await send(c, '/accounts', { name: 'Bank', type: 'BANK', openingBalance: '1000000' })).body.data;
  return { app, c, account };
}
const balance = async (c: Client, id: string) => (await c.agent.get(`/api/v1/accounts/${id}`)).body.data.currentBalance as string;

describe('POST /accounts/:id/reconcile', () => {
  it('books an INCOME correction when the real balance is higher, and lands exactly on it', async () => {
    const { c, account } = await setup();
    const res = await reconcile(c, account.id, { actualBalance: '1250000.50' });
    expect(res.status).toBe(200);
    expect(res.body.data.currentBalance).toBe('1250000.50');
    expect(res.body.data.adjustment).toMatchObject({ type: 'INCOME', amount: '250000.50', description: 'Rekonsiliasi saldo', accountId: account.id });
    const cat = await prisma.category.findFirstOrThrow({ where: { name: SYSTEM_CATEGORIES.reconcileIn.name } });
    expect(res.body.data.adjustment.categoryId).toBe(cat.id);
    expect(await balance(c, account.id)).toBe('1250000.50');
  });

  it('books an EXPENSE correction when lower, including down to a negative balance', async () => {
    const { c, account } = await setup();
    const low = await reconcile(c, account.id, { actualBalance: '999000.25' });
    expect(low.body.data.adjustment).toMatchObject({ type: 'EXPENSE', amount: '999.75' });
    expect(await balance(c, account.id)).toBe('999000.25');
    const neg = await reconcile(c, account.id, { actualBalance: '-50' });
    expect(neg.body.data.adjustment).toMatchObject({ type: 'EXPENSE', amount: '999050.25' });
    expect(await balance(c, account.id)).toBe('-50.00');
    const out = await prisma.category.findFirstOrThrow({ where: { name: SYSTEM_CATEGORIES.reconcileOut.name } });
    expect(neg.body.data.adjustment.categoryId).toBe(out.id);
  });

  it('is a no-op when the balance already matches, and when repeated', async () => {
    const { c, account } = await setup();
    const same = await reconcile(c, account.id, { actualBalance: '1000000' });
    expect(same.status).toBe(200);
    expect(same.body.data).toEqual({ adjustment: null, currentBalance: '1000000.00' });
    expect(await prisma.transaction.count()).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: 'account.reconcile' } })).toBe(0);
    await reconcile(c, account.id, { actualBalance: '1000010' });
    expect((await reconcile(c, account.id, { actualBalance: '1000010' })).body.data.adjustment).toBeNull();
    expect(await prisma.transaction.count()).toBe(1);
  });

  it('measures against income, expenses and transfers already recorded', async () => {
    const { c, account } = await setup();
    const makan = await prisma.category.findFirstOrThrow({ where: { name: 'Makan' } });
    await send(c, '/transactions', { accountId: account.id, categoryId: makan.id, type: 'EXPENSE', amount: '100', transactionDate: new Date().toISOString() });
    const other = (await send(c, '/accounts', { name: 'Dompet', type: 'CASH' })).body.data;
    await send(c, '/transfers', { sourceAccountId: account.id, destinationAccountId: other.id, amount: '400', transferDate: new Date().toISOString() });
    expect(await balance(c, account.id)).toBe('999500.00');
    const res = await reconcile(c, account.id, { actualBalance: '999000' });
    expect(res.body.data.adjustment).toMatchObject({ type: 'EXPENSE', amount: '500.00' });
    expect(await balance(c, other.id)).toBe('400.00'); // other accounts untouched
  });

  it('keeps corrections out of analytics but in the total balance, and audits before/after/diff', async () => {
    const { c, account } = await setup();
    await reconcile(c, account.id, { actualBalance: '999000' });
    const sum = (await c.agent.get('/api/v1/dashboard/summary?period=all')).body.data;
    expect(sum).toMatchObject({ totalBalance: '999000.00', totalIncome: '0.00', totalExpense: '0.00', netCashflow: '0.00' });
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: 'account.reconcile' } });
    expect(log.metadata).toEqual({ before: '1000000.00', after: '999000.00', diff: '-1000.00' });
  });

  it('uses the supplied date for the correction', async () => {
    const { c, account } = await setup();
    const date = '2026-03-05T10:00:00.000Z';
    const res = await reconcile(c, account.id, { actualBalance: '1000001', date });
    expect(new Date(res.body.data.adjustment.transactionDate).toISOString()).toBe(date);
  });

  it('two concurrent reconciles to the same value book the difference once', async () => {
    const { c, account } = await setup();
    const results = await Promise.all([1, 2, 3].map(() => reconcile(c, account.id, { actualBalance: '900000' })));
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(await prisma.transaction.count()).toBe(1);
    expect(await balance(c, account.id)).toBe('900000.00');
  });

  it('rejects malformed input', async () => {
    const { c, account } = await setup();
    for (const body of [{}, { actualBalance: 'abc' }, { actualBalance: '1e3' }, { actualBalance: '10.123' }, { actualBalance: 100 },
      { actualBalance: '5', extra: 1 }, { actualBalance: '5', date: 'yesterday' }, { actualBalance: '1'.repeat(19) }]) {
      expect((await reconcile(c, account.id, body)).status).toBe(422);
    }
    expect((await reconcile(c, 'not-a-uuid', { actualBalance: '1' })).status).toBe(422);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('is tenant-scoped, refuses inactive or deleted accounts, and needs auth + CSRF', async () => {
    const { app, c, account } = await setup();
    const o = await setup('b@example.com');
    expect((await reconcile(o.c, account.id, { actualBalance: '1' })).status).toBe(404);
    expect(await prisma.transaction.count()).toBe(0);
    expect((await request(app).post(`/api/v1/accounts/${account.id}/reconcile`).set('Origin', ORIGIN).send({ actualBalance: '1' })).status).toBe(401);
    expect((await c.agent.post(`/api/v1/accounts/${account.id}/reconcile`).set('Origin', ORIGIN).send({ actualBalance: '1' })).status).toBe(403);
    await c.agent.patch(`/api/v1/accounts/${account.id}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send({ isActive: false });
    expect((await reconcile(c, account.id, { actualBalance: '1' })).status).toBe(400);
    await c.agent.delete(`/api/v1/accounts/${account.id}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf);
    expect((await reconcile(c, account.id, { actualBalance: '1' })).status).toBe(404);
  });

  it('answers 500 with a seed hint, and writes nothing, when the correction category is missing', async () => {
    const { c, account } = await setup();
    await prisma.category.deleteMany({ where: { name: SYSTEM_CATEGORIES.reconcileIn.name } });
    const res = await reconcile(c, account.id, { actualBalance: '2000000' });
    expect(res.status).toBe(500);
    expect(res.body.error.message).toMatch(/seed/);
    expect(await prisma.transaction.count()).toBe(0);
  });
});
