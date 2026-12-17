import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildApp, resetDb, signup, testPrisma, type Client } from './helpers.js';

const prisma = testPrisma();
beforeEach(async () => {
  await resetDb(prisma);
  await prisma.category.deleteMany();
  await prisma.category.create({ data: { name: 'Gaji', type: 'INCOME', isSystem: true } });
  await prisma.category.create({ data: { name: 'Makan', type: 'EXPENSE', isSystem: true } });
});
afterAll(() => prisma.$disconnect());

const post = (c: Client, path: string, body: object) => c.agent.post(path).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);
const patch = (c: Client, path: string, body: object) => c.agent.patch(path).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);

async function setup() {
  const c = await signup(buildApp(prisma), 'a@example.com');
  const mk = async (name: string, openingBalance: string) =>
    (await post(c, '/api/v1/accounts', { name, type: 'BANK', openingBalance })).body.data;
  const a = await mk('A', '100.00');
  const b = await mk('B', '100.00');
  const income = await prisma.category.findFirstOrThrow({ where: { type: 'INCOME' } });
  const expense = await prisma.category.findFirstOrThrow({ where: { type: 'EXPENSE' } });
  const tx = (over: object) => post(c, '/api/v1/transactions', {
    accountId: a.id, categoryId: expense.id, type: 'EXPENSE', amount: '10', transactionDate: new Date().toISOString(), ...over,
  });
  return { c, a, b, income, expense, tx };
}

describe('negative balance warning', () => {
  it('warns when an expense takes a non-negative balance below zero, and still saves it', async () => {
    const s = await setup();
    const res = await s.tx({ amount: '100.50' });
    expect(res.status).toBe(201);
    expect(res.body.meta).toEqual({ warnings: [{ code: 'NEGATIVE_BALANCE', accountId: s.a.id, balance: '-0.50' }] });
    expect(await prisma.transaction.count()).toBe(1);
  });

  it('does not warn when the balance stays >= 0 (exactly zero included) or for income', async () => {
    const s = await setup();
    expect((await s.tx({ amount: '100.00' })).body.meta).toBeNull();
    expect((await s.tx({ type: 'INCOME', categoryId: s.income.id, amount: '5' })).body.meta).toBeNull();
  });

  it('does not nag when the account is already negative', async () => {
    const s = await setup();
    await s.tx({ amount: '150' });
    expect((await s.tx({ amount: '1' })).body.meta).toBeNull();
  });

  it('warns on update that pushes the new account negative, not the one it left', async () => {
    const s = await setup();
    const id = (await s.tx({ amount: '60' })).body.data.id;
    const res = await patch(s.c, `/api/v1/transactions/${id}`, { accountId: s.b.id, amount: '120' });
    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ warnings: [{ code: 'NEGATIVE_BALANCE', accountId: s.b.id, balance: '-20.00' }] });
  });

  it('warns for the source account of a transfer only', async () => {
    const s = await setup();
    const res = await post(s.c, '/api/v1/transfers', {
      sourceAccountId: s.a.id, destinationAccountId: s.b.id, amount: '130', transferDate: new Date().toISOString(),
    });
    expect(res.status).toBe(201);
    expect(res.body.meta).toEqual({ warnings: [{ code: 'NEGATIVE_BALANCE', accountId: s.a.id, balance: '-30.00' }] });
  });
});
