import type { Request, Response } from 'express';
import { authOf } from '../middleware/auth.js';

export const uid = (req: Request): string => authOf(req).user.id;
export const metaOf = (req: Request) => ({ ipAddress: req.ip });
export const pageMeta = (page: number, limit: number, total: number) => ({ page, limit, total, totalPages: Math.ceil(total / limit) });
export type Handler = (req: Request, res: Response) => Promise<void>;
