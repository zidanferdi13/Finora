import type { Request, Response } from 'express';
import { created, noContent, ok } from '../../common/response.js';
import { uuidParam } from '../../common/validation.js';
import { authOf } from '../../middleware/auth.js';
import type { CategoriesService } from './categories.service.js';
import { createCategoryBody, listCategoriesQuery, updateCategoryBody } from './categories.validation.js';

const metaOf = (req: Request) => ({ ipAddress: req.ip });

export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const q = listCategoriesQuery.parse(req.query);
    const { items, total } = await this.categories.list(authOf(req).user.id, q);
    ok(res, items, { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
  };
  get = async (req: Request, res: Response): Promise<void> => {
    ok(res, await this.categories.get(authOf(req).user.id, uuidParam.parse(req.params).id));
  };
  create = async (req: Request, res: Response): Promise<void> => {
    created(res, await this.categories.create(authOf(req).user.id, createCategoryBody.parse(req.body), metaOf(req)));
  };
  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = uuidParam.parse(req.params);
    ok(res, await this.categories.update(authOf(req).user.id, id, updateCategoryBody.parse(req.body), metaOf(req)));
  };
  remove = async (req: Request, res: Response): Promise<void> => {
    await this.categories.remove(authOf(req).user.id, uuidParam.parse(req.params).id, metaOf(req));
    noContent(res);
  };
}
