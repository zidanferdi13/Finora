import type { CookieOptions, Response } from 'express';
import { isSecureOrigin, type Env } from '../../config/env.js';

/** `__Host-` prefix (Secure, Path=/, no Domain) is used whenever the app is served over HTTPS. */
export const sessionCookieName = (env: Env): string =>
  isSecureOrigin(env) ? '__Host-finora_session' : 'finora_session';

const baseOptions = (env: Env): CookieOptions => ({
  httpOnly: true,
  secure: isSecureOrigin(env),
  sameSite: 'lax',
  path: '/',
});

export function setSessionCookie(res: Response, env: Env, token: string, expiresAt: Date): void {
  res.cookie(sessionCookieName(env), token, { ...baseOptions(env), expires: expiresAt });
}

export function clearSessionCookie(res: Response, env: Env): void {
  res.clearCookie(sessionCookieName(env), baseOptions(env));
}
