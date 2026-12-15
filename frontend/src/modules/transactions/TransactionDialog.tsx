import {
  Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup,
} from '@mui/material';
import { useMemo, useState, type FormEvent } from 'react';
import { ApiError } from '../../services/api';
import type { Account } from '../accounts/accounts.api';
import type { Category, CategoryType } from '../categories/categories.api';
import { type Transaction, type TransactionInput, isoToLocalInput, localInputToIso } from './transactions.api';

const AMOUNT_RE = /^\d{1,18}(\.\d{1,2})?$/;

interface Props {
  transaction: Transaction | null;
  accounts: Account[];
  categories: Category[];
  onClose: () => void;
  onSubmit: (input: TransactionInput) => Promise<void>;
}

export function TransactionDialog({ transaction, accounts, categories, onClose, onSubmit }: Props) {
  const [type, setType] = useState<CategoryType>(transaction?.type ?? 'EXPENSE');
  const [accountId, setAccountId] = useState(transaction?.accountId ?? accounts[0]?.id ?? '');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? '');
  const [amount, setAmount] = useState(transaction?.amount ?? '');
  const [date, setDate] = useState(isoToLocalInput(transaction?.transactionDate ?? new Date().toISOString()));
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [notes, setNotes] = useState(transaction?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const typed = useMemo(() => categories.filter((c) => c.type === type), [categories, type]);
  const amountInvalid = amount !== '' && (!AMOUNT_RE.test(amount.trim()) || !/[1-9]/.test(amount));
  const valid = accountId && categoryId && amount !== '' && !amountInvalid && date !== '';

  const changeType = (t: CategoryType | null) => {
    if (!t || t === type) return;
    setType(t);
    setCategoryId(''); // a category only fits one type
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        accountId, categoryId, type, amount: amount.trim(), transactionDate: localInputToIso(date),
        description: description.trim() || null, notes: notes.trim() || null,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tidak dapat terhubung ke server');
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" component="form" onSubmit={submit}>
      <DialogTitle>{transaction ? 'Ubah transaksi' : 'Transaksi baru'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <ToggleButtonGroup exclusive fullWidth value={type} onChange={(_, v: CategoryType | null) => changeType(v)} aria-label="Jenis transaksi">
            <ToggleButton value="EXPENSE">Pengeluaran</ToggleButton>
            <ToggleButton value="INCOME">Pemasukan</ToggleButton>
          </ToggleButtonGroup>
          <TextField select required label="Akun" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
          </TextField>
          <TextField select required label="Kategori" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {typed.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField
            required label="Jumlah" value={amount} onChange={(e) => setAmount(e.target.value)}
            error={amountInvalid} helperText={amountInvalid ? 'Angka positif, maksimal 2 desimal, mis. 125000.50' : undefined}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
          <TextField required label="Tanggal" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Deskripsi" value={description} onChange={(e) => setDescription(e.target.value)} slotProps={{ htmlInput: { maxLength: 255 } }} />
          <TextField label="Catatan" multiline minRows={2} value={notes} onChange={(e) => setNotes(e.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Batal</Button>
        <Button type="submit" variant="contained" disabled={busy || !valid}>Simpan</Button>
      </DialogActions>
    </Dialog>
  );
}
