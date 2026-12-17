import { Alert, Button, Snackbar } from '@mui/material';
import { formatMoney } from '../modules/accounts/money';
import type { Account } from '../modules/accounts/accounts.api';

export interface BalanceWarning { code: string; accountId: string; balance: string }

/** The API adds `meta.warnings` only when a save pushed an account below zero; the save itself already succeeded. */
export const warningsOf = (meta: unknown): BalanceWarning[] =>
  (meta as { warnings?: BalanceWarning[] } | null)?.warnings ?? [];

interface Props { warnings: BalanceWarning[]; accounts: Account[]; onClose: () => void; onEdit?: () => void }

export function BalanceWarningSnackbar({ warnings, accounts, onClose, onEdit }: Props) {
  const text = warnings.map((w) => {
    const a = accounts.find((x) => x.id === w.accountId);
    return `Saldo ${a?.name ?? 'akun'} sekarang negatif (${formatMoney(w.balance, a?.currency ?? 'IDR')})`;
  }).join('. ');
  return (
    <Snackbar open={warnings.length > 0} onClose={onClose} autoHideDuration={10_000} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ bottom: { xs: 88, md: 24 } }}>
      <Alert severity="warning" action={onEdit && <Button color="inherit" size="small" onClick={onEdit}>Ubah</Button>}>
        {text}
      </Alert>
    </Snackbar>
  );
}
