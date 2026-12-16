import { Router, type RequestHandler } from 'express';
import type { DashboardController } from './dashboard.controller.js';

export function createDashboardRouter(d: { controller: DashboardController; requireAuth: RequestHandler }): Router {
  const r = Router();
  r.use(d.requireAuth);
  r.get('/summary', d.controller.summary);
  r.get('/recent-transactions', d.controller.recent);
  r.get('/expense-breakdown', d.controller.expenseBreakdown);
  r.get('/monthly-cashflow', d.controller.monthlyCashflow);
  return r;
}
