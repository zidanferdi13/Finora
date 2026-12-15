import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildApp, resetDb, signup, testPrisma, type Client } from './helpers.js';

const prisma = testPrisma();
const api = '/api/v1/transactions';
beforeEach(async () => {
  await resetDb(prisma);
  await prisma.category.deleteMany();
  await prisma.category.create({ data: { name: 'Gaji', type: 'INCOME', isSystem: true } });
  await prisma.category.create({ data: { name: 'Makan', type: 'EXPENSE', isSystem: true } });
});
afterAll(() => prisma.$disconnect());

const post = (c: Client, path: string, body: object) => c.agent.post(path).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);
const patch = (c: Client, id: string, body: object) => c.agent.patch(`${api}/${id}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);
const del = (c: Client, id: string) => c.agent.delete(`${api}/${id}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf);

async function setup(email = 'a@example.com') {
  const app = buildApp(prisma);
  const c = await signup(app, email);
  const account = (await post(c, '/api/v1/accounts', { name: 'Bank', type: 'BANK', openingBalance: '1000.00' })).body.data;
  const income = await prisma.category.findFirstOrThrow({ where: { type: 'INCOME', isSystem: true } });
  const expense = await prisma.category.findFirstOrThrow({ where: { type: 'EXPENSE', isSystem: true } });
  return { app, c, account, income, expense };
}
const body = (s: Awaited<ReturnType<typeof setup>>, over: object = {}) => ({
  accountId: s.account.id, categoryId: s.expense.id, type: 'EXPENSE', amount: '125000.50',
  transactionDate: '2026-12-15T10:30:00+07:00', description: 'Belanja', ...over,
});

describe('transactions', () => {
  it('requires authentication and CSRF', async () => {
    const s = await setup();
    expect((await request(s.app).get(api)).status).toBe(401);
    expect((await s.c.agent.post(api).set('Origin', ORIGIN).send(body(s))).status).toBe(403);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('creates with exact decimals and normalizes the date to an instant', async () => {
    const s = await setup();
    const res = await post(s.c, api, body(s));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ amount: '125000.50', type: 'EXPENSE', transactionDate: '2026-12-15T03:30:00.000Z' });
    expect(res.body.data.userId).toBeUndefined();
    expect((await prisma.transaction.findFirstOrThrow()).userId).toBe(s.c.userId);
  });

  it('validates amount, type, dates, unknown fields', async () => {
    const s = await setup();
    for (const bad of [
      { amount: '0' }, { amount: '0.00' }, { amount: '-5' }, { amount: 10.5 }, { amount: '1.005' }, { amount: '1e3' },
      { type: 'TRANSFER' }, { transactionDate: '2026-12-15' }, { transactionDate: 'nope' },
      { userId: s.c.userId }, { description: 'x'.repeat(256) },
    ]) {
      expect((await post(s.c, api, body(s, bad))).status).toBe(422);
    }
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('rejects mismatched category type, foreign/inactive references', async () => {
    const s = await setup();
    const other = await setup('b@example.com');
    expect((await post(s.c, api, body(s, { type: 'INCOME' }))).status).toBe(400);
    expect((await post(s.c, api, body(s, { accountId: other.account.id }))).status).toBe(400);
    const theirCat = (await post(other.c, '/api/v1/categories', { name: 'Privat', type: 'EXPENSE' })).body.data;
    expect((await post(s.c, api, body(s, { categoryId: theirCat.id }))).status).toBe(400);
    await s.c.agent.patch(`/api/v1/accounts/${s.account.id}`).set('Origin', ORIGIN).set('X-CSRF-Token', s.c.csrf).send({ isActive: false });
    expect((await post(s.c, api, body(s))).status).toBe(400);
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('enforces tenant isolation on get/patch/delete/list', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    const id = (await post(s.c, api, body(s))).body.data.id;
    expect((await o.c.agent.get(`${api}/${id}`)).status).toBe(404);
    expect((await patch(o.c, id, { amount: '1' })).status).toBe(404);
    expect((await del(o.c, id)).status).toBe(404);
    expect((await o.c.agent.get(api)).body.data).toHaveLength(0);
    expect((await prisma.transaction.findUniqueOrThrow({ where: { id } })).deletedAt).toBeNull();
  });

  it('filters, searches, sorts and paginates', async () => {
    const s = await setup();
    await post(s.c, api, body(s, { amount: '10', transactionDate: '2026-01-10T00:00:00Z', description: 'Kopi pagi' }));
    await post(s.c, api, body(s, { amount: '20', transactionDate: '2026-02-10T00:00:00Z', description: 'Makan siang' }));
    await post(s.c, api, body(s, { type: 'INCOME', categoryId: s.income.id, amount: '300', transactionDate: '2026-03-10T00:00:00Z', description: 'Gaji', notes: 'bulanan' }));
    const names = async (qs: string) => (await s.c.agent.get(`${api}?${qs}`)).body.data.map((t: { amount: string }) => t.amount);
    expect(await names('')).toEqual(['300.00', '20.00', '10.00']);
    expect(await names('sort=amount_asc')).toEqual(['10.00', '20.00', '300.00']);
    expect(await names('type=INCOME')).toEqual(['300.00']);
    expect(await names(`categoryId=${s.expense.id}`)).toHaveLength(2);
    expect(await names('minAmount=15&maxAmount=100')).toEqual(['20.00']);
    expect(await names('startDate=2026-02-01T00:00:00Z&endDate=2026-02-28T00:00:00Z')).toEqual(['20.00']);
    expect(await names('q=KOPI')).toEqual(['10.00']);
    expect(await names('q=bulanan')).toEqual(['300.00']);
    expect(await names('q=%25')).toEqual([]); // wildcard chars are literal
    expect(await names('q=_')).toEqual([]);
    const p = await s.c.agent.get(`${api}?limit=2&page=2`);
    expect(p.body.meta).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(p.body.data).toHaveLength(1);
    expect((await s.c.agent.get(`${api}?startDate=2026-03-01T00:00:00Z&endDate=2026-01-01T00:00:00Z`)).status).toBe(422);
    expect((await s.c.agent.get(`${api}?sort=hacked`)).status).toBe(422);
  });

  it('patches partially and keeps type/category consistent', async () => {
    const s = await setup();
    const id = (await post(s.c, api, body(s))).body.data.id;
    const ok = await patch(s.c, id, { amount: '99.99', description: null });
    expect(ok.body.data).toMatchObject({ amount: '99.99', description: null, categoryId: s.expense.id });
    expect((await patch(s.c, id, { type: 'INCOME' })).status).toBe(400);
    expect((await patch(s.c, id, { type: 'INCOME', categoryId: s.income.id })).status).toBe(200);
    expect((await patch(s.c, id, { amount: '0' })).status).toBe(422);
    expect((await patch(s.c, id, {})).status).toBe(422);
    expect((await patch(s.c, id, { accountId: s.account.id.replace(/.$/, '0') })).status).toBe(400);
  });

  it('soft-deletes and excludes the row everywhere', async () => {
    const s = await setup();
    const id = (await post(s.c, api, body(s))).body.data.id;
    expect((await del(s.c, id)).status).toBe(204);
    expect((await prisma.transaction.findUniqueOrThrow({ where: { id } })).deletedAt).not.toBeNull();
    expect((await s.c.agent.get(`${api}/${id}`)).status).toBe(404);
    expect((await patch(s.c, id, { amount: '1' })).status).toBe(404);
    expect((await del(s.c, id)).status).toBe(404);
    expect((await s.c.agent.get(api)).body.data).toHaveLength(0);
  });

  it('computes account balance exactly: opening + income - expense, ignoring deleted', async () => {
    const s = await setup();
    await post(s.c, api, body(s, { type: 'INCOME', categoryId: s.income.id, amount: '0.10' }));
    await post(s.c, api, body(s, { type: 'INCOME', categoryId: s.income.id, amount: '0.20' }));
    await post(s.c, api, body(s, { amount: '0.05' }));
    const gone = (await post(s.c, api, body(s, { amount: '500' }))).body.data.id;
    await del(s.c, gone);
    const get = async () => (await s.c.agent.get(`/api/v1/accounts/${s.account.id}`)).body.data;
    expect((await get()).currentBalance).toBe('1000.25'); // 1000 + 0.10 + 0.20 - 0.05, no float drift
    const list = (await s.c.agent.get('/api/v1/accounts')).body.data;
    expect(list[0].currentBalance).toBe('1000.25');
  });

  it('audits mutations without storing free text', async () => {
    const s = await setup();
    const id = (await post(s.c, api, body(s, { notes: 'secret-note' }))).body.data.id;
    await patch(s.c, id, { amount: '5' });
    await del(s.c, id);
    const logs = await prisma.auditLog.findMany({ where: { entityType: 'Transaction' }, orderBy: { createdAt: 'asc' } });
    expect(logs.map((l) => l.action)).toEqual(['transaction.create', 'transaction.update', 'transaction.delete']);
    expect(JSON.stringify(logs)).not.toContain('secret-note');
  });

  it('database rejects non-positive amounts and cross-user account references', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    const data = { userId: s.c.userId, accountId: s.account.id, categoryId: s.expense.id, type: 'EXPENSE' as const, transactionDate: new Date() };
    await expect(prisma.transaction.create({ data: { ...data, amount: 0 } })).rejects.toThrow();
    await expect(prisma.transaction.create({ data: { ...data, amount: 5, accountId: o.account.id } })).rejects.toThrow();
  });
});
