import { Box } from '@mui/material';

/** Display-only bar; the exact figures are shown as text next to it. */
export function ProgressBar({ percent, color = 'primary.main', label }: { percent: string; color?: string; label: string }) {
  const w = Math.min(100, Math.max(0, Number(percent)));
  return (
    <Box role="progressbar" aria-label={label} aria-valuenow={Math.round(w)} aria-valuemin={0} aria-valuemax={100}
      sx={{ height: 8, borderRadius: 4, bgcolor: 'action.hover', overflow: 'hidden' }}>
      <Box sx={{ height: '100%', width: `${w}%`, borderRadius: 4, bgcolor: color, transition: 'width .4s ease' }} />
    </Box>
  );
}
