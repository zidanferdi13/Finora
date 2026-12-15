import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText,
  DialogTitle, IconButton, Pagination, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, type Page } from '../../services/api';
import { AccountDialog } from './AccountDialog';
import {
  TYPE_LABEL, createAccount, deleteAccount, listAccounts, updateAccount, type Account, type AccountInput,
} from './accounts.api';
import { formatMoney } from './money';

export function AccountsPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<Account> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await listAccounts(page));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat akun');
    }
  }, [page]);

  useEffect(() => { void load(); }, [load]);

  const save = async (input: AccountInput) => {
    if (editing === 'new') await createAccount(input);
    else if (editing) await updateAccount(editing.id, input);
    setEditing(null);
    await load();
  };

  const toggleActive = async (a: Account) => {
    try {
      await updateAccount(a.id, { isActive: !a.isActive });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memperbarui akun');
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteAccount(deleting.id);
      setDeleting(null);
      // Step back a page if we just removed the last row of the final page.
      if (data && data.items.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (err) {
      setDeleting(null);
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus akun');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <Typography variant="h5" component="h1">Akun</Typography>
        <Button variant="contained" onClick={() => setEditing('new')}>Tambah akun</Button>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {!data && !error && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress aria-label="Memuat" /></Box>}
      {data && data.items.length === 0 && (
        <Alert severity="info">Belum ada akun. Tambahkan akun pertama Anda.</Alert>
      )}
      {data && data.items.length > 0 && (
        <Paper sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Nama</TableCell><TableCell>Jenis</TableCell>
                <TableCell align="right">Saldo awal</TableCell><TableCell>Status</TableCell><TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    {a.name}
                    {a.institution && <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>{a.institution}</Typography>}
                  </TableCell>
                  <TableCell>{TYPE_LABEL[a.type]}</TableCell>
                  <TableCell align="right">{formatMoney(a.openingBalance, a.currency)}</TableCell>
                  <TableCell><Chip size="small" label={a.isActive ? 'Aktif' : 'Nonaktif'} color={a.isActive ? 'success' : 'default'} /></TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <IconButton size="small" aria-label={`Ubah ${a.name}`} onClick={() => setEditing(a)}>✎</IconButton>
                    <Button size="small" onClick={() => void toggleActive(a)}>{a.isActive ? 'Nonaktifkan' : 'Aktifkan'}</Button>
                    <Button size="small" color="error" onClick={() => setDeleting(a)} aria-label={`Hapus ${a.name}`}>Hapus</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
      {data && data.meta.totalPages > 1 && (
        <Pagination count={data.meta.totalPages} page={page} onChange={(_, p) => setPage(p)} />
      )}
      {editing && (
        <AccountDialog account={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSubmit={save} />
      )}
      <Dialog open={deleting !== null} onClose={() => setDeleting(null)}>
        <DialogTitle>Hapus akun?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Akun “{deleting?.name}” akan disembunyikan. Riwayat keuangan tetap tersimpan.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>Batal</Button>
          <Button color="error" onClick={() => void confirmDelete()}>Hapus</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
