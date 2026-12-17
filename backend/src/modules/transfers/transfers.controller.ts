import type { Request, Response } from 'express';
import { warningsMeta } from '../../common/balances.js';
import { created, noContent, ok } from '../../common/response.js';
import { uuidParam } from '../../common/validation.js';
import { authOf } from '../../middleware/auth.js';
import type { TransfersService } from './transfers.service.js';
import { createTransferBody, listTransfersQuery, updateTransferBody } from './transfers.validation.js';

const metaOf = (req: Request) => ({ ipAddress: req.ip });

export class TransfersController {
  constructor(private readonly transfers: TransfersService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const q = listTransfersQuery.parse(req.query);
    const { items, total } = await this.transfers.list(authOf(req).user.id, q);
    ok(res, items, { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
  };
  get = async (req: Request, res: Response): Promise<void> => {
    ok(res, await this.transfers.get(authOf(req).user.id, uuidParam.parse(req.params).id));
  };
  create = async (req: Request, res: Response): Promise<void> => {
    const { data, warnings } = await this.transfers.create(authOf(req).user.id, createTransferBody.parse(req.body), metaOf(req));
    created(res, data, warningsMeta(warnings));
  };
  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = uuidParam.parse(req.params);
    const { data, warnings } = await this.transfers.update(authOf(req).user.id, id, updateTransferBody.parse(req.body), metaOf(req));
    ok(res, data, warningsMeta(warnings));
  };
  remove = async (req: Request, res: Response): Promise<void> => {
    await this.transfers.remove(authOf(req).user.id, uuidParam.parse(req.params).id, metaOf(req));
    noContent(res);
  };
}
