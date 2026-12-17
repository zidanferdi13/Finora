import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const ok = (data: unknown, meta: unknown = null, status = 200) =>
  new Response(JSON.stringify({ success: true, data, meta }), { status });
const meta = (total: number) => ({ page: 1, limit: 20, total, totalPages: total ? 1 : 0 });
const user = { id: 'u1', email: 'a@example.com', name: 'Ana', role: 'USER' };
const budget = { id: 'b1', name: 'Desember', currency: 'IDR', periodStart: '2026-12-01', periodEnd: '2026-12-31', totalLimit: '1000.00', items: [] };
const m = (limit: string, actual: string, remaining: string, percent: string, status: string) => ({ limit, actual, remaining, percent, status });
const progress = { budgetId: 'b1', currency: 'IDR', total: m('1000.00', '1200.50', '-200.50', '120.1', 'OVER'), items: [] };
const debt = { id: 'd1', name: 'Motor', type: 'INSTALLMENT', principalAmount: '1000.00', startDate: '2026-01-01', dueDate: null, status: 'ACTIVE', paidAmount: '400.50', remainingAmount: '599.50' };
const account = { id: 'a1', name: 'Bank Utama', type: 'BANK', institution: null, accountNumber: null, currency: 'IDR', openingBalance: '0.00', currentBalance: '0.00', allocatedToSavings: '0.00', availableBalance: '0.00', color: null, icon: null, isActive: true };
const expense = { id: 't1', accountId: 'a1', categoryId: 'c1', type: 'EXPENSE', amount: '600.00', transactionDate: '2026-12-15T03:30:00.000Z', description: 'Cicilan Des', notes: null };

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'csrf-1' });
    if (url.startsWith('/api/v1/budgets/b1/progress')) return ok(progress);
    if (url.startsWith('/api/v1/budgets')) return ok([budget], meta(1));
    if (url.startsWith('/api/v1/categories')) return ok([], meta(0));
    if (url.startsWith('/api/v1/accounts')) return ok([account], meta(1));
    if (url.startsWith('/api/v1/debts') && method === 'GET') return ok([debt], meta(1));
    if (url.startsWith('/api/v1/transactions')) return ok([expense], meta(1));
    if (method === 'POST') return ok({}, null, 201);
    return new Response(null, { status: 204 });
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('planning pages', () => {
  it('budget shows exact actual/limit and over-limit status', async () => {
    window.history.pushState({}, '', '/budgets');
    render(<App />);
    expect(await screen.findByText('Desember')).toBeInTheDocument();
    expect(await screen.findByText(/IDR 1\.200,5 \/ IDR 1\.000 \(120\.1%\)/)).toBeInTheDocument();
    expect(screen.getByText('Melebihi batas')).toBeInTheDocument();
  });

  it('debt payment links an expense transaction and sends decimal strings with CSRF', async () => {
    window.history.pushState({}, '', '/debts');
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /catat pembayaran motor/i }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '100.50');
    expect(within(dialog).getByText('Saldo akun akan berkurang sebesar jumlah bayar.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByLabelText('Catat sebagai pengeluaran dari akun')); // off: link an existing expense instead
    expect(within(dialog).getByText('Hanya mencatat progres utang. Saldo akun tidak berubah.')).toBeInTheDocument();
    expect(within(dialog).getByText(/tautkan agar tidak dihitung dua kali/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByLabelText(/tautkan transaksi/i));
    await userEvent.click(await screen.findByRole('option', { name: /cicilan des/i }));
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    const call = fetchMock.mock.calls.find(([u, i]) => u === '/api/v1/debts/d1/payments' && i?.method === 'POST');
    expect(call).toBeTruthy();
    expect(call?.[1].headers['X-CSRF-Token']).toBe('csrf-1');
    const body = JSON.parse(call?.[1].body);
    expect(body).toMatchObject({ amount: '100.50', transactionId: 't1' });
    expect(body.createExpense).toBeUndefined();
  });

  it('debt payment books the expense from the chosen account by default', async () => {
    window.history.pushState({}, '', '/debts');
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /catat pembayaran motor/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/tautkan transaksi/i)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText('Catat sebagai pengeluaran dari akun')).toHaveAccessibleDescription('Saldo akun akan berkurang sebesar jumlah bayar.');
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '100.50');
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    const call = fetchMock.mock.calls.find(([u, i]) => u === '/api/v1/debts/d1/payments' && i?.method === 'POST');
    const body = JSON.parse(call?.[1].body);
    expect(body).toMatchObject({ amount: '100.50', createExpense: { accountId: 'a1' } });
    expect(body.transactionId).toBeUndefined();
  });

  it('debt payment cannot be saved with the expense toggle on and no active account', async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'csrf-1' });
      if (url.startsWith('/api/v1/debts') && (init?.method ?? 'GET') === 'GET') return ok([debt], meta(1));
      return ok([], meta(0));
    });
    window.history.pushState({}, '', '/debts');
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /catat pembayaran motor/i }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '100.50');
    expect(await within(dialog).findByText('Belum ada akun aktif')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /simpan/i })).toBeDisabled();
  });

  it('wraps a very long budget name instead of overflowing', async () => {
    const longName = 'Anggaran '.concat('Z'.repeat(80));
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'csrf-1' });
      if (url.startsWith('/api/v1/budgets/b1/progress')) return ok(progress);
      if (url.startsWith('/api/v1/budgets')) return ok([{ ...budget, name: longName }], meta(1));
      return ok([], meta(0));
    });
    window.history.pushState({}, '', '/budgets');
    render(<App />);
    expect(await screen.findByText(longName)).toHaveStyle({ overflowWrap: 'anywhere' });
  });

  it('savings goal with a long name wraps', async () => {
    const longName = 'Target '.concat('Q'.repeat(80));
    const goal = { id: 'g1', name: longName, targetAmount: '1000.00', targetDate: null, status: 'ACTIVE', savedAmount: '100.00', remainingAmount: '900.00', percent: '10.0' };
    fetchMock.mockImplementation(async (url: string) => {
      if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'csrf-1' });
      if (url.startsWith('/api/v1/savings')) return ok([goal], meta(1));
      return ok([], meta(0));
    });
    window.history.pushState({}, '', '/savings');
    render(<App />);
    expect(await screen.findByText(longName, { exact: false })).toHaveStyle({ overflowWrap: 'anywhere' });
  });
});
