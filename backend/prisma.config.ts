import { config as loadDotenv } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Local dev: load the repo-root .env. In Docker, variables come from the container environment.
loadDotenv({ path: '../.env', quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  datasource: { url: process.env['DATABASE_URL'] ?? '' },
});
