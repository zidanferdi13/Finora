import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  MenuItem, Pagination, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, type Page } from '../../services/api';
import { listAccounts, type Account } from '../accounts/accounts.api';
import { formatMoney } from '../accounts/money';
import { listCategories, type Category } from '../categories/categories.api';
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
    if (editing === 'new') await createTransaction(input);
    else if (editing) await updateTransaction(editing.id, input);
    setEditing(null);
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
  const visibleCategories = filters.type ? categories.filter((c) => c.type === filters.type) : categories;

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h5" component="h1">Transaksi</Typography>
        <Button variant="contained" disabled={accounts.length === 0} onClick={() => setEditing('new')}>Tambah transaksi</Button>
      </Stack>
      {accounts.length === 0 && <Alert severity="info">Buat akun terlebih dahulu sebelum mencatat transaksi.</Alert>}

      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <TextField size="small" label="Cari" value={filters.q} onChange={setFilter('q')} />
          <TextField size="small" select label="Jenis" value={filters.type} onChange={(e) => { setPage(1); setFilters((f) => ({ ...f, type: e.target.value, categoryId: '' })); }} sx={{ minWidth: 140 }}>
            <MenuItem value="">Semua</MenuItem>
            <MenuItem value="INCOME">Pemasukan</MenuItem>
            <MenuItem value="EXPENSE">Pengeluaran</MenuItem>
          </TextField>
          <TextField size="small" select label="Akun" value={filters.accountId} onChange={setFilter('accountId')} sx={{ minWidth: 160 }}>
            <MenuItem value="">Semua</MenuItem>
            {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Kategori" value={filters.categoryId} onChange={setFilter('categoryId')} sx={{ minWidth: 160 }}>
            <MenuItem value="">Semua</MenuItem>
            {visibleCategories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField size="small" type="date" label="Dari" value={filters.from} onChange={setFilter('from')} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField size="small" type="date" label="Sampai" value={filters.to} onChange={setFilter('to')} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
      </Paper>

      {error && <Alert severity="error">{error}</Alert>}
      {!data && !error && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress aria-label="Memuat" /></Box>}
      {data && data.items.length === 0 && <Alert severity="info">Tidak ada transaksi yang cocok.</Alert>}
      {data && data.items.length > 0 && (
        <Paper sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Tanggal</TableCell><TableCell>Deskripsi</TableCell><TableCell>Kategori</TableCell>
                <TableCell>Akun</TableCell><TableCell align="right">Jumlah</TableCell><TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((t) => (
                <TableRow key={t.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDate(t.transactionDate)}</TableCell>
                  <TableCell>{t.description ?? '—'}</TableCell>
                  <TableCell>{categoryName(t.categoryId)}</TableCell>
                  <TableCell>{accountName(t.accountId)}</TableCell>
                  <TableCell align="right" sx={{ color: t.type === 'INCOME' ? 'success.main' : 'error.main', whiteSpace: 'nowrap' }}>
                    {t.type === 'INCOME' ? '+' : '−'}{formatMoney(t.amount, currencyOf(t.accountId))}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Button size="small" aria-label={`Ubah transaksi ${t.description ?? t.id}`} onClick={() => setEditing(t)}>Ubah</Button>
                    <Button size="small" color="error" aria-label={`Hapus transaksi ${t.description ?? t.id}`} onClick={() => setDeleting(t)}>Hapus</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
      {data && data.meta.totalPages > 1 && <Pagination count={data.meta.totalPages} page={page} onChange={(_, p) => setPage(p)} />}

      {editing && (
        <TransactionDialog
          transaction={editing === 'new' ? null : editing} accounts={accounts} categories={categories}
          onClose={() => setEditing(null)} onSubmit={save}
        />
      )}
      <Dialog open={deleting !== null} onClose={() => setDeleting(null)}>
        <DialogTitle>Hapus transaksi?</DialogTitle>
        <DialogContent><DialogContentText>Transaksi ini tidak lagi dihitung pada saldo akun.</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>Batal</Button>
          <Button color="error" onClick={() => void confirmDelete()}>Hapus</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
