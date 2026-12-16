import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { WalletIcon } from './icons';

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <Stack spacing={2} sx={{ alignItems: 'center', py: 5, textAlign: 'center' }}>
      <Box sx={{ width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center', color: 'primary.main', bgcolor: 'color-mix(in srgb, var(--mui-palette-primary-main) 12%, transparent)' }}>
        <WalletIcon />
      </Box>
      <Typography color="text.secondary">{message}</Typography>
      {action}
    </Stack>
  );
}
