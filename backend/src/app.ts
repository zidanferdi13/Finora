import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { createLogger } from './common/logger.js';
import type { PrismaClient } from './common/prisma.js';
import type { Env } from './config/env.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createErrorHandler, notFoundHandler } from './middleware/error-handler.js';
import { originCheck } from './middleware/origin-check.js';
import { createLoginLimiters, createPasswordLimiter, createRegisterLimiter } from './middleware/rate-limit.js';
import { requestContext } from './middleware/request-context.js';
import { AccountsController } from './modules/accounts/accounts.controller.js';
import { createAccountsRouter } from './modules/accounts/accounts.routes.js';
import { AccountsService } from './modules/accounts/accounts.service.js';
import { CategoriesController } from './modules/categories/categories.controller.js';
import { createCategoriesRouter } from './modules/categories/categories.routes.js';
import { CategoriesService } from './modules/categories/categories.service.js';
import { TransactionsController } from './modules/transactions/transactions.controller.js';
import { createTransactionsRouter } from './modules/transactions/transactions.routes.js';
import { TransactionsService } from './modules/transactions/transactions.service.js';
import { DashboardController } from './modules/dashboard/dashboard.controller.js';
import { createDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { DashboardService } from './modules/dashboard/dashboard.service.js';
import { TransfersController } from './modules/transfers/transfers.controller.js';
import { createTransfersRouter } from './modules/transfers/transfers.routes.js';
import { TransfersService } from './modules/transfers/transfers.service.js';
import { BudgetsService } from './modules/budgets/budgets.service.js';
import { createBudgetsRouter } from './modules/budgets/budgets.routes.js';
import { DebtsService } from './modules/debts/debts.service.js';
import { createDebtsRouter } from './modules/debts/debts.routes.js';
import { ReportsService } from './modules/reports/reports.service.js';
import { createReportsRouter } from './modules/reports/reports.routes.js';
import { SavingsService } from './modules/savings/savings.service.js';
import { createSavingsRouter } from './modules/savings/savings.routes.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
import { SessionService } from './modules/auth/session.service.js';

export interface AppContext {
  app: Express;
  sessions: SessionService;
}

export function createAppContext(env: Env, prisma: PrismaClient): AppContext {
  const logger = createLogger(env.NODE_ENV === 'test');
  const sessions = new SessionService(prisma, env);
  const authService = new AuthService(prisma, sessions, env);
  const { requireAuth, requireCsrf } = createAuthMiddleware(sessions, env);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  app.use(requestContext);
  app.use(helmet());
  app.use(cors({ origin: new URL(env.APP_ORIGIN).origin, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(originCheck(env));

  // Liveness: process is up. Readiness: database reachable. Neither exposes config or internals.
  app.get('/api/v1/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok' }, meta: null });
  });
  app.get('/api/v1/health/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ success: true, data: { status: 'ready' }, meta: null });
    } catch {
      res.status(503).json({
        success: false,
        error: { code: 'INTERNAL_ERROR', message: 'Service not ready', details: [] },
      });
    }
  });

  const authController = new AuthController(authService, sessions, env);
  app.use(
    '/api/v1/auth',
    createAuthRouter({
      controller: authController,
      requireAuth,
      requireCsrf,
      loginLimiters: createLoginLimiters(env),
      registerLimiter: createRegisterLimiter(env),
      passwordLimiter: createPasswordLimiter(env),
    }),
  );

  app.use(
    '/api/v1/accounts',
    createAccountsRouter({
      controller: new AccountsController(new AccountsService(prisma)),
      requireAuth,
      requireCsrf,
    }),
  );

  app.use(
    '/api/v1/categories',
    createCategoriesRouter({
      controller: new CategoriesController(new CategoriesService(prisma)),
      requireAuth,
      requireCsrf,
    }),
  );

  app.use(
    '/api/v1/transactions',
    createTransactionsRouter({
      controller: new TransactionsController(new TransactionsService(prisma)),
      requireAuth,
      requireCsrf,
    }),
  );

  app.use(
    '/api/v1/transfers',
    createTransfersRouter({
      controller: new TransfersController(new TransfersService(prisma)),
      requireAuth,
      requireCsrf,
    }),
  );

  app.use(
    '/api/v1/dashboard',
    createDashboardRouter({ controller: new DashboardController(new DashboardService(prisma)), requireAuth }),
  );

  const guards = { requireAuth, requireCsrf };
  app.use('/api/v1/budgets', createBudgetsRouter({ service: new BudgetsService(prisma), ...guards }));
  app.use('/api/v1/savings', createSavingsRouter({ service: new SavingsService(prisma), ...guards }));
  app.use('/api/v1/debts', createDebtsRouter({ service: new DebtsService(prisma), ...guards }));
  app.use('/api/v1/reports', createReportsRouter({ service: new ReportsService(prisma), requireAuth }));

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return { app, sessions };
}

export const createApp = (env: Env, prisma: PrismaClient): Express => createAppContext(env, prisma).app;
