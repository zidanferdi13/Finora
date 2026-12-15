import { createAppContext } from './app.js';
import { createLogger } from './common/logger.js';
import { createPrismaClient } from './common/prisma.js';
import { loadEnv } from './config/env.js';

const env = loadEnv();
if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const logger = createLogger(false);
const prisma = createPrismaClient(env.DATABASE_URL);
const { app, sessions } = createAppContext(env, prisma);

const purge = (): void => {
  sessions.purge().catch(() => logger.warn('Session purge failed'));
};
purge();
const purgeTimer = setInterval(purge, 6 * 3_600_000);
purgeTimer.unref();

const server = app.listen(env.PORT, () => {
  logger.info('Finora API listening', { port: env.PORT, env: env.NODE_ENV });
});

const shutdown = (): void => {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
