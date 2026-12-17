import { api, type Page } from '../../services/api';

export type AccountType = 'CASH' | 'BANK' | 'EWALLET' | 'OTHER';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  institution: string | null;
  accountNumber: string | null;
  currency: string;
  openingBalance: string; // decimal string; never converted to a float
  currentBalance: string; // opening + income - expense, computed by the server
  allocatedToSavings: string; // earmarked for ACTIVE savings goals; does not change currentBalance
  availableBalance: string; // currentBalance - allocatedToSavings
  color: string | null;
  icon: string | null;
  isActive: boolean;
}

export interface AccountInput {
  name: string;
  type: AccountType;
  institution: string | null;
  accountNumber: string | null;
  openingBalance: string;
  color: string | null;
}

export const TYPE_LABEL: Record<AccountType, string> = {
  CASH: 'Tunai', BANK: 'Bank', EWALLET: 'E-wallet', OTHER: 'Lainnya',
};

export async function listAccounts(page: number, limit = 20): Promise<Page<Account>> {
  const { data, meta } = await api<Account[]>('GET', `/accounts?page=${page}&limit=${limit}`);
  return { items: data, meta: meta as Page<Account>['meta'] };
}
export const createAccount = (input: AccountInput) => api<Account>('POST', '/accounts', input);
export const updateAccount = (id: string, input: Partial<AccountInput> & { isActive?: boolean }) =>
  api<Account>('PATCH', `/accounts/${id}`, input);
export interface ReconcileResult { adjustment: { id: string; type: 'INCOME' | 'EXPENSE'; amount: string } | null; currentBalance: string }
export const reconcileAccount = async (id: string, actualBalance: string): Promise<ReconcileResult> =>
  (await api<ReconcileResult>('POST', `/accounts/${id}/reconcile`, { actualBalance })).data;
export const deleteAccount = (id: string) => api<void>('DELETE', `/accounts/${id}`);
