import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { AmountText } from '../../components/AmountText';
import { BalanceCard } from '../../components/BalanceCard';
import { EmptyState } from '../../components/EmptyState';
import { CashflowChart, DonutChart } from '../../components/FinancialChart';
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, SwapIcon } from '../../components/icons';
import { ListCard, RoundBadge } from '../../components/ListCard';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PageHeader } from '../../components/PageHeader';
import { ProgressBar } from '../../components/ProgressBar';
import { SummaryCard } from '../../components/SummaryCard';
import { ApiError } from '../../services/api';
import { useAuth } from '../auth/AuthContext';
import { listAccounts, type Account } from '../accounts/accounts.api';
import { STATUS_COLOR, STATUS_LABEL, getProgress, listBudgets, type Budget, type Progress } from '../budgets/budgets.api';
import { formatMoney } from '../accounts/money';
import {
  PERIOD_LABEL, getBreakdown, getCashflow, getRecent, getSummary, monthLabel,
  type Breakdown, type Cashflow, type Period, type RecentItem, type Summary,
} from './dashboard.api';

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('id-ID', { dateStyle: 'medium' });

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Paper sx={{ p: 2.5, minWidth: 0 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Typography variant="subtitle1" component="h2">{title}</Typography>
        {action}
      </Stack>
      {children}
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
  const { user } = useAuth();
  const total = accounts.reduce((n, a) => n + (a.isActive ? 1 : 0), 0);

  return (
    <Stack spacing={2.5}>
      <PageHeader title={`Halo, ${user?.name ?? ''}`} description="Ringkasan keuangan Anda" action={
        <TextField select size="small" label="Periode" value={period} onChange={(e) => setPeriod(e.target.value as Period)} sx={{ width: 180 }}>
          {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <MenuItem key={p} value={p}>{PERIOD_LABEL[p]}</MenuItem>)}
        </TextField>
      } />
      {error && <Alert severity="error">{error}</Alert>}
      {!summary && !error && <LoadingSkeleton rows={3} height={110} />}

      {summary && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1.4fr 1fr 1fr' } }}>
          <Box sx={{ gridRow: { md: 'span 2' } }}>
            <BalanceCard label="Total saldo" value={m(summary.totalBalance)} footer={
              <Typography variant="caption" sx={{ opacity: 0.85 }}>{total} akun aktif · {PERIOD_LABEL[period]}</Typography>
            } />
          </Box>
          <SummaryCard label="Pemasukan" icon={<ArrowDownIcon color="success" fontSize="small" />}><AmountText value={summary.totalIncome} currency={cur} kind="INCOME" /></SummaryCard>
          <SummaryCard label="Pengeluaran" icon={<ArrowUpIcon color="error" fontSize="small" />}><AmountText value={summary.totalExpense} currency={cur} kind="EXPENSE" /></SummaryCard>
          <Box sx={{ gridColumn: { md: 'span 2' } }}><SummaryCard label="Arus kas bersih"><AmountText value={summary.netCashflow} currency={cur} /></SummaryCard></Box>
        </Box>
      )}

      <Stack direction="row" spacing={1.5} sx={{ overflowX: 'auto', pb: 0.5 }}>
        <Button component={RouterLink} to="/transactions?new=1" variant="contained" startIcon={<PlusIcon />} sx={{ flexShrink: 0 }}>Catat transaksi</Button>
        <Button component={RouterLink} to="/transfers" variant="outlined" startIcon={<SwapIcon />} sx={{ flexShrink: 0 }}>Transfer</Button>
      </Stack>

      {alerts.length > 0 && (
        <Section title="Anggaran hampir habis">
          <Stack spacing={1.5}>
            {alerts.map(({ budget, total: t }) => (
              <Box key={budget.id}>
                <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{budget.name}</Typography>
                  <Typography variant="body2" sx={{ color: STATUS_COLOR[t.status], flexShrink: 0, fontWeight: 600 }}>{STATUS_LABEL[t.status]}</Typography>
                </Stack>
                <ProgressBar percent={t.percent} color={STATUS_COLOR[t.status]} label={`${budget.name} ${t.percent}%`} />
                <Typography variant="caption" color="text.secondary">{formatMoney(t.actual, budget.currency)} / {formatMoney(t.limit, budget.currency)} ({t.percent}%)</Typography>
              </Box>
            ))}
          </Stack>
        </Section>
      )}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <Section title="Pengeluaran per kategori">
          {breakdown && breakdown.items.length === 0 && <Typography color="text.secondary">Belum ada pengeluaran pada periode ini.</Typography>}
          {breakdown && breakdown.items.length > 0 && (
            <DonutChart slices={breakdown.items.map((i) => ({ key: i.categoryId, name: i.name, value: Number(i.total), text: m(i.total), percent: i.percent }))} />
          )}
        </Section>
        <Section title="Arus kas bulanan">
          {cashflow && cashflow.items.length === 0 && <Typography color="text.secondary">Tidak ada data.</Typography>}
          {cashflow && cashflow.items.length > 0 && (
            <CashflowChart points={cashflow.items.map((i) => ({
              label: monthLabel(i.month), income: Number(i.income), expense: Number(i.expense),
              incomeText: m(i.income), expenseText: m(i.expense), netText: m(i.net),
            }))} />
          )}
        </Section>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '3fr 2fr' }, alignItems: 'start' }}>
        <Stack spacing={1.5}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle1" component="h2">Transaksi terbaru</Typography>
            <Button component={RouterLink} to="/transactions" size="small">Lihat semua</Button>
          </Stack>
          {recent === null && <LoadingSkeleton rows={3} height={64} />}
          {recent && recent.length === 0 && <EmptyState message="Belum ada aktivitas." />}
          {recent?.slice(0, 5).map((r) => (
            <ListCard
              key={`${r.kind}-${r.id}`}
              leading={r.kind === 'INCOME' ? <RoundBadge color="--mui-palette-success-main"><ArrowDownIcon /></RoundBadge> : r.kind === 'EXPENSE' ? <RoundBadge color="--mui-palette-error-main"><ArrowUpIcon /></RoundBadge> : <RoundBadge color="--mui-palette-info-main"><SwapIcon /></RoundBadge>}
              title={r.description ?? (r.kind === 'TRANSFER' ? 'Transfer' : '—')}
              subtitle={`${fmtDate(r.date)} · ${r.kind === 'TRANSFER' ? `${accName(r.accountId)} → ${accName(r.destinationAccountId ?? '')}` : accName(r.accountId)}`}
              trailing={<AmountText value={r.amount} currency={cur} kind={r.kind === 'TRANSFER' ? 'NEUTRAL' : r.kind} />}
            />
          ))}
        </Stack>
        {accounts.length > 0 && (
          <Section title="Saldo akun" action={<Button component={RouterLink} to="/accounts" size="small">Kelola</Button>}>
            <Stack spacing={1.25}>
              {accounts.filter((a) => a.isActive).map((a) => (
                <Stack key={a.id} direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{a.name}</Typography>
                  <AmountText value={a.currentBalance} currency={a.currency} />
                </Stack>
              ))}
            </Stack>
          </Section>
        )}
      </Box>
    </Stack>
  );
}
