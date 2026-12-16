import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BottomSheet } from './BottomSheet';

describe('BottomSheet', () => {
  it('renders a named dialog with its children when open', () => {
    render(<BottomSheet open title="Filter" onClose={() => undefined}><p>isi</p></BottomSheet>);
    expect(screen.getByRole('dialog', { name: 'Filter' })).toBeInTheDocument();
    expect(screen.getByText('isi')).toBeInTheDocument();
  });
  it('renders nothing when closed', () => {
    render(<BottomSheet open={false} title="Filter" onClose={() => undefined}><p>isi</p></BottomSheet>);
    expect(screen.queryByText('isi')).not.toBeInTheDocument();
  });
  it('calls onClose on Escape', async () => {
    const onClose = vi.fn();
    render(<BottomSheet open title="Filter" onClose={onClose}><p>isi</p></BottomSheet>);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
