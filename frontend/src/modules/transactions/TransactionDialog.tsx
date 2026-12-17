import { Box, Button, Chip, Collapse, MenuItem, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { FormDialog } from '../../components/FormDialog';
import type { Account } from '../accounts/accounts.api';
import type { Category, CategoryType } from '../categories/categories.api';
import { type Transaction, type TransactionInput, isoToLocalInput, localInputToIso } from './transactions.api';

const AMOUNT_RE = /^\d{1,18}(\.\d{1,2})?$/;

const LAST_KEY = 'finora.lastTx';
const MAX_CHIPS = 12;
const MAX_RECENT = 12;
// Quick-add memory: last account and type, plus most-recently-used categories per type. Storage may be blocked or
// corrupt, so never throw. ponytail: per-device; a server-side "most used" would need an API.
interface Last { accountId?: string; type?: CategoryType; recent?: Partial<Record<CategoryType, string[]>> }
const readLast = (): Last => {
  try { return (JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}') as Last) ?? {}; } catch { return {}; }
};
const writeLast = (type: CategoryType, accountId: string, categoryId: string) => {
  try {
    const prev = readLast().recent?.[type] ?? [];
    const recent = { ...readLast().recent, [type]: [categoryId, ...prev.filter((id) => id !== categoryId)].slice(0, MAX_RECENT) };
    localStorage.setItem(LAST_KEY, JSON.stringify({ accountId, type, recent }));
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
  const last = useMemo<Last>(() => (transaction ? {} : readLast()), [transaction]);
  const [type, setType] = useState<CategoryType>(transaction?.type ?? last.type ?? 'EXPENSE');
  const [showAllChips, setShowAllChips] = useState(false);
  const [more, setMore] = useState(Boolean(transaction)); // edit shows every field; new folds the rarely used ones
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
  // Most recently used first, then the rest in list order.
  const ordered = useMemo(() => {
    const rank = (id: string) => { const i = last.recent?.[type]?.indexOf(id) ?? -1; return i < 0 ? Infinity : i; };
    return [...typed].sort((a, b) => rank(a.id) - rank(b.id));
  }, [typed, last, type]);
  const rememberedCategory = last.recent?.[type]?.[0];
  const categoryId = pickedCategory || (typed.some((c) => c.id === rememberedCategory) ? rememberedCategory! : '');
  const chips = showAllChips ? ordered : ordered.slice(0, MAX_CHIPS);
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
          {transaction ? (
            <TextField select required label="Kategori" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {typed.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            </TextField>
          ) : (
            <Box>
              <Typography variant="caption" color="text.secondary" aria-hidden>Kategori *</Typography>
              <Box role="group" aria-label="Kategori" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
                {chips.map((c) => (
                  <Chip
                    key={c.id} label={c.name} clickable aria-pressed={c.id === categoryId}
                    color={c.id === categoryId ? 'primary' : 'default'} variant={c.id === categoryId ? 'filled' : 'outlined'}
                    onClick={() => setCategoryId(c.id)}
                  />
                ))}
                {!showAllChips && ordered.length > MAX_CHIPS && <Chip label="Lainnya" clickable variant="outlined" onClick={() => setShowAllChips(true)} />}
              </Box>
            </Box>
          )}
          {!transaction && (
            <Button size="small" onClick={() => setMore((m) => !m)} aria-expanded={more} sx={{ alignSelf: 'flex-start' }}>Lainnya</Button>
          )}
          <Collapse in={more} sx={{ '& > .MuiCollapse-wrapper > .MuiCollapse-wrapperInner': { display: 'flex', flexDirection: 'column', gap: 2 } }}>
            <TextField required label="Tanggal" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField label="Deskripsi" value={description} onChange={(e) => setDescription(e.target.value)} slotProps={{ htmlInput: { maxLength: 255 } }} />
            <TextField label="Catatan" multiline minRows={2} value={notes} onChange={(e) => setNotes(e.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
          </Collapse>
    </FormDialog>
  );
}
