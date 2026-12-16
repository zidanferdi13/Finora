import type { Request, Response } from 'express';
import { ok } from '../../common/response.js';
import { authOf } from '../../middleware/auth.js';
import type { DashboardService } from './dashboard.service.js';
import { breakdownQuery, cashflowQuery, recentQuery, summaryQuery } from './dashboard.validation.js';

export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  summary = async (req: Request, res: Response): Promise<void> => {
    const q = summaryQuery.parse(req.query);
    ok(res, await this.dashboard.summary(authOf(req).user.id, q.period, q.currency));
  };
  expenseBreakdown = async (req: Request, res: Response): Promise<void> => {
    const q = breakdownQuery.parse(req.query);
    ok(res, await this.dashboard.expenseBreakdown(authOf(req).user.id, q.period, q.currency, q.limit));
  };
  monthlyCashflow = async (req: Request, res: Response): Promise<void> => {
    const q = cashflowQuery.parse(req.query);
    ok(res, await this.dashboard.monthlyCashflow(authOf(req).user.id, q.months, q.currency));
  };
  recent = async (req: Request, res: Response): Promise<void> => {
    ok(res, await this.dashboard.recent(authOf(req).user.id, recentQuery.parse(req.query).limit));
  };
}
