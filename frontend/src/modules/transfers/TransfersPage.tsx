import { Alert, Box, Button, Pagination, Stack } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { AmountText } from '../../components/AmountText';
import { BalanceWarningSnackbar, warningsOf, type BalanceWarning } from '../../components/BalanceWarningSnackbar';
import { ConfirmSheet } from '../../components/ConfirmSheet';
import { EmptyState } from '../../components/EmptyState';
import { ListCard } from '../../components/ListCard';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PageHeader } from '../../components/PageHeader';
import { ApiError, type Page } from '../../services/api';
import { listAccounts, type Account } from '../accounts/accounts.api';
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
  const [warnings, setWarnings] = useState<BalanceWarning[]>([]);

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
    const res = editing === 'new' ? await createTransfer(input) : editing ? await updateTransfer(editing.id, input) : null;
    setEditing(null);
    setWarnings(res ? warningsOf(res.meta) : []);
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
      <PageHeader title="Transfer" action={<Button variant="contained" disabled={active.length < 2} onClick={() => setEditing('new')}>Tambah transfer</Button>} />
      {accounts.length > 0 && active.length < 2 && <Alert severity="info">Butuh minimal dua akun aktif untuk transfer.</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      {!data && !error && <LoadingSkeleton />}
      {data && data.items.length === 0 && <EmptyState message="Belum ada transfer." />}
      {data?.items.map((t) => (
        <ListCard
          key={t.id}
          title={t.description ?? '—'}
          subtitle={`${fmtDate(t.transferDate)} · ${name(t.sourceAccountId)} → ${name(t.destinationAccountId)}`}
          trailing={<AmountText value={t.amount} currency={accounts.find((a) => a.id === t.sourceAccountId)?.currency ?? 'IDR'} />}
          actions={
            <>
              <Button size="small" aria-label={`Ubah transfer ${t.description ?? t.id}`} onClick={() => setEditing(t)}>Ubah</Button>
              <Button size="small" color="error" aria-label={`Hapus transfer ${t.description ?? t.id}`} onClick={() => setDeleting(t)}>Hapus</Button>
            </>
          }
        />
      ))}
      {data && data.meta.totalPages > 1 && <Pagination count={data.meta.totalPages} page={page} onChange={(_, p) => setPage(p)} sx={{ alignSelf: 'center' }} />}

      {editing && (
        <TransferDialog
          transfer={editing === 'new' ? null : editing}
          accounts={editing === 'new' ? active : accounts}
          onClose={() => setEditing(null)} onSubmit={save}
        />
      )}
      <BalanceWarningSnackbar warnings={warnings} accounts={accounts} onClose={() => setWarnings([])} />
      <ConfirmSheet
        open={deleting !== null} title="Hapus transfer?" confirmLabel="Hapus"
        message="Saldo kedua akun akan dikembalikan seperti sebelum transfer."
        onConfirm={() => void confirmDelete()} onCancel={() => setDeleting(null)}
      />
    </Stack>
  );
}
