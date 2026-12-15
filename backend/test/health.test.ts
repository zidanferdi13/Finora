import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';
import { buildApp, testPrisma } from './helpers.js';

const prisma = testPrisma();
afterAll(() => prisma.$disconnect());

describe('health', () => {
  it('reports liveness and readiness', async () => {
    const app = buildApp(prisma);
    expect((await request(app).get('/api/v1/health')).body.data.status).toBe('ok');
    expect((await request(app).get('/api/v1/health/ready')).body.data.status).toBe('ready');
  });

  it('sets security headers and hides the framework', async () => {
    const res = await request(buildApp(prisma)).get('/api/v1/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('env validation', () => {
  it('rejects an invalid APP_ORIGIN', () => {
    expect(() => loadEnv({ APP_ORIGIN: 'not-a-url' })).toThrow(/APP_ORIGIN/);
  });
  it('disables public registration by default', () => {
    expect(loadEnv({}).ALLOW_PUBLIC_REGISTRATION).toBe(false);
  });
  it('requires secrets, database, and https origin in production', () => {
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/CSRF_SECRET.*DATABASE_URL.*APP_ORIGIN/);
    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        CSRF_SECRET: 'x'.repeat(32),
        DATABASE_URL: 'postgresql://u:p@h/d',
        APP_ORIGIN: 'https://finora.example.ts.net',
      }),
    ).not.toThrow();
  });
  it('rejects a short CSRF_SECRET', () => {
    expect(() => loadEnv({ CSRF_SECRET: 'short' })).toThrow(/CSRF_SECRET/);
  });
});
