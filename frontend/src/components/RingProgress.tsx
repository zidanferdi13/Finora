import { Box } from '@mui/material';

/** Circular display-only progress (percent is an API string; exact amounts are shown as text beside it). */
export function RingProgress({ percent, color = 'primary.main', label, size = 64 }: { percent: string; color?: string; label: string; size?: number }) {
  const w = Math.min(100, Math.max(0, Number(percent)));
  const R = 15.9155; // circumference = 100
  return (
    <Box role="progressbar" aria-label={label} aria-valuenow={Math.round(w)} aria-valuemin={0} aria-valuemax={100}
      sx={{ position: 'relative', width: size, height: size, flexShrink: 0, color }}>
      <svg viewBox="0 0 42 42" width="100%" height="100%" aria-hidden style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="21" cy="21" r={R} fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth="4.5" />
        <circle cx="21" cy="21" r={R} fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeDasharray={`${w} ${100 - w}`} style={{ transition: 'stroke-dasharray .4s ease' }} />
      </svg>
      <Box aria-hidden sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: size / 5, fontWeight: 800, color: 'text.primary' }}>{Math.round(w)}%</Box>
    </Box>
  );
}
