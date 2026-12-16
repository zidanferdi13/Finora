import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  Pagination, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, type Page } from '../../services/api';
import { listAccounts, type Account } from '../accounts/accounts.api';
import { formatMoney } from '../accounts/money';
import { TransferDialog } from './TransferDialog';
import {
  createTransfer, deleteTransfer, listTransfers, updateTransfer, type Transfer, type TransferInput,
} from './transfers.api';

const fmtDate = (iso: string) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export function TransfersPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<Transfer> | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Transfer | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Transfer | null>(null);

  useEffect(() => {
    listAccounts(1, 100).then((p) => setAccounts(p.items)).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await listTransfers(page));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat transfer');
    }
  }, [page]);
  useEffect(() => { void load(); }, [load]);

  const save = async (input: TransferInput) => {
    if (editing === 'new') await createTransfer(input);
    else if (editing) await updateTransfer(editing.id, input);
    setEditing(null);
    await load();
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteTransfer(deleting.id);
      setDeleting(null);
      if (data && data.items.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (err) {
      setDeleting(null);
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus transfer');
    }
  };

  const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? '—';
  const active = accounts.filter((a) => a.isActive);

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h5" component="h1">Transfer</Typography>
        <Button variant="contained" disabled={active.length < 2} onClick={() => setEditing('new')}>Tambah transfer</Button>
      </Stack>
      {accounts.length > 0 && active.length < 2 && <Alert severity="info">Butuh minimal dua akun aktif untuk transfer.</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      {!data && !error && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress aria-label="Memuat" /></Box>}
      {data && data.items.length === 0 && <Alert severity="info">Belum ada transfer.</Alert>}
      {data && data.items.length > 0 && (
        <Paper sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Tanggal</TableCell><TableCell>Deskripsi</TableCell><TableCell>Dari</TableCell>
                <TableCell>Ke</TableCell><TableCell align="right">Jumlah</TableCell><TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((t) => (
                <TableRow key={t.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDate(t.transferDate)}</TableCell>
                  <TableCell>{t.description ?? '—'}</TableCell>
                  <TableCell>{name(t.sourceAccountId)}</TableCell>
                  <TableCell>{name(t.destinationAccountId)}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {formatMoney(t.amount, accounts.find((a) => a.id === t.sourceAccountId)?.currency ?? 'IDR')}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Button size="small" aria-label={`Ubah transfer ${t.description ?? t.id}`} onClick={() => setEditing(t)}>Ubah</Button>
                    <Button size="small" color="error" aria-label={`Hapus transfer ${t.description ?? t.id}`} onClick={() => setDeleting(t)}>Hapus</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
      {data && data.meta.totalPages > 1 && <Pagination count={data.meta.totalPages} page={page} onChange={(_, p) => setPage(p)} />}

      {editing && (
        <TransferDialog
          transfer={editing === 'new' ? null : editing}
          accounts={editing === 'new' ? active : accounts}
          onClose={() => setEditing(null)} onSubmit={save}
        />
      )}
      <Dialog open={deleting !== null} onClose={() => setDeleting(null)}>
        <DialogTitle>Hapus transfer?</DialogTitle>
        <DialogContent><DialogContentText>Saldo kedua akun akan dikembalikan seperti sebelum transfer.</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>Batal</Button>
          <Button color="error" onClick={() => void confirmDelete()}>Hapus</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
