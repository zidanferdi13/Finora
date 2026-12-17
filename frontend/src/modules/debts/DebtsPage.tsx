import { Alert, Box, Button, Chip, FormControl, FormControlLabel, FormHelperText, MenuItem, Paper, Stack, Switch, TextField, Typography } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { FormDialog, isPositiveAmount, todayLocal } from '../../components/FormDialog';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PageHeader } from '../../components/PageHeader';
import { useConfirmAction } from '../../components/useConfirmAction';
import { ProgressBar } from '../../components/ProgressBar';
import { ApiError } from '../../services/api';
import { listAccounts, type Account } from '../accounts/accounts.api';
import { formatMoney } from '../accounts/money';
import { listTransactions, localInputToIso, type Transaction } from '../transactions/transactions.api';
import { TYPE_LABEL, addPayment, createDebt, deleteDebt, listDebts, type Debt, type DebtType } from './debts.api';

const STATUS_LABEL = { ACTIVE: 'Aktif', PAID: 'Lunas', CANCELLED: 'Dibatalkan' } as const;
const percentPaid = (d: Debt) => (Number(d.principalAmount) > 0 ? ((Number(d.paidAmount) / Number(d.principalAmount)) * 100).toFixed(1) : '0.0'); // display only

export function DebtsPage() {
  const [debts, setDebts] = useState<Debt[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState<Debt | null>(null);

  const load = useCallback(async () => {
    try { setError(null); setDebts((await listDebts(1)).items); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Gagal memuat utang'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const { confirm, sheet } = useConfirmAction();

  return (
    <Stack spacing={2}>
      <PageHeader title="Utang" action={<Button variant="contained" onClick={() => setCreating(true)}>Tambah utang</Button>} />
      {error && <Alert severity="error">{error}</Alert>}
      {!debts && !error && <LoadingSkeleton />}
      {debts?.length === 0 && <EmptyState message="Belum ada utang tercatat." />}
      {debts?.map((d) => (
        <Paper key={d.id} sx={{ p: 2 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Box>
              <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>{d.name} <Chip size="small" label={STATUS_LABEL[d.status]} /></Typography>
              <Typography variant="body2" color="text.secondary">{TYPE_LABEL[d.type]}{d.dueDate ? ` · jatuh tempo ${d.dueDate}` : ''}</Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button size="small" disabled={d.status !== 'ACTIVE'} aria-label={`Catat pembayaran ${d.name}`} onClick={() => setPaying(d)}>Bayar</Button>
              <Button size="small" color="error" aria-label={`Hapus utang ${d.name}`}
                onClick={() => confirm('Hapus utang?', `Utang “${d.name}” akan dihapus dari daftar.`, async () => { try { await deleteDebt(d.id); await load(); } catch (e) { setError(e instanceof ApiError ? e.message : 'Gagal menghapus'); } })}>Hapus</Button>
            </Stack>
          </Stack>
          <Typography variant="body2" sx={{ mt: 1 }}>
            Dibayar {formatMoney(d.paidAmount, 'IDR')} dari {formatMoney(d.principalAmount, 'IDR')} · sisa {formatMoney(d.remainingAmount, 'IDR')}
          </Typography>
          <ProgressBar percent={percentPaid(d)} color="success.main" label={`${d.name} ${percentPaid(d)}%`} />
        </Paper>
      ))}
      {creating && <DebtDialog onClose={() => setCreating(false)} onSaved={async () => { setCreating(false); await load(); }} />}
      {paying && <PaymentDialog debt={paying} onClose={() => setPaying(null)} onSaved={async () => { setPaying(null); await load(); }} />}
      {sheet}
    </Stack>
  );
}

function DebtDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<DebtType>('PERSONAL');
  const [principal, setPrincipal] = useState('');
  const [start, setStart] = useState(todayLocal());
  const [due, setDue] = useState('');
  const dueBad = due !== '' && due < start;
  return (
    <FormDialog title="Utang baru" valid={name.trim() !== '' && isPositiveAmount(principal) && start !== '' && !dueBad} onClose={onClose}
      onSubmit={async () => { await createDebt({ name: name.trim(), type, principalAmount: principal.trim(), startDate: start, dueDate: due || null }); await onSaved(); }}>
      <TextField required label="Nama" value={name} onChange={(e) => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
      <TextField select label="Jenis" value={type} onChange={(e) => setType(e.target.value as DebtType)}>
        {(Object.keys(TYPE_LABEL) as DebtType[]).map((t) => <MenuItem key={t} value={t}>{TYPE_LABEL[t]}</MenuItem>)}
      </TextField>
      <TextField required label="Pokok utang" value={principal} onChange={(e) => setPrincipal(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
      <TextField required type="date" label="Tanggal mulai" value={start} onChange={(e) => setStart(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
      <TextField type="date" label="Jatuh tempo" value={due} onChange={(e) => setDue(e.target.value)} error={dueBad} helperText={dueBad ? 'Tidak boleh sebelum tanggal mulai' : undefined} slotProps={{ inputLabel: { shrink: true } }} />
    </FormDialog>
  );
}

function PaymentDialog({ debt, onClose, onSaved }: { debt: Debt; onClose: () => void; onSaved: () => Promise<void> }) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [txId, setTxId] = useState('');
  const [expenses, setExpenses] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [book, setBook] = useState(true); // default: the server records the expense, so the balance can't be forgotten
  const [accountId, setAccountId] = useState('');
  useEffect(() => {
    listTransactions({ page: 1, type: 'EXPENSE' }, 50).then((p) => setExpenses(p.items)).catch(() => undefined);
    listAccounts(1, 100).then((p) => {
      const active = p.items.filter((a) => a.isActive);
      setAccounts(active);
      setAccountId((cur) => cur || active[0]?.id || '');
    }).catch(() => undefined);
  }, []);
  return (
    <FormDialog title={`Pembayaran — ${debt.name}`} valid={isPositiveAmount(amount) && date !== '' && (!book || accountId !== '')} onClose={onClose}
      onSubmit={async () => {
        const link = book ? { createExpense: { accountId } } : { transactionId: txId || null };
        await addPayment(debt.id, amount.trim(), localInputToIso(`${date}T12:00`), link);
        await onSaved();
      }}>
      <Alert severity="info">Sisa utang {formatMoney(debt.remainingAmount, 'IDR')}.</Alert>
      <TextField required label="Jumlah" value={amount} onChange={(e) => setAmount(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
      <TextField required type="date" label="Tanggal" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
      <FormControl>
        <FormControlLabel
          control={<Switch checked={book} onChange={(e) => setBook(e.target.checked)} slotProps={{ input: { 'aria-describedby': 'book-help' } }} />}
          label="Catat sebagai pengeluaran dari akun"
        />
        <FormHelperText id="book-help">
          {book ? 'Saldo akun akan berkurang sebesar jumlah bayar.' : 'Hanya mencatat progres utang. Saldo akun tidak berubah.'}
        </FormHelperText>
      </FormControl>
      {book ? (
        <TextField select required label="Akun sumber dana" value={accountId} onChange={(e) => setAccountId(e.target.value)}
          error={accounts.length === 0} helperText={accounts.length === 0 ? 'Belum ada akun aktif' : undefined}>
          {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
        </TextField>
      ) : (
        <TextField select label="Tautkan transaksi pengeluaran (opsional)" value={txId} onChange={(e) => setTxId(e.target.value)}
          helperText="Jika uangnya sudah tercatat sebagai pengeluaran, tautkan agar tidak dihitung dua kali.">
          <MenuItem value="">Tidak ditautkan</MenuItem>
          {expenses.map((t) => <MenuItem key={t.id} value={t.id}>{(t.description ?? 'Tanpa deskripsi')} — {formatMoney(t.amount, 'IDR')}</MenuItem>)}
        </TextField>
      )}
    </FormDialog>
  );
}
