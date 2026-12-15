import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { hashToken } from '../src/common/crypto.js';
import {
  COOKIE, ORIGIN, PASSWORD, buildApp, login, resetDb, sessionRowFor, signup, testPrisma, tokenFrom,
} from './helpers.js';

const prisma = testPrisma();
const api = '/api/v1/auth';
const post = (app: ReturnType<typeof buildApp>, path: string, body: object) =>
  request(app).post(`${api}${path}`).set('Origin', ORIGIN).send(body);

beforeEach(() => resetDb(prisma));
afterAll(() => prisma.$disconnect());

describe('registration', () => {
  it('creates a USER, normalizes email, and never returns secrets', async () => {
    const res = await post(buildApp(prisma), '/register', { name: ' Ana ', email: ' Ana@Example.COM ', password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ email: 'ana@example.com', name: 'Ana', role: 'USER' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/);
  });

  it('stores an Argon2id hash, not the password', async () => {
    await post(buildApp(prisma), '/register', { name: 'A', email: 'a@example.com', password: PASSWORD });
    const row = await prisma.user.findUniqueOrThrow({ where: { email: 'a@example.com' } });
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);
    expect(row.passwordHash).not.toContain(PASSWORD);
  });

  it('rejects role escalation and unknown fields', async () => {
    const res = await post(buildApp(prisma), '/register', {
      name: 'Evil', email: 'evil@example.com', password: PASSWORD, role: 'ADMIN',
    });
    expect(res.status).toBe(422);
    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects weak password, bad email, duplicate email', async () => {
    const app = buildApp(prisma);
    expect((await post(app, '/register', { name: 'A', email: 'a@example.com', password: 'short' })).status).toBe(422);
    expect((await post(app, '/register', { name: 'A', email: 'nope', password: PASSWORD })).status).toBe(422);
    expect((await post(app, '/register', { name: 'A', email: 'a@example.com', password: PASSWORD })).status).toBe(201);
    const dup = await post(app, '/register', { name: 'B', email: 'A@example.com', password: PASSWORD });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
  });

  it('is rejected when public registration is disabled', async () => {
    const app = buildApp(prisma, { ALLOW_PUBLIC_REGISTRATION: 'false' });
    const res = await post(app, '/register', { name: 'A', email: 'a@example.com', password: PASSWORD });
    expect(res.status).toBe(403);
    expect(await prisma.user.count()).toBe(0);
  });
});

describe('login', () => {
  it('sets an HttpOnly SameSite=Lax cookie and stores only the token hash', async () => {
    const app = buildApp(prisma);
    await signup(app, 'a@example.com');
    const res = await post(app, '/login', { email: 'a@example.com', password: PASSWORD });
    expect(res.status).toBe(200);
    const cookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith(COOKIE))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//);

    const token = tokenFrom(res);
    const rows = await prisma.session.findMany();
    expect(rows.every((r) => r.tokenHash !== token)).toBe(true);
    expect((await sessionRowFor(prisma, token))?.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(res.body)).not.toContain(token);
  });

  it('gives identical errors for wrong password, unknown user, and inactive user', async () => {
    const app = buildApp(prisma);
    await signup(app, 'a@example.com');
    await signup(app, 'off@example.com');
    await prisma.user.update({ where: { email: 'off@example.com' }, data: { isActive: false } });

    const bad = await post(app, '/login', { email: 'a@example.com', password: 'wrong-password-123' });
    const unknown = await post(app, '/login', { email: 'ghost@example.com', password: PASSWORD });
    const inactive = await post(app, '/login', { email: 'off@example.com', password: PASSWORD });
    for (const r of [bad, unknown, inactive]) {
      expect(r.status).toBe(401);
      expect(r.body.error).toEqual({ code: 'UNAUTHENTICATED', message: 'Invalid email or password', details: [] });
    }
  });

  it('rejects malformed payloads', async () => {
    const app = buildApp(prisma);
    expect((await post(app, '/login', { email: 'a@example.com' })).status).toBe(422);
    expect((await post(app, '/login', { email: { $ne: '' }, password: PASSWORD })).status).toBe(422);
    const res = await request(app).post(`${api}/login`).set('Origin', ORIGIN)
      .set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
  });

  it('rate limits repeated failures per email and per IP, without counting successes', async () => {
    const app = buildApp(prisma);
    await signup(app, 'a@example.com');
    for (let i = 0; i < 5; i++) {
      expect((await post(app, '/login', { email: 'a@example.com', password: 'wrong-password-123' })).status).toBe(401);
    }
    const blocked = await post(app, '/login', { email: 'a@example.com', password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');

    const app2 = buildApp(prisma);
    for (let i = 0; i < 8; i++) {
      expect((await post(app2, '/login', { email: 'a@example.com', password: PASSWORD })).status).toBe(200);
    }
  });
});

describe('session lifecycle', () => {
  it('rejects unauthenticated access and returns the profile when logged in', async () => {
    const app = buildApp(prisma);
    expect((await request(app).get(`${api}/me`)).status).toBe(401);
    const c = await signup(app, 'a@example.com', 'Ana');
    const me = await c.agent.get(`${api}/me`);
    expect(me.status).toBe(200);
    expect(me.body.data.user).toMatchObject({ email: 'a@example.com', name: 'Ana', role: 'USER' });
    expect(JSON.stringify(me.body)).not.toMatch(/passwordHash/);
  });

  it('logout revokes the session; the old token is rejected even if replayed', async () => {
    const app = buildApp(prisma);
    const c = await signup(app, 'a@example.com');
    const out = await c.agent.post(`${api}/logout`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf);
    expect(out.status).toBe(204);
    expect(([] as string[]).concat(out.headers['set-cookie'] ?? []).join()).toMatch(new RegExp(`${COOKIE}=;`));
    expect((await sessionRowFor(prisma, c.token))?.revokedAt).not.toBeNull();

    const replay = await request(app).get(`${api}/me`).set('Cookie', `${COOKIE}=${c.token}`);
    expect(replay.status).toBe(401);
  });

  it('rejects expired, idle-expired, and deactivated-user sessions', async () => {
    const app = buildApp(prisma);
    const c = await signup(app, 'a@example.com');
    const get = () => request(app).get(`${api}/me`).set('Cookie', `${COOKIE}=${c.token}`);
    expect((await get()).status).toBe(200);

    await prisma.session.updateMany({ data: { lastUsedAt: new Date(Date.now() - 100 * 3_600_000) } });
    expect((await get()).status).toBe(401); // idle > 72h
    await prisma.session.updateMany({ data: { lastUsedAt: new Date() } });
    expect((await get()).status).toBe(200);

    await prisma.session.updateMany({
      data: { createdAt: new Date(Date.now() - 2 * 3_600_000), expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await get()).status).toBe(401); // absolute expiry
    await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() + 3_600_000) } });
    expect((await get()).status).toBe(200);

    await prisma.user.update({ where: { id: c.userId }, data: { isActive: false } });
    expect((await get()).status).toBe(401);
  });

  it('rejects garbage and forged cookies', async () => {
    const app = buildApp(prisma);
    for (const v of ['', 'abc', 'x'.repeat(500), hashToken('guess')]) {
      expect((await request(app).get(`${api}/me`).set('Cookie', `${COOKIE}=${v}`)).status).toBe(401);
    }
  });

  it('lists own sessions, and revokes only own sessions (cross-user returns 404)', async () => {
    const app = buildApp(prisma);
    const a1 = await signup(app, 'a@example.com');
    const a2 = await login(app, 'a@example.com');
    const b = await signup(app, 'b@example.com');

    const list = await a1.agent.get(`${api}/sessions`);
    expect(list.body.data.sessions).toHaveLength(2);
    expect(list.body.data.sessions.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
    expect(JSON.stringify(list.body)).not.toMatch(/tokenHash|userId/);

    const bSession = await prisma.session.findFirstOrThrow({ where: { userId: b.userId } });
    const cross = await a1.agent.delete(`${api}/sessions/${bSession.id}`).set('Origin', ORIGIN).set('X-CSRF-Token', a1.csrf);
    expect(cross.status).toBe(404);
    expect((await b.agent.get(`${api}/me`)).status).toBe(200);

    const a2Session = (await sessionRowFor(prisma, a2.token))!;
    const own = await a1.agent.delete(`${api}/sessions/${a2Session.id}`).set('Origin', ORIGIN).set('X-CSRF-Token', a1.csrf);
    expect(own.status).toBe(204);
    expect((await a2.agent.get(`${api}/me`)).status).toBe(401);

    const bad = await a1.agent.delete(`${api}/sessions/not-a-uuid`).set('Origin', ORIGIN).set('X-CSRF-Token', a1.csrf);
    expect(bad.status).toBe(422);
  });
});

describe('CSRF and origin protection', () => {
  it('requires a valid CSRF token on authenticated mutations', async () => {
    const app = buildApp(prisma);
    const c = await signup(app, 'a@example.com');
    const missing = await c.agent.post(`${api}/logout`).set('Origin', ORIGIN);
    const wrong = await c.agent.post(`${api}/logout`).set('Origin', ORIGIN).set('X-CSRF-Token', 'nope');
    expect(missing.status).toBe(403);
    expect(wrong.status).toBe(403);
    expect((await c.agent.get(`${api}/me`)).status).toBe(200); // still logged in
  });

  it("does not accept another user's CSRF token", async () => {
    const app = buildApp(prisma);
    const a = await signup(app, 'a@example.com');
    const b = await signup(app, 'b@example.com');
    const res = await a.agent.post(`${api}/logout`).set('Origin', ORIGIN).set('X-CSRF-Token', b.csrf);
    expect(res.status).toBe(403);
  });

  it('rejects mutations from a foreign or missing Origin', async () => {
    const app = buildApp(prisma);
    const body = { email: 'a@example.com', password: PASSWORD };
    expect((await request(app).post(`${api}/login`).set('Origin', 'https://evil.example').send(body)).status).toBe(403);
    expect((await request(app).post(`${api}/login`).send(body)).status).toBe(403);
    expect((await request(app).post(`${api}/login`).set('Referer', `${ORIGIN}/login`).send(body)).status).toBe(401);
  });

  it('restricts CORS to the app origin', async () => {
    const app = buildApp(prisma);
    const ok = await request(app).get('/api/v1/health').set('Origin', ORIGIN);
    expect(ok.headers['access-control-allow-origin']).toBe(ORIGIN);
    expect(ok.headers['access-control-allow-credentials']).toBe('true');
    const evil = await request(app).get('/api/v1/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBe(ORIGIN); // never reflects the foreign origin
  });
});

describe('error handling', () => {
  it('returns the standard envelope for unknown routes without leaking internals', async () => {
    const res = await request(buildApp(prisma)).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, error: { code: 'RESOURCE_NOT_FOUND' } });
    expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules|prisma/i);
  });

  it('writes audit entries without secrets', async () => {
    const app = buildApp(prisma);
    const c = await signup(app, 'a@example.com');
    await c.agent.post(`${api}/logout`).set('Origin', ORIGIN).set('X-CSRF-Token', c.csrf);
    const actions = (await prisma.auditLog.findMany()).map((a) => a.action).sort();
    expect(actions).toEqual(['auth.login', 'auth.logout', 'auth.register']);
    const dump = JSON.stringify(await prisma.auditLog.findMany());
    expect(dump).not.toContain(c.token);
    expect(dump).not.toContain(PASSWORD);
  });
});
