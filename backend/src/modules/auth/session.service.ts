import type { Env } from '../../config/env.js';
import { csrfTokenFor, generateToken, hashToken } from '../../common/crypto.js';
import type { PrismaClient } from '../../common/prisma.js';
import { notFound } from '../../common/errors.js';
import type { Role } from '../../generated/prisma/client.js';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface AuthContext {
  user: AuthUser;
  sessionId: string;
  csrfToken: string;
}

export interface SessionMeta {
  userAgent?: string | undefined;
  ipAddress?: string | undefined;
}

const HOUR_MS = 3_600_000;
const TOUCH_INTERVAL_MS = 5 * 60_000;

export class SessionService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly env: Env,
  ) {}

  /** Creates a new session. Returns the raw token (cookie only) and its CSRF token. */
  async create(userId: string, meta: SessionMeta): Promise<{ token: string; csrfToken: string; expiresAt: Date }> {
    const token = generateToken();
    const expiresAt = new Date(Date.now() + this.env.SESSION_TTL_HOURS * HOUR_MS);
    await this.prisma.session.create({
      data: {
        userId,
        tokenHash: hashToken(token),
        expiresAt,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
        ipAddress: meta.ipAddress ?? null,
      },
    });
    return { token, csrfToken: csrfTokenFor(this.env.CSRF_SECRET, token), expiresAt };
  }

  /** Resolves a raw cookie token to an auth context, or null if invalid/expired/revoked/inactive. */
  async authenticate(token: string): Promise<AuthContext | null> {
    const now = Date.now();
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { select: { id: true, email: true, name: true, role: true, isActive: true } } },
    });
    if (!session || session.revokedAt || !session.user.isActive) return null;
    if (session.expiresAt.getTime() <= now) return null;
    const lastActivity = (session.lastUsedAt ?? session.createdAt).getTime();
    if (now - lastActivity > this.env.SESSION_IDLE_HOURS * HOUR_MS) return null;

    if (now - lastActivity > TOUCH_INTERVAL_MS) {
      await this.prisma.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date(now) } });
    }
    const { isActive: _isActive, ...user } = session.user;
    return { user, sessionId: session.id, csrfToken: csrfTokenFor(this.env.CSRF_SECRET, token) };
  }

  async revoke(sessionId: string, userId: string): Promise<void> {
    const { count } = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw notFound('Session not found');
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async listActive(userId: string) {
    const now = new Date();
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, createdAt: true, lastUsedAt: true, expiresAt: true, userAgent: true, ipAddress: true },
    });
  }

  /** Deletes sessions that expired or were revoked more than a day ago. */
  async purge(): Promise<number> {
    const cutoff = new Date(Date.now() - 24 * HOUR_MS);
    const { count } = await this.prisma.session.deleteMany({
      where: { OR: [{ expiresAt: { lt: cutoff } }, { revokedAt: { lt: cutoff } }] },
    });
    return count;
  }
}
