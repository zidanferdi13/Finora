import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** 256-bit opaque token, URL-safe. Only its SHA-256 hash is persisted. */
export const generateToken = (): string => randomBytes(32).toString('base64url');

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

/** CSRF token bound to a session: HMAC(secret, rawSessionToken). No extra storage needed. */
export const csrfTokenFor = (secret: string, sessionToken: string): string =>
  createHmac('sha256', secret).update(sessionToken).digest('base64url');

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
