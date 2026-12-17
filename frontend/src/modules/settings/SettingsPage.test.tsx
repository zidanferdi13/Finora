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
    if (url === '/api/v1/auth/me' && (init?.method ?? 'GET') === 'GET') return ok({ user, csrfToken: 'c' });
    if (url === '/api/v1/auth/sessions' && (init?.method ?? 'GET') === 'GET') return ok({ sessions });
    if (url === '/api/v1/auth/me' && init?.method === 'PATCH') return ok({ user: { ...user, name: JSON.parse(init.body as string).name } });
    if (url === '/api/v1/auth/change-password' && init?.method === 'POST') {
      return JSON.parse(init.body as string).currentPassword === 'wrong-current'
        ? new Response(JSON.stringify({ success: false, error: { code: 'BAD_REQUEST', message: 'Current password is incorrect' } }), { status: 400 })
        : new Response(null, { status: 204 });
    }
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

  it('renames the user and shows the new name', async () => {
    render(<App />);
    const field = await screen.findByLabelText('Nama');
    await userEvent.clear(field);
    await userEvent.type(field, 'Ani');
    await userEvent.click(screen.getByRole('button', { name: 'Simpan nama' }));
    expect(await screen.findByText('Nama diperbarui')).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(([u, i]) => u === '/api/v1/auth/me' && i?.method === 'PATCH');
    expect(JSON.parse(call![1].body)).toEqual({ name: 'Ani' });
    expect(await screen.findByText('Ani')).toBeInTheDocument();
  });

  it('blocks a short or mismatched new password client-side', async () => {
    render(<App />);
    await userEvent.type(await screen.findByLabelText('Kata sandi saat ini'), 'old-password-123');
    await userEvent.type(screen.getByLabelText('Kata sandi baru'), 'short');
    expect(screen.getByText('Minimal 12 karakter')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ubah kata sandi' })).toBeDisabled();
    await userEvent.clear(screen.getByLabelText('Kata sandi baru'));
    await userEvent.type(screen.getByLabelText('Kata sandi baru'), 'a-long-new-passphrase');
    await userEvent.type(screen.getByLabelText('Ulangi kata sandi baru'), 'different');
    expect(screen.getByText('Tidak sama')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ubah kata sandi' })).toBeDisabled();
  });

  it('changes the password, clears the form, and reloads sessions', async () => {
    render(<App />);
    await userEvent.type(await screen.findByLabelText('Kata sandi saat ini'), 'old-password-123');
    await userEvent.type(screen.getByLabelText('Kata sandi baru'), 'a-long-new-passphrase');
    await userEvent.type(screen.getByLabelText('Ulangi kata sandi baru'), 'a-long-new-passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Ubah kata sandi' }));
    expect(await screen.findByText(/Kata sandi diubah/)).toBeInTheDocument();
    expect(screen.getByLabelText('Kata sandi saat ini')).toHaveValue('');
    expect(fetchMock.mock.calls.filter(([u, i]) => u === '/api/v1/auth/sessions' && (i?.method ?? 'GET') === 'GET').length).toBe(2);
  });

  it('shows the server error for a wrong current password and stays logged in', async () => {
    render(<App />);
    await userEvent.type(await screen.findByLabelText('Kata sandi saat ini'), 'wrong-current');
    await userEvent.type(screen.getByLabelText('Kata sandi baru'), 'a-long-new-passphrase');
    await userEvent.type(screen.getByLabelText('Ulangi kata sandi baru'), 'a-long-new-passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'Ubah kata sandi' }));
    expect(await screen.findByText('Current password is incorrect')).toBeInTheDocument();
    expect(screen.getByText('ana@example.com')).toBeInTheDocument();
  });
});
