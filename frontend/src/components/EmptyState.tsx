import { Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <Stack spacing={2} sx={{ alignItems: 'center', py: 6, textAlign: 'center' }}>
      <Typography color="text.secondary">{message}</Typography>
      {action}
    </Stack>
  );
}
