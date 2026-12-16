import { Box, Paper, Typography } from '@mui/material';
import type { ReactNode } from 'react';

/** Small stat tile: muted label, prominent value. */
export function SummaryCard({ label, children, icon }: { label: string; children: ReactNode; icon?: ReactNode }) {
  return (
    <Paper sx={{ p: 2, flex: 1, minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
        {icon}
        <Typography variant="caption" sx={{ fontWeight: 600 }}>{label}</Typography>
      </Box>
      <Box sx={{ mt: 0.5 }}>{children}</Box>
    </Paper>
  );
}
