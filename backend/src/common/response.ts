import type { Response } from 'express';

export function ok<T>(res: Response, data: T, meta: unknown = null, status = 200): void {
  res.status(status).json({ success: true, data, meta });
}

export function created<T>(res: Response, data: T, meta: unknown = null): void {
  ok(res, data, meta, 201);
}

export function noContent(res: Response): void {
  res.status(204).end();
}
