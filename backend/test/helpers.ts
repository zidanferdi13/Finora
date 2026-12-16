import { config as loadDotenv } from 'dotenv';
import type { Express } from 'express';
import request from 'supertest';
import { createAppContext } from '../src/app.js';
import { createPrismaClient, type PrismaClient } from '../src/common/prisma.js';
import { hashToken } from '../src/common/crypto.js';
import { loadEnv, type Env } from '../src/config/env.js';

loadDotenv({ path: '../.env', quiet: true });

export const ORIGIN = 'http://localhost:5173';
export const PASSWORD = 'correct-horse-battery';
export const COOKIE = 'finora_session';

export const testPrisma = (): PrismaClient => createPrismaClient(process.env['TEST_DATABASE_URL'] ?? '');

export const makeEnv = (overrides: Record<string, string> = {}): Env =>
  loadEnv({
    NODE_ENV: 'test',
    APP_ORIGIN: ORIGIN,
    CSRF_SECRET: 'test-csrf-secret-test-csrf-secret-123456',
    ALLOW_PUBLIC_REGISTRATION: 'true',
    LOGIN_RATE_LIMIT_MAX: '5',
    ...overrides,
  });

export async function resetDb(prisma: PrismaClient): Promise<void> {
  await prisma.auditLog.deleteMany();
  await prisma.session.deleteMany();
  await prisma.debtPayment.deleteMany();
  await prisma.debt.deleteMany();
  await prisma.savingsContribution.deleteMany();
  await prisma.savingsGoal.deleteMany();
  await prisma.budgetItem.deleteMany();
  await prisma.budget.deleteMany();
  await prisma.transfer.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.account.deleteMany();
  await prisma.category.deleteMany({ where: { isSystem: false } });
  await prisma.user.deleteMany();
}

export function buildApp(prisma: PrismaClient, overrides: Record<string, string> = {}): Express {
  return createAppContext(makeEnv(overrides), prisma).app;
}

export interface Client {
  agent: ReturnType<typeof request.agent>;
  csrf: string;
  userId: string;
  token: string;
}

/** Registers (if needed) and logs in; returns a cookie-keeping agent plus CSRF token. */
export async function signup(app: Express, email: string, name = 'Test User'): Promise<Client> {
  await request(app).post('/api/v1/auth/register').set('Origin', ORIGIN).send({ name, email, password: PASSWORD });
  return login(app, email);
}

export async function login(app: Express, email: string, password = PASSWORD): Promise<Client> {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/login').set('Origin', ORIGIN).send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return { agent, csrf: res.body.data.csrfToken, userId: res.body.data.user.id, token: tokenFrom(res) };
}

export function tokenFrom(res: request.Response): string {
  const raw = ([] as string[]).concat(res.headers['set-cookie'] ?? []).find((c) => c.startsWith(`${COOKIE}=`));
  const value = raw?.split(';')[0]?.slice(COOKIE.length + 1);
  if (!value) throw new Error('no session cookie');
  return value;
}

export const sessionRowFor = (prisma: PrismaClient, token: string) =>
  prisma.session.findUnique({ where: { tokenHash: hashToken(token) } });
