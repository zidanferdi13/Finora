import { Router, type RequestHandler } from 'express';
import type { TransfersController } from './transfers.controller.js';

interface TransfersRouteDeps {
  controller: TransfersController;
  requireAuth: RequestHandler;
  requireCsrf: RequestHandler;
}

export function createTransfersRouter(d: TransfersRouteDeps): Router {
  const r = Router();
  r.use(d.requireAuth);
  r.get('/', d.controller.list);
  r.post('/', d.requireCsrf, d.controller.create);
  r.get('/:id', d.controller.get);
  r.patch('/:id', d.requireCsrf, d.controller.update);
  r.delete('/:id', d.requireCsrf, d.controller.remove);
  return r;
}
