import { api } from '../../services/api';

export type Period = 'this_month' | 'last_month' | 'last_30_days' | 'this_year' | 'all';
export const PERIOD_LABEL: Record<Period, string> = {
  this_month: 'Bulan ini', last_month: 'Bulan lalu', last_30_days: '30 hari terakhir', this_year: 'Tahun ini', all: 'Semua',
};

export interface Summary { totalBalance: string; totalIncome: string; totalExpense: string; netCashflow: string; currency: string }
export interface BreakdownItem { categoryId: string; name: string; total: string; percent: string }
export interface Breakdown { currency: string; totalExpense: string; items: BreakdownItem[] }
export interface CashflowItem { month: string; income: string; expense: string; net: string }
export interface Cashflow { currency: string; items: CashflowItem[] }
export interface RecentItem {
  kind: 'INCOME' | 'EXPENSE' | 'TRANSFER'; id: string; amount: string; date: string; description: string | null;
  accountId: string; destinationAccountId: string | null;
}

export const getSummary = (p: Period) => api<Summary>('GET', `/dashboard/summary?period=${p}`).then((r) => r.data);
export const getBreakdown = (p: Period) => api<Breakdown>('GET', `/dashboard/expense-breakdown?period=${p}`).then((r) => r.data);
export const getCashflow = () => api<Cashflow>('GET', '/dashboard/monthly-cashflow?months=6').then((r) => r.data);
export const getRecent = () => api<RecentItem[]>('GET', '/dashboard/recent-transactions?limit=8').then((r) => r.data);
export const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
