import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data, meta: null }), { status: 200 });
const user = { id: 'u1', email: 'ana@example.com', name: 'Ana', role: 'USER' };
const base = { createdAt: '2026-12-01T00:00:00Z', lastUsedAt: '2026-12-16T10:00:00Z', expiresAt: '2027-01-01T00:00:00Z', ipAddress: '10.0.0.2' };
let sessions: unknown[];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  sessions = [
    { ...base, id: 's1', userAgent: 'Safari iPhone', current: true },
    { ...base, id: 's2', userAgent: 'Firefox Linux', current: false },
  ];
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/v1/auth/me') return ok({ user, csrfToken: 'c' });
    if (url === '/api/v1/auth/sessions' && (init?.method ?? 'GET') === 'GET') return ok({ sessions });
    if (url === '/api/v1/auth/sessions/s2' && init?.method === 'DELETE') { sessions = sessions.slice(0, 1); return new Response(null, { status: 204 }); }
    return ok([]);
  });
  vi.stubGlobal('fetch', fetchMock);
  window.history.pushState({}, '', '/settings');
});
afterEach(() => vi.unstubAllGlobals());

describe('SettingsPage', () => {
  it('shows profile and sessions; current session has no revoke button', async () => {
    render(<App />);
    expect(await screen.findByText('ana@example.com')).toBeInTheDocument();
    expect(await screen.findByText('Perangkat ini')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cabut sesi Safari iPhone' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cabut sesi Firefox Linux' })).toBeInTheDocument();
  });

  it('revokes another session after confirmation and reloads', async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Cabut sesi Firefox Linux' }));
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Cabut sesi?' })).getByRole('button', { name: 'Cabut' }));
    expect(await screen.findByText('Sesi dicabut')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u, i]) => u === '/api/v1/auth/sessions/s2' && i?.method === 'DELETE')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Cabut sesi Firefox Linux' })).not.toBeInTheDocument();
  });
});
