import { Alert, Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import { ProgressBar } from '../../components/ProgressBar';
import { RingProgress } from '../../components/RingProgress';
import { formatMoney } from '../accounts/money';
import { STATUS_COLOR, STATUS_LABEL, type Budget, type Progress } from './budgets.api';

interface Props {
  budget: Budget; progress?: Progress;
  onAddItem: () => void; onDelete: () => void; onDeleteItem: (itemId: string) => void;
}

export function BudgetProgressCard({ budget: b, progress: p, onAddItem, onDelete, onDeleteItem }: Props) {
  const m = (v: string) => formatMoney(v, b.currency);
  const warn = p?.items.filter((i) => i.status !== 'OK') ?? [];
  return (
    <Paper sx={{ p: 2 }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        {p && <RingProgress percent={p.total.percent} color={STATUS_COLOR[p.total.status]} label={`${b.name} ${p.total.percent}%`} />}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>{b.name}</Typography>
          <Typography variant="body2" color="text.secondary">{b.periodStart} – {b.periodEnd}</Typography>
        </Box>
      </Stack>
      <Stack direction="row" spacing={1} sx={{ mt: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <Button size="small" onClick={onAddItem}>Tambah kategori</Button>
        <Button size="small" color="error" aria-label={`Hapus anggaran ${b.name}`} onClick={onDelete}>Hapus</Button>
      </Stack>
      {p && (
        <Stack spacing={1.5} sx={{ mt: 1 }}>
          {warn.length > 0 && <Alert severity={warn.some((i) => i.status === 'OVER') ? 'error' : 'warning'}>{warn.length} kategori mendekati/melebihi batas</Alert>}
          <Row label="Total" m={p.total} money={m} />
          {p.items.map((i) => (
            <Box key={i.itemId}>
              <Row label={i.categoryName} m={i} money={m} />
              <Button size="small" color="error" aria-label={`Hapus batas ${i.categoryName}`} onClick={() => onDeleteItem(i.itemId)}>Hapus batas</Button>
            </Box>
          ))}
        </Stack>
      )}
    </Paper>
  );
}

function Row({ label, m, money }: { label: string; m: Progress['total']; money: (v: string) => string }) {
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{label}</Typography>
        <Typography variant="body2">
          {money(m.actual)} / {money(m.limit)} ({m.percent}%) <Chip size="small" label={STATUS_LABEL[m.status]} sx={{ ml: 1, color: STATUS_COLOR[m.status] }} />
        </Typography>
      </Stack>
      <ProgressBar percent={m.percent} color={STATUS_COLOR[m.status]} label={`${label} ${m.percent}%`} />
      <Typography variant="caption" color="text.secondary">Sisa {money(m.remaining)}</Typography>
    </Box>
  );
}
