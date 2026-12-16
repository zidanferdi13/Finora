import { Alert, Box, Button, Stack } from '@mui/material';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ApiError } from '../services/api';
import { BottomSheet } from './BottomSheet';

interface Props {
  title: string;
  valid: boolean;
  onClose: () => void;
  onSubmit: () => Promise<void>;
  children: ReactNode;
}

/** Shared bottom-sheet form: handles busy state and surfaces API errors; the caller owns the fields. */
export function FormDialog({ title, valid, onClose, onSubmit, children }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tidak dapat terhubung ke server');
      setBusy(false);
    }
  };
  return (
    <BottomSheet open title={title} onClose={onClose}>
      <Box component="form" onSubmit={submit}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          {children}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ position: 'sticky', bottom: 0, bgcolor: 'background.paper', pt: 2, pb: 1, justifyContent: 'flex-end' }}>
          <Button onClick={onClose} disabled={busy}>Batal</Button>
          <Button type="submit" variant="contained" disabled={busy || !valid}>Simpan</Button>
        </Stack>
      </Box>
    </BottomSheet>
  );
}

export const AMOUNT_RE = /^\d{1,18}(\.\d{1,2})?$/;
export const isPositiveAmount = (v: string): boolean => AMOUNT_RE.test(v.trim()) && /[1-9]/.test(v);
export const todayLocal = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
