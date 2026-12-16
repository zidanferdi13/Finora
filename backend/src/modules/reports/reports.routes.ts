import { Router, type RequestHandler } from 'express';
import { uid } from '../../common/crud.js';
import { ok } from '../../common/response.js';
import { reportQuery, type ReportsService } from './reports.service.js';

export function createReportsRouter(d: { service: ReportsService; requireAuth: RequestHandler }): Router {
  const r = Router();
  r.use(d.requireAuth);
  r.get('/period', async (req, res) => ok(res, await d.service.period(uid(req), reportQuery.parse(req.query))));
  r.get('/transactions.csv', async (req, res) => {
    const csv = await d.service.transactionsCsv(uid(req), reportQuery.parse(req.query));
    res.type('text/csv; charset=utf-8').set('Content-Disposition', 'attachment; filename="transactions.csv"').send(csv);
  });
  return r;
}
