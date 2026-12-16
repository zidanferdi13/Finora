import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmSheet } from './ConfirmSheet';
import { EmptyState } from './EmptyState';
import { ListCard } from './ListCard';
import { PageHeader } from './PageHeader';

describe('ListCard', () => {
  it('wraps an 80-char title instead of clipping', () => {
    const title = 'A'.repeat(80);
    render(<ListCard title={title} subtitle="sub" trailing={<b>IDR 1</b>} actions={<button>Ubah</button>} />);
    expect(screen.getByText(title)).toHaveStyle({ overflowWrap: 'anywhere' });
    expect(screen.getByText('sub')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ubah' })).toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('shows message and action', () => {
    render(<EmptyState message="Belum ada akun." action={<button>Tambah</button>} />);
    expect(screen.getByText('Belum ada akun.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tambah' })).toBeInTheDocument();
  });
});

describe('PageHeader', () => {
  it('renders an h1 and the action', () => {
    render(<PageHeader title="Akun" action={<button>Tambah akun</button>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Akun' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tambah akun' })).toBeInTheDocument();
  });
});

describe('ConfirmSheet', () => {
  it('calls onConfirm and onCancel', async () => {
    const onConfirm = vi.fn(); const onCancel = vi.fn();
    render(<ConfirmSheet open title="Hapus akun?" message="Yakin?" confirmLabel="Hapus" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole('dialog', { name: 'Hapus akun?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hapus' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
