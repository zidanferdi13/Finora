import { Button, Stack, Typography } from '@mui/material';
import { BottomSheet } from './BottomSheet';

interface Props { open: boolean; title: string; message: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }

/** Destructive-action confirmation as a bottom sheet (replaces the desktop Dialog). */
export function ConfirmSheet({ open, title, message, confirmLabel, onConfirm, onCancel }: Props) {
  return (
    <BottomSheet open={open} title={title} onClose={onCancel}>
      <Typography color="text.secondary" sx={{ mb: 2 }}>{message}</Typography>
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
        <Button onClick={onCancel}>Batal</Button>
        <Button color="error" variant="contained" onClick={onConfirm}>{confirmLabel}</Button>
      </Stack>
    </BottomSheet>
  );
}
