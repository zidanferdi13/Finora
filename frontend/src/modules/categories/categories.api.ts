import { api, type Page } from '../../services/api';

export type CategoryType = 'INCOME' | 'EXPENSE';

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
  isSystem: boolean;
  isActive: boolean;
  excludeFromReports: boolean; // bookkeeping category (e.g. balance correction): moves balance, not income/expense
}

export const CATEGORY_TYPE_LABEL: Record<CategoryType, string> = { INCOME: 'Pemasukan', EXPENSE: 'Pengeluaran' };

export async function listCategories(params: { type?: CategoryType; isActive?: boolean } = {}): Promise<Page<Category>> {
  const qs = new URLSearchParams({ limit: '100' });
  if (params.type) qs.set('type', params.type);
  if (params.isActive !== undefined) qs.set('isActive', String(params.isActive));
  const { data, meta } = await api<Category[]>('GET', `/categories?${qs}`);
  return { items: data, meta: meta as Page<Category>['meta'] };
}
export const createCategory = (input: { name: string; type: CategoryType; color: string | null }) =>
  api<Category>('POST', '/categories', input);
export const updateCategory = (id: string, input: { name?: string; color?: string | null }) =>
  api<Category>('PATCH', `/categories/${id}`, input);
export const deleteCategory = (id: string) => api<void>('DELETE', `/categories/${id}`);
