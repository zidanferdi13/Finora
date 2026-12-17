import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const ok = (data: unknown, meta: unknown = null) => new Response(JSON.stringify({ success: true, data, meta }), { status: 200 });
const user = { id: 'u1', email: 'ana@example.com', name: 'Ana', role: 'USER' };
const acc = (over: object) => ({
  id: 'a', name: 'Bank', type: 'BANK', institution: null, accountNumber: null, currency: 'IDR', openingBalance: '0.00',
  currentBalance: '0.00', allocatedToSavings: '0.00', availableBalance: '0.00', color: null, icon: null, isActive: true, ...over,
});
let accounts: unknown[];

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'c' });
    if (url.startsWith('/api/v1/accounts')) return ok(accounts, { page: 1, limit: 20, total: accounts.length, totalPages: 1 });
    return ok([]);
  }));
  window.history.pushState({}, '', '/accounts');
});
afterEach(() => vi.unstubAllGlobals());

describe('AccountsPage savings allocation', () => {
  it('shows allocated and free balance only when something is allocated', async () => {
    accounts = [
      acc({ id: 'a1', name: 'Bank Utama', currentBalance: '5000000.00', allocatedToSavings: '1500000.75', availableBalance: '3499999.25' }),
      acc({ id: 'a2', name: 'Tunai', currentBalance: '100.00', availableBalance: '100.00' }),
    ];
    render(<App />);
    expect(await screen.findByText('Dialokasikan IDR 1.500.000,75 · Bebas IDR 3.499.999,25')).toBeInTheDocument();
    expect(screen.getAllByText(/Dialokasikan/)).toHaveLength(1);
  });

  it('marks a negative free balance with a minus sign', async () => {
    accounts = [acc({ name: 'Kecil', currentBalance: '100.00', allocatedToSavings: '250.00', availableBalance: '-150.00' })];
    render(<App />);
    expect(await screen.findByText('Dialokasikan IDR 250 · Bebas −IDR 150')).toBeInTheDocument();
  });
});
