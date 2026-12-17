import type { Env } from '../../config/env.js';
import { AppError, badRequest, conflict, forbidden } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { writeAudit } from './audit.js';
import type { ChangePasswordInput, LoginInput, RegisterInput, UpdateProfileInput } from './auth.validation.js';
import { hashPassword, needsRehash, verifyAgainstDummy, verifyPassword } from './password.js';
import type { AuthUser, SessionMeta, SessionService } from './session.service.js';

const INVALID_CREDENTIALS = 'Invalid email or password';

const publicUserSelect = { id: true, email: true, name: true, role: true } as const;

export class AuthService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly sessions: SessionService,
    private readonly env: Env,
  ) {}

  /** Self-service registration always creates a USER; role is never taken from input. */
  async register(input: RegisterInput, meta: SessionMeta): Promise<AuthUser> {
    if (!this.env.ALLOW_PUBLIC_REGISTRATION) throw forbidden('Registration is disabled');
    const passwordHash = await hashPassword(input.password);
    try {
      const user = await this.prisma.user.create({
        data: { email: input.email, name: input.name, passwordHash, role: 'USER' },
        select: publicUserSelect,
      });
      await writeAudit(this.prisma, {
        userId: user.id,
        action: 'auth.register',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ipAddress,
      });
      return user;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw conflict('An account with this email already exists');
      }
      throw err;
    }
  }

  async login(
    input: LoginInput,
    meta: SessionMeta,
  ): Promise<{ user: AuthUser; token: string; csrfToken: string; expiresAt: Date }> {
    const found = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: { ...publicUserSelect, passwordHash: true, isActive: true },
    });

    if (!found) {
      await verifyAgainstDummy(input.password);
      throw new AppError('UNAUTHENTICATED', INVALID_CREDENTIALS);
    }
    const valid = await verifyPassword(found.passwordHash, input.password);
    if (!valid || !found.isActive) {
      await writeAudit(this.prisma, {
        userId: found.id,
        action: 'auth.login_failed',
        entityType: 'User',
        entityId: found.id,
        ipAddress: meta.ipAddress,
      });
      throw new AppError('UNAUTHENTICATED', INVALID_CREDENTIALS);
    }

    if (needsRehash(found.passwordHash)) {
      await this.prisma.user.update({
        where: { id: found.id },
        data: { passwordHash: await hashPassword(input.password) },
      });
    }

    const session = await this.sessions.create(found.id, meta);
    await writeAudit(this.prisma, {
      userId: found.id,
      action: 'auth.login',
      entityType: 'User',
      entityId: found.id,
      ipAddress: meta.ipAddress,
    });
    const { passwordHash: _h, isActive: _a, ...user } = found;
    return { user, ...session };
  }

  async logout(user: AuthUser, sessionId: string, meta: SessionMeta): Promise<void> {
    await this.sessions.revoke(sessionId, user.id);
    await writeAudit(this.prisma, {
      userId: user.id,
      action: 'auth.logout',
      entityType: 'Session',
      entityId: sessionId,
      ipAddress: meta.ipAddress,
    });
  }

  async revokeSession(user: AuthUser, sessionId: string, meta: SessionMeta): Promise<void> {
    await this.sessions.revoke(sessionId, user.id); // ownership enforced: 404 for others' sessions
    await writeAudit(this.prisma, {
      userId: user.id,
      action: 'auth.session_revoked',
      entityType: 'Session',
      entityId: sessionId,
      ipAddress: meta.ipAddress,
    });
  }

  async updateProfile(user: AuthUser, input: UpdateProfileInput, meta: SessionMeta): Promise<AuthUser> {
    const updated = await this.prisma.user.update({
      where: { id: user.id }, data: { name: input.name }, select: publicUserSelect,
    });
    await writeAudit(this.prisma, {
      userId: user.id, action: 'auth.profile_updated', entityType: 'User', entityId: user.id, ipAddress: meta.ipAddress,
    });
    return updated;
  }

  /**
   * Verifies the current password, then swaps the hash and revokes every OTHER session atomically.
   * A wrong current password is 400, not 401: the caller is authenticated, and the web client treats 401 as "logged out".
   */
  async changePassword(user: AuthUser, sessionId: string, input: ChangePasswordInput, meta: SessionMeta): Promise<void> {
    const row = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
    if (!(await verifyPassword(row.passwordHash, input.currentPassword))) {
      await writeAudit(this.prisma, {
        userId: user.id, action: 'auth.password_change_failed', entityType: 'User', entityId: user.id, ipAddress: meta.ipAddress,
      });
      throw badRequest('Current password is incorrect');
    }
    if (input.newPassword === input.currentPassword) throw badRequest('New password must differ from the current one');
    const passwordHash = await hashPassword(input.newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      this.prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null, id: { not: sessionId } }, data: { revokedAt: new Date() },
      }),
    ]);
    await writeAudit(this.prisma, {
      userId: user.id, action: 'auth.password_changed', entityType: 'User', entityId: user.id, ipAddress: meta.ipAddress,
    });
  }
}
