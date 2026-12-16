import { Alert, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { AmountText } from '../../components/AmountText';
import { todayLocal } from '../../components/FormDialog';
import { formatMoney } from '../accounts/money';
import { ListCard } from '../../components/ListCard';
import { PageHeader } from '../../components/PageHeader';
import { ApiError, api } from '../../services/api';

interface Report {
  currency: string; totalIncome: string; totalExpense: string; netCashflow: string;
  byCategory: { categoryId: string; name: string; type: 'INCOME' | 'EXPENSE'; total: string }[];
  byAccount: { accountId: string; name: string; income: string; expense: string; transferIn: string; transferOut: string }[];
}

const monthStart = () => `${todayLocal().slice(0, 8)}01`;

export function ReportsPage() {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(todayLocal());
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bad = from === '' || to === '' || to < from;

  useEffect(() => {
    if (bad) return;
    setError(null);
    api<Report>('GET', `/reports/period?startDate=${from}&endDate=${to}`)
      .then((r) => setReport(r.data))
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Gagal memuat laporan'));
  }, [from, to, bad]);

  const cur = report?.currency ?? 'IDR';
  return (
    <Stack spacing={2}>
      <PageHeader title="Laporan" />
      <Paper sx={{ p: 2 }}>
        <Stack spacing={2}>
          <TextField type="date" label="Dari" value={from} onChange={(e) => setFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="date" label="Sampai" value={to} onChange={(e) => setTo(e.target.value)} error={bad} slotProps={{ inputLabel: { shrink: true } }} />
          <Button component="a" variant="outlined" disabled={bad} href={`/api/v1/reports/transactions.csv?startDate=${from}&endDate=${to}`}>Unduh CSV</Button>
        </Stack>
      </Paper>
      {error && <Alert severity="error">{error}</Alert>}
      {report && (
        <>
          <Paper sx={{ p: 2 }}>
            <Stack spacing={0.5}>
              <Typography variant="body2">Pemasukan <AmountText value={report.totalIncome} currency={cur} kind="INCOME" /></Typography>
              <Typography variant="body2">Pengeluaran <AmountText value={report.totalExpense} currency={cur} kind="EXPENSE" /></Typography>
              <Typography variant="body2">Bersih <AmountText value={report.netCashflow} currency={cur} /></Typography>
            </Stack>
          </Paper>
          <Typography variant="subtitle1" component="h2">Per kategori</Typography>
          {report.byCategory.map((c) => (
            <ListCard key={c.categoryId} title={c.name} subtitle={c.type === 'INCOME' ? 'Pemasukan' : 'Pengeluaran'}
              trailing={<AmountText value={c.total} currency={cur} kind={c.type} />} />
          ))}
          <Typography variant="subtitle1" component="h2">Per akun</Typography>
          {report.byAccount.map((a) => (
            <ListCard key={a.accountId} title={a.name}
              subtitle={`Transfer masuk ${formatMoney(a.transferIn, cur)} · keluar ${formatMoney(a.transferOut, cur)}`}
              trailing={<Stack>
                <AmountText value={a.income} currency={cur} kind="INCOME" />
                <AmountText value={a.expense} currency={cur} kind="EXPENSE" />
              </Stack>} />
          ))}
        </>
      )}
    </Stack>
  );
}
