import type { RequestHandler } from 'express';
import { forbidden } from '../common/errors.js';
import type { Env } from '../config/env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/** Rejects state-changing requests whose Origin (or Referer fallback) is not the app origin. */
export function originCheck(env: Env): RequestHandler {
  const allowed = new URL(env.APP_ORIGIN).origin;
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const origin = originOf(req.get('origin')) ?? originOf(req.get('referer'));
    if (origin !== allowed) return next(forbidden('Request origin not allowed'));
    next();
  };
}
