import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../common/errors.js';
import type { Logger } from '../common/logger.js';
import { Prisma } from '../generated/prisma/client.js';

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError('RESOURCE_NOT_FOUND', 'Route not found'));
};

interface HttpishError {
  type?: string;
  status?: number;
}

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (err: unknown, req, res, _next) => {
    let status = 500;
    let code: AppError['code'] = 'INTERNAL_ERROR';
    let message = 'Internal server error';
    let details: unknown[] = [];

    if (err instanceof AppError) {
      ({ status, code, message, details } = err);
    } else if (err instanceof ZodError) {
      status = 422;
      code = 'VALIDATION_ERROR';
      message = 'Request validation failed';
      details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      status = 409;
      code = 'CONFLICT';
      message = 'Resource already exists';
    } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      status = 404;
      code = 'RESOURCE_NOT_FOUND';
      message = 'Resource not found';
    } else {
      const e = err as HttpishError;
      if (e.type === 'entity.parse.failed') {
        status = 400;
        code = 'BAD_REQUEST';
        message = 'Malformed JSON body';
      } else if (e.type === 'entity.too.large') {
        status = 400;
        code = 'BAD_REQUEST';
        message = 'Request body too large';
      }
    }

    if (status >= 500) {
      // Sanitized: name and message only (no stack, no request data). Prisma messages can contain SQL.
      logger.error('Unhandled error', {
        requestId: req.requestId,
        method: req.method,
        path: req.path,
        errorName: err instanceof Error ? err.name : typeof err,
      });
    }
    res.status(status).json({ success: false, error: { code, message, details }, requestId: req.requestId });
  };
}
