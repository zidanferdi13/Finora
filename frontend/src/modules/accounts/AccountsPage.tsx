import { Alert, Box, Button, IconButton, Pagination, Stack } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { AmountText } from '../../components/AmountText';
import { ConfirmSheet } from '../../components/ConfirmSheet';
import { EmptyState } from '../../components/EmptyState';
import { AccountCard } from '../../components/AccountCard';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PageHeader } from '../../components/PageHeader';
import { ApiError, type Page } from '../../services/api';
import { AccountDialog } from './AccountDialog';
import { ReconcileDialog } from './ReconcileDialog';
import {
  TYPE_LABEL, createAccount, deleteAccount, listAccounts, reconcileAccount, updateAccount, type Account, type AccountInput,
} from './accounts.api';
import { formatMoney } from './money';

export function AccountsPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<Account> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Account | null>(null);
  const [reconciling, setReconciling] = useState<Account | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  const reconcile = async (actualBalance: string) => {
    const r = await reconcileAccount(reconciling!.id, actualBalance);
    setReconciling(null);
    setNotice(r.adjustment ? 'Saldo disesuaikan' : 'Saldo sudah sesuai');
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
      <PageHeader title="Akun" description="Rekening bank, e-wallet, dan tunai" action={<Button variant="contained" onClick={() => setEditing('new')}>Tambah akun</Button>} />
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success" onClose={() => setNotice(null)}>{notice}</Alert>}
      {!data && !error && <LoadingSkeleton />}
      {data && data.items.length === 0 && <EmptyState message="Belum ada akun. Tambahkan akun pertama Anda." />}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
      {data?.items.map((a) => (
        <AccountCard
          key={a.id}
          name={a.name}
          color={a.color}
          inactive={!a.isActive}
          subtitle={[TYPE_LABEL[a.type], a.institution, a.isActive ? 'Aktif' : 'Nonaktif'].filter(Boolean).join(' · ')}
          balance={<AmountText value={a.currentBalance} currency={a.currency} />}
          note={/[1-9]/.test(a.allocatedToSavings) ? `Dialokasikan ${formatMoney(a.allocatedToSavings, a.currency)} · Bebas ${formatMoney(a.availableBalance, a.currency)}` : undefined}
          actions={
            <>
              <IconButton size="small" aria-label={`Ubah ${a.name}`} onClick={() => setEditing(a)}>✎</IconButton>
              {a.isActive && <Button size="small" aria-label={`Sesuaikan saldo ${a.name}`} onClick={() => setReconciling(a)}>Sesuaikan saldo</Button>}
              <Button size="small" onClick={() => void toggleActive(a)}>{a.isActive ? 'Nonaktifkan' : 'Aktifkan'}</Button>
              <Button size="small" color="error" onClick={() => setDeleting(a)} aria-label={`Hapus ${a.name}`}>Hapus</Button>
            </>
          }
        />
      ))}
      </Box>
      {data && data.meta.totalPages > 1 && (
        <Pagination count={data.meta.totalPages} page={page} onChange={(_, p) => setPage(p)} sx={{ alignSelf: 'center' }} />
      )}
      {editing && (
        <AccountDialog account={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSubmit={save} />
      )}
      {reconciling && <ReconcileDialog account={reconciling} onClose={() => setReconciling(null)} onSubmit={reconcile} />}
      <ConfirmSheet
        open={deleting !== null} title="Hapus akun?" confirmLabel="Hapus"
        message={`Akun “${deleting?.name ?? ''}” akan disembunyikan. Riwayat keuangan tetap tersimpan.`}
        onConfirm={() => void confirmDelete()} onCancel={() => setDeleting(null)}
      />
    </Stack>
  );
}
