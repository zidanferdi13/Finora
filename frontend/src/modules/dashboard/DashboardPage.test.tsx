import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const ok = (data: unknown, meta: unknown = null) => new Response(JSON.stringify({ success: true, data, meta }), { status: 200 });
const user = { id: 'u1', email: 'a@example.com', name: 'Ana', role: 'USER' };
const account = { id: 'a1', name: 'Bank Utama', type: 'BANK', institution: null, accountNumber: null, currency: 'IDR', openingBalance: '0.00', currentBalance: '0.00', color: null, icon: null, isActive: true };
const summary = { currency: 'IDR', totalBalance: '9500000.00', totalIncome: '3000000.00', totalExpense: '1250000.50', netCashflow: '1749999.50' };
const recent = Array.from({ length: 8 }, (_, i) => ({ kind: 'EXPENSE', id: `r${i}`, amount: '1000.00', date: '2026-12-15T03:30:00.000Z', description: `Belanja ${i}`, accountId: 'a1', destinationAccountId: null }));

let fetchMock: ReturnType<typeof vi.fn>;
const setup = (over: Record<string, () => Response> = {}) => {
  fetchMock = vi.fn(async (url: string) => {
    for (const [k, v] of Object.entries(over)) if (url.includes(k)) return v();
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'c' });
    if (url.includes('/dashboard/summary')) return ok(summary);
    if (url.includes('/dashboard/expense-breakdown')) return ok({ currency: 'IDR', totalExpense: '1250000.50', items: [{ categoryId: 'c1', name: 'Makan', total: '1250000.50', percent: '100' }] });
    if (url.includes('/dashboard/monthly-cashflow')) return ok({ currency: 'IDR', items: [] });
    if (url.includes('/dashboard/recent-transactions')) return ok(recent);
    if (url.startsWith('/api/v1/accounts')) return ok([account], { page: 1, limit: 100, total: 1, totalPages: 1 });
    return ok([]);
  });
  vi.stubGlobal('fetch', fetchMock);
  window.history.pushState({}, '', '/dashboard');
  render(<App />);
};
afterEach(() => vi.unstubAllGlobals());
beforeEach(() => undefined);

describe('DashboardPage', () => {
  it('shows the balance card first', async () => {
    setup();
    expect(await screen.findByText('Total saldo')).toBeInTheDocument();
    expect(screen.getByText('IDR 9.500.000')).toBeInTheDocument();
  });
  it('shows income and expense with explicit signs', async () => {
    setup();
    expect(await screen.findByText('+IDR 3.000.000')).toBeInTheDocument();
    expect(screen.getByText('−IDR 1.250.000,5')).toBeInTheDocument();
  });
  it('lists at most 5 recent transactions', async () => {
    setup();
    await screen.findByText('Belanja 0');
    expect(screen.getAllByText(/^Belanja \d$/)).toHaveLength(5);
  });
  it('shows the empty text when there is no recent activity', async () => {
    setup({ 'recent-transactions': () => ok([]) });
    expect(await screen.findByText('Belum ada aktivitas.')).toBeInTheDocument();
  });
  it('shows an error alert when the summary fails', async () => {
    setup({ '/dashboard/summary': () => new Response(JSON.stringify({ success: false, error: { code: 'X', message: 'Server rusak', details: [] } }), { status: 500 }) });
    expect(await screen.findByText('Server rusak')).toBeInTheDocument();
  });
  it('requests the chosen period', async () => {
    setup();
    await screen.findByText('Total saldo');
    await userEvent.click(screen.getByRole('combobox', { name: 'Periode' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Tahun ini' }));
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('summary?period=this_year'))).toBe(true);
  });
});
