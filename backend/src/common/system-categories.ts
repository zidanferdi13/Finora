/**
 * System categories that app features book against (balance reconciliation, debt payments).
 * Seeded by `prisma/seed.ts`; looked up by exact name + type, so the names are a stable contract. Never rename.
 */
export const SYSTEM_CATEGORIES = {
  reconcileIn: { name: 'Koreksi Saldo (Masuk)', type: 'INCOME', icon: 'sync_alt', color: '#64748B' },
  reconcileOut: { name: 'Koreksi Saldo (Keluar)', type: 'EXPENSE', icon: 'sync_alt', color: '#64748B' },
  debtPayment: { name: 'Pembayaran Utang', type: 'EXPENSE', icon: 'account_balance', color: '#7C3AED' },
} as const;
