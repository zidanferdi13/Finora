import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const ok = (data: unknown, meta: unknown = null, status = 200) =>
  new Response(JSON.stringify({ success: true, data, meta }), { status });
const meta = (total: number) => ({ page: 1, limit: 20, total, totalPages: total ? 1 : 0 });

const user = { id: 'u1', email: 'a@example.com', name: 'Ana', role: 'USER' };
const account = { id: 'a1', name: 'Bank Utama', type: 'BANK', institution: null, accountNumber: null, currency: 'IDR', openingBalance: '0.00', currentBalance: '0.00', color: null, icon: null, isActive: true };
const cats = [
  { id: 'c1', name: 'Makan', type: 'EXPENSE', icon: null, color: null, isSystem: true, isActive: true },
  { id: 'c2', name: 'Gaji', type: 'INCOME', icon: null, color: null, isSystem: true, isActive: true },
];
const tx = { id: 't1', accountId: 'a1', categoryId: 'c1', type: 'EXPENSE', amount: '125000.50', transactionDate: '2026-12-15T03:30:00.000Z', description: 'Belanja', notes: null };

let fetchMock: ReturnType<typeof vi.fn>;
const urls = () => fetchMock.mock.calls.map(([u, init]) => `${init?.method ?? 'GET'} ${u}`);

beforeEach(() => {
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'csrf-1' });
    if (url.startsWith('/api/v1/accounts')) return ok([account], meta(1));
    if (url.startsWith('/api/v1/categories')) return ok(cats, meta(2));
    if (url.startsWith('/api/v1/transactions') && method === 'GET') return ok([tx], meta(1));
    if (method === 'POST' || method === 'PATCH') return ok(tx, null, method === 'POST' ? 201 : 200);
    return new Response(null, { status: 204 });
  });
  vi.stubGlobal('fetch', fetchMock);
  window.history.pushState({}, '', '/transactions');
});
afterEach(() => vi.unstubAllGlobals());

describe('TransactionsPage', () => {
  it('lists transactions with exact amounts and signs', async () => {
    render(<App />);
    expect(await screen.findByText('Belanja')).toBeInTheDocument();
    expect(screen.getByText('−IDR 125.000,5')).toBeInTheDocument();
    expect(await screen.findByText('Makan')).toBeInTheDocument();
  });

  it('applies filters via the API query string and resets to page 1', async () => {
    render(<App />);
    await screen.findByText('Belanja');
    await userEvent.type(screen.getByLabelText('Cari'), 'kopi');
    await waitFor(() => expect(urls().some((u) => u.includes('/transactions?') && u.includes('q=kopi'))).toBe(true));
    expect(urls().filter((u) => u.includes('/transactions?')).every((u) => u.includes('page=1'))).toBe(true);
  });

  it('creates a transaction: category list follows type, CSRF header and decimal-string amount are sent', async () => {
    render(<App />);
    await screen.findByText('Belanja');
    await userEvent.click(screen.getByRole('button', { name: /tambah transaksi/i }));
    const dialog = await screen.findByRole('dialog');

    const save = within(dialog).getByRole('button', { name: /simpan/i });
    expect(save).toBeDisabled();

    expect(within(dialog).getByRole('button', { name: 'Makan' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Gaji' })).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Makan' }));

    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '1.234');
    expect(save).toBeDisabled();
    await userEvent.clear(within(dialog).getByLabelText(/jumlah/i));
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '125000.50');
    expect(save).toBeEnabled();
    await userEvent.click(save);

    await waitFor(() => expect(urls()).toContain('POST /api/v1/transactions'));
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(call[1].headers['X-CSRF-Token']).toBe('csrf-1');
    const sent = JSON.parse(call[1].body);
    expect(sent).toMatchObject({ accountId: 'a1', categoryId: 'c1', type: 'EXPENSE', amount: '125000.50' });
    expect(sent.transactionDate).toMatch(/Z$/);
  });

  it('deletes after confirmation', async () => {
    render(<App />);
    await screen.findByText('Belanja');
    await userEvent.click(screen.getByRole('button', { name: /hapus transaksi belanja/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^hapus$/i }));
    await waitFor(() => expect(urls()).toContain('DELETE /api/v1/transactions/t1'));
  });
});

describe('CategoriesPage', () => {
  it('shows system categories as read-only and lets users delete personal ones', async () => {
    window.history.pushState({}, '', '/categories');
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'csrf-1' });
      if (url.startsWith('/api/v1/categories') && (init?.method ?? 'GET') === 'GET') {
        return ok([cats[0], { ...cats[0], id: 'c9', name: 'Kopi', isSystem: false }], meta(2));
      }
      return new Response(null, { status: 204 });
    });
    render(<App />);
    expect(await screen.findByText('Kopi')).toBeInTheDocument();
    expect(screen.getByText('Bawaan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hapus Makan' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hapus Kopi' }));
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Hapus kategori?' })).getByRole('button', { name: 'Hapus' }));
    await waitFor(() => expect(urls()).toContain('DELETE /api/v1/categories/c9'));
  });
});

describe('TransactionsPage bookkeeping categories', () => {
  const withCorrection = [
    ...cats,
    { id: 'c8', name: 'Koreksi Saldo (Keluar)', type: 'EXPENSE', icon: null, color: null, isSystem: true, isActive: true, excludeFromReports: true },
  ];
  const useCats = () => {
    const base = fetchMock.getMockImplementation() as (u: string, i?: RequestInit) => Promise<Response>;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      url.startsWith('/api/v1/categories') ? ok(withCorrection, meta(3)) : base(url, init));
  };

  it('hides balance-correction categories from the new-transaction picker', async () => {
    useCats();
    window.history.pushState({}, '', '/transactions?new=1');
    render(<App />);
    const dialog = await screen.findByRole('dialog', { name: 'Transaksi baru' });
    expect(within(dialog).getByRole('button', { name: 'Makan' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Koreksi Saldo (Keluar)' })).not.toBeInTheDocument();
  });

  it('still shows the category when editing a transaction that already uses it', async () => {
    useCats();
    const base = fetchMock.getMockImplementation() as (u: string, i?: RequestInit) => Promise<Response>;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      url.startsWith('/api/v1/transactions') && (init?.method ?? 'GET') === 'GET' ? ok([{ ...tx, categoryId: 'c8', description: 'Rekonsiliasi saldo' }], meta(1)) : base(url, init));
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /ubah/i }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByLabelText(/kategori/i));
    expect(screen.getByRole('option', { name: 'Koreksi Saldo (Keluar)' })).toBeInTheDocument();
  });
});

describe('TransactionsPage quick-add', () => {
  afterEach(() => localStorage.clear());

  it('focuses the amount and prefills the last used account and category, so amount + save is enough', async () => {
    localStorage.setItem('finora.lastTx', JSON.stringify({ accountId: 'a1', recent: { EXPENSE: ['c1'] } }));
    window.history.pushState({}, '', '/transactions?new=1');
    render(<App />);
    const dialog = await screen.findByRole('dialog', { name: 'Transaksi baru' });
    const amount = within(dialog).getByLabelText(/jumlah/i);
    expect(amount).toHaveFocus();
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Makan' })).toHaveAttribute('aria-pressed', 'true'));
    await userEvent.type(amount, '15000');
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    await waitFor(() => expect(urls()).toContain('POST /api/v1/transactions'));
    const sent = JSON.parse(fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')![1].body);
    expect(sent).toMatchObject({ accountId: 'a1', categoryId: 'c1', amount: '15000' });
  });

  it('remembers the category after saving; a stale remembered id is ignored', async () => {
    window.history.pushState({}, '', '/transactions?new=1');
    render(<App />);
    let dialog = await screen.findByRole('dialog', { name: 'Transaksi baru' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Makan' }));
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '5000');
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('finora.lastTx')!)).toMatchObject({ accountId: 'a1', recent: { EXPENSE: ['c1'] } }));

    localStorage.setItem('finora.lastTx', JSON.stringify({ accountId: 'gone', recent: { EXPENSE: ['gone'] } }));
    await userEvent.click(await screen.findByRole('button', { name: /tambah transaksi/i }));
    dialog = await screen.findByRole('dialog', { name: 'Transaksi baru' });
    expect(within(dialog).getByRole('button', { name: /simpan/i })).toBeDisabled();
    expect(within(dialog).getByLabelText(/akun/i)).toHaveTextContent('Bank Utama');
  });
});

describe('TransactionsPage quick-add chips and folded fields', () => {
  const many = [
    ...cats,
    ...Array.from({ length: 14 }, (_, i) => ({ id: `x${i}`, name: `Kat ${String(i).padStart(2, '0')}`, type: 'EXPENSE', icon: null, color: null, isSystem: false, isActive: true })),
  ];
  const useMany = () => {
    const base = fetchMock.getMockImplementation() as (u: string, i?: RequestInit) => Promise<Response>;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      url.startsWith('/api/v1/categories') ? ok(many, meta(many.length)) : base(url, init));
  };
  const open = async () => {
    window.history.pushState({}, '', '/transactions?new=1');
    render(<App />);
    return screen.findByRole('dialog', { name: 'Transaksi baru' });
  };
  afterEach(() => localStorage.clear());

  it('amount + one chip + save posts the right transaction', async () => {
    const dialog = await open();
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '25000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Makan' }));
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    await waitFor(() => expect(urls()).toContain('POST /api/v1/transactions'));
    const sent = JSON.parse(fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')![1].body);
    expect(sent).toMatchObject({ categoryId: 'c1', type: 'EXPENSE', amount: '25000' });
    expect(sent.transactionDate).toMatch(/Z$/);
  });

  it('switching type swaps the chips and clears the pick', async () => {
    const dialog = await open();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Makan' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Pemasukan' }));
    expect(within(dialog).queryByRole('button', { name: 'Makan' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Gaji' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('puts recently used categories first and caps the list with a "Lainnya" chip that reveals the rest', async () => {
    useMany();
    localStorage.setItem('finora.lastTx', JSON.stringify({ recent: { EXPENSE: ['x13', 'c1'] } }));
    const dialog = await open();
    const group = await within(dialog).findByRole('group', { name: 'Kategori' });
    const names = () => within(group).getAllByRole('button').map((b) => b.textContent);
    await waitFor(() => expect(names().slice(0, 3)).toEqual(['Kat 13', 'Makan', 'Kat 00']));
    expect(names()).toHaveLength(13); // 12 categories + "Lainnya"
    expect(names().at(-1)).toBe('Lainnya');
    await userEvent.click(within(group).getByRole('button', { name: 'Lainnya' }));
    expect(names()).toHaveLength(15);
  });

  it('opens as the last used type', async () => {
    localStorage.setItem('finora.lastTx', JSON.stringify({ type: 'INCOME' }));
    const dialog = await open();
    expect(within(dialog).getByRole('button', { name: 'Pemasukan' })).toHaveAttribute('aria-pressed', 'true');
    expect(await within(dialog).findByRole('button', { name: 'Gaji' })).toBeInTheDocument();
  });

  it('folds date, description and notes under "Lainnya" but still sends what was typed there', async () => {
    const dialog = await open();
    expect(within(dialog).getByLabelText('Deskripsi')).not.toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lainnya' }));
    await userEvent.type(within(dialog).getByLabelText('Deskripsi'), 'Kopi');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lainnya' })); // fold again
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '1000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Makan' }));
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    await waitFor(() => expect(urls()).toContain('POST /api/v1/transactions'));
    const sent = JSON.parse(fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')![1].body);
    expect(sent.description).toBe('Kopi');
  });

  it('shows every field when editing', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Ubah transaksi Belanja' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ubah transaksi' });
    expect(within(dialog).getByLabelText('Deskripsi')).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Lainnya' })).not.toBeInTheDocument();
  });
});

describe('TransactionsPage negative-balance warning', () => {
  it('saves, then says which account went negative, and offers to edit the saved transaction', async () => {
    const base = fetchMock.getMockImplementation() as (u: string, i?: RequestInit) => Promise<Response>;
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? ok(tx, { warnings: [{ code: 'NEGATIVE_BALANCE', accountId: 'a1', balance: '-20.00' }] }, 201)
        : base(url, init));
    window.history.pushState({}, '', '/transactions?new=1');
    render(<App />);
    const dialog = await screen.findByRole('dialog', { name: 'Transaksi baru' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Makan' }));
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '120');
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Saldo Bank Utama sekarang negatif');
    expect(alert).toHaveTextContent('20');
    await userEvent.click(within(alert).getByRole('button', { name: 'Ubah' }));
    expect(await screen.findByRole('dialog', { name: 'Ubah transaksi' })).toBeInTheDocument();
  });

  it('shows no warning when the response has none', async () => {
    window.history.pushState({}, '', '/transactions?new=1');
    render(<App />);
    const dialog = await screen.findByRole('dialog', { name: 'Transaksi baru' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Makan' }));
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '1');
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Transaksi baru' })).not.toBeInTheDocument());
    expect(screen.queryByText(/sekarang negatif/)).not.toBeInTheDocument();
  });
});

describe('TransactionsPage mobile', () => {
  it('opens the new-transaction form when the URL has ?new=1', async () => {
    window.history.pushState({}, '', '/transactions?new=1');
    render(<App />);
    expect(await screen.findByRole('dialog', { name: 'Transaksi baru' })).toBeInTheDocument();
  });

  it('keeps search visible and moves other filters into a Filter sheet that still hit the API', async () => {
    render(<App />);
    await screen.findByText('Belanja');
    expect(screen.queryByLabelText('Jenis')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filter' });
    await userEvent.click(within(sheet).getByLabelText('Jenis'));
    await userEvent.click(screen.getByRole('option', { name: 'Pemasukan' }));
    await waitFor(() => expect(urls().some((u) => u.includes('/transactions?') && u.includes('type=INCOME'))).toBe(true));
  });

  it('exposes edit and delete buttons with the transaction description in their names', async () => {
    render(<App />);
    await screen.findByText('Belanja');
    expect(screen.getByRole('button', { name: 'Ubah transaksi Belanja' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hapus transaksi Belanja' })).toBeInTheDocument();
  });

  it('shows how many filters are active on the Filter button', async () => {
    render(<App />);
    await screen.findByText('Belanja');
    await userEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const sheet = await screen.findByRole('dialog', { name: 'Filter' });
    await userEvent.click(within(sheet).getByLabelText('Jenis'));
    await userEvent.click(screen.getByRole('option', { name: 'Pemasukan' }));
    await userEvent.keyboard('{Escape}');
    await userEvent.keyboard('{Escape}');
    expect(await screen.findByRole('button', { name: 'Filter, 1 aktif' })).toBeInTheDocument();
  });
});
