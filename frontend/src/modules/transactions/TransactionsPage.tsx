import { Alert, Badge, Box, Button, IconButton, MenuItem, Pagination, Stack, TextField, Typography } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AmountText } from '../../components/AmountText';
import { BottomSheet } from '../../components/BottomSheet';
import { ConfirmSheet } from '../../components/ConfirmSheet';
import { EmptyState } from '../../components/EmptyState';
import { ArrowDownIcon, ArrowUpIcon, FilterIcon } from '../../components/icons';
import { ListCard, RoundBadge } from '../../components/ListCard';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PageHeader } from '../../components/PageHeader';
import { ApiError, type Page } from '../../services/api';
import { listAccounts, type Account } from '../accounts/accounts.api';
import { listCategories, type Category } from '../categories/categories.api';
import { BalanceWarningSnackbar, warningsOf, type BalanceWarning } from '../../components/BalanceWarningSnackbar';
import { TransactionDialog } from './TransactionDialog';
import {
  createTransaction, deleteTransaction, endOfDayIso, listTransactions, startOfDayIso, updateTransaction,
  type Transaction, type TransactionFilters, type TransactionInput,
} from './transactions.api';

const fmtDate = (iso: string) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export function TransactionsPage() {
  const [filters, setFilters] = useState<{ type: string; accountId: string; categoryId: string; from: string; to: string; q: string }>({
    type: '', accountId: '', categoryId: '', from: '', to: '', q: '',
  });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<Transaction> | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Transaction | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [warning, setWarning] = useState<{ warnings: BalanceWarning[]; saved: Transaction } | null>(null);
  const [params, setParams] = useSearchParams();

  // The bottom-bar add button links here with ?new=1; open the form once accounts exist, then drop the param.
  useEffect(() => {
    if (params.get('new') === '1' && accounts.length > 0) {
      setEditing('new');
      setParams({}, { replace: true });
    }
  }, [params, accounts, setParams]);

  useEffect(() => {
    // Reference data for filters and the form; a load failure just leaves the lists empty.
    listAccounts(1, 100).then((p) => setAccounts(p.items.filter((a) => a.isActive))).catch(() => undefined);
    listCategories({ isActive: true }).then((p) => setCategories(p.items)).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    const f: TransactionFilters = {
      page,
      type: filters.type as TransactionFilters['type'],
      accountId: filters.accountId,
      categoryId: filters.categoryId,
      q: filters.q.trim(),
      ...(filters.from ? { startDate: startOfDayIso(filters.from) } : {}),
      ...(filters.to ? { endDate: endOfDayIso(filters.to) } : {}),
    };
    try {
      setError(null);
      setData(await listTransactions(f));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat transaksi');
    }
  }, [page, filters]);
  useEffect(() => { void load(); }, [load]);

  const setFilter = (k: keyof typeof filters) => (e: { target: { value: string } }) => {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: e.target.value }));
  };

  const save = async (input: TransactionInput) => {
    const res = editing === 'new' ? await createTransaction(input) : editing ? await updateTransaction(editing.id, input) : null;
    setEditing(null);
    setWarning(res ? { warnings: warningsOf(res.meta), saved: res.data } : null);
    await load();
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteTransaction(deleting.id);
      setDeleting(null);
      if (data && data.items.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (err) {
      setDeleting(null);
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus transaksi');
    }
  };

  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '—';
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? '—';
  const currencyOf = (id: string) => accounts.find((a) => a.id === id)?.currency ?? 'IDR';
  const activeFilters = [filters.type, filters.accountId, filters.categoryId, filters.from, filters.to].filter(Boolean).length;
  const visibleCategories = filters.type ? categories.filter((c) => c.type === filters.type) : categories;

  return (
    <Stack spacing={2}>
      <PageHeader title="Transaksi" description="Riwayat pemasukan dan pengeluaran" action={<Button variant="contained" disabled={accounts.length === 0} onClick={() => setEditing('new')}>Tambah transaksi</Button>} />
      {accounts.length === 0 && <Alert severity="info">Buat akun terlebih dahulu sebelum mencatat transaksi.</Alert>}

      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <TextField size="small" label="Cari" value={filters.q} onChange={setFilter('q')} />
        <IconButton aria-label={activeFilters ? `Filter, ${activeFilters} aktif` : 'Filter'} onClick={() => setFilterOpen(true)}>
          <Badge badgeContent={activeFilters} color="primary"><FilterIcon /></Badge>
        </IconButton>
      </Stack>

      {error && <Alert severity="error">{error}</Alert>}
      {!data && !error && <LoadingSkeleton />}
      {data && data.items.length === 0 && <EmptyState message="Tidak ada transaksi yang cocok." />}
      {data?.items.map((t) => (
        <ListCard
          key={t.id}
          leading={t.type === 'INCOME' ? <RoundBadge color="--mui-palette-success-main"><ArrowDownIcon /></RoundBadge> : <RoundBadge color="--mui-palette-error-main"><ArrowUpIcon /></RoundBadge>}
          title={t.description ?? '—'}
          subtitle={`${fmtDate(t.transactionDate)} · ${accountName(t.accountId)}`}
          trailing={<AmountText value={t.amount} currency={currencyOf(t.accountId)} kind={t.type} />}
          actions={
            <>
              <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto', alignSelf: 'center' }}>{categoryName(t.categoryId)}</Typography>
              <Button size="small" aria-label={`Ubah transaksi ${t.description ?? t.id}`} onClick={() => setEditing(t)}>Ubah</Button>
              <Button size="small" color="error" aria-label={`Hapus transaksi ${t.description ?? t.id}`} onClick={() => setDeleting(t)}>Hapus</Button>
            </>
          }
        />
      ))}
      {data && data.meta.totalPages > 1 && <Pagination count={data.meta.totalPages} page={page} onChange={(_, p) => setPage(p)} sx={{ alignSelf: 'center' }} />}

      <BottomSheet open={filterOpen} title="Filter" onClose={() => setFilterOpen(false)}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField select label="Jenis" value={filters.type} onChange={(e) => { setPage(1); setFilters((f) => ({ ...f, type: e.target.value, categoryId: '' })); }}>
            <MenuItem value="">Semua</MenuItem>
            <MenuItem value="INCOME">Pemasukan</MenuItem>
            <MenuItem value="EXPENSE">Pengeluaran</MenuItem>
          </TextField>
          <TextField select label="Akun" value={filters.accountId} onChange={setFilter('accountId')}>
            <MenuItem value="">Semua</MenuItem>
            {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
          </TextField>
          <TextField select label="Kategori" value={filters.categoryId} onChange={setFilter('categoryId')}>
            <MenuItem value="">Semua</MenuItem>
            {visibleCategories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField type="date" label="Dari" value={filters.from} onChange={setFilter('from')} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="date" label="Sampai" value={filters.to} onChange={setFilter('to')} slotProps={{ inputLabel: { shrink: true } }} />
          <Button variant="contained" onClick={() => setFilterOpen(false)}>Terapkan</Button>
        </Stack>
      </BottomSheet>

      {editing && (
        <TransactionDialog
          transaction={editing === 'new' ? null : editing} accounts={accounts} categories={categories}
          onClose={() => setEditing(null)} onSubmit={save}
        />
      )}
      <BalanceWarningSnackbar
        warnings={warning?.warnings ?? []} accounts={accounts} onClose={() => setWarning(null)}
        onEdit={() => { if (warning) setEditing(warning.saved); setWarning(null); }}
      />
      <ConfirmSheet
        open={deleting !== null} title="Hapus transaksi?" message="Transaksi ini tidak lagi dihitung pada saldo akun."
        confirmLabel="Hapus" onConfirm={() => void confirmDelete()} onCancel={() => setDeleting(null)}
      />
    </Stack>
  );
}
