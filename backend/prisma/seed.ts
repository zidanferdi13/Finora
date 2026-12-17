import { config as loadDotenv } from 'dotenv';
import { createPrismaClient } from '../src/common/prisma.js';
import { SYSTEM_CATEGORIES } from '../src/common/system-categories.js';
import type { CategoryType } from '../src/generated/prisma/client.js';

loadDotenv({ path: '../.env', quiet: true });

interface SeedCategory {
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  excludeFromReports?: boolean;
}

export const DEFAULT_CATEGORIES: SeedCategory[] = [
  { name: 'Gaji', type: 'INCOME', icon: 'payments', color: '#059669' },
  { name: 'Bonus', type: 'INCOME', icon: 'redeem', color: '#10B981' },
  { name: 'Usaha', type: 'INCOME', icon: 'storefront', color: '#0D9488' },
  { name: 'Investasi', type: 'INCOME', icon: 'trending_up', color: '#0891B2' },
  { name: 'Hadiah', type: 'INCOME', icon: 'card_giftcard', color: '#65A30D' },
  { name: 'Pemasukan Lain', type: 'INCOME', icon: 'add_circle', color: '#64748B' },
  { name: 'Makanan & Minuman', type: 'EXPENSE', icon: 'restaurant', color: '#EA580C' },
  { name: 'Belanja Kebutuhan', type: 'EXPENSE', icon: 'shopping_basket', color: '#D97706' },
  { name: 'Transportasi', type: 'EXPENSE', icon: 'directions_car', color: '#2563EB' },
  { name: 'Tagihan & Utilitas', type: 'EXPENSE', icon: 'receipt_long', color: '#7C3AED' },
  { name: 'Tempat Tinggal', type: 'EXPENSE', icon: 'home', color: '#0F766E' },
  { name: 'Kesehatan', type: 'EXPENSE', icon: 'favorite', color: '#DC2626' },
  { name: 'Pendidikan', type: 'EXPENSE', icon: 'school', color: '#4F46E5' },
  { name: 'Hiburan', type: 'EXPENSE', icon: 'movie', color: '#DB2777' },
  { name: 'Belanja Pribadi', type: 'EXPENSE', icon: 'shopping_bag', color: '#C026D3' },
  { name: 'Donasi', type: 'EXPENSE', icon: 'volunteer_activism', color: '#E11D48' },
  { name: 'Pengeluaran Lain', type: 'EXPENSE', icon: 'remove_circle', color: '#64748B' },
  ...Object.values(SYSTEM_CATEGORIES),
];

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
