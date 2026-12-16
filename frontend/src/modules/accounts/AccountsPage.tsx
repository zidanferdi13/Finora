import { Alert, Box, Button, CircularProgress, IconButton, Pagination, Stack } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { AmountText } from '../../components/AmountText';
import { ConfirmSheet } from '../../components/ConfirmSheet';
import { EmptyState } from '../../components/EmptyState';
import { ListCard } from '../../components/ListCard';
import { PageHeader } from '../../components/PageHeader';
import { ApiError, type Page } from '../../services/api';
import { AccountDialog } from './AccountDialog';
import {
  TYPE_LABEL, createAccount, deleteAccount, listAccounts, updateAccount, type Account, type AccountInput,
} from './accounts.api';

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
      <PageHeader title="Akun" action={<Button variant="contained" onClick={() => setEditing('new')}>Tambah akun</Button>} />
      {error && <Alert severity="error">{error}</Alert>}
      {!data && !error && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress aria-label="Memuat" /></Box>}
      {data && data.items.length === 0 && <EmptyState message="Belum ada akun. Tambahkan akun pertama Anda." />}
      {data?.items.map((a) => (
        <ListCard
          key={a.id}
          title={a.name}
          subtitle={[TYPE_LABEL[a.type], a.institution, a.isActive ? 'Aktif' : 'Nonaktif'].filter(Boolean).join(' · ')}
          trailing={<AmountText value={a.currentBalance} currency={a.currency} />}
          actions={
            <>
              <IconButton size="small" aria-label={`Ubah ${a.name}`} onClick={() => setEditing(a)}>✎</IconButton>
              <Button size="small" onClick={() => void toggleActive(a)}>{a.isActive ? 'Nonaktifkan' : 'Aktifkan'}</Button>
              <Button size="small" color="error" onClick={() => setDeleting(a)} aria-label={`Hapus ${a.name}`}>Hapus</Button>
            </>
          }
        />
      ))}
      {data && data.meta.totalPages > 1 && (
        <Pagination count={data.meta.totalPages} page={page} onChange={(_, p) => setPage(p)} sx={{ alignSelf: 'center' }} />
      )}
      {editing && (
        <AccountDialog account={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSubmit={save} />
      )}
      <ConfirmSheet
        open={deleting !== null} title="Hapus akun?" confirmLabel="Hapus"
        message={`Akun “${deleting?.name ?? ''}” akan disembunyikan. Riwayat keuangan tetap tersimpan.`}
        onConfirm={() => void confirmDelete()} onCancel={() => setDeleting(null)}
      />
    </Stack>
  );
}
