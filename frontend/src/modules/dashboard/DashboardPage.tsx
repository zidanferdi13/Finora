import { Alert, Box, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState, type ReactNode } from 'react';
import { ProgressBar } from '../../components/ProgressBar';
import { ApiError } from '../../services/api';
import { listAccounts, type Account } from '../accounts/accounts.api';
import { AmountText } from '../../components/AmountText';
import { EmptyState } from '../../components/EmptyState';
import { ListCard } from '../../components/ListCard';
import { PageHeader } from '../../components/PageHeader';
import { STATUS_COLOR, STATUS_LABEL, getProgress, listBudgets, type Budget, type Progress } from '../budgets/budgets.api';
import { formatMoney } from '../accounts/money';
import {
  PERIOD_LABEL, getBreakdown, getCashflow, getRecent, getSummary,
  type Breakdown, type Cashflow, type Period, type RecentItem, type Summary,
} from './dashboard.api';

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { dateStyle: 'medium' });
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
/** Bar width as a percent, computed from decimal strings only for display purposes (never for money values). */
const pct = (v: string, max: number) => (max > 0 ? Math.max(2, (Number(v) / max) * 100) : 0);

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Paper sx={{ p: 2, flex: 1, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Box sx={{ mt: 0.5 }}>{children}</Box>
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
  const [alerts, setAlerts] = useState<{ budget: Budget; total: Progress['total'] }[]>([]);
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
    // Budgets at WARNING/OVER surface on the home screen; a load failure just hides the section.
    listBudgets(1)
      .then((p) => Promise.all(p.items.map(async (budget) => ({ budget, total: (await getProgress(budget.id)).total }))))
      .then((all) => setAlerts(all.filter((a) => a.total.status !== 'OK')))
      .catch(() => undefined);
    listAccounts(1, 100).then((p) => setAccounts(p.items)).catch(() => undefined);
  }, []);

  const cur = summary?.currency ?? 'IDR';
  const m = (v: string) => formatMoney(v, cur);
  const accName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '—';
  const cfMax = Math.max(0, ...(cashflow?.items ?? []).flatMap((i) => [Number(i.income), Number(i.expense)]));

  return (
    <Stack spacing={2}>
      <PageHeader title="Beranda" action={
        <TextField select size="small" label="Periode" value={period} onChange={(e) => setPeriod(e.target.value as Period)} sx={{ width: 170 }}>
          {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <MenuItem key={p} value={p}>{PERIOD_LABEL[p]}</MenuItem>)}
        </TextField>
      } />
      {error && <Alert severity="error">{error}</Alert>}
      {!summary && !error && <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress aria-label="Memuat" /></Box>}

      {summary && (
        <>
          <Paper sx={{ p: 3, color: '#fff', border: 0, background: 'linear-gradient(135deg, #1D4ED8, #3B82F6)' }}>
            <Typography variant="body2" sx={{ opacity: 0.85 }}>Total saldo</Typography>
            <Typography variant="h4" component="p" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>{m(summary.totalBalance)}</Typography>
          </Paper>
          <Stack direction="row" spacing={2}>
            <Tile label="Pemasukan"><AmountText value={summary.totalIncome} currency={cur} kind="INCOME" /></Tile>
            <Tile label="Pengeluaran"><AmountText value={summary.totalExpense} currency={cur} kind="EXPENSE" /></Tile>
          </Stack>
          <Tile label="Arus kas bersih"><AmountText value={summary.netCashflow} currency={cur} /></Tile>
        </>
      )}

      {alerts.length > 0 && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="subtitle1" component="h2" gutterBottom>Anggaran hampir habis</Typography>
          <Stack spacing={1.5}>
            {alerts.map(({ budget, total }) => (
              <Box key={budget.id}>
                <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{budget.name}</Typography>
                  <Typography variant="body2" sx={{ color: STATUS_COLOR[total.status], flexShrink: 0 }}>{STATUS_LABEL[total.status]}</Typography>
                </Stack>
                <ProgressBar percent={total.percent} color={STATUS_COLOR[total.status]} label={`${budget.name} ${total.percent}%`} />
                <Typography variant="caption" color="text.secondary">{formatMoney(total.actual, budget.currency)} / {formatMoney(total.limit, budget.currency)} ({total.percent}%)</Typography>
              </Box>
            ))}
          </Stack>
        </Paper>
      )}

      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle1" component="h2" gutterBottom>Pengeluaran per kategori</Typography>
        {breakdown && breakdown.items.length === 0 && <Typography color="text.secondary">Belum ada pengeluaran pada periode ini.</Typography>}
        <Stack spacing={1.5}>
          {breakdown?.items.map((i) => (
            <Box key={i.categoryId}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{i.name}</Typography>
                <Typography variant="body2">{m(i.total)} ({i.percent}%)</Typography>
              </Stack>
              <Box role="img" aria-label={`${i.name} ${i.percent}%`} sx={{ height: 8, borderRadius: 1, bgcolor: 'action.hover' }}>
                <Box sx={{ height: '100%', width: `${i.percent}%`, borderRadius: 1, bgcolor: 'error.main' }} />
              </Box>
            </Box>
          ))}
        </Stack>
      </Paper>

      <Paper sx={{ p: 2 }}>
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

      <Typography variant="subtitle1" component="h2">Transaksi terbaru</Typography>
      {recent && recent.length === 0 && <EmptyState message="Belum ada aktivitas." />}
      {recent?.slice(0, 5).map((r) => (
        <ListCard
          key={`${r.kind}-${r.id}`}
          title={r.description ?? (r.kind === 'TRANSFER' ? 'Transfer' : '—')}
          subtitle={`${fmtDate(r.date)} · ${r.kind === 'TRANSFER' ? `${accName(r.accountId)} → ${accName(r.destinationAccountId ?? '')}` : accName(r.accountId)}`}
          trailing={<AmountText value={r.amount} currency={cur} kind={r.kind === 'TRANSFER' ? 'NEUTRAL' : r.kind} />}
        />
      ))}
    </Stack>
  );
}
