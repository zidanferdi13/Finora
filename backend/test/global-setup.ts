import { execSync } from 'node:child_process';
import { config as loadDotenv } from 'dotenv';

/** Applies migrations to the dedicated test database (never the dev database). */
export default function setup(): void {
  loadDotenv({ path: '../.env', quiet: true });
  const url = process.env['TEST_DATABASE_URL'];
  if (!url) throw new Error('TEST_DATABASE_URL is required for integration tests');
  if (url === process.env['DATABASE_URL']) throw new Error('TEST_DATABASE_URL must differ from DATABASE_URL');
  // Shell form on purpose: execFileSync cannot spawn `npx` on Windows (it is npx.cmd).
  execSync('npx prisma migrate deploy', {
    stdio: 'pipe',
    env: { ...process.env, DATABASE_URL: url },
  });
}
