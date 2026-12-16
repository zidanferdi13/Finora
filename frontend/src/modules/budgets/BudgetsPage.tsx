import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { FormDialog, isPositiveAmount, todayLocal } from '../../components/FormDialog';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PageHeader } from '../../components/PageHeader';
import { useConfirmAction } from '../../components/useConfirmAction';
import { BudgetProgressCard } from './BudgetProgressCard';
import { ApiError } from '../../services/api';
import { listCategories, type Category } from '../categories/categories.api';
import {
  addBudgetItem, createBudget, deleteBudget, deleteBudgetItem, getProgress, listBudgets,
  type Budget, type Progress,
} from './budgets.api';

export function BudgetsPage() {
  const [budgets, setBudgets] = useState<Budget[] | null>(null);
  const [progress, setProgress] = useState<Record<string, Progress>>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [itemFor, setItemFor] = useState<Budget | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const page = await listBudgets(1);
      setBudgets(page.items);
      const entries = await Promise.all(page.items.map(async (b) => [b.id, await getProgress(b.id)] as const));
      setProgress(Object.fromEntries(entries));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memuat anggaran');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    listCategories({ isActive: true }).then((p) => setCategories(p.items.filter((c) => c.type === 'EXPENSE'))).catch(() => undefined);
  }, []);

  const act = (fn: () => Promise<unknown>) => async () => {
    try { await fn(); await load(); } catch (e) { setError(e instanceof ApiError ? e.message : 'Aksi gagal'); }
  };

  const { confirm, sheet } = useConfirmAction();

  return (
    <Stack spacing={2}>
      <PageHeader title="Anggaran" action={<Button variant="contained" onClick={() => setCreating(true)}>Tambah anggaran</Button>} />
      {error && <Alert severity="error">{error}</Alert>}
      {!budgets && !error && <LoadingSkeleton />}
      {budgets?.length === 0 && <EmptyState message="Belum ada anggaran." />}
      {budgets?.map((b) => (
        <BudgetProgressCard key={b.id} budget={b} progress={progress[b.id]} onAddItem={() => setItemFor(b)}
          onDelete={() => confirm('Hapus anggaran?', `Anggaran “${b.name}” akan dihapus dari daftar. Transaksi tidak berubah.`, act(() => deleteBudget(b.id)))}
          onDeleteItem={(itemId) => confirm('Hapus batas kategori?', `Batas “${progress[b.id]?.items.find((i) => i.itemId === itemId)?.categoryName ?? ''}” akan dihapus dari anggaran ini.`, act(() => deleteBudgetItem(b.id, itemId)))} />
      ))}
      {creating && <BudgetDialog onClose={() => setCreating(false)} onSaved={async () => { setCreating(false); await load(); }} />}
      {itemFor && (
        <ItemDialog
          budget={itemFor} categories={categories.filter((c) => !itemFor.items.some((i) => i.categoryId === c.id))}
          onClose={() => setItemFor(null)} onSaved={async () => { setItemFor(null); await load(); }}
        />
      )}
      {sheet}
    </Stack>
  );
}

function BudgetDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [start, setStart] = useState(todayLocal());
  const [end, setEnd] = useState(todayLocal());
  const [limit, setLimit] = useState('');
  const valid = name.trim() !== '' && start !== '' && end >= start && isPositiveAmount(limit);
  return (
    <FormDialog title="Anggaran baru" valid={valid} onClose={onClose}
      onSubmit={async () => { await createBudget({ name: name.trim(), periodStart: start, periodEnd: end, totalLimit: limit.trim() }); await onSaved(); }}>
      <TextField required label="Nama" value={name} onChange={(e) => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
      <TextField required type="date" label="Mulai" value={start} onChange={(e) => setStart(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
      <TextField required type="date" label="Selesai" value={end} onChange={(e) => setEnd(e.target.value)} error={end < start} helperText={end < start ? 'Tanggal selesai tidak boleh sebelum mulai' : undefined} slotProps={{ inputLabel: { shrink: true } }} />
      <TextField required label="Batas total" value={limit} onChange={(e) => setLimit(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
    </FormDialog>
  );
}

function ItemDialog({ budget, categories, onClose, onSaved }: { budget: Budget; categories: Category[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [categoryId, setCategoryId] = useState('');
  const [limit, setLimit] = useState('');
  return (
    <FormDialog title={`Batas kategori — ${budget.name}`} valid={categoryId !== '' && isPositiveAmount(limit)} onClose={onClose}
      onSubmit={async () => { await addBudgetItem(budget.id, categoryId, limit.trim()); await onSaved(); }}>
      <TextField select required label="Kategori" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
        {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
      </TextField>
      <TextField required label="Batas" value={limit} onChange={(e) => setLimit(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
    </FormDialog>
  );
}
