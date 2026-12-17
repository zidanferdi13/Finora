import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { csvCell } from '../src/modules/reports/reports.service.js';
import { ORIGIN, buildApp, resetDb, signup, testPrisma, type Client } from './helpers.js';

const prisma = testPrisma();
beforeEach(async () => {
  await resetDb(prisma);
  await prisma.category.deleteMany();
  await prisma.category.create({ data: { name: 'Gaji', type: 'INCOME', isSystem: true } });
  await prisma.category.create({ data: { name: 'Makan', type: 'EXPENSE', isSystem: true } });
  await prisma.category.create({ data: { name: 'Transport', type: 'EXPENSE', isSystem: true } });
});
afterAll(() => prisma.$disconnect());

const w = (m: 'post' | 'patch' | 'delete') => (c: Client, path: string, body?: object) => {
  const r = c.agent[m](`/api/v1${path}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf);
  return body ? r.send(body) : r;
};
const post = w('post'); const patch = w('patch'); const del = w('delete');

async function setup(email = 'a@example.com') {
  const app = buildApp(prisma);
  const c = await signup(app, email);
  const account = (await post(c, '/accounts', { name: 'Bank', type: 'BANK', openingBalance: '1000000' })).body.data;
  const cat = async (name: string) => prisma.category.findFirstOrThrow({ where: { name } });
  return { app, c, account, makan: await cat('Makan'), transport: await cat('Transport'), gaji: await cat('Gaji') };
}
type S = Awaited<ReturnType<typeof setup>>;
const now = () => new Date().toISOString();
const expense = (s: S, categoryId: string, amount: string, over: object = {}) =>
  post(s.c, '/transactions', { accountId: s.account.id, categoryId, type: 'EXPENSE', amount, transactionDate: now(), ...over });
const today = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
const budgetBody = (over: object = {}) => ({ name: 'Des', periodStart: '2020-01-01', periodEnd: today().replace(/^\d{4}/, '2099'), totalLimit: '1000.00', ...over });

describe('budgets', () => {
  it('computes exact progress and warning/over status; ignores transfers and other tenants', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    const b = (await post(s.c, '/budgets', budgetBody())).body.data;
    expect((await post(s.c, `/budgets/${b.id}/items`, { categoryId: s.makan.id, limitAmount: '100.10' })).status).toBe(201);
    await post(s.c, `/budgets/${b.id}/items`, { categoryId: s.transport.id, limitAmount: '50' });
    await expense(s, s.makan.id, '80.08');
    await expense(s, s.makan.id, '0.02'); // 80.10 / 100.10 = 80.0% -> WARNING
    await expense(s, s.transport.id, '60'); // 120% -> OVER
    await expense(o, o.makan.id, '999');
    const acc2 = (await post(s.c, '/accounts', { name: 'B2', type: 'CASH' })).body.data;
    await post(s.c, '/transfers', { sourceAccountId: s.account.id, destinationAccountId: acc2.id, amount: '500', transferDate: now() });
    const p = (await s.c.agent.get(`/api/v1/budgets/${b.id}/progress`)).body.data;
    const byName = Object.fromEntries(p.items.map((i: { categoryName: string }) => [i.categoryName, i]));
    expect(byName['Makan']).toMatchObject({ limit: '100.10', actual: '80.10', remaining: '20.00', percent: '80.0', status: 'WARNING' });
    expect(byName['Transport']).toMatchObject({ actual: '60.00', remaining: '-10.00', status: 'OVER' });
    expect(p.total).toMatchObject({ limit: '1000.00', actual: '140.10', remaining: '859.90', status: 'OK' });
  });

  it('only counts transactions inside the period', async () => {
    const s = await setup();
    const b = (await post(s.c, '/budgets', budgetBody({ periodStart: '2026-01-01', periodEnd: '2026-01-31' }))).body.data;
    await post(s.c, `/budgets/${b.id}/items`, { categoryId: s.makan.id, limitAmount: '100' });
    await expense(s, s.makan.id, '10', { transactionDate: '2026-01-31T23:00:00+07:00' }); // in (last WIB day)
    await expense(s, s.makan.id, '20', { transactionDate: '2026-02-01T00:30:00+07:00' }); // out
    await expense(s, s.makan.id, '30', { transactionDate: '2025-12-31T23:59:00+07:00' }); // out
    expect((await s.c.agent.get(`/api/v1/budgets/${b.id}/progress`)).body.data.total.actual).toBe('10.00');
  });

  it('validates items, periods, isolation', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    expect((await post(s.c, '/budgets', budgetBody({ periodEnd: '2019-01-01' }))).status).toBe(422);
    expect((await post(s.c, '/budgets', budgetBody({ totalLimit: '0' }))).status).toBe(422);
    const b = (await post(s.c, '/budgets', budgetBody())).body.data;
    expect((await post(s.c, `/budgets/${b.id}/items`, { categoryId: s.gaji.id, limitAmount: '5' })).status).toBe(400);
    const priv = (await post(o.c, '/categories', { name: 'Privat', type: 'EXPENSE' })).body.data;
    expect((await post(s.c, `/budgets/${b.id}/items`, { categoryId: priv.id, limitAmount: '5' })).status).toBe(400);
    await post(s.c, `/budgets/${b.id}/items`, { categoryId: s.makan.id, limitAmount: '5' });
    expect((await post(s.c, `/budgets/${b.id}/items`, { categoryId: s.makan.id, limitAmount: '6' })).status).toBe(409);
    expect((await patch(s.c, `/budgets/${b.id}`, { periodEnd: '2019-01-01' })).status).toBe(400);
    expect((await o.c.agent.get(`/api/v1/budgets/${b.id}`)).status).toBe(404);
    expect((await o.c.agent.get(`/api/v1/budgets/${b.id}/progress`)).status).toBe(404);
    expect((await post(o.c, `/budgets/${b.id}/items`, { categoryId: o.makan.id, limitAmount: '5' })).status).toBe(404);
    const itemId = (await s.c.agent.get(`/api/v1/budgets/${b.id}`)).body.data.items[0].id;
    expect((await patch(o.c, `/budgets/${b.id}/items/${itemId}`, { limitAmount: '9' })).status).toBe(404);
    expect((await patch(s.c, `/budgets/${b.id}/items/${itemId}`, { limitAmount: '9' })).body.data.items[0].limitAmount).toBe('9.00');
    expect((await del(s.c, `/budgets/${b.id}/items/${itemId}`)).status).toBe(204);
    expect((await del(s.c, `/budgets/${b.id}`)).status).toBe(204);
    expect((await s.c.agent.get(`/api/v1/budgets/${b.id}`)).status).toBe(404);
  });
});

describe('savings', () => {
  it('tracks exact progress, is an allocation only, and isolates tenants', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    const g = (await post(s.c, '/savings/goals', { name: 'Laptop', targetAmount: '1000.00' })).body.data;
    await post(s.c, `/savings/goals/${g.id}/contributions`, { amount: '0.10', contributionDate: now(), accountId: s.account.id });
    const c2 = (await post(s.c, `/savings/goals/${g.id}/contributions`, { amount: '0.20', contributionDate: now() })).body.data;
    await post(s.c, `/savings/goals/${g.id}/contributions`, { amount: '250', contributionDate: now() });
    let got = (await s.c.agent.get(`/api/v1/savings/goals/${g.id}`)).body.data;
    expect(got).toMatchObject({ savedAmount: '250.30', remainingAmount: '749.70', percent: '25.0' });
    expect((await del(s.c, `/savings/contributions/${c2.id}`)).status).toBe(204);
    got = (await s.c.agent.get(`/api/v1/savings/goals/${g.id}`)).body.data;
    expect(got.savedAmount).toBe('250.10');
    // allocation only: balance and expenses untouched
    expect((await s.c.agent.get(`/api/v1/accounts/${s.account.id}`)).body.data.currentBalance).toBe('1000000.00');
    expect(await prisma.transaction.count()).toBe(0);
    expect((await o.c.agent.get(`/api/v1/savings/goals/${g.id}`)).status).toBe(404);
    expect((await post(o.c, `/savings/goals/${g.id}/contributions`, { amount: '1', contributionDate: now() })).status).toBe(404);
    expect((await del(o.c, `/savings/contributions/${c2.id}`)).status).toBe(404);
    expect((await post(o.c, `/savings/goals/${(await post(o.c, '/savings/goals', { name: 'x', targetAmount: '1' })).body.data.id}/contributions`, { amount: '1', contributionDate: now(), accountId: s.account.id })).status).toBe(400);
    expect((await post(s.c, `/savings/goals/${g.id}/contributions`, { amount: '-1', contributionDate: now() })).status).toBe(422);
    await patch(s.c, `/savings/goals/${g.id}`, { status: 'COMPLETED' });
    expect((await post(s.c, `/savings/goals/${g.id}/contributions`, { amount: '1', contributionDate: now() })).status).toBe(400);
    expect((await s.c.agent.get('/api/v1/savings/goals?status=ACTIVE')).body.data).toHaveLength(0);
  });
});

describe('debts', () => {
  const mk = async (s: S, principalAmount = '1000.00') =>
    (await post(s.c, '/debts', { name: 'Motor', type: 'INSTALLMENT', principalAmount, startDate: '2026-01-01' })).body.data;

  it('derives paid/remaining/status and never double-counts a linked expense', async () => {
    const s = await setup();
    const d = await mk(s);
    const t = (await expense(s, s.makan.id, '600')).body.data;
    const pay = (await post(s.c, `/debts/${d.id}/payments`, { amount: '400.50', paymentDate: now(), transactionId: t.id })).body.data;
    expect((await s.c.agent.get(`/api/v1/debts/${d.id}`)).body.data).toMatchObject({ paidAmount: '400.50', remainingAmount: '599.50', status: 'ACTIVE' });
    // the payment added no expense: balance reflects only the single linked transaction
    expect(await prisma.transaction.count()).toBe(1);
    expect((await s.c.agent.get(`/api/v1/accounts/${s.account.id}`)).body.data.currentBalance).toBe('999400.00');
    expect((await s.c.agent.get('/api/v1/dashboard/summary?period=all')).body.data.totalExpense).toBe('600.00');
    // the same transaction cannot back a second payment
    expect((await post(s.c, `/debts/${d.id}/payments`, { amount: '10', paymentDate: now(), transactionId: t.id })).status).toBe(409);
    // payment larger than the linked expense, or than the remaining debt
    const t2 = (await expense(s, s.makan.id, '5')).body.data;
    expect((await post(s.c, `/debts/${d.id}/payments`, { amount: '6', paymentDate: now(), transactionId: t2.id })).status).toBe(400);
    expect((await post(s.c, `/debts/${d.id}/payments`, { amount: '599.51', paymentDate: now() })).status).toBe(400);
    // pay in full -> PAID; delete a payment -> ACTIVE again
    const last = (await post(s.c, `/debts/${d.id}/payments`, { amount: '599.50', paymentDate: now() })).body.data;
    expect((await s.c.agent.get(`/api/v1/debts/${d.id}`)).body.data).toMatchObject({ status: 'PAID', remainingAmount: '0.00' });
    expect((await post(s.c, `/debts/${d.id}/payments`, { amount: '1', paymentDate: now() })).status).toBe(400);
    expect((await del(s.c, `/debts/${d.id}/payments/${last.id}`)).status).toBe(204);
    expect((await s.c.agent.get(`/api/v1/debts/${d.id}`)).body.data.status).toBe('ACTIVE');
    // freed link: deleting the payment releases its transaction
    await del(s.c, `/debts/${d.id}/payments/${pay.id}`);
    expect((await post(s.c, `/debts/${d.id}/payments`, { amount: '10', paymentDate: now(), transactionId: t.id })).status).toBe(201);
  });

  it('createExpense books the expense and the payment together, once', async () => {
    const s = await setup();
    const sys = await prisma.category.create({ data: { name: 'Pembayaran Utang', type: 'EXPENSE', isSystem: true } });
    const d = await mk(s);
    const when = '2026-03-05T10:00:00.000Z';
    const pay = (await post(s.c, `/debts/${d.id}/payments`, { amount: '400.50', paymentDate: when, createExpense: { accountId: s.account.id } })).body.data;
    const t = await prisma.transaction.findFirstOrThrow();
    expect(await prisma.transaction.count()).toBe(1);
    expect(t).toMatchObject({ type: 'EXPENSE', categoryId: sys.id, accountId: s.account.id, description: 'Bayar utang: Motor' });
    expect(t.amount.toFixed(2)).toBe('400.50');
    expect(t.transactionDate.toISOString()).toBe(when);
    expect(pay.transactionId).toBe(t.id);
    expect((await s.c.agent.get(`/api/v1/accounts/${s.account.id}`)).body.data.currentBalance).toBe('999599.50');
    expect((await s.c.agent.get(`/api/v1/debts/${d.id}`)).body.data).toMatchObject({ paidAmount: '400.50', remainingAmount: '599.50' });
    expect((await s.c.agent.get('/api/v1/dashboard/summary?period=all')).body.data.totalExpense).toBe('400.50'); // once, not twice
    // an explicit category is honoured; paying the rest settles the debt
    await post(s.c, `/debts/${d.id}/payments`, { amount: '599.50', paymentDate: now(), createExpense: { accountId: s.account.id, categoryId: s.makan.id } });
    expect((await prisma.transaction.findFirstOrThrow({ where: { categoryId: s.makan.id } })).amount.toFixed(2)).toBe('599.50');
    expect((await s.c.agent.get(`/api/v1/debts/${d.id}`)).body.data.status).toBe('PAID');
    expect(await prisma.auditLog.count({ where: { action: 'transaction.create', entityType: 'Transaction' } })).toBe(2);
  });

  it('createExpense leaves nothing behind when rejected', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    await prisma.category.create({ data: { name: 'Pembayaran Utang', type: 'EXPENSE', isSystem: true } });
    const d = await mk(s);
    const t = (await expense(s, s.makan.id, '50')).body.data;
    const base = { amount: '10', paymentDate: now() };
    const attempts: [object, number][] = [
      [{ ...base, transactionId: t.id, createExpense: { accountId: s.account.id } }, 422], // either/or, not both
      [{ ...base, createExpense: { accountId: o.account.id } }, 400], // someone else's account
      [{ ...base, createExpense: { accountId: s.account.id, categoryId: s.gaji.id } }, 400], // income category
      [{ ...base, amount: '1000.01', createExpense: { accountId: s.account.id } }, 400], // more than the debt
      [{ ...base, createExpense: { accountId: s.account.id, extra: 1 } }, 422],
    ];
    for (const [body, status] of attempts) expect((await post(s.c, `/debts/${d.id}/payments`, body)).status).toBe(status);
    expect(await prisma.transaction.count({ where: { userId: s.c.userId } })).toBe(1); // only the one made up front
    expect(await prisma.debtPayment.count()).toBe(0);
    // the default still works afterwards
    expect((await post(s.c, `/debts/${d.id}/payments`, { ...base, createExpense: { accountId: s.account.id } })).status).toBe(201);
  });

  it('createExpense reports a missing seed category as a 500 without writing anything', async () => {
    const s = await setup();
    const d = await mk(s);
    const res = await post(s.c, `/debts/${d.id}/payments`, { amount: '10', paymentDate: now(), createExpense: { accountId: s.account.id } });
    expect(res.status).toBe(500);
    expect(res.body.error.message).toMatch(/seed/);
    expect(await prisma.transaction.count()).toBe(0);
    expect(await prisma.debtPayment.count()).toBe(0);
  });

  it('rejects income/foreign/deleted transactions and bad updates; isolates tenants', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    const d = await mk(s);
    const inc = (await post(s.c, '/transactions', { accountId: s.account.id, categoryId: s.gaji.id, type: 'INCOME', amount: '50', transactionDate: now() })).body.data;
    const theirs = (await expense(o, o.makan.id, '50')).body.data;
    const gone = (await expense(s, s.makan.id, '50')).body.data;
    await del(s.c, `/transactions/${gone.id}`);
    for (const transactionId of [inc.id, theirs.id, gone.id]) {
      expect((await post(s.c, `/debts/${d.id}/payments`, { amount: '10', paymentDate: now(), transactionId })).status).toBe(400);
    }
    expect((await o.c.agent.get(`/api/v1/debts/${d.id}`)).status).toBe(404);
    expect((await post(o.c, `/debts/${d.id}/payments`, { amount: '1', paymentDate: now() })).status).toBe(404);
    const p = (await post(s.c, `/debts/${d.id}/payments`, { amount: '100', paymentDate: now() })).body.data;
    expect((await del(o.c, `/debts/${d.id}/payments/${p.id}`)).status).toBe(404);
    expect((await patch(o.c, `/debts/${d.id}/payments/${p.id}`, { amount: '1' })).status).toBe(404);
    expect((await patch(s.c, `/debts/${d.id}/payments/${p.id}`, { amount: '1001' })).status).toBe(400);
    expect((await patch(s.c, `/debts/${d.id}`, { principalAmount: '50' })).status).toBe(400); // below paid
    expect((await patch(s.c, `/debts/${d.id}`, { status: 'PAID' })).status).toBe(422);
    expect((await patch(s.c, `/debts/${d.id}/payments/${p.id}`, { amount: '1000' })).body.data.amount).toBe('1000.00');
    expect((await s.c.agent.get(`/api/v1/debts/${d.id}`)).body.data.status).toBe('PAID');
    expect((await post(s.c, '/debts', { name: 'x', type: 'OTHER', principalAmount: '1', startDate: '2026-02-01', dueDate: '2026-01-01' })).status).toBe(400);
    expect((await s.c.agent.get(`/api/v1/debts?status=PAID`)).body.data).toHaveLength(1);
  });

  it('database enforces one active payment per transaction and ownership', async () => {
    const s = await setup();
    const d = await mk(s);
    const t = (await expense(s, s.makan.id, '50')).body.data;
    const data = { userId: s.c.userId, debtId: d.id, transactionId: t.id, amount: 5, paymentDate: new Date() };
    await prisma.debtPayment.create({ data });
    await expect(prisma.debtPayment.create({ data })).rejects.toThrow();
    await expect(prisma.debtPayment.create({ data: { ...data, transactionId: null, amount: 0 } })).rejects.toThrow();
  });
});

describe('reports', () => {
  it('summarises exactly, separates transfers, and is tenant-scoped', async () => {
    const s = await setup();
    const o = await setup('b@example.com');
    await expense(o, o.makan.id, '999');
    await expense(s, s.makan.id, '10.10');
    await expense(s, s.makan.id, '0.20');
    await expense(s, s.transport.id, '5');
    await post(s.c, '/transactions', { accountId: s.account.id, categoryId: s.gaji.id, type: 'INCOME', amount: '100', transactionDate: now() });
    await expense(s, s.makan.id, '77', { transactionDate: '2020-01-01T00:00:00+07:00' });
    const acc2 = (await post(s.c, '/accounts', { name: 'Dompet', type: 'CASH' })).body.data;
    await post(s.c, '/transfers', { sourceAccountId: s.account.id, destinationAccountId: acc2.id, amount: '40', transferDate: now() });
    const q = `startDate=${today()}&endDate=${today()}`;
    const r = (await s.c.agent.get(`/api/v1/reports/period?${q}`)).body.data;
    expect(r).toMatchObject({ totalIncome: '100.00', totalExpense: '15.30', netCashflow: '84.70' });
    expect(r.byCategory[0]).toMatchObject({ name: 'Gaji', total: '100.00' });
    expect(r.byCategory.find((c: { name: string }) => c.name === 'Makan').total).toBe('10.30');
    const bank = r.byAccount.find((a: { name: string }) => a.name === 'Bank');
    expect(bank).toMatchObject({ income: '100.00', expense: '15.30', transferOut: '40.00', transferIn: '0.00' });
    expect(r.byAccount.find((a: { name: string }) => a.name === 'Dompet')).toMatchObject({ transferIn: '40.00', income: '0.00' });
    expect((await s.c.agent.get(`/api/v1/reports/period?startDate=${today()}&endDate=2000-01-01`)).status).toBe(422);
    expect((await s.c.agent.get('/api/v1/reports/period?startDate=2020-01-01&endDate=2026-01-01')).status).toBe(422);
    expect((await request(s.app).get(`/api/v1/reports/period?${q}`)).status).toBe(401);
  });

  it('exports CSV with formula-injection protection', async () => {
    const s = await setup();
    await expense(s, s.makan.id, '12.50', { description: '=HYPERLINK("http://evil")' });
    await expense(s, s.makan.id, '1', { description: 'a, "b"' });
    const res = await s.c.agent.get(`/api/v1/reports/transactions.csv?startDate=${today()}&endDate=${today()}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain(`,12.50,"'=HYPERLINK(""http://evil"")",`);
    expect(res.text).toContain(',1.00,"a, ""b""",');
    expect(res.text.split('\r\n')[0]).toBe('date,type,account,category,amount,description,notes');
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('plain')).toBe('plain');
  });
});
