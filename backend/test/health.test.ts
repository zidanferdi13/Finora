import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';

describe('health', () => {
  it('returns ok', async () => {
    const app = createApp(loadEnv({ NODE_ENV: 'test' }));
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok' }, meta: null });
  });
});

describe('env validation', () => {
  it('rejects an invalid APP_ORIGIN', () => {
    expect(() => loadEnv({ APP_ORIGIN: 'not-a-url' })).toThrow(/APP_ORIGIN/);
  });
  it('disables public registration by default', () => {
    expect(loadEnv({}).ALLOW_PUBLIC_REGISTRATION).toBe(false);
  });
});
