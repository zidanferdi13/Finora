import { Box, Paper, Typography } from '@mui/material';
import type { ReactNode } from 'react';

/** Emerald hero card: the visual centrepiece of the dashboard. */
export function BalanceCard({ label, value, footer }: { label: string; value: string; footer?: ReactNode }) {
  return (
    <Paper sx={{
      p: { xs: 2.5, md: 3.5 }, color: '#fff', border: 0, position: 'relative', overflow: 'hidden',
      background: 'linear-gradient(135deg, #065F46 0%, #087F5B 60%, #16A36A 130%)',
      '&::after': { content: '""', position: 'absolute', right: -40, top: -40, width: 180, height: 180, borderRadius: '50%', bgcolor: 'rgba(255,255,255,.08)' },
    }}>
      <Typography variant="body2" sx={{ opacity: 0.85, fontWeight: 600 }}>{label}</Typography>
      <Typography variant="h4" component="p" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere', fontSize: { xs: '1.9rem', md: '2.4rem' } }}>{value}</Typography>
      {footer && <Box sx={{ mt: 1.5, position: 'relative', zIndex: 1 }}>{footer}</Box>}
    </Paper>
  );
}
