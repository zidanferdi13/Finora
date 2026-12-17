import type { CategoryType } from '../generated/prisma/client.js';
import { SYSTEM_CATEGORIES } from './system-categories.js';

/** Pure data (no side effects on import) so tests can read it; `prisma/seed.ts` is the only thing that writes it. */
export interface SeedCategory {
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
