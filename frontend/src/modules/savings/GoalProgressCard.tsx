import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import { RingProgress } from '../../components/RingProgress';
import { formatMoney } from '../accounts/money';
import { STATUS_LABEL, type Goal } from './savings.api';

interface Props { goal: Goal; onContribute: () => void; onComplete: () => void; onDelete: () => void }

export function GoalProgressCard({ goal: g, onContribute, onComplete, onDelete }: Props) {
  return (
    <Paper sx={{ p: 2 }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <RingProgress percent={g.percent} color={g.status === 'COMPLETED' ? 'success.main' : 'primary.main'} label={`${g.name} ${g.percent}%`} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>{g.name} <Chip size="small" label={STATUS_LABEL[g.status]} /></Typography>
          {g.targetDate && <Typography variant="body2" color="text.secondary">Target {g.targetDate}</Typography>}
          <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>
            {formatMoney(g.savedAmount, 'IDR')} / {formatMoney(g.targetAmount, 'IDR')} ({g.percent}%) · sisa {formatMoney(g.remainingAmount, 'IDR')}
          </Typography>
        </Box>
      </Stack>
      <Stack direction="row" spacing={1} sx={{ mt: 1.5, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <Button size="small" disabled={g.status !== 'ACTIVE'} aria-label={`Tambah kontribusi ${g.name}`} onClick={onContribute}>Kontribusi</Button>
        {g.status === 'ACTIVE' && <Button size="small" onClick={onComplete}>Tandai tercapai</Button>}
        <Button size="small" color="error" aria-label={`Hapus target ${g.name}`} onClick={onDelete}>Hapus</Button>
      </Stack>
    </Paper>
  );
}
