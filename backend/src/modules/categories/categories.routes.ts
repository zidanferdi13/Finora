import { Router, type RequestHandler } from 'express';
import type { CategoriesController } from './categories.controller.js';

interface CategoriesRouteDeps {
  controller: CategoriesController;
  requireAuth: RequestHandler;
  requireCsrf: RequestHandler;
}

export function createCategoriesRouter(d: CategoriesRouteDeps): Router {
  const r = Router();
  r.use(d.requireAuth);
  r.get('/', d.controller.list);
  r.post('/', d.requireCsrf, d.controller.create);
  r.get('/:id', d.controller.get);
  r.patch('/:id', d.requireCsrf, d.controller.update);
  r.delete('/:id', d.requireCsrf, d.controller.remove);
  return r;
}
