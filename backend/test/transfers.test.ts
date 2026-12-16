import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildApp, resetDb, signup, testPrisma, type Client } from './helpers.js';

const prisma = testPrisma();
const api = '/api/v1/transfers';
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
  const mk = async (name: string, openingBalance: string, extra: object = {}) =>
    (await post(c, '/api/v1/accounts', { name, type: 'BANK', openingBalance, ...extra })).body.data;
  const a = await mk('A', '1000.00');
  const b = await mk('B', '200.00');
  const income = await prisma.category.findFirstOrThrow({ where: { type: 'INCOME' } });
  const expense = await prisma.category.findFirstOrThrow({ where: { type: 'EXPENSE' } });
  return { app, c, a, b, mk, income, expense };
}
type S = Awaited<ReturnType<typeof setup>>;
const body = (s: S, over: object = {}) => ({
  sourceAccountId: s.a.id, destinationAccountId: s.b.id, amount: '300.10', transferDate: '2026-12-15T10:00:00+07:00', ...over,
});
const balance = async (s: S, id: string) => (await s.c.agent.get(`/api/v1/accounts/${id}`)).body.data.currentBalance;
const dash = async (s: S, path: string) => (await s.c.agent.get(`/api/v1/dashboard/${path}`)).body.data;
const tx = (s: S, over: object) =>
  post(s.c, '/api/v1/transactions', { accountId: s.a.id, categoryId: s.expense.id, type: 'EXPENSE', amount: '10', transactionDate: new Date().toISOString(), ...over });

describe('transfers', () => {
  it('requires auth and CSRF', async () => {
    const s = await setup();
    const { default: request } = await import('supertest');
    expect((await request(s.app).get(api)).status).toBe(401);
    expect((await s.c.agent.post(api).set('Origin', ORIGIN).send(body(s))).status).toBe(403);
  });

  it('adjusts both balances exactly and is not income/expense', async () => {
    const s = await setup();
    const res = await post(s.c, api, body(s));
    expect(res.status).toBe(201);
    expect(res.body.data.amount).toBe('300.10');
    expect(await balance(s, s.a.id)).toBe('699.90');
    expect(await balance(s, s.b.id)).toBe('500.10');
    const sum = await dash(s, 'summary?period=all');
    expect(sum).toMatchObject({ totalBalance: '1200.00', totalIncome: '0.00', totalExpense: '0.00', netCashflow: '0.00' });
    expect(await prisma.transaction.count()).toBe(0);
  });

  it('soft delete reverts balances; update moves them', async () => {
    const s = await setup();
    const id = (await post(s.c, api, body(s))).body.data.id;
    expect((await patch(s.c, id, { amount: '100' })).body.data.amount).toBe('100.00');
    expect(await balance(s, s.a.id)).toBe('900.00');
    expect((await del(s.c, id)).status).toBe(204);
    expect(await balance(s, s.a.id)).toBe('1000.00');
    expect(await balance(s, s.b.id)).toBe('200.00');
    expect((await s.c.agent.get(`${api}/${id}`)).status).toBe(404);
  });

  it('validates source/destination', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    const eur = await s.mk('Euro', '0', { currency: 'EUR' });
    expect((await post(s.c, api, body(s, { destinationAccountId: s.a.id }))).status).toBe(422);
    expect((await post(s.c, api, body(s, { destinationAccountId: o.a.id }))).status).toBe(400);
    expect((await post(s.c, api, body(s, { destinationAccountId: eur.id }))).status).toBe(400);
    for (const bad of [{ amount: '0' }, { amount: '-1' }, { amount: 5 }, { amount: '1.001' }, { userId: s.c.userId }]) {
      expect((await post(s.c, api, body(s, bad))).status).toBe(422);
    }
    await s.c.agent.patch(`/api/v1/accounts/${s.b.id}`).set('Origin', ORIGIN).set('X-CSRF-Token', s.c.csrf).send({ isActive: false });
    expect((await post(s.c, api, body(s))).status).toBe(400);
    expect(await prisma.transfer.count()).toBe(0);
    const id = (await prisma.transfer.create({ data: { userId: s.c.userId, sourceAccountId: s.a.id, destinationAccountId: s.b.id, amount: 5, transferDate: new Date() } })).id;
    expect((await patch(s.c, id, { destinationAccountId: s.a.id })).status).toBe(400);
  });

  it('isolates tenants', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    const id = (await post(s.c, api, body(s))).body.data.id;
    expect((await o.c.agent.get(`${api}/${id}`)).status).toBe(404);
    expect((await patch(o.c, id, { amount: '1' })).status).toBe(404);
    expect((await del(o.c, id)).status).toBe(404);
    expect((await o.c.agent.get(api)).body.data).toHaveLength(0);
    expect((await patch(s.c, id, { destinationAccountId: o.a.id })).status).toBe(400);
  });

  it('lists with account filter and pagination', async () => {
    const s = await setup();
    const c3 = await s.mk('C', '0');
    await post(s.c, api, body(s));
    await post(s.c, api, body(s, { destinationAccountId: c3.id }));
    expect((await s.c.agent.get(api)).body.meta.total).toBe(2);
    expect((await s.c.agent.get(`${api}?accountId=${s.b.id}`)).body.data).toHaveLength(1);
    expect((await s.c.agent.get(`${api}?limit=1&page=2`)).body.data).toHaveLength(1);
  });

  it('database rejects same-account and cross-user transfers', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    const d = { userId: s.c.userId, amount: 5, transferDate: new Date() };
    await expect(prisma.transfer.create({ data: { ...d, sourceAccountId: s.a.id, destinationAccountId: s.a.id } })).rejects.toThrow();
    await expect(prisma.transfer.create({ data: { ...d, sourceAccountId: s.a.id, destinationAccountId: o.a.id } })).rejects.toThrow();
  });
});

describe('dashboard', () => {
  it('summary respects period filters and excludes transfers', async () => {
    const s = await setup();
    const old = '2020-01-15T10:00:00+07:00';
    await tx(s, { amount: '40.50' });
    await tx(s, { type: 'INCOME', categoryId: s.income.id, amount: '100.25' });
    await tx(s, { amount: '7', transactionDate: old });
    await post(s.c, api, body(s, { transferDate: new Date().toISOString() }));
    expect(await dash(s, 'summary')).toMatchObject({ totalIncome: '100.25', totalExpense: '40.50', netCashflow: '59.75', totalBalance: '1252.75' });
    expect(await dash(s, 'summary?period=all')).toMatchObject({ totalExpense: '47.50', totalBalance: '1252.75' });
    expect(await dash(s, 'summary?period=last_month')).toMatchObject({ totalIncome: '0.00', totalExpense: '0.00' });
    expect((await s.c.agent.get('/api/v1/dashboard/summary?period=bogus')).status).toBe(422);
  });

  it('total balance counts a transfer into an inactive account', async () => {
    const s = await setup();
    await post(s.c, api, body(s));
    await s.c.agent.patch(`/api/v1/accounts/${s.b.id}`).set('Origin', ORIGIN).set('X-CSRF-Token', s.c.csrf).send({ isActive: false });
    expect((await dash(s, 'summary')).totalBalance).toBe('699.90');
  });

  it('breakdown, cashflow and recent are exact, ordered and tenant-scoped', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    await tx(o, { amount: '999' });
    await tx(s, { amount: '30' });
    await tx(s, { amount: '10.10' });
    await tx(s, { type: 'INCOME', categoryId: s.income.id, amount: '50' });
    await post(s.c, api, body(s, { transferDate: new Date(Date.now() + 1000).toISOString() }));
    const bd = await dash(s, 'expense-breakdown');
    expect(bd.totalExpense).toBe('40.10');
    expect(bd.items).toEqual([expect.objectContaining({ name: 'Makan', total: '40.10', percent: '100.0' })]);
    const cf = await dash(s, 'monthly-cashflow?months=3');
    expect(cf.items).toHaveLength(3);
    expect(cf.items[2]).toMatchObject({ income: '50.00', expense: '40.10', net: '9.90' });
    expect(cf.items[0]).toMatchObject({ income: '0.00', expense: '0.00' });
    const recent = await dash(s, 'recent-transactions?limit=3');
    expect(recent).toHaveLength(3);
    expect(recent[0].kind).toBe('TRANSFER');
  });
});
