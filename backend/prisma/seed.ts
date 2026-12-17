import { config as loadDotenv } from 'dotenv';
import { DEFAULT_CATEGORIES } from '../src/common/default-categories.js';
import { createPrismaClient } from '../src/common/prisma.js';

loadDotenv({ path: '../.env', quiet: true });

async function main(): Promise<void> {
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('DATABASE_URL is required');
  const prisma = createPrismaClient(url);
  try {
    let created = 0;
    for (const c of DEFAULT_CATEGORIES) {
      // Idempotent: the unique index on system categories is partial, so look up manually.
      const existing = await prisma.category.findFirst({
        where: { userId: null, isSystem: true, type: c.type, name: { equals: c.name, mode: 'insensitive' } },
        select: { id: true },
      });
      if (!existing) {
        await prisma.category.create({ data: { ...c, isSystem: true, userId: null } });
        created += 1;
      } else if (c.excludeFromReports !== undefined) {
        // Flag added after the row may have been seeded; keep it in step with the definition.
        await prisma.category.update({ where: { id: existing.id }, data: { excludeFromReports: c.excludeFromReports } });
      }
    }
    console.log(`Seed complete: ${created} created, ${DEFAULT_CATEGORIES.length - created} already present.`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
