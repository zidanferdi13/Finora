import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ORIGIN, buildApp, resetDb, signup, testPrisma, type Client } from './helpers.js';

const prisma = testPrisma();
const api = '/api/v1/accounts';
beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

const valid = { name: 'Bank Utama', type: 'BANK', institution: 'Example Bank', accountNumber: '****1234', openingBalance: '5000000', color: '#2563EB', icon: 'wallet' };
const create = (c: Client, body: object = valid) => c.agent.post(api).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);
const patch = (c: Client, id: string, body: object) => c.agent.patch(`${api}/${id}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);
const del = (c: Client, id: string) => c.agent.delete(`${api}/${id}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf);

describe('accounts CRUD', () => {
  it('requires authentication', async () => {
    const app = buildApp(prisma);
    expect((await request(app).get(api)).status).toBe(401);
    expect((await request(app).post(api).set('Origin', ORIGIN).send(valid)).status).toBe(401);
  });

  it('requires CSRF on mutations', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const res = await c.agent.post(api).set('Origin', ORIGIN).send(valid);
    expect(res.status).toBe(403);
    expect(await prisma.account.count()).toBe(0);
  });

  it('creates with defaults and decimal-string balance; owner comes from session', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const res = await create(c, { name: 'Cash', type: 'CASH' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Cash', currency: 'IDR', openingBalance: '0.00', isActive: true });
    expect(res.body.data.userId).toBeUndefined();
    const full = await create(c);
    expect(full.body.data.openingBalance).toBe('5000000.00');
    expect((await prisma.account.findUniqueOrThrow({ where: { id: full.body.data.id } })).userId).toBe(c.userId);
  });

  it('rejects invalid input, userId injection, and floats', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    for (const bad of [
      { ...valid, userId: c.userId },
      { ...valid, openingBalance: 100.5 },
      { ...valid, openingBalance: '1.234' },
      { ...valid, color: 'blue' },
      { ...valid, currency: 'RUPIAH' },
      { ...valid, type: 'CRYPTO' },
      { ...valid, name: '  ' },
    ]) {
      expect((await create(c, bad)).status).toBe(422);
    }
    expect(await prisma.account.count()).toBe(0);
  });

  it('rejects duplicate names case-insensitively per user, but not across users', async () => {
    const app = buildApp(prisma);
    const a = await signup(app, 'a@example.com');
    const b = await signup(app, 'b@example.com');
    expect((await create(a)).status).toBe(201);
    expect((await create(a, { ...valid, name: 'bank utama' })).status).toBe(409);
    expect((await create(b)).status).toBe(201);
  });

  it('lists only own accounts with filters and pagination meta', async () => {
    const app = buildApp(prisma);
    const a = await signup(app, 'a@example.com');
    const b = await signup(app, 'b@example.com');
    await create(a, { name: 'One', type: 'CASH' });
    await create(a, { name: 'Two', type: 'BANK' });
    await create(a, { name: 'Three', type: 'BANK' });
    await create(b, { name: 'Theirs', type: 'BANK' });
    const all = await a.agent.get(api);
    expect(all.body.data).toHaveLength(3);
    expect(all.body.meta).toMatchObject({ page: 1, total: 3 });
    expect((await a.agent.get(`${api}?type=BANK`)).body.data).toHaveLength(2);
    const p = await a.agent.get(`${api}?limit=2&page=2`);
    expect(p.body.data).toHaveLength(1);
    expect(p.body.meta).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect((await a.agent.get(`${api}?limit=1000`)).status).toBe(422);
  });

  it('enforces tenant isolation on get, patch, and delete (404, no change)', async () => {
    const app = buildApp(prisma);
    const a = await signup(app, 'a@example.com');
    const b = await signup(app, 'b@example.com');
    const id = (await create(a)).body.data.id;
    expect((await b.agent.get(`${api}/${id}`)).status).toBe(404);
    expect((await patch(b, id, { name: 'Hacked' })).status).toBe(404);
    expect((await del(b, id)).status).toBe(404);
    const row = await prisma.account.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ name: 'Bank Utama', deletedAt: null, isActive: true });
  });

  it('patches partially, clears nullable fields, and keeps currency immutable', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const id = (await create(c)).body.data.id;
    const res = await patch(c, id, { name: 'Renamed', institution: null, isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Renamed', institution: null, isActive: false, color: '#2563EB' });
    expect((await patch(c, id, { currency: 'USD' })).status).toBe(422);
    expect((await patch(c, id, {})).status).toBe(422);
    expect((await patch(c, id, { isActive: 'yes' })).status).toBe(422);
  });

  it('patch name collision returns 409', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    await create(c, { name: 'One', type: 'CASH' });
    const id = (await create(c, { name: 'Two', type: 'CASH' })).body.data.id;
    expect((await patch(c, id, { name: 'ONE' })).status).toBe(409);
  });

  it('soft-deletes: row kept, hidden, name reusable, cannot be modified', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const id = (await create(c)).body.data.id;
    expect((await del(c, id)).status).toBe(204);
    const row = await prisma.account.findUniqueOrThrow({ where: { id } });
    expect(row.deletedAt).not.toBeNull();
    expect(row.isActive).toBe(false);
    expect((await c.agent.get(`${api}/${id}`)).status).toBe(404);
    expect((await c.agent.get(api)).body.data).toHaveLength(0);
    expect((await patch(c, id, { isActive: true })).status).toBe(404);
    expect((await del(c, id)).status).toBe(404);
    expect((await create(c)).status).toBe(201);
  });

  it('rejects malformed ids and audits mutations without leaking details', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    expect((await c.agent.get(`${api}/not-a-uuid`)).status).toBe(422);
    const id = (await create(c)).body.data.id;
    await patch(c, id, { name: 'X' });
    await del(c, id);
    const logs = await prisma.auditLog.findMany({ where: { entityType: 'Account' }, orderBy: { createdAt: 'asc' } });
    expect(logs.map((l) => l.action)).toEqual(['account.create', 'account.update', 'account.delete']);
    expect(JSON.stringify(logs)).not.toContain('****1234');
  });
});

describe('allocatedToSavings / availableBalance', () => {
  const w = (m: 'post' | 'patch' | 'delete') => (c: Client, path: string, body?: object) => {
    const r = c.agent[m](`/api/v1${path}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf);
    return body ? r.send(body) : r;
  };
  const send = { post: w('post'), patch: w('patch'), del: w('delete') };
  const goal = async (c: Client, name: string) => (await send.post(c, '/savings/goals', { name, targetAmount: '9000000' })).body.data.id as string;
  const contribute = async (c: Client, goalId: string, amount: string, accountId?: string) =>
    (await send.post(c, `/savings/goals/${goalId}/contributions`, { amount, contributionDate: new Date().toISOString(), ...(accountId ? { accountId } : {}) })).body.data;

  it('is zero without contributions, and available equals current', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const id = (await create(c)).body.data.id;
    for (const body of [(await create(c, { name: 'Fresh', type: 'CASH' })).body.data, (await c.agent.get(`${api}/${id}`)).body.data]) {
      expect(body.allocatedToSavings).toBe('0.00');
      expect(body.availableBalance).toBe(body.currentBalance);
    }
  });

  it('sums live contributions on ACTIVE goals only, per account, without touching the balance', async () => {
    const app = buildApp(prisma);
    const a = await signup(app, 'a@example.com');
    const b = await signup(app, 'b@example.com');
    const acc = (await create(a)).body.data.id; // opening 5,000,000
    const other = (await create(a, { name: 'Other', type: 'CASH', openingBalance: '100' })).body.data.id;
    const bAcc = (await create(b)).body.data.id;

    const g1 = await goal(a, 'Laptop');
    const g2 = await goal(a, 'Trip');
    const gb = await goal(b, 'Theirs');
    await contribute(a, g1, '1000000', acc);
    const gone = await contribute(a, g1, '300000.25', acc);
    await contribute(a, g2, '200000.50', acc);
    await contribute(a, g1, '999', other);
    await contribute(a, g1, '777'); // no account: allocated nowhere
    await contribute(b, gb, '123', bAcc);

    const get = async (id: string) => (await a.agent.get(`${api}/${id}`)).body.data;
    let x = await get(acc);
    expect(x).toMatchObject({ currentBalance: '5000000.00', allocatedToSavings: '1500000.75', availableBalance: '3499999.25' });

    await send.del(a, `/savings/contributions/${gone.id}`); // soft delete lowers it
    expect((await get(acc)).allocatedToSavings).toBe('1200000.50');

    await send.patch(a, `/savings/goals/${g2}`, { status: 'COMPLETED' }); // non-ACTIVE goal drops out
    x = await get(acc);
    expect(x.allocatedToSavings).toBe('1000000.00');
    await send.del(a, `/savings/goals/${g1}`); // soft-deleted goal drops out
    expect((await get(acc)).allocatedToSavings).toBe('0.00');

    const list = (await a.agent.get(api)).body.data as { id: string; allocatedToSavings: string }[];
    expect(list.find((r) => r.id === other)?.allocatedToSavings).toBe('0.00'); // g1 deleted
    expect((await b.agent.get(`${api}/${bAcc}`)).body.data.allocatedToSavings).toBe('123.00'); // tenant-scoped
  });

  it('can make available negative when more is earmarked than the balance', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const id = (await create(c, { name: 'Small', type: 'CASH', openingBalance: '100' })).body.data.id;
    await contribute(c, await goal(c, 'Big'), '250', id);
    expect((await c.agent.get(`${api}/${id}`)).body.data).toMatchObject({ currentBalance: '100.00', availableBalance: '-150.00' });
  });
});
