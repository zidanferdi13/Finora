import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const ok = (data: unknown, meta: unknown = null) => new Response(JSON.stringify({ success: true, data, meta }), { status: 200 });
const user = { id: 'u1', email: 'a@example.com', name: 'Ana', role: 'USER' };
const report = {
  currency: 'IDR', totalIncome: '3000.00', totalExpense: '1250.50', netCashflow: '1749.50',
  byCategory: [{ categoryId: 'c1', name: 'Gaji', type: 'INCOME', total: '3000.00' }, { categoryId: 'c2', name: 'Makan', type: 'EXPENSE', total: '1250.50' }],
  byAccount: [{ accountId: 'a1', name: 'Bank Utama', income: '3000.00', expense: '1250.50', transferIn: '0.00', transferOut: '0.00' }],
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'c' });
    if (url.startsWith('/api/v1/reports/period')) return ok(report);
    if (url.startsWith('/api/v1/dashboard/monthly-cashflow')) return ok({ currency: 'IDR', items: [{ month: '2026-12', income: '3000.00', expense: '1250.50', net: '1749.50' }] });
    return ok([]);
  }));
  window.history.pushState({}, '', '/reports');
});
afterEach(() => vi.unstubAllGlobals());

describe('ReportsPage', () => {
  it('shows category totals as signed cards, not tables', async () => {
    render(<App />);
    expect((await screen.findAllByText('+IDR 3.000')).length).toBeGreaterThanOrEqual(2); // summary + category (+ account)
    expect(screen.getAllByText('−IDR 1.250,5').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
  it('shows each account with its name', async () => {
    render(<App />);
    expect(await screen.findByText('Bank Utama')).toBeInTheDocument();
  });
  it('shows the 6-month cashflow trend', async () => {
    render(<App />);
    expect(await screen.findByText('Arus kas 6 bulan terakhir')).toBeInTheDocument();
  });
});
