import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildApp, resetDb, signup, testPrisma, type Client } from './helpers.js';

const prisma = testPrisma();
beforeEach(async () => {
  await resetDb(prisma);
  await prisma.category.deleteMany();
  await prisma.category.createMany({
    data: [
      { name: 'Gaji', type: 'INCOME', isSystem: true },
      { name: 'Makan', type: 'EXPENSE', isSystem: true },
      { name: 'Koreksi Masuk', type: 'INCOME', isSystem: true, excludeFromReports: true },
      { name: 'Koreksi Keluar', type: 'EXPENSE', isSystem: true, excludeFromReports: true },
    ],
  });
});
afterAll(() => prisma.$disconnect());

const send = (c: Client, method: 'post', path: string, body: object) =>
  c.agent[method](`/api/v1${path}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);
const today = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);

/** Bank opens at 1,000,000. Real: +500 Gaji, -100 Makan. Corrections: +10 and -40 (balance only). */
async function scenario() {
  const c = await signup(buildApp(prisma), 'a@example.com');
  const account = (await send(c, 'post', '/accounts', { name: 'Bank', type: 'BANK', openingBalance: '1000000' })).body.data;
  const cat = (name: string) => prisma.category.findFirstOrThrow({ where: { name } });
  const book = async (name: string, type: 'INCOME' | 'EXPENSE', amount: string) =>
    send(c, 'post', '/transactions', { accountId: account.id, categoryId: (await cat(name)).id, type, amount, transactionDate: new Date().toISOString() });
  await book('Gaji', 'INCOME', '500');
  await book('Makan', 'EXPENSE', '100');
  await book('Koreksi Masuk', 'INCOME', '10');
  await book('Koreksi Keluar', 'EXPENSE', '40');
  return { c, account, cat };
}

describe('Category.excludeFromReports', () => {
  it('still moves the account balance and the dashboard total balance', async () => {
    const { c, account } = await scenario();
    expect((await c.agent.get(`/api/v1/accounts/${account.id}`)).body.data.currentBalance).toBe('1000370.00');
    const sum = (await c.agent.get('/api/v1/dashboard/summary?period=all')).body.data;
    expect(sum.totalBalance).toBe('1000370.00');
  });

  it('is left out of dashboard income, expense, net, breakdown, and cashflow', async () => {
    const { c } = await scenario();
    const sum = (await c.agent.get('/api/v1/dashboard/summary?period=all')).body.data;
    expect(sum).toMatchObject({ totalIncome: '500.00', totalExpense: '100.00', netCashflow: '400.00' });

    const bd = (await c.agent.get('/api/v1/dashboard/expense-breakdown?period=all')).body.data;
    expect(bd.totalExpense).toBe('100.00');
    expect(bd.items.map((i: { name: string }) => i.name)).toEqual(['Makan']);
    expect(bd.items[0].percent).toBe('100.0');

    const flow = (await c.agent.get('/api/v1/dashboard/monthly-cashflow?months=1')).body.data;
    expect(flow.items.at(-1)).toMatchObject({ income: '500.00', expense: '100.00', net: '400.00' });
  });

  it('is left out of the period report but kept in the CSV', async () => {
    const { c } = await scenario();
    const q = `startDate=${today()}&endDate=${today()}`;
    const r = (await c.agent.get(`/api/v1/reports/period?${q}`)).body.data;
    expect(r).toMatchObject({ totalIncome: '500.00', totalExpense: '100.00', netCashflow: '400.00' });
    expect(r.byCategory.map((x: { name: string }) => x.name).sort()).toEqual(['Gaji', 'Makan']);
    expect(r.byAccount[0]).toMatchObject({ income: '500.00', expense: '100.00' });

    const csv = (await c.agent.get(`/api/v1/reports/transactions.csv?${q}`)).text;
    expect(csv).toContain('Koreksi Masuk');
    expect(csv).toContain('Koreksi Keluar');
  });

  it('is not counted in budget progress', async () => {
    const { c, cat } = await scenario();
    const b = (await send(c, 'post', '/budgets', { name: 'Des', periodStart: '2020-01-01', periodEnd: '2099-12-31', totalLimit: '1000.00' })).body.data;
    await send(c, 'post', `/budgets/${b.id}/items`, { categoryId: (await cat('Makan')).id, limitAmount: '200' });
    await send(c, 'post', `/budgets/${b.id}/items`, { categoryId: (await cat('Koreksi Keluar')).id, limitAmount: '10' });
    const p = (await c.agent.get(`/api/v1/budgets/${b.id}/progress`)).body.data;
    expect(p.total.actual).toBe('100.00');
    const by = Object.fromEntries(p.items.map((i: { categoryName: string }) => [i.categoryName, i]));
    expect(by['Makan']).toMatchObject({ actual: '100.00', status: 'OK' });
    expect(by['Koreksi Keluar']).toMatchObject({ actual: '0.00', status: 'OK' });
  });

  it('is exposed read-only on the category list and defaults to false for normal categories', async () => {
    const { c } = await scenario();
    const mine = (await send(c, 'post', '/categories', { name: 'Kopi', type: 'EXPENSE' })).body.data;
    expect(mine.excludeFromReports).toBe(false);
    expect((await send(c, 'post', '/categories', { name: 'Hack', type: 'EXPENSE', excludeFromReports: true })).status).toBe(422);
    const list = (await c.agent.get('/api/v1/categories?limit=100')).body.data as { name: string; excludeFromReports: boolean }[];
    expect(list.find((x) => x.name === 'Koreksi Keluar')?.excludeFromReports).toBe(true);
    expect(list.find((x) => x.name === 'Makan')?.excludeFromReports).toBe(false);
  });
});
