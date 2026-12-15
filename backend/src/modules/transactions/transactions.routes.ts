import { Router, type RequestHandler } from 'express';
import type { TransactionsController } from './transactions.controller.js';

interface TransactionsRouteDeps {
  controller: TransactionsController;
  requireAuth: RequestHandler;
  requireCsrf: RequestHandler;
}

export function createTransactionsRouter(d: TransactionsRouteDeps): Router {
  const r = Router();
  r.use(d.requireAuth);
  r.get('/', d.controller.list);
  r.post('/', d.requireCsrf, d.controller.create);
  r.get('/:id', d.controller.get);
  r.patch('/:id', d.requireCsrf, d.controller.update);
  r.delete('/:id', d.requireCsrf, d.controller.remove);
  return r;
}
