import { Box, Paper, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

interface Props { name: string; subtitle: string; balance: ReactNode; note?: ReactNode; color: string | null; inactive: boolean; actions: ReactNode }

/** Wallet-style card: tinted header strip from the account colour, balance prominent, actions below. */
export function AccountCard({ name, subtitle, balance, note, color, inactive, actions }: Props) {
  const c = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#087F5B';
  return (
    <Paper sx={{ overflow: 'hidden', opacity: inactive ? 0.65 : 1 }}>
      <Box sx={{ p: 2, background: `linear-gradient(135deg, ${c}22, ${c}0a)`, borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box aria-hidden sx={{ width: 40, height: 40, borderRadius: 3, bgcolor: c, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>{name.charAt(0).toUpperCase()}</Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>{name}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{subtitle}</Typography>
          </Box>
        </Stack>
        <Box sx={{ mt: 1.5, '& .MuiTypography-root': { fontSize: '1.25rem', fontWeight: 800 } }}>{balance}</Box>
        {note && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{note}</Typography>}
      </Box>
      <Stack direction="row" spacing={1} sx={{ p: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>{actions}</Stack>
    </Paper>
  );
}
