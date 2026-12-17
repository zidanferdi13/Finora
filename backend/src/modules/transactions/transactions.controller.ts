import type { Request, Response } from 'express';
import { warningsMeta } from '../../common/balances.js';
import { created, noContent, ok } from '../../common/response.js';
import { uuidParam } from '../../common/validation.js';
import { authOf } from '../../middleware/auth.js';
import type { TransactionsService } from './transactions.service.js';
import { createTransactionBody, listTransactionsQuery, updateTransactionBody } from './transactions.validation.js';

const metaOf = (req: Request) => ({ ipAddress: req.ip });

export class TransactionsController {
  constructor(private readonly transactions: TransactionsService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const q = listTransactionsQuery.parse(req.query);
    const { items, total } = await this.transactions.list(authOf(req).user.id, q);
    ok(res, items, { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
  };
  get = async (req: Request, res: Response): Promise<void> => {
    ok(res, await this.transactions.get(authOf(req).user.id, uuidParam.parse(req.params).id));
  };
  create = async (req: Request, res: Response): Promise<void> => {
    const { data, warnings } = await this.transactions.create(authOf(req).user.id, createTransactionBody.parse(req.body), metaOf(req));
    created(res, data, warningsMeta(warnings));
  };
  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = uuidParam.parse(req.params);
    const { data, warnings } = await this.transactions.update(authOf(req).user.id, id, updateTransactionBody.parse(req.body), metaOf(req));
    ok(res, data, warningsMeta(warnings));
  };
  remove = async (req: Request, res: Response): Promise<void> => {
    await this.transactions.remove(authOf(req).user.id, uuidParam.parse(req.params).id, metaOf(req));
    noContent(res);
  };
}
