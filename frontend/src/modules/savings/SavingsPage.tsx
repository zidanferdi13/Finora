import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { FormDialog, isPositiveAmount, todayLocal } from '../../components/FormDialog';
import { EmptyState } from '../../components/EmptyState';
import { PageHeader } from '../../components/PageHeader';
import { ProgressBar } from '../../components/ProgressBar';
import { ApiError } from '../../services/api';
import { formatMoney } from '../accounts/money';
import { localInputToIso } from '../transactions/transactions.api';
import { addContribution, createGoal, deleteGoal, listGoals, updateGoal, type Goal } from './savings.api';

const STATUS_LABEL = { ACTIVE: 'Aktif', COMPLETED: 'Tercapai', CANCELLED: 'Dibatalkan' } as const;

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

  return (
    <Stack spacing={2}>
      <PageHeader title="Tabungan" action={<Button variant="contained" onClick={() => setCreating(true)}>Tambah target</Button>} />
      <Alert severity="info">Kontribusi hanya alokasi ke target; tidak mengubah saldo akun. Pindahkan dana nyata lewat Transfer.</Alert>
      {error && <Alert severity="error">{error}</Alert>}
      {!goals && !error && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress aria-label="Memuat" /></Box>}
      {goals?.length === 0 && <EmptyState message="Belum ada target tabungan." />}
      {goals?.map((g) => (
        <Paper key={g.id} sx={{ p: 2 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Box>
              <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>{g.name} <Chip size="small" label={STATUS_LABEL[g.status]} /></Typography>
              {g.targetDate && <Typography variant="body2" color="text.secondary">Target {g.targetDate}</Typography>}
            </Box>
            <Stack direction="row" spacing={1}>
              <Button size="small" disabled={g.status !== 'ACTIVE'} aria-label={`Tambah kontribusi ${g.name}`} onClick={() => setContributing(g)}>Kontribusi</Button>
              {g.status === 'ACTIVE' && <Button size="small" onClick={act(() => updateGoal(g.id, { status: 'COMPLETED' }))}>Tandai tercapai</Button>}
              <Button size="small" color="error" aria-label={`Hapus target ${g.name}`} onClick={act(() => deleteGoal(g.id))}>Hapus</Button>
            </Stack>
          </Stack>
          <Typography variant="body2" sx={{ mt: 1 }}>
            {formatMoney(g.savedAmount, 'IDR')} / {formatMoney(g.targetAmount, 'IDR')} ({g.percent}%) · sisa {formatMoney(g.remainingAmount, 'IDR')}
          </Typography>
          <ProgressBar percent={g.percent} color="success.main" label={`${g.name} ${g.percent}%`} />
        </Paper>
      ))}
      {creating && <GoalDialog onClose={() => setCreating(false)} onSaved={async () => { setCreating(false); await load(); }} />}
      {contributing && <ContributionDialog goal={contributing} onClose={() => setContributing(null)} onSaved={async () => { setContributing(null); await load(); }} />}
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
  return (
    <FormDialog title={`Kontribusi — ${goal.name}`} valid={isPositiveAmount(amount) && date !== ''} onClose={onClose}
      onSubmit={async () => { await addContribution(goal.id, amount.trim(), localInputToIso(`${date}T12:00`)); await onSaved(); }}>
      <TextField required label="Jumlah" value={amount} onChange={(e) => setAmount(e.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
      <TextField required type="date" label="Tanggal" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
    </FormDialog>
  );
}
