import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const ok = (data: unknown, meta: unknown = null, status = 200) =>
  new Response(JSON.stringify({ success: true, data, meta }), { status });
const meta = (total: number) => ({ page: 1, limit: 20, total, totalPages: total ? 1 : 0 });
const user = { id: 'u1', email: 'a@example.com', name: 'Ana', role: 'USER' };
const acc = (id: string, name: string) => ({ id, name, type: 'BANK', institution: null, accountNumber: null, currency: 'IDR', openingBalance: '0.00', currentBalance: '0.00', color: null, icon: null, isActive: true });
const transfer = { id: 'f1', sourceAccountId: 'a1', destinationAccountId: 'a2', amount: '500000.00', transferDate: '2026-12-15T03:30:00.000Z', description: 'Pindah saldo' };

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'csrf-1' });
    if (url.startsWith('/api/v1/accounts')) return ok([acc('a1', 'Bank'), acc('a2', 'Dompet')], meta(2));
    if (url.startsWith('/api/v1/transfers') && method === 'GET') return ok([transfer], meta(1));
    if (url.startsWith('/api/v1/dashboard/summary')) return ok({ totalBalance: '1200.00', totalIncome: '100.25', totalExpense: '40.50', netCashflow: '59.75', currency: 'IDR' });
    if (url.startsWith('/api/v1/dashboard/expense-breakdown')) return ok({ currency: 'IDR', totalExpense: '40.50', items: [] });
    if (url.startsWith('/api/v1/dashboard/monthly-cashflow')) return ok({ currency: 'IDR', items: [] });
    if (url.startsWith('/api/v1/dashboard/recent-transactions')) return ok([{ kind: 'TRANSFER', id: 'f1', amount: '500000.00', date: '2026-12-15T03:30:00.000Z', description: 'Pindah saldo', accountId: 'a1', destinationAccountId: 'a2' }]);
    if (method === 'POST') return ok(transfer, null, 201);
    return new Response(null, { status: 204 });
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('TransfersPage', () => {
  it('lists transfers and blocks same-account submit', async () => {
    window.history.pushState({}, '', '/transfers');
    render(<App />);
    expect(await screen.findByText('Pindah saldo')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /tambah transfer/i }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByLabelText(/ke akun/i));
    await userEvent.click(await screen.findByRole('option', { name: 'Bank' })); // same as default source
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '100');
    expect(within(dialog).getByText(/harus berbeda/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /simpan/i })).toBeDisabled();
  });
});

describe('DashboardPage', () => {
  it('shows exact summary figures and recent transfer', async () => {
    window.history.pushState({}, '', '/dashboard');
    render(<App />);
    expect(await screen.findByText('IDR 1.200')).toBeInTheDocument();
    expect(screen.getByText('+IDR 100,25')).toBeInTheDocument();
    expect(await screen.findByText('Bank → Dompet', { exact: false })).toBeInTheDocument();
  });
});
