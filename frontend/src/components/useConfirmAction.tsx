import { useState, type ReactNode } from 'react';
import { ConfirmSheet } from './ConfirmSheet';

interface Pending { title: string; message: string; confirmLabel: string; run: () => unknown }

/** One shared confirmation sheet per page: `confirm(...)` opens it, rendering `sheet` once. */
export function useConfirmAction(): { confirm: (title: string, message: string, run: () => unknown, confirmLabel?: string) => void; sheet: ReactNode } {
  const [open, setOpen] = useState(false);
  const [p, setP] = useState<Pending>({ title: '', message: '', confirmLabel: 'Hapus', run: () => undefined });
  const confirm = (title: string, message: string, run: () => unknown, confirmLabel = 'Hapus') => { setP({ title, message, confirmLabel, run }); setOpen(true); };
  const sheet = <ConfirmSheet open={open} title={p.title} message={p.message} confirmLabel={p.confirmLabel} onCancel={() => setOpen(false)} onConfirm={() => { setOpen(false); void p.run(); }} />;
  return { confirm, sheet };
}
