import { Alert, Box, Button, Chip, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { FormDialog, isPositiveAmount, todayLocal } from '../../components/FormDialog';
import { EmptyState } from '../../components/EmptyState';
import { PageHeader } from '../../components/PageHeader';
import { ProgressBar } from '../../components/ProgressBar';
import { ApiError } from '../../services/api';
import { formatMoney } from '../accounts/money';
import { listCategories, type Category } from '../categories/categories.api';
import {
  STATUS_COLOR, STATUS_LABEL, addBudgetItem, createBudget, deleteBudget, deleteBudgetItem, getProgress, listBudgets,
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

  return (
    <Stack spacing={2}>
      <PageHeader title="Anggaran" action={<Button variant="contained" onClick={() => setCreating(true)}>Tambah anggaran</Button>} />
      {error && <Alert severity="error">{error}</Alert>}
      {!budgets && !error && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress aria-label="Memuat" /></Box>}
      {budgets?.length === 0 && <EmptyState message="Belum ada anggaran." />}
      {budgets?.map((b) => {
        const p = progress[b.id];
        const m = (v: string) => formatMoney(v, b.currency);
        return (
          <Paper key={b.id} sx={{ p: 2 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Box>
                <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>{b.name}</Typography>
                <Typography variant="body2" color="text.secondary">{b.periodStart} – {b.periodEnd}</Typography>
              </Box>
              <Stack direction="row" spacing={1}>
                <Button size="small" onClick={() => setItemFor(b)}>Tambah kategori</Button>
                <Button size="small" color="error" aria-label={`Hapus anggaran ${b.name}`} onClick={act(() => deleteBudget(b.id))}>Hapus</Button>
              </Stack>
            </Stack>
            {p && (
              <Stack spacing={1.5} sx={{ mt: 2 }}>
                <Row label="Total" m={p.total} money={m} />
                {p.items.map((i) => (
                  <Box key={i.itemId}>
                    <Row label={i.categoryName} m={i} money={m} />
                    <Button size="small" color="error" aria-label={`Hapus batas ${i.categoryName}`} onClick={act(() => deleteBudgetItem(b.id, i.itemId))}>Hapus batas</Button>
                  </Box>
                ))}
              </Stack>
            )}
          </Paper>
        );
      })}
      {creating && <BudgetDialog onClose={() => setCreating(false)} onSaved={async () => { setCreating(false); await load(); }} />}
      {itemFor && (
        <ItemDialog
          budget={itemFor} categories={categories.filter((c) => !itemFor.items.some((i) => i.categoryId === c.id))}
          onClose={() => setItemFor(null)} onSaved={async () => { setItemFor(null); await load(); }}
        />
      )}
    </Stack>
  );
}

function Row({ label, m, money }: { label: string; m: Progress['total']; money: (v: string) => string }) {
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="body2">{label}</Typography>
        <Typography variant="body2">
          {money(m.actual)} / {money(m.limit)} ({m.percent}%) <Chip size="small" label={STATUS_LABEL[m.status]} sx={{ ml: 1, color: STATUS_COLOR[m.status] }} />
        </Typography>
      </Stack>
      <ProgressBar percent={m.percent} color={STATUS_COLOR[m.status]} label={`${label} ${m.percent}%`} />
      <Typography variant="caption" color="text.secondary">Sisa {money(m.remaining)}</Typography>
    </Box>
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
