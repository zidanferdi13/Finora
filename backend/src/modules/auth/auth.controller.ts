import type { Request, Response } from 'express';
import { created, noContent, ok } from '../../common/response.js';
import { uuidParam } from '../../common/validation.js';
import type { Env } from '../../config/env.js';
import { authOf } from '../../middleware/auth.js';
import type { AuthService } from './auth.service.js';
import { changePasswordBody, loginBody, registerBody, updateProfileBody } from './auth.validation.js';
import { clearSessionCookie, setSessionCookie } from './cookie.js';
import type { SessionService } from './session.service.js';

const metaOf = (req: Request) => ({ userAgent: req.get('user-agent'), ipAddress: req.ip });

export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly env: Env,
  ) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const user = await this.auth.register(registerBody.parse(req.body), metaOf(req));
    created(res, { user });
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const { user, token, csrfToken, expiresAt } = await this.auth.login(loginBody.parse(req.body), metaOf(req));
    setSessionCookie(res, this.env, token, expiresAt);
    ok(res, { user, csrfToken });
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    const ctx = authOf(req);
    await this.auth.logout(ctx.user, ctx.sessionId, metaOf(req));
    clearSessionCookie(res, this.env);
    noContent(res);
  };

  me = (req: Request, res: Response): void => {
    const ctx = authOf(req);
    ok(res, { user: ctx.user, csrfToken: ctx.csrfToken });
  };

  updateMe = async (req: Request, res: Response): Promise<void> => {
    const ctx = authOf(req);
    ok(res, { user: await this.auth.updateProfile(ctx.user, updateProfileBody.parse(req.body), metaOf(req)) });
  };

  changePassword = async (req: Request, res: Response): Promise<void> => {
    const ctx = authOf(req);
    await this.auth.changePassword(ctx.user, ctx.sessionId, changePasswordBody.parse(req.body), metaOf(req));
    noContent(res);
  };

  listSessions = async (req: Request, res: Response): Promise<void> => {
    const ctx = authOf(req);
    const rows = await this.sessions.listActive(ctx.user.id);
    ok(res, { sessions: rows.map((s) => ({ ...s, current: s.id === ctx.sessionId })) });
  };

  revokeSession = async (req: Request, res: Response): Promise<void> => {
    const ctx = authOf(req);
    const { id } = uuidParam.parse(req.params);
    await this.auth.revokeSession(ctx.user, id, metaOf(req));
    if (id === ctx.sessionId) clearSessionCookie(res, this.env);
    noContent(res);
  };
}
