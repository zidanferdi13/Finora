import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const ok = (data: unknown, meta: unknown = null) => new Response(JSON.stringify({ success: true, data, meta }), { status: 200 });
const user = { id: 'u1', email: 'ana@example.com', name: 'Ana', role: 'USER' };
const acc = (over: object) => ({
  id: 'a', name: 'Bank', type: 'BANK', institution: null, accountNumber: null, currency: 'IDR', openingBalance: '0.00',
  currentBalance: '0.00', allocatedToSavings: '0.00', availableBalance: '0.00', color: null, icon: null, isActive: true, ...over,
});
let accounts: unknown[];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'c' });
    if (url.endsWith('/reconcile')) {
      const actual = JSON.parse(init!.body as string).actualBalance as string;
      return ok({ adjustment: actual === '1000000.00' ? null : { id: 't', type: 'EXPENSE', amount: '1' }, currentBalance: actual });
    }
    if (url.startsWith('/api/v1/accounts')) return ok(accounts, { page: 1, limit: 20, total: accounts.length, totalPages: 1 });
    return ok([]);
  });
  vi.stubGlobal('fetch', fetchMock);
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

describe('AccountsPage reconcile', () => {
  const open = async () => {
    accounts = [acc({ id: 'a1', name: 'Bank Utama', currentBalance: '1000000.00', availableBalance: '1000000.00' })];
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sesuaikan saldo Bank Utama' }));
    return screen.findByRole('dialog');
  };
  const post = () => fetchMock.mock.calls.find(([u, i]) => String(u).endsWith('/accounts/a1/reconcile') && i?.method === 'POST');

  it('previews an exact expense correction and sends the real balance as a decimal string', async () => {
    const dialog = await open();
    expect(within(dialog).getByRole('button', { name: /simpan/i })).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/saldo sebenarnya/i), '999000.25');
    expect(within(dialog).getByText('Akan dicatat pengeluaran koreksi IDR 999,75.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    expect(JSON.parse(post()![1].body)).toEqual({ actualBalance: '999000.25' });
    expect(post()![1].headers['X-CSRF-Token']).toBe('c');
    expect(await screen.findByText('Saldo disesuaikan')).toBeInTheDocument();
  });

  it('previews an income correction, accepts a negative real balance, and says when nothing differs', async () => {
    const dialog = await open();
    const field = within(dialog).getByLabelText(/saldo sebenarnya/i);
    await userEvent.type(field, '1250000.50');
    expect(within(dialog).getByText('Akan dicatat pemasukan koreksi IDR 250.000,5.')).toBeInTheDocument();
    await userEvent.clear(field);
    await userEvent.type(field, '-50');
    expect(within(dialog).getByText('Akan dicatat pengeluaran koreksi IDR 1.000.050.')).toBeInTheDocument();
    await userEvent.clear(field);
    await userEvent.type(field, '1000000.00');
    expect(within(dialog).getByText('Saldo sudah sesuai. Tidak ada yang dicatat.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    expect(await screen.findByText('Saldo sudah sesuai')).toBeInTheDocument();
  });

  it('rejects malformed balances client-side', async () => {
    const dialog = await open();
    await userEvent.type(within(dialog).getByLabelText(/saldo sebenarnya/i), '1.234');
    expect(within(dialog).getByRole('button', { name: /simpan/i })).toBeDisabled();
    expect(post()).toBeUndefined();
  });

  it('offers no reconcile button for an inactive account', async () => {
    accounts = [acc({ id: 'a9', name: 'Lama', isActive: false })];
    render(<App />);
    await screen.findByText('Lama');
    expect(screen.queryByRole('button', { name: 'Sesuaikan saldo Lama' })).not.toBeInTheDocument();
  });
});
