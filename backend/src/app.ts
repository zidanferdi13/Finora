import express, { type Express } from 'express';
import type { Env } from './config/env.js';

export function createApp(env: Env): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/v1/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok' }, meta: null });
  });

  return app;
}
