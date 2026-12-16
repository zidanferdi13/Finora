import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../app/App';
import { mockViewport } from '../test/setup';

const ok = (data: unknown, meta: unknown = null) => new Response(JSON.stringify({ success: true, data, meta }), { status: 200 });
const user = { id: 'u1', email: 'a@example.com', name: 'Ana', role: 'USER' };
let fetchMock: ReturnType<typeof vi.fn>;

const open = (path: string) => {
  window.history.pushState({}, '', path);
  render(<App />);
};

beforeEach(() => {
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'c' });
    if (url === '/api/v1/auth/logout') return new Response(null, { status: 204 });
    void init;
    return ok([], { page: 1, limit: 20, total: 0, totalPages: 0 });
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { vi.unstubAllGlobals(); mockViewport(false); });

describe('AppLayout shell', () => {
  it('shows 3 tab links, the add button and More inside nav "Navigasi utama"', async () => {
    open('/budgets');
    const nav = await screen.findByRole('navigation', { name: 'Navigasi utama' });
    expect(within(nav).getByRole('link', { name: 'Beranda' })).toHaveAttribute('href', '/dashboard');
    expect(within(nav).getByRole('link', { name: 'Transaksi' })).toHaveAttribute('href', '/transactions');
    expect(within(nav).getByRole('link', { name: 'Anggaran' })).toHaveAttribute('href', '/budgets');
    expect(within(nav).getByRole('button', { name: 'Catat transaksi' })).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: 'Lainnya' })).toBeInTheDocument();
  });

  it('Lainnya opens a sheet with 7 links and Keluar', async () => {
    open('/budgets');
    await userEvent.click(await screen.findByRole('button', { name: 'Lainnya' }));
    const sheet = await screen.findByRole('dialog', { name: 'Menu lainnya' });
    const hrefs = within(sheet).getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['/transfers', '/savings', '/debts', '/reports', '/accounts', '/categories', '/settings']);
    expect(within(sheet).getByRole('button', { name: 'Keluar' })).toBeInTheDocument();
  });

  it('marks Lainnya as current on a "more" route', async () => {
    open('/accounts');
    expect(await screen.findByRole('button', { name: 'Lainnya' })).toHaveAttribute('aria-current', 'page');
  });

  it('Keluar posts to /auth/logout', async () => {
    open('/budgets');
    await userEvent.click(await screen.findByRole('button', { name: 'Lainnya' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Keluar' }));
    expect(fetchMock.mock.calls.some(([u, i]) => u === '/api/v1/auth/logout' && i?.method === 'POST')).toBe(true);
  });

  it('desktop shows sidebar "Menu samping" and no bottom nav', async () => {
    mockViewport(true);
    open('/budgets');
    expect(await screen.findByRole('navigation', { name: 'Menu samping' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Navigasi utama' })).not.toBeInTheDocument();
  });

  it('desktop header shows breadcrumb and profile menu with Pengaturan and Keluar', async () => {
    mockViewport(true);
    open('/budgets');
    const crumb = await screen.findByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumb).getByText('Anggaran')).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Menu profil' }));
    expect(await screen.findByRole('menuitem', { name: 'Pengaturan' })).toHaveAttribute('href', '/settings');
    await userEvent.click(screen.getByRole('menuitem', { name: 'Keluar' }));
    expect(fetchMock.mock.calls.some(([u, i]) => u === '/api/v1/auth/logout' && i?.method === 'POST')).toBe(true);
  });
});
