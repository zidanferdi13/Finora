import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { FormDialog, isPositiveAmount, todayLocal } from '../../components/FormDialog';
import { EmptyState } from '../../components/EmptyState';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PageHeader } from '../../components/PageHeader';
import { useConfirmAction } from '../../components/useConfirmAction';
import { GoalProgressCard } from './GoalProgressCard';
import { ApiError } from '../../services/api';
import { listAccounts, type Account } from '../accounts/accounts.api';
import { localInputToIso } from '../transactions/transactions.api';
import { addContribution, createGoal, deleteGoal, listGoals, updateGoal, type Goal } from './savings.api';

export function SavingsPage() {
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [contributing, setContributing] = useState<Goal | null>(null);

  const load = useCallback(async () => {
    try { setError(null); setGoals((await listGoals(1)).items); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Gagal memuat target tabungan'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const act = (fn: () => Promise<unknown>) => async () => {
    try { await fn(); await load(); } catch (e) { setError(e instanceof ApiError ? e.message : 'Aksi gagal'); }
  };

  const { confirm, sheet } = useConfirmAction();

  return (
    <Stack spacing={2}>
      <PageHeader title="Tabungan" action={<Button variant="contained" onClick={() => setCreating(true)}>Tambah target</Button>} />
      <Alert severity="info">Kontribusi hanya alokasi ke target; tidak mengubah saldo akun. Pindahkan dana nyata lewat Transfer.</Alert>
      {error && <Alert severity="error">{error}</Alert>}
      {!goals && !error && <LoadingSkeleton />}
      {goals?.length === 0 && <EmptyState message="Belum ada target tabungan." />}
      {goals?.map((g) => (
        <GoalProgressCard key={g.id} goal={g} onContribute={() => setContributing(g)}
          onComplete={act(() => updateGoal(g.id, { status: 'COMPLETED' }))} onDelete={() => confirm('Hapus target?', `Target “${g.name}” akan dihapus dari daftar. Saldo akun tidak berubah.`, act(() => deleteGoal(g.id)))} />
      ))}
      {creating && <GoalDialog onClose={() => setCreating(false)} onSaved={async () => { setCreating(false); await load(); }} />}
      {contributing && <ContributionDialog goal={contributing} onClose={() => setContributing(null)} onSaved={async () => { setContributing(null); await load(); }} />}
      {sheet}
    </Stack>
  );
}

function GoalDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [date, setDate] = useState('');
  return (
    <FormDialog title="Target tabungan baru" valid={name.trim() !== '' && isPositiveAmount(target)} onClose={onClose}
      onSubmit={async () => { await createGoal({ name: name.trim(), targetAmount: target.trim(), targetDate: date || null }); await onSaved(); }}>
      <TextField required label="Nama" value={name} onChange={(e) => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
      <TextField required label="Target nominal" value={target} onChange={(e) => setTarget(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
      <TextField type="date" label="Tanggal target" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
    </FormDialog>
  );
}

function ContributionDialog({ goal, onClose, onSaved }: { goal: Goal; onClose: () => void; onSaved: () => Promise<void> }) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState('');
  useEffect(() => {
    listAccounts(1, 100).then((p) => setAccounts(p.items.filter((a) => a.isActive))).catch(() => undefined);
  }, []);
  return (
    <FormDialog title={`Kontribusi — ${goal.name}`} valid={isPositiveAmount(amount) && date !== ''} onClose={onClose}
      onSubmit={async () => { await addContribution(goal.id, amount.trim(), localInputToIso(`${date}T12:00`), accountId || null); await onSaved(); }}>
      <TextField required label="Jumlah" value={amount} onChange={(e) => setAmount(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
      <TextField required type="date" label="Tanggal" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
      <TextField select label="Akun sumber dana (opsional)" value={accountId} onChange={(e) => setAccountId(e.target.value)}
        helperText={<>Tidak mengurangi saldo akun. Akun ini hanya menandai sumber dana yang dialokasikan. Untuk memindahkan uang sungguhan, gunakan menu <RouterLink to="/transfers">Transfer</RouterLink>.</>}>
        <MenuItem value="">Tidak ditandai</MenuItem>
        {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
      </TextField>
    </FormDialog>
  );
}
