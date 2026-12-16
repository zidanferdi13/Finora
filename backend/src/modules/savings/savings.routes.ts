import { Router, type RequestHandler } from 'express';
import { metaOf, pageMeta, uid } from '../../common/crud.js';
import { created, noContent, ok } from '../../common/response.js';
import { uuidParam } from '../../common/validation.js';
import type { SavingsService } from './savings.service.js';
import {
  createContributionBody, createGoalBody, listContributionsQuery, listGoalsQuery, updateGoalBody,
} from './savings.validation.js';

export function createSavingsRouter(d: { service: SavingsService; requireAuth: RequestHandler; requireCsrf: RequestHandler }): Router {
  const s = d.service;
  const r = Router();
  r.use(d.requireAuth);
  r.get('/goals', async (req, res) => {
    const q = listGoalsQuery.parse(req.query);
    const { items, total } = await s.list(uid(req), q);
    ok(res, items, pageMeta(q.page, q.limit, total));
  });
  r.post('/goals', d.requireCsrf, async (req, res) => created(res, await s.create(uid(req), createGoalBody.parse(req.body), metaOf(req))));
  r.get('/goals/:id', async (req, res) => ok(res, await s.get(uid(req), uuidParam.parse(req.params).id)));
  r.patch('/goals/:id', d.requireCsrf, async (req, res) =>
    ok(res, await s.update(uid(req), uuidParam.parse(req.params).id, updateGoalBody.parse(req.body), metaOf(req))));
  r.delete('/goals/:id', d.requireCsrf, async (req, res) => {
    await s.remove(uid(req), uuidParam.parse(req.params).id, metaOf(req));
    noContent(res);
  });
  r.get('/goals/:id/contributions', async (req, res) => {
    const q = listContributionsQuery.parse(req.query);
    const { items, total } = await s.listContributions(uid(req), uuidParam.parse(req.params).id, q.page, q.limit);
    ok(res, items, pageMeta(q.page, q.limit, total));
  });
  r.post('/goals/:id/contributions', d.requireCsrf, async (req, res) =>
    created(res, await s.addContribution(uid(req), uuidParam.parse(req.params).id, createContributionBody.parse(req.body), metaOf(req))));
  r.delete('/contributions/:id', d.requireCsrf, async (req, res) => {
    await s.removeContribution(uid(req), uuidParam.parse(req.params).id, metaOf(req));
    noContent(res);
  });
  return r;
}
