import { api, type Page } from '../../services/api';

export type DebtType = 'PERSONAL' | 'INSTALLMENT' | 'CREDIT' | 'OTHER';
export interface Debt {
  id: string; name: string; type: DebtType; principalAmount: string; startDate: string; dueDate: string | null;
  status: 'ACTIVE' | 'PAID' | 'CANCELLED'; paidAmount: string; remainingAmount: string;
}
export interface DebtInput { name: string; type: DebtType; principalAmount: string; startDate: string; dueDate: string | null }
export const TYPE_LABEL: Record<DebtType, string> = { PERSONAL: 'Pribadi', INSTALLMENT: 'Cicilan', CREDIT: 'Kredit', OTHER: 'Lainnya' };

export async function listDebts(page: number): Promise<Page<Debt>> {
  const { data, meta } = await api<Debt[]>('GET', `/debts?page=${page}&limit=20`);
  return { items: data, meta: meta as Page<Debt>['meta'] };
}
export const createDebt = (i: DebtInput) => api<Debt>('POST', '/debts', i);
export const deleteDebt = (id: string) => api<void>('DELETE', `/debts/${id}`);
/** Either link an expense that already exists, or have the server book the expense from `accountId` together with the payment. */
export type PaymentLink = { transactionId: string | null } | { createExpense: { accountId: string } };
export const addPayment = (id: string, amount: string, paymentDate: string, link: PaymentLink) =>
  api('POST', `/debts/${id}/payments`, { amount, paymentDate, ...link });
