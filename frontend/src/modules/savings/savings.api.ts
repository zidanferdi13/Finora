import { api, type Page } from '../../services/api';

export interface Goal {
  id: string; name: string; targetAmount: string; targetDate: string | null; description: string | null;
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED'; savedAmount: string; remainingAmount: string; percent: string;
}
export interface GoalInput { name: string; targetAmount: string; targetDate: string | null }

export async function listGoals(page: number): Promise<Page<Goal>> {
  const { data, meta } = await api<Goal[]>('GET', `/savings/goals?page=${page}&limit=20`);
  return { items: data, meta: meta as Page<Goal>['meta'] };
}
export const createGoal = (i: GoalInput) => api<Goal>('POST', '/savings/goals', i);
export const updateGoal = (id: string, i: Partial<GoalInput> & { status?: Goal['status'] }) => api<Goal>('PATCH', `/savings/goals/${id}`, i);
export const deleteGoal = (id: string) => api<void>('DELETE', `/savings/goals/${id}`);
/** `accountId` only marks where the earmarked money sits; it never changes an account balance. */
export const addContribution = (id: string, amount: string, contributionDate: string, accountId: string | null = null) =>
  api('POST', `/savings/goals/${id}/contributions`, { amount, contributionDate, ...(accountId ? { accountId } : {}) });

export const STATUS_LABEL = { ACTIVE: 'Aktif', COMPLETED: 'Tercapai', CANCELLED: 'Dibatalkan' } as const;
