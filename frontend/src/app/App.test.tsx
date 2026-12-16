import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const ok = (data: unknown, meta: unknown = null, status = 200) =>
  new Response(JSON.stringify({ success: true, data, meta }), { status });
const fail = (status: number, code: string, message: string) =>
  new Response(JSON.stringify({ success: false, error: { code, message, details: [] } }), { status });

const user = { id: 'u1', email: 'a@example.com', name: 'Ana', role: 'USER' };
const account = { id: 'a1', name: 'Bank Utama', type: 'BANK', institution: 'BCA', accountNumber: null, currency: 'IDR', openingBalance: '5000000.00', currentBalance: '4875000.00', color: null, icon: null, isActive: true };
const pageMeta = { page: 1, limit: 20, total: 1, totalPages: 1 };

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  window.history.pushState({}, '', '/');
});
afterEach(() => vi.unstubAllGlobals());

describe('App', () => {
  it('redirects unauthenticated users to login and shows server errors', async () => {
    fetchMock.mockResolvedValueOnce(fail(401, 'UNAUTHENTICATED', 'Authentication required'));
    render(<App />);
    expect(await screen.findByRole('heading', { name: /masuk ke finora/i })).toBeInTheDocument();

    fetchMock.mockResolvedValueOnce(fail(401, 'UNAUTHENTICATED', 'Invalid email or password'));
    await userEvent.type(screen.getByLabelText(/email/i), 'a@example.com');
    await userEvent.type(screen.getByLabelText(/kata sandi/i), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: /^masuk$/i }));
    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });

  it('logs in, lists accounts, and sends the CSRF token on mutations', async () => {
    fetchMock.mockResolvedValueOnce(fail(401, 'UNAUTHENTICATED', 'x'));
    render(<App />);
    await screen.findByRole('heading', { name: /masuk ke finora/i });

    fetchMock
      .mockResolvedValueOnce(ok({ user, csrfToken: 'csrf-123' })) // login
      .mockResolvedValueOnce(ok([account], pageMeta)); // list
    await userEvent.type(screen.getByLabelText(/email/i), 'a@example.com');
    await userEvent.type(screen.getByLabelText(/kata sandi/i), 'correct-horse-battery');
    await userEvent.click(screen.getByRole('button', { name: /^masuk$/i }));

    expect(await screen.findByText('Bank Utama')).toBeInTheDocument();
    expect(screen.getByText('IDR 4.875.000')).toBeInTheDocument();

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 })).mockResolvedValueOnce(ok([], { ...pageMeta, total: 0, totalPages: 0 }));
    await userEvent.click(screen.getByRole('button', { name: /hapus bank utama/i }));
    await userEvent.click(screen.getByRole('button', { name: /^hapus$/i }));

    await waitFor(() => expect(screen.getByText(/belum ada akun/i)).toBeInTheDocument());
    const delCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'DELETE');
    expect(delCall?.[0]).toBe('/api/v1/accounts/a1');
    expect(delCall?.[1].headers['X-CSRF-Token']).toBe('csrf-123');
  });

  it('blocks invalid balances client-side', async () => {
    fetchMock.mockResolvedValueOnce(ok({ user, csrfToken: 'c' })).mockResolvedValueOnce(ok([], { ...pageMeta, total: 0, totalPages: 0 }));
    window.history.pushState({}, '', '/accounts');
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: /tambah akun/i }));
    await userEvent.type(screen.getByLabelText(/^nama/i), 'Cash');
    const balance = screen.getByLabelText(/saldo awal/i);
    await userEvent.clear(balance);
    await userEvent.type(balance, '1.234');
    expect(screen.getByRole('button', { name: /simpan/i })).toBeDisabled();
  });

  it('wraps a very long account name in a card instead of overflowing', async () => {
    const longName = 'Rekening '.concat('X'.repeat(80));
    fetchMock
      .mockResolvedValueOnce(ok({ user, csrfToken: 'c' }))
      .mockResolvedValueOnce(ok([{ ...account, name: longName }], pageMeta));
    window.history.pushState({}, '', '/accounts');
    render(<App />);
    expect(await screen.findByText(longName)).toHaveStyle({ overflowWrap: 'anywhere' });
  });

  it('login screen shows the Finora brand above the form', async () => {
    fetchMock.mockResolvedValueOnce(fail(401, 'UNAUTHENTICATED', 'x'));
    render(<App />);
    expect(await screen.findByText('Finora')).toBeInTheDocument();
  });
});
