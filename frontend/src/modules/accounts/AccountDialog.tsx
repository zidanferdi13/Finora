import { MenuItem, TextField } from '@mui/material';
import { useState } from 'react';
import { FormDialog } from '../../components/FormDialog';
import { TYPE_LABEL, type Account, type AccountInput, type AccountType } from './accounts.api';
import { isMoney } from './money';

interface Props {
  account: Account | null; // null = create
  onClose: () => void;
  onSubmit: (input: AccountInput) => Promise<void>;
}

export function AccountDialog({ account, onClose, onSubmit }: Props) {
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<AccountType>(account?.type ?? 'BANK');
  const [institution, setInstitution] = useState(account?.institution ?? '');
  const [accountNumber, setAccountNumber] = useState(account?.accountNumber ?? '');
  const [balance, setBalance] = useState(account?.openingBalance ?? '0');
  const [color, setColor] = useState(account?.color ?? '');

  const balanceInvalid = !isMoney(balance);
  const colorInvalid = color !== '' && !/^#[0-9A-Fa-f]{6}$/.test(color);

  const submit = () => onSubmit({
    name: name.trim(), type, institution: institution.trim() || null, accountNumber: accountNumber.trim() || null,
    openingBalance: balance.trim(), color: color || null,
  });

  return (
    <FormDialog title={account ? 'Ubah akun' : 'Akun baru'} valid={Boolean(name.trim()) && !balanceInvalid && !colorInvalid} onClose={onClose} onSubmit={submit}>
          <TextField label="Nama" required value={name} onChange={(e) => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField select label="Jenis" value={type} onChange={(e) => setType(e.target.value as AccountType)}>
            {Object.entries(TYPE_LABEL).map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
          </TextField>
          <TextField label="Institusi" value={institution} onChange={(e) => setInstitution(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField label="Nomor akun (disamarkan, mis. ****1234)" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} slotProps={{ htmlInput: { maxLength: 50 } }} />
          <TextField
            label="Saldo awal" value={balance} onChange={(e) => setBalance(e.target.value)}
            error={balanceInvalid} helperText={balanceInvalid ? 'Angka desimal maksimal 2 digit, mis. 5000000.50' : undefined}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
          <TextField
            label="Warna (#RRGGBB)" value={color} onChange={(e) => setColor(e.target.value)}
            error={colorInvalid} helperText={colorInvalid ? 'Format #RRGGBB' : undefined}
          />
    </FormDialog>
  );
}
