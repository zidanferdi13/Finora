import { api, type Page } from '../../services/api';

export interface Transfer {
  id: string;
  sourceAccountId: string;
  destinationAccountId: string;
  amount: string; // decimal string
  transferDate: string; // ISO instant
  description: string | null;
}
export interface TransferInput {
  sourceAccountId: string;
  destinationAccountId: string;
  amount: string;
  transferDate: string;
  description: string | null;
}

export async function listTransfers(page: number, limit = 20): Promise<Page<Transfer>> {
  const { data, meta } = await api<Transfer[]>('GET', `/transfers?page=${page}&limit=${limit}`);
  return { items: data, meta: meta as Page<Transfer>['meta'] };
}
export const createTransfer = (input: TransferInput) => api<Transfer>('POST', '/transfers', input);
export const updateTransfer = (id: string, input: Partial<TransferInput>) => api<Transfer>('PATCH', `/transfers/${id}`, input);
export const deleteTransfer = (id: string) => api<void>('DELETE', `/transfers/${id}`);
