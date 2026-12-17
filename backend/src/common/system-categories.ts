/**
 * System categories that app features book against (balance reconciliation, debt payments).
 * Seeded by `prisma/seed.ts` (list in default-categories.ts); looked up by exact name + type, so the names are a stable contract. Never rename.
 * `excludeFromReports`: keep out of income/expense analytics (dashboard, reports, budgets) while still moving the balance.
 */
export const SYSTEM_CATEGORIES = {
  reconcileIn: { name: 'Koreksi Saldo (Masuk)', type: 'INCOME', icon: 'sync_alt', color: '#64748B', excludeFromReports: true },
  reconcileOut: { name: 'Koreksi Saldo (Keluar)', type: 'EXPENSE', icon: 'sync_alt', color: '#64748B', excludeFromReports: true },
  debtPayment: { name: 'Pembayaran Utang', type: 'EXPENSE', icon: 'account_balance', color: '#7C3AED', excludeFromReports: false },
} as const;
