import { Router, type RequestHandler } from 'express';
import { metaOf, pageMeta, uid } from '../../common/crud.js';
import { created, noContent, ok } from '../../common/response.js';
import { uuidParam } from '../../common/validation.js';
import type { BudgetsService } from './budgets.service.js';
import {
  createBudgetBody, createItemBody, itemParams, listBudgetsQuery, updateBudgetBody, updateItemBody,
} from './budgets.validation.js';

export function createBudgetsRouter(d: { service: BudgetsService; requireAuth: RequestHandler; requireCsrf: RequestHandler }): Router {
  const s = d.service;
  const r = Router();
  r.use(d.requireAuth);
  r.get('/', async (req, res) => {
    const q = listBudgetsQuery.parse(req.query);
    const { items, total } = await s.list(uid(req), q.page, q.limit);
    ok(res, items, pageMeta(q.page, q.limit, total));
  });
  r.post('/', d.requireCsrf, async (req, res) => created(res, await s.create(uid(req), createBudgetBody.parse(req.body), metaOf(req))));
  r.get('/:id', async (req, res) => ok(res, await s.get(uid(req), uuidParam.parse(req.params).id)));
  r.patch('/:id', d.requireCsrf, async (req, res) =>
    ok(res, await s.update(uid(req), uuidParam.parse(req.params).id, updateBudgetBody.parse(req.body), metaOf(req))));
  r.delete('/:id', d.requireCsrf, async (req, res) => {
    await s.remove(uid(req), uuidParam.parse(req.params).id, metaOf(req));
    noContent(res);
  });
  r.get('/:id/progress', async (req, res) => ok(res, await s.progress(uid(req), uuidParam.parse(req.params).id)));
  r.post('/:id/items', d.requireCsrf, async (req, res) =>
    created(res, await s.addItem(uid(req), uuidParam.parse(req.params).id, createItemBody.parse(req.body), metaOf(req))));
  r.patch('/:id/items/:itemId', d.requireCsrf, async (req, res) => {
    const p = itemParams.parse(req.params);
    ok(res, await s.updateItem(uid(req), p.id, p.itemId, updateItemBody.parse(req.body).limitAmount, metaOf(req)));
  });
  r.delete('/:id/items/:itemId', d.requireCsrf, async (req, res) => {
    const p = itemParams.parse(req.params);
    await s.removeItem(uid(req), p.id, p.itemId, metaOf(req));
    noContent(res);
  });
  return r;
}
