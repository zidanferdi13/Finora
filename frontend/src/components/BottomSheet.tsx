import { Box, Drawer, Typography } from '@mui/material';
import { useId, type ReactNode } from 'react';

interface Props { open: boolean; title: string; onClose: () => void; children: ReactNode }

/** Mobile bottom sheet: rounded top, drag-handle look, scrolls past 90dvh, centred on wide screens. */
export function BottomSheet({ open, title, onClose, children }: Props) {
  const titleId = useId();
  return (
    <Drawer
      anchor="bottom" open={open} onClose={onClose}
      slotProps={{ paper: { role: 'dialog', 'aria-labelledby': titleId, sx: {
        maxHeight: '90dvh', maxWidth: 480, mx: 'auto', width: '100%', borderTopLeftRadius: 24, borderTopRightRadius: 24,
        pb: 'env(safe-area-inset-bottom)',
      } } }}
    >
      <Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: 'divider', mx: 'auto', mt: 1.5 }} />
      <Typography id={titleId} variant="h6" component="h2" sx={{ px: 3, pt: 1.5, pb: 1 }}>{title}</Typography>
      <Box sx={{ px: 3, pb: 2, overflowY: 'auto' }}>{children}</Box>
    </Drawer>
  );
}
