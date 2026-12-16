import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../services/api';
import { FormDialog } from './FormDialog';

const setup = (over: Partial<Parameters<typeof FormDialog>[0]> = {}) => {
  const props = { title: 'Tambah', valid: true, onClose: vi.fn(), onSubmit: vi.fn().mockResolvedValue(undefined), ...over };
  render(<FormDialog {...props}><input aria-label="Nama" /></FormDialog>);
  return props;
};

describe('FormDialog', () => {
  it('is exposed as a named dialog', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Tambah' })).toBeInTheDocument();
  });
  it('calls onSubmit once when valid', async () => {
    const p = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(p.onSubmit).toHaveBeenCalledTimes(1);
  });
  it('disables Simpan when invalid', () => {
    setup({ valid: false });
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeDisabled();
  });
  it('shows the ApiError message and re-enables Simpan when submit rejects', async () => {
    const p = setup({ onSubmit: vi.fn().mockRejectedValue(new ApiError(400, 'BAD', 'Nama sudah dipakai', [])) });
    await userEvent.click(screen.getByRole('button', { name: 'Simpan' }));
    expect(await screen.findByText('Nama sudah dipakai')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeEnabled();
    expect(p.onClose).not.toHaveBeenCalled();
  });
  it('Batal calls onClose', async () => {
    const p = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Batal' }));
    expect(p.onClose).toHaveBeenCalled();
  });
});
