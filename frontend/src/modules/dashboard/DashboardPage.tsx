import {
  Alert, Box, CircularProgress, Grid, List, ListItem, ListItemText, MenuItem, Paper, Stack, TextField, Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { ApiError } from '../../services/api';
import { listAccounts, type Account } from '../accounts/accounts.api';
import { formatMoney } from '../accounts/money';
import {
  PERIOD_LABEL, getBreakdown, getCashflow, getRecent, getSummary,
  type Breakdown, type Cashflow, type Period, type RecentItem, type Summary,
} from './dashboard.api';

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { dateStyle: 'medium' });
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
/** Bar width as a percent, computed from decimal strings only for display purposes (never for money values). */
const pct = (v: string, max: number) => (max > 0 ? Math.max(2, (Number(v) / max) * 100) : 0);

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <Paper sx={{ p: 2, height: '100%' }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h6" component="p" sx={{ color, overflowWrap: 'anywhere' }}>{value}</Typography>
    </Paper>
  );
}

export function DashboardPage() {
  const [period, setPeriod] = useState<Period>('this_month');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [breakdown, setBreakdown] = useState<Breakdown | null>(null);
  const [cashflow, setCashflow] = useState<Cashflow | null>(null);
  const [recent, setRecent] = useState<RecentItem[] | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    Promise.all([getSummary(period), getBreakdown(period)])
      .then(([s, b]) => { setSummary(s); setBreakdown(b); })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Gagal memuat dashboard'));
  }, [period]);
  useEffect(() => {
    getCashflow().then(setCashflow).catch(() => setCashflow({ currency: 'IDR', items: [] }));
    getRecent().then(setRecent).catch(() => setRecent([]));
    listAccounts(1, 100).then((p) => setAccounts(p.items)).catch(() => undefined);
  }, []);

  const cur = summary?.currency ?? 'IDR';
  const m = (v: string) => formatMoney(v, cur);
  const accName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '—';
  const cfMax = Math.max(0, ...(cashflow?.items ?? []).flatMap((i) => [Number(i.income), Number(i.expense)]));

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Typography variant="h5" component="h1">Dashboard</Typography>
        <TextField select size="small" label="Periode" value={period} onChange={(e) => setPeriod(e.target.value as Period)} sx={{ minWidth: 180 }}>
          {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <MenuItem key={p} value={p}>{PERIOD_LABEL[p]}</MenuItem>)}
        </TextField>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {!summary && !error && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress aria-label="Memuat" /></Box>}

      {summary && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}><Stat label="Total saldo" value={m(summary.totalBalance)} /></Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}><Stat label="Pemasukan" value={m(summary.totalIncome)} color="success.main" /></Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}><Stat label="Pengeluaran" value={m(summary.totalExpense)} color="error.main" /></Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}><Stat label="Arus kas bersih" value={m(summary.netCashflow)} /></Grid>
        </Grid>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2, height: '100%' }}>
            <Typography variant="subtitle1" component="h2" gutterBottom>Pengeluaran per kategori</Typography>
            {breakdown && breakdown.items.length === 0 && <Typography color="text.secondary">Belum ada pengeluaran pada periode ini.</Typography>}
            <Stack spacing={1.5}>
              {breakdown?.items.map((i) => (
                <Box key={i.categoryId}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
                    <Typography variant="body2">{i.name}</Typography>
                    <Typography variant="body2">{m(i.total)} ({i.percent}%)</Typography>
                  </Stack>
                  <Box role="img" aria-label={`${i.name} ${i.percent}%`} sx={{ height: 8, borderRadius: 1, bgcolor: 'action.hover' }}>
                    <Box sx={{ height: '100%', width: `${i.percent}%`, borderRadius: 1, bgcolor: 'error.main' }} />
                  </Box>
                </Box>
              ))}
            </Stack>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 2, height: '100%' }}>
            <Typography variant="subtitle1" component="h2" gutterBottom>Arus kas bulanan</Typography>
            {cashflow && cashflow.items.length === 0 && <Typography color="text.secondary">Tidak ada data.</Typography>}
            <Stack spacing={1.5}>
              {cashflow?.items.map((i) => (
                <Box key={i.month}>
                  <Typography variant="body2">{monthLabel(i.month)}</Typography>
                  <Box sx={{ height: 8, borderRadius: 1, bgcolor: 'success.main', width: `${pct(i.income, cfMax)}%`, mb: 0.5 }} title={`Masuk ${m(i.income)}`} />
                  <Box sx={{ height: 8, borderRadius: 1, bgcolor: 'error.main', width: `${pct(i.expense, cfMax)}%` }} title={`Keluar ${m(i.expense)}`} />
                  <Typography variant="caption" color="text.secondary">
                    Masuk {m(i.income)} · Keluar {m(i.expense)} · Bersih {m(i.net)}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Paper>
        </Grid>
      </Grid>

      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle1" component="h2">Transaksi terbaru</Typography>
        {recent && recent.length === 0 && <Typography color="text.secondary">Belum ada aktivitas.</Typography>}
        <List dense disablePadding>
          {recent?.map((r) => (
            <ListItem key={`${r.kind}-${r.id}`} disableGutters secondaryAction={
              <Typography variant="body2" sx={{ color: r.kind === 'INCOME' ? 'success.main' : r.kind === 'EXPENSE' ? 'error.main' : 'text.primary' }}>
                {r.kind === 'INCOME' ? '+' : r.kind === 'EXPENSE' ? '−' : ''}{m(r.amount)}
              </Typography>
            }>
              <ListItemText
                primary={r.description ?? (r.kind === 'TRANSFER' ? 'Transfer' : '—')}
                secondary={`${fmtDate(r.date)} · ${r.kind === 'TRANSFER' ? `${accName(r.accountId)} → ${accName(r.destinationAccountId ?? '')}` : accName(r.accountId)}`}
              />
            </ListItem>
          ))}
        </List>
      </Paper>
    </Stack>
  );
}
