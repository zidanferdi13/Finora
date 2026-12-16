import {
  Alert, Button, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { todayLocal } from '../../components/FormDialog';
import { ApiError, api } from '../../services/api';
import { formatMoney } from '../accounts/money';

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

  const m = (v: string) => formatMoney(v, report?.currency ?? 'IDR');
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">Laporan</Typography>
      <Paper sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
          <TextField size="small" type="date" label="Dari" value={from} onChange={(e) => setFrom(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField size="small" type="date" label="Sampai" value={to} onChange={(e) => setTo(e.target.value)} error={bad} slotProps={{ inputLabel: { shrink: true } }} />
          <Button component="a" variant="outlined" disabled={bad} href={`/api/v1/reports/transactions.csv?startDate=${from}&endDate=${to}`}>Unduh CSV</Button>
        </Stack>
      </Paper>
      {error && <Alert severity="error">{error}</Alert>}
      {report && (
        <>
          <Paper sx={{ p: 2 }}>
            <Typography>Pemasukan {m(report.totalIncome)} · Pengeluaran {m(report.totalExpense)} · Bersih {m(report.netCashflow)}</Typography>
          </Paper>
          <Paper sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="Per kategori">
              <TableHead><TableRow><TableCell>Kategori</TableCell><TableCell>Jenis</TableCell><TableCell align="right">Total</TableCell></TableRow></TableHead>
              <TableBody>
                {report.byCategory.map((c) => (
                  <TableRow key={c.categoryId}><TableCell>{c.name}</TableCell><TableCell>{c.type === 'INCOME' ? 'Pemasukan' : 'Pengeluaran'}</TableCell><TableCell align="right">{m(c.total)}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
          <Paper sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="Per akun">
              <TableHead>
                <TableRow><TableCell>Akun</TableCell><TableCell align="right">Masuk</TableCell><TableCell align="right">Keluar</TableCell><TableCell align="right">Transfer masuk</TableCell><TableCell align="right">Transfer keluar</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {report.byAccount.map((a) => (
                  <TableRow key={a.accountId}>
                    <TableCell>{a.name}</TableCell><TableCell align="right">{m(a.income)}</TableCell><TableCell align="right">{m(a.expense)}</TableCell>
                    <TableCell align="right">{m(a.transferIn)}</TableCell><TableCell align="right">{m(a.transferOut)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </>
      )}
    </Stack>
  );
}
