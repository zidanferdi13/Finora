import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { ApiError } from '../../services/api';
import type { Account } from '../accounts/accounts.api';
import { isoToLocalInput, localInputToIso } from '../transactions/transactions.api';
import type { Transfer, TransferInput } from './transfers.api';

const AMOUNT_RE = /^\d{1,18}(\.\d{1,2})?$/;

interface Props {
  transfer: Transfer | null;
  accounts: Account[];
  onClose: () => void;
  onSubmit: (input: TransferInput) => Promise<void>;
}

export function TransferDialog({ transfer, accounts, onClose, onSubmit }: Props) {
  const [source, setSource] = useState(transfer?.sourceAccountId ?? accounts[0]?.id ?? '');
  const [dest, setDest] = useState(transfer?.destinationAccountId ?? '');
  const [amount, setAmount] = useState(transfer?.amount ?? '');
  const [date, setDate] = useState(isoToLocalInput(transfer?.transferDate ?? new Date().toISOString()));
  const [description, setDescription] = useState(transfer?.description ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const currency = (id: string) => accounts.find((a) => a.id === id)?.currency;
  const sameAccount = source !== '' && source === dest;
  const mismatch = source !== '' && dest !== '' && !sameAccount && currency(source) !== currency(dest);
  const amountInvalid = amount !== '' && (!AMOUNT_RE.test(amount.trim()) || !/[1-9]/.test(amount));
  const valid = source && dest && !sameAccount && !mismatch && amount !== '' && !amountInvalid && date !== '';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        sourceAccountId: source, destinationAccountId: dest, amount: amount.trim(),
        transferDate: localInputToIso(date), description: description.trim() || null,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tidak dapat terhubung ke server');
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" component="form" onSubmit={submit}>
      <DialogTitle>{transfer ? 'Ubah transfer' : 'Transfer baru'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField select required label="Dari akun" value={source} onChange={(e) => setSource(e.target.value)}>
            {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
          </TextField>
          <TextField
            select required label="Ke akun" value={dest} onChange={(e) => setDest(e.target.value)}
            error={sameAccount || mismatch}
            helperText={sameAccount ? 'Akun asal dan tujuan harus berbeda' : mismatch ? 'Mata uang kedua akun harus sama' : undefined}
          >
            {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
          </TextField>
          <TextField
            required label="Jumlah" value={amount} onChange={(e) => setAmount(e.target.value)}
            error={amountInvalid} helperText={amountInvalid ? 'Angka positif, maksimal 2 desimal, mis. 500000' : undefined}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
          <TextField required label="Tanggal" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Deskripsi" value={description} onChange={(e) => setDescription(e.target.value)} slotProps={{ htmlInput: { maxLength: 255 } }} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Batal</Button>
        <Button type="submit" variant="contained" disabled={busy || !valid}>Simpan</Button>
      </DialogActions>
    </Dialog>
  );
}
