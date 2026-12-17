import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { COOKIE, ORIGIN, PASSWORD, buildApp, login, resetDb, signup, testPrisma } from './helpers.js';

const prisma = testPrisma();
const api = '/api/v1/auth';
const NEW_PASSWORD = 'another-long-passphrase';

beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

type C = Awaited<ReturnType<typeof signup>>;
const change = (c: C, body: object) =>
  c.agent.post(`${api}/change-password`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);
const rename = (c: C, body: object) =>
  c.agent.patch(`${api}/me`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf).send(body);

describe('PATCH /auth/me', () => {
  it('updates the name (trimmed) and audits it', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com', 'Ana');
    const res = await rename(c, { name: '  Ani  ' });
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ name: 'Ani', email: 'a@example.com' });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: c.userId } })).name).toBe('Ani');
    expect(await prisma.auditLog.count({ where: { userId: c.userId, action: 'auth.profile_updated' } })).toBe(1);
  });

  it('rejects empty name, unknown fields (email/role), and a missing CSRF token', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    expect((await rename(c, { name: '   ' })).status).toBe(422);
    expect((await rename(c, {})).status).toBe(422);
    expect((await rename(c, { name: 'X', email: 'evil@example.com' })).status).toBe(422);
    expect((await rename(c, { name: 'X', role: 'ADMIN' })).status).toBe(422);
    const noCsrf = await c.agent.patch(`${api}/me`).set('Origin', ORIGIN).send({ name: 'X' });
    expect(noCsrf.status).toBe(403);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: c.userId } })).role).toBe('USER');
  });

  it('requires authentication', async () => {
    expect((await request(buildApp(prisma)).patch(`${api}/me`).set('Origin', ORIGIN).send({ name: 'X' })).status).toBe(401);
  });
});

describe('POST /auth/change-password', () => {
  it('rejects a wrong current password with 400 and leaves the hash alone', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    const before = (await prisma.user.findUniqueOrThrow({ where: { id: c.userId } })).passwordHash;
    const res = await change(c, { currentPassword: 'definitely-not-it', newPassword: NEW_PASSWORD });
    expect(res.status).toBe(400); // not 401: the web client would treat that as "logged out"
    expect((await prisma.user.findUniqueOrThrow({ where: { id: c.userId } })).passwordHash).toBe(before);
    expect(await prisma.auditLog.count({ where: { action: 'auth.password_change_failed' } })).toBe(1);
  });

  it('applies the register policy to the new password and rejects reuse', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    expect((await change(c, { currentPassword: PASSWORD, newPassword: 'short' })).status).toBe(422);
    expect((await change(c, { currentPassword: PASSWORD, newPassword: PASSWORD })).status).toBe(400);
    expect((await change(c, { currentPassword: PASSWORD })).status).toBe(422);
    expect((await change(c, { currentPassword: PASSWORD, newPassword: NEW_PASSWORD, extra: 1 })).status).toBe(422);
  });

  it('changes the password, keeps this session, revokes the others, and never logs the password', async () => {
    const app = buildApp(prisma);
    const here = await signup(app, 'a@example.com');
    const other = await login(app, 'a@example.com');
    const bystander = await signup(app, 'b@example.com');

    const res = await change(here, { currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(204);

    const alive = (token: string) => request(app).get(`${api}/me`).set('Cookie', `${COOKIE}=${token}`);
    expect((await alive(here.token)).status).toBe(200);
    expect((await alive(other.token)).status).toBe(401);
    expect((await alive(bystander.token)).status).toBe(200); // other users untouched

    const hash = (await prisma.user.findUniqueOrThrow({ where: { id: here.userId } })).passwordHash;
    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(login(app, 'a@example.com', PASSWORD)).rejects.toThrow();
    await expect(login(app, 'a@example.com', NEW_PASSWORD)).resolves.toBeDefined();

    const audit = await prisma.auditLog.findFirstOrThrow({ where: { userId: here.userId, action: 'auth.password_changed' } });
    expect(JSON.stringify(audit)).not.toContain(NEW_PASSWORD);
    expect(JSON.stringify(audit)).not.toContain(PASSWORD);
  });

  it('rate limits repeated wrong current passwords per user, not successes', async () => {
    const c = await signup(buildApp(prisma), 'a@example.com');
    for (let i = 0; i < 5; i++) {
      expect((await change(c, { currentPassword: 'wrong-password-123', newPassword: NEW_PASSWORD })).status).toBe(400);
    }
    const blocked = await change(c, { currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });

  it('requires authentication and CSRF', async () => {
    const app = buildApp(prisma);
    const anon = await request(app).post(`${api}/change-password`).set('Origin', ORIGIN)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(anon.status).toBe(401);
    const c = await signup(app, 'a@example.com');
    const noCsrf = await c.agent.post(`${api}/change-password`).set('Origin', ORIGIN)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(noCsrf.status).toBe(403);
  });
});
