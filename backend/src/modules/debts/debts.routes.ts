import { Router, type RequestHandler } from 'express';
import { metaOf, pageMeta, uid } from '../../common/crud.js';
import { created, noContent, ok } from '../../common/response.js';
import { uuidParam } from '../../common/validation.js';
import type { DebtsService } from './debts.service.js';
import {
  createDebtBody, createPaymentBody, listDebtsQuery, listPaymentsQuery, paymentParams, updateDebtBody, updatePaymentBody,
} from './debts.validation.js';

export function createDebtsRouter(d: { service: DebtsService; requireAuth: RequestHandler; requireCsrf: RequestHandler }): Router {
  const s = d.service;
  const r = Router();
  r.use(d.requireAuth);
  r.get('/', async (req, res) => {
    const q = listDebtsQuery.parse(req.query);
    const { items, total } = await s.list(uid(req), q);
    ok(res, items, pageMeta(q.page, q.limit, total));
  });
  r.post('/', d.requireCsrf, async (req, res) => created(res, await s.create(uid(req), createDebtBody.parse(req.body), metaOf(req))));
  r.get('/:id', async (req, res) => ok(res, await s.get(uid(req), uuidParam.parse(req.params).id)));
  r.patch('/:id', d.requireCsrf, async (req, res) =>
    ok(res, await s.update(uid(req), uuidParam.parse(req.params).id, updateDebtBody.parse(req.body), metaOf(req))));
  r.delete('/:id', d.requireCsrf, async (req, res) => {
    await s.remove(uid(req), uuidParam.parse(req.params).id, metaOf(req));
    noContent(res);
  });
  r.get('/:id/payments', async (req, res) => {
    const q = listPaymentsQuery.parse(req.query);
    const { items, total } = await s.listPayments(uid(req), uuidParam.parse(req.params).id, q.page, q.limit);
    ok(res, items, pageMeta(q.page, q.limit, total));
  });
  r.post('/:id/payments', d.requireCsrf, async (req, res) =>
    created(res, await s.addPayment(uid(req), uuidParam.parse(req.params).id, createPaymentBody.parse(req.body), metaOf(req))));
  r.patch('/:id/payments/:paymentId', d.requireCsrf, async (req, res) => {
    const p = paymentParams.parse(req.params);
    ok(res, await s.updatePayment(uid(req), p.id, p.paymentId, updatePaymentBody.parse(req.body), metaOf(req)));
  });
  r.delete('/:id/payments/:paymentId', d.requireCsrf, async (req, res) => {
    const p = paymentParams.parse(req.params);
    await s.removePayment(uid(req), p.id, p.paymentId, metaOf(req));
    noContent(res);
  });
  return r;
}
