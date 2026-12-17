import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Request, RequestHandler } from 'express';
import { AppError } from '../common/errors.js';
import type { Env } from '../config/env.js';

const limited = (_req: Request, _res: unknown, next: (e?: unknown) => void): void => {
  next(new AppError('RATE_LIMITED', 'Too many attempts, please try again later'));
};

/**
 * Two layers for login: per client IP and per target email. Only failed attempts count, so
 * legitimate logins are unaffected, while a distributed guess against one account is still capped.
 */
export function createLoginLimiters(env: Env): RequestHandler[] {
  const windowMs = env.LOGIN_RATE_LIMIT_WINDOW_MINUTES * 60_000;
  const common = {
    windowMs,
    limit: env.LOGIN_RATE_LIMIT_MAX,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: limited,
  } as const;
  const byIp = rateLimit({ ...common, keyGenerator: (req) => ipKeyGenerator(req.ip ?? 'unknown') });
  const byEmail = rateLimit({
    ...common,
    keyGenerator: (req) => {
      const email: unknown = req.body?.email;
      return typeof email === 'string' && email.length <= 254
        ? `email:${email.trim().toLowerCase()}`
        : ipKeyGenerator(req.ip ?? 'unknown');
    },
  });
  return [byIp, byEmail];
}

export function createRegisterLimiter(env: Env): RequestHandler {
  return rateLimit({
    windowMs: 60 * 60_000,
    limit: Math.max(env.LOGIN_RATE_LIMIT_MAX, 10),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(req.ip ?? 'unknown'),
    handler: limited,
  });
}

/** Password-change guesses by a session holder: per user, failed attempts only. Must run after requireAuth. */
export function createPasswordLimiter(env: Env): RequestHandler {
  return rateLimit({
    windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MINUTES * 60_000,
    limit: env.LOGIN_RATE_LIMIT_MAX,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `pw:${req.auth?.user.id ?? ipKeyGenerator(req.ip ?? 'unknown')}`,
    handler: limited,
  });
}
