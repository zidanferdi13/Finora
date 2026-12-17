import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from '../src/common/default-categories.js';
import { ORIGIN, buildApp, resetDb, signup, testPrisma, type Client } from './helpers.js';

const prisma = testPrisma();
const api = '/api/v1/categories';
beforeEach(async () => {
  await resetDb(prisma);
  await prisma.category.deleteMany();
  await prisma.category.create({ data: { name: 'Gaji', type: 'INCOME', isSystem: true } });
  await prisma.category.create({ data: { name: 'Hiburan', type: 'EXPENSE', isSystem: true } });
});
afterAll(() => prisma.$disconnect());

const create = (c: Client, body: object) => c.agent.post(api).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);
const patch = (c: Client, id: string, body: object) => c.agent.patch(`${api}/${id}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);
const del = (c: Client, id: string) => c.agent.delete(`${api}/${id}`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf);

describe('categories', () => {
  it('seed list is well-formed', () => {
    expect(new Set(DEFAULT_CATEGORIES.map((c) => `${c.type}:${c.name.toLowerCase()}`)).size).toBe(DEFAULT_CATEGORIES.length);
  });

  it('requires authentication', async () => {
    const res = await (await import('supertest')).default(buildApp(prisma)).get(api);
    expect(res.status).toBe(401);
  });

  it('lists system + own categories only, with filters', async () => {
    const app = buildApp(prisma);
    const a = await signup(app, 'a@example.com');
    const b = await signup(app, 'b@example.com');
    await create(a, { name: 'Kopi', type: 'EXPENSE' });
    await create(b, { name: 'Rahasia B', type: 'EXPENSE' });
    const all = (await a.agent.get(api)).body.data.map((c: { name: string }) => c.name);
    expect(all).toEqual(expect.arrayContaining(['Gaji', 'Hiburan', 'Kopi']));
    expect(all).not.toContain('Rahasia B');
    expect((await a.agent.get(`${api}?includeSystem=false`)).body.data).toHaveLength(1);
    expect((await a.agent.get(`${api}?type=INCOME`)).body.data).toHaveLength(1);
  });

  it('creates personal categories; rejects bad input, duplicates, and system-name clashes', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const ok = await create(c, { name: 'Kopi', type: 'EXPENSE', color: '#112233' });
    expect(ok.status).toBe(201);
    expect(ok.body.data).toMatchObject({ isSystem: false, isActive: true });
    expect((await create(c, { name: 'kopi', type: 'EXPENSE' })).status).toBe(409);
    expect((await create(c, { name: 'Kopi', type: 'INCOME' })).status).toBe(201);
    expect((await create(c, { name: 'gaji', type: 'INCOME' })).status).toBe(409);
    for (const bad of [{ name: '', type: 'EXPENSE' }, { name: 'X', type: 'OTHER' }, { name: 'X', type: 'EXPENSE', isSystem: true }, { name: 'X', type: 'EXPENSE', userId: c.userId }, { name: 'X', type: 'EXPENSE', color: 'red' }]) {
      expect((await create(c, bad)).status).toBe(422);
    }
    expect(await prisma.category.count({ where: { isSystem: true } })).toBe(2);
  });

  it('system categories are readable but immutable (403)', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const sys = await prisma.category.findFirstOrThrow({ where: { isSystem: true } });
    expect((await c.agent.get(`${api}/${sys.id}`)).status).toBe(200);
    expect((await patch(c, sys.id, { name: 'Hacked' })).status).toBe(403);
    expect((await del(c, sys.id)).status).toBe(403);
    expect((await prisma.category.findUniqueOrThrow({ where: { id: sys.id } })).isActive).toBe(true);
  });

  it('enforces tenant isolation (404)', async () => {
    const app = buildApp(prisma);
    const a = await signup(app, 'a@example.com');
    const b = await signup(app, 'b@example.com');
    const id = (await create(a, { name: 'Kopi', type: 'EXPENSE' })).body.data.id;
    expect((await b.agent.get(`${api}/${id}`)).status).toBe(404);
    expect((await patch(b, id, { name: 'X' })).status).toBe(404);
    expect((await del(b, id)).status).toBe(404);
    expect((await prisma.category.findUniqueOrThrow({ where: { id } })).name).toBe('Kopi');
  });

  it('updates, keeps type immutable, deactivates on delete and frees the name', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const id = (await create(c, { name: 'Kopi', type: 'EXPENSE', color: '#112233' })).body.data.id;
    const res = await patch(c, id, { name: 'Ngopi', color: null });
    expect(res.body.data).toMatchObject({ name: 'Ngopi', color: null });
    expect((await patch(c, id, { type: 'INCOME' })).status).toBe(422);
    expect((await patch(c, id, {})).status).toBe(422);
    expect((await del(c, id)).status).toBe(204);
    expect((await prisma.category.findUniqueOrThrow({ where: { id } })).isActive).toBe(false);
    expect((await del(c, id)).status).toBe(404);
    expect((await create(c, { name: 'Ngopi', type: 'EXPENSE' })).status).toBe(201);
    expect((await patch(c, id, { isActive: true })).status).toBe(409);
  });
});
