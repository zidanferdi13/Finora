import { MenuItem, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useMemo, useState } from 'react';
import { FormDialog } from '../../components/FormDialog';
import type { Account } from '../accounts/accounts.api';
import type { Category, CategoryType } from '../categories/categories.api';
import { type Transaction, type TransactionInput, isoToLocalInput, localInputToIso } from './transactions.api';

const AMOUNT_RE = /^\d{1,18}(\.\d{1,2})?$/;

const LAST_KEY = 'finora.lastTx';
interface Last { accountId?: string; categories?: Partial<Record<CategoryType, string>> }
// Quick-add memory: last account and per-type category. Storage may be blocked or corrupt, so never throw.
const readLast = (): Last => {
  try { return (JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}') as Last) ?? {}; } catch { return {}; }
};
const writeLast = (type: CategoryType, accountId: string, categoryId: string) => {
  try {
    const prev = readLast();
    localStorage.setItem(LAST_KEY, JSON.stringify({ accountId, categories: { ...prev.categories, [type]: categoryId } }));
  } catch { /* remembering is a convenience */ }
};

interface Props {
  transaction: Transaction | null;
  accounts: Account[];
  categories: Category[];
  onClose: () => void;
  onSubmit: (input: TransactionInput) => Promise<void>;
}

export function TransactionDialog({ transaction, accounts, categories, onClose, onSubmit }: Props) {
  const [type, setType] = useState<CategoryType>(transaction?.type ?? 'EXPENSE');
  const last = useMemo(() => (transaction ? {} : readLast()), [transaction]);
  // Categories load in parallel with the form, so remembered values are resolved at render time, not captured once.
  const [pickedAccount, setAccountId] = useState(transaction?.accountId ?? '');
  const [pickedCategory, setCategoryId] = useState(transaction?.categoryId ?? '');
  const accountId = pickedAccount || (accounts.some((a) => a.id === last.accountId) ? last.accountId! : accounts[0]?.id ?? '');
  const [amount, setAmount] = useState(transaction?.amount ?? '');
  const [date, setDate] = useState(isoToLocalInput(transaction?.transactionDate ?? new Date().toISOString()));
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [notes, setNotes] = useState(transaction?.notes ?? '');

  // Bookkeeping categories (balance corrections) are system-managed; keep one only if this transaction already uses it.
  const typed = useMemo(
    () => categories.filter((c) => c.type === type && (!c.excludeFromReports || c.id === transaction?.categoryId)),
    [categories, type, transaction?.categoryId],
  );
  const rememberedCategory = last.categories?.[type];
  const categoryId = pickedCategory || (typed.some((c) => c.id === rememberedCategory) ? rememberedCategory! : '');
  const amountInvalid = amount !== '' && (!AMOUNT_RE.test(amount.trim()) || !/[1-9]/.test(amount));
  const valid = accountId && categoryId && amount !== '' && !amountInvalid && date !== '';

  const changeType = (t: CategoryType | null) => {
    if (!t || t === type) return;
    setType(t);
    setCategoryId(''); // a category only fits one type
  };

  const submit = async () => {
    await onSubmit({
      accountId, categoryId, type, amount: amount.trim(), transactionDate: localInputToIso(date),
      description: description.trim() || null, notes: notes.trim() || null,
    });
    if (!transaction) writeLast(type, accountId, categoryId);
  };

  return (
    <FormDialog title={transaction ? 'Ubah transaksi' : 'Transaksi baru'} valid={Boolean(valid)} onClose={onClose} onSubmit={submit}>
          <ToggleButtonGroup exclusive fullWidth value={type} onChange={(_, v: CategoryType | null) => changeType(v)} aria-label="Jenis transaksi">
            <ToggleButton value="EXPENSE">Pengeluaran</ToggleButton>
            <ToggleButton value="INCOME">Pemasukan</ToggleButton>
          </ToggleButtonGroup>
          <TextField
            required autoFocus={!transaction} label="Jumlah" value={amount} onChange={(e) => setAmount(e.target.value)}
            error={amountInvalid} helperText={amountInvalid ? 'Angka positif, maksimal 2 desimal, mis. 125000.50' : undefined}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
          <TextField select required label="Akun" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
          </TextField>
          <TextField select required label="Kategori" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {typed.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField required label="Tanggal" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Deskripsi" value={description} onChange={(e) => setDescription(e.target.value)} slotProps={{ htmlInput: { maxLength: 255 } }} />
          <TextField label="Catatan" multiline minRows={2} value={notes} onChange={(e) => setNotes(e.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
    </FormDialog>
  );
}
