import { Avatar, Box, Paper, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

interface Props { title: string; subtitle?: string; trailing?: ReactNode; actions?: ReactNode; leading?: ReactNode; onClick?: () => void }

/** One row as a card: optional leading badge, title/subtitle left, amount or status right, optional action row below. */
export function ListCard({ title, subtitle, trailing, actions, leading, onClick }: Props) {
  return (
    <Paper
      onClick={onClick}
      {...(onClick && { role: 'button', tabIndex: 0, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') onClick(); } })}
      sx={{ p: 2, ...(onClick && { cursor: 'pointer', '&:hover': { borderColor: 'primary.main' } }) }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        {leading}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>{title}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{subtitle}</Typography>}
        </Box>
        {trailing && <Box sx={{ textAlign: 'right', flexShrink: 0, maxWidth: '50%' }}>{trailing}</Box>}
      </Stack>
      {actions && <Stack direction="row" spacing={1} sx={{ mt: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>{actions}</Stack>}
    </Paper>
  );
}

/** Round tinted badge with a glyph/initial, used as the leading element of a row. */
export function RoundBadge({ children, color = '--mui-palette-primary-main' }: { children: ReactNode; color?: string }) {
  return (
    <Avatar aria-hidden sx={{ width: 40, height: 40, fontSize: 16, fontWeight: 700, color: `var(${color})`, bgcolor: `color-mix(in srgb, var(${color}) 14%, transparent)` }}>
      {children}
    </Avatar>
  );
}
