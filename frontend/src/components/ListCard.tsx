import { Box, Paper, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

interface Props { title: string; subtitle?: string; trailing?: ReactNode; actions?: ReactNode; onClick?: () => void }

/** One row as a card: title/subtitle left, amount or status right, optional action row below. */
export function ListCard({ title, subtitle, trailing, actions, onClick }: Props) {
  return (
    <Paper sx={{ p: 2, cursor: onClick ? 'pointer' : undefined }} onClick={onClick}>
      <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>{title}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{subtitle}</Typography>}
        </Box>
        {trailing && <Box sx={{ textAlign: 'right', flexShrink: 0, maxWidth: '50%' }}>{trailing}</Box>}
      </Stack>
      {actions && <Stack direction="row" spacing={1} sx={{ mt: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>{actions}</Stack>}
    </Paper>
  );
}
