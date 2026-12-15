import type { RequestHandler } from 'express';
import { safeEqual } from '../common/crypto.js';
import { forbidden, unauthenticated } from '../common/errors.js';
import type { Env } from '../config/env.js';
import { sessionCookieName } from '../modules/auth/cookie.js';
import type { AuthContext, SessionService } from '../modules/auth/session.service.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Trusted identity derived from the server-side session. Never from request payloads. */
      auth?: AuthContext;
    }
  }
}

export function createAuthMiddleware(sessions: SessionService, env: Env) {
  const cookieName = sessionCookieName(env);
  const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

  const requireAuth: RequestHandler = async (req, _res, next) => {
    const token: unknown = req.cookies?.[cookieName];
    if (typeof token !== 'string' || token.length === 0 || token.length > 128) {
      return next(unauthenticated());
    }
    const ctx = await sessions.authenticate(token);
    if (!ctx) return next(unauthenticated());
    req.auth = ctx;
    next();
  };

  /** Must run after requireAuth. Validates the per-session CSRF token on mutating requests. */
  const requireCsrf: RequestHandler = (req, _res, next) => {
    if (SAFE.has(req.method)) return next();
    const supplied = req.get('x-csrf-token');
    if (!req.auth || !supplied || !safeEqual(supplied, req.auth.csrfToken)) {
      return next(forbidden('Invalid CSRF token'));
    }
    next();
  };

  return { requireAuth, requireCsrf };
}

/** Helper for controllers: the authenticated context is guaranteed after requireAuth. */
export function authOf(req: Express.Request): AuthContext {
  if (!req.auth) throw unauthenticated();
  return req.auth;
}
