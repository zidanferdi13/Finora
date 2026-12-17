import { Alert, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { FormDialog } from '../../components/FormDialog';
import type { Account } from './accounts.api';
import { diffMoney, formatMoney, isMoney } from './money';

interface Props { account: Account; onClose: () => void; onSubmit: (actualBalance: string) => Promise<void> }

/** Compare the recorded balance with the real one and book only the difference as a correction. */
export function ReconcileDialog({ account, onClose, onSubmit }: Props) {
  const [actual, setActual] = useState('');
  const valid = isMoney(actual);
  const diff = valid ? diffMoney(actual.trim(), account.currentBalance) : null;
  const preview = diff === null ? null : /[1-9]/.test(diff)
    ? `Akan dicatat ${diff.startsWith('-') ? 'pengeluaran' : 'pemasukan'} koreksi ${formatMoney(diff.replace('-', ''), account.currency)}.`
    : 'Saldo sudah sesuai. Tidak ada yang dicatat.';
  return (
    <FormDialog title={`Sesuaikan saldo — ${account.name}`} valid={valid} onClose={onClose} onSubmit={() => onSubmit(actual.trim())}>
      <Typography variant="body2">Saldo tercatat: <strong>{formatMoney(account.currentBalance, account.currency)}</strong></Typography>
      <TextField
        required label="Saldo sebenarnya" value={actual} onChange={(e) => setActual(e.target.value)}
        error={actual !== '' && !valid} helperText={actual !== '' && !valid ? 'Angka, maksimal 2 desimal, boleh negatif' : 'Lihat saldo di aplikasi bank atau dompet Anda'}
        slotProps={{ htmlInput: { inputMode: 'decimal' } }}
      />
      {preview && <Alert severity="info">{preview}</Alert>}
      <Typography variant="caption" color="text.secondary">
        Riwayat tidak diubah. Selisih dicatat sebagai koreksi dan tidak dihitung sebagai pemasukan atau pengeluaran di laporan.
      </Typography>
    </FormDialog>
  );
}
