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
