import { Typography } from '@mui/material';
import { formatMoney } from '../modules/accounts/money';

type Kind = 'INCOME' | 'EXPENSE' | 'NEUTRAL';
const COLOR: Record<Kind, string> = { INCOME: 'success.main', EXPENSE: 'error.main', NEUTRAL: 'text.primary' };

/** Money with an explicit sign (never colour alone), tabular digits, one text node. */
export function AmountText({ value, currency, kind = 'NEUTRAL' }: { value: string; currency: string; kind?: Kind }) {
  const formatted = formatMoney(value, currency);
  const negative = formatted.startsWith('-');
  const body = negative ? formatted.slice(1) : formatted;
  const sign = kind === 'INCOME' ? '+' : kind === 'EXPENSE' || negative ? '−' : '';
  return (
    <Typography component="span" variant="body2" sx={{ color: COLOR[kind], fontWeight: 600, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
      {`${sign}${body}`}
    </Typography>
  );
}
