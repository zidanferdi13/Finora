import { Skeleton, Stack } from '@mui/material';

/** Placeholder rows while a list loads. `aria-label` keeps the old "Memuat" status for screen readers/tests. */
export function LoadingSkeleton({ rows = 3, height = 72 }: { rows?: number; height?: number }) {
  return (
    <Stack spacing={1.5} role="status" aria-label="Memuat">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} variant="rounded" height={height} sx={{ borderRadius: 5 }} />)}
    </Stack>
  );
}
