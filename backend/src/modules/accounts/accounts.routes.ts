import { Router, type RequestHandler } from 'express';
import type { AccountsController } from './accounts.controller.js';

interface AccountsRouteDeps {
  controller: AccountsController;
  requireAuth: RequestHandler;
  requireCsrf: RequestHandler;
}

export function createAccountsRouter(d: AccountsRouteDeps): Router {
  const r = Router();
  r.use(d.requireAuth);
  r.get('/', d.controller.list);
  r.post('/', d.requireCsrf, d.controller.create);
  r.get('/:id', d.controller.get);
  r.patch('/:id', d.requireCsrf, d.controller.update);
  r.post('/:id/reconcile', d.requireCsrf, d.controller.reconcile);
  r.delete('/:id', d.requireCsrf, d.controller.remove);
  return r;
}
