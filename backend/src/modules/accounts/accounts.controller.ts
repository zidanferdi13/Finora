import type { Request, Response } from 'express';
import { created, noContent, ok } from '../../common/response.js';
import { uuidParam } from '../../common/validation.js';
import { authOf } from '../../middleware/auth.js';
import type { AccountsService } from './accounts.service.js';
import { createAccountBody, listAccountsQuery, reconcileBody, updateAccountBody } from './accounts.validation.js';

const metaOf = (req: Request) => ({ ipAddress: req.ip });

export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const q = listAccountsQuery.parse(req.query);
    const { items, total } = await this.accounts.list(authOf(req).user.id, q);
    ok(res, items, { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
  };

  get = async (req: Request, res: Response): Promise<void> => {
    const { id } = uuidParam.parse(req.params);
    ok(res, await this.accounts.get(authOf(req).user.id, id));
  };

  create = async (req: Request, res: Response): Promise<void> => {
    created(res, await this.accounts.create(authOf(req).user.id, createAccountBody.parse(req.body), metaOf(req)));
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = uuidParam.parse(req.params);
    ok(res, await this.accounts.update(authOf(req).user.id, id, updateAccountBody.parse(req.body), metaOf(req)));
  };

  reconcile = async (req: Request, res: Response): Promise<void> => {
    const { id } = uuidParam.parse(req.params);
    ok(res, await this.accounts.reconcile(authOf(req).user.id, id, reconcileBody.parse(req.body), metaOf(req)));
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const { id } = uuidParam.parse(req.params);
    await this.accounts.remove(authOf(req).user.id, id, metaOf(req));
    noContent(res);
  };
}
