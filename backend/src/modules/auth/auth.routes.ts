import { Router, type RequestHandler } from 'express';
import type { AuthController } from './auth.controller.js';

interface AuthRouteDeps {
  controller: AuthController;
  requireAuth: RequestHandler;
  requireCsrf: RequestHandler;
  loginLimiters: RequestHandler[];
  registerLimiter: RequestHandler;
}

export function createAuthRouter(d: AuthRouteDeps): Router {
  const r = Router();
  r.post('/register', d.registerLimiter, d.controller.register);
  r.post('/login', ...d.loginLimiters, d.controller.login);
  r.post('/logout', d.requireAuth, d.requireCsrf, d.controller.logout);
  r.get('/me', d.requireAuth, d.controller.me);
  r.get('/sessions', d.requireAuth, d.controller.listSessions);
  r.delete('/sessions/:id', d.requireAuth, d.requireCsrf, d.controller.revokeSession);
  return r;
}
