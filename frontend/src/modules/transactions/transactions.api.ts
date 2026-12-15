import { api, type Page } from '../../services/api';
import type { CategoryType } from '../categories/categories.api';

export interface Transaction {
  id: string;
  accountId: string;
  categoryId: string;
  type: CategoryType;
  amount: string; // decimal string
  transactionDate: string; // ISO instant
  description: string | null;
  notes: string | null;
}

export interface TransactionInput {
  accountId: string;
  categoryId: string;
  type: CategoryType;
  amount: string;
  transactionDate: string;
  description: string | null;
  notes: string | null;
}

export interface TransactionFilters {
  type?: CategoryType | '';
  accountId?: string;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
  q?: string;
  page: number;
}

export async function listTransactions(f: TransactionFilters, limit = 20): Promise<Page<Transaction>> {
  const qs = new URLSearchParams({ page: String(f.page), limit: String(limit) });
  for (const k of ['type', 'accountId', 'categoryId', 'startDate', 'endDate', 'q'] as const) {
    const v = f[k];
    if (v) qs.set(k, v);
  }
  const { data, meta } = await api<Transaction[]>('GET', `/transactions?${qs}`);
  return { items: data, meta: meta as Page<Transaction>['meta'] };
}
export const createTransaction = (input: TransactionInput) => api<Transaction>('POST', '/transactions', input);
export const updateTransaction = (id: string, input: Partial<TransactionInput>) =>
  api<Transaction>('PATCH', `/transactions/${id}`, input);
export const deleteTransaction = (id: string) => api<void>('DELETE', `/transactions/${id}`);

/** `<input type="datetime-local">` value (local time) -> ISO instant. */
export const localInputToIso = (v: string): string => new Date(v).toISOString();
/** ISO instant -> `datetime-local` value in the browser's timezone. */
export function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const startOfDayIso = (d: string): string => new Date(`${d}T00:00:00`).toISOString();
export const endOfDayIso = (d: string): string => new Date(`${d}T23:59:59.999`).toISOString();
