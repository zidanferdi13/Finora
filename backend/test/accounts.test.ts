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
