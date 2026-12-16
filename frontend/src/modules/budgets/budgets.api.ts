import { api, type Page } from '../../services/api';

export interface BudgetItem { id: string; categoryId: string; categoryName: string; limitAmount: string }
export interface Budget { id: string; name: string; currency: string; periodStart: string; periodEnd: string; totalLimit: string; items: BudgetItem[] }
export interface Measure { limit: string; actual: string; remaining: string; percent: string; status: 'OK' | 'WARNING' | 'OVER' }
export interface Progress {
  budgetId: string; currency: string; total: Measure;
  items: (Measure & { itemId: string; categoryId: string; categoryName: string })[];
}
export interface BudgetInput { name: string; periodStart: string; periodEnd: string; totalLimit: string }

export async function listBudgets(page: number): Promise<Page<Budget>> {
  const { data, meta } = await api<Budget[]>('GET', `/budgets?page=${page}&limit=20`);
  return { items: data, meta: meta as Page<Budget>['meta'] };
}
export const getProgress = (id: string) => api<Progress>('GET', `/budgets/${id}/progress`).then((r) => r.data);
export const createBudget = (i: BudgetInput) => api<Budget>('POST', '/budgets', i);
export const updateBudget = (id: string, i: Partial<BudgetInput>) => api<Budget>('PATCH', `/budgets/${id}`, i);
export const deleteBudget = (id: string) => api<void>('DELETE', `/budgets/${id}`);
export const addBudgetItem = (id: string, categoryId: string, limitAmount: string) =>
  api<Budget>('POST', `/budgets/${id}/items`, { categoryId, limitAmount });
export const deleteBudgetItem = (id: string, itemId: string) => api<void>('DELETE', `/budgets/${id}/items/${itemId}`);

export const STATUS_COLOR = { OK: 'success.main', WARNING: 'warning.main', OVER: 'error.main' } as const;
export const STATUS_LABEL = { OK: 'Aman', WARNING: 'Mendekati batas', OVER: 'Melebihi batas' } as const;
