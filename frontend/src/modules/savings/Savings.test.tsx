import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const ok = (data: unknown, meta: unknown = null) => new Response(JSON.stringify({ success: true, data, meta }), { status: 200 });
const user = { id: 'u1', email: 'a@example.com', name: 'Ana', role: 'USER' };
const goal = { id: 'g1', name: 'Liburan', targetAmount: '1000.00', targetDate: null, description: null, status: 'ACTIVE', savedAmount: '250.00', remainingAmount: '750.00', percent: '25.0' };
let fetchMock: ReturnType<typeof vi.fn>;
const deleted = () => fetchMock.mock.calls.some(([u, i]) => u === '/api/v1/savings/goals/g1' && i?.method === 'DELETE');

beforeEach(() => {
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'c' });
    if (url === '/api/v1/savings/goals/g1' && init?.method === 'DELETE') return new Response(null, { status: 204 });
    if (url.startsWith('/api/v1/accounts')) return ok([{ id: 'a1', name: 'Bank Utama', isActive: true }, { id: 'a2', name: 'Lama', isActive: false }], { page: 1, limit: 100, total: 2, totalPages: 1 });
    if (url.endsWith('/contributions') && init?.method === 'POST') return ok({}, null);
    if (url.startsWith('/api/v1/savings/goals')) return ok([goal], { page: 1, limit: 20, total: 1, totalPages: 1 });
    return ok([]);
  });
  vi.stubGlobal('fetch', fetchMock);
  window.history.pushState({}, '', '/savings');
});
afterEach(() => vi.unstubAllGlobals());

describe('SavingsPage delete confirmation', () => {
  it('cancel does not call the API', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Hapus target Liburan' }));
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Hapus target?' })).getByRole('button', { name: 'Batal' }));
    expect(deleted()).toBe(false);
  });
  it('confirm calls DELETE', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Hapus target Liburan' }));
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Hapus target?' })).getByRole('button', { name: 'Hapus' }));
    await vi.waitFor(() => expect(deleted()).toBe(true));
  });
});

describe('SavingsPage contribution dialog', () => {
  const open = async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Tambah kontribusi Liburan' }));
    return screen.findByRole('dialog');
  };
  const post = () => fetchMock.mock.calls.find(([u, i]) => u === '/api/v1/savings/goals/g1/contributions' && i?.method === 'POST');

  it('says it does not change the balance, points to Transfer, and offers only active accounts', async () => {
    const dialog = await open();
    expect(within(dialog).getByText(/Tidak mengurangi saldo akun/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Transfer' })).toHaveAttribute('href', '/transfers');
    await userEvent.click(within(dialog).getByLabelText(/akun sumber dana/i));
    expect(screen.getByRole('option', { name: 'Bank Utama' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Lama' })).not.toBeInTheDocument();
  });

  it('sends no accountId when the account is left unmarked', async () => {
    const dialog = await open();
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '100.50');
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    await vi.waitFor(() => expect(post()).toBeTruthy());
    expect(JSON.parse(post()![1].body)).toMatchObject({ amount: '100.50' });
    expect(JSON.parse(post()![1].body)).not.toHaveProperty('accountId');
  });

  it('sends the marked account', async () => {
    const dialog = await open();
    await userEvent.type(within(dialog).getByLabelText(/jumlah/i), '100.50');
    await userEvent.click(within(dialog).getByLabelText(/akun sumber dana/i));
    await userEvent.click(await screen.findByRole('option', { name: 'Bank Utama' }));
    await userEvent.click(within(dialog).getByRole('button', { name: /simpan/i }));
    await vi.waitFor(() => expect(post()).toBeTruthy());
    expect(JSON.parse(post()![1].body)).toMatchObject({ amount: '100.50', accountId: 'a1' });
  });
});
