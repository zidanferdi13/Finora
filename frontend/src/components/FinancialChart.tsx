import { Box, Stack, Typography } from '@mui/material';
import { useState } from 'react';

export interface CashflowPoint { label: string; income: number; expense: number; incomeText: string; expenseText: string; netText: string }

/** Grouped income/expense bars as inline SVG (no chart dependency). Tap/hover/focus a month for exact figures. */
export function CashflowChart({ points }: { points: CashflowPoint[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(1, ...points.flatMap((p) => [p.income, p.expense]));
  const H = 140, slot = 100 / points.length, bw = Math.min(10, slot / 3);
  const active = sel === null ? null : points[sel];
  return (
    <Box>
      <Box sx={{ minHeight: 44 }} aria-live="polite">
        {active ? (
          <Typography variant="caption" color="text.secondary">
            <b>{active.label}</b> · Masuk {active.incomeText} · Keluar {active.expenseText} · Bersih {active.netText}
          </Typography>
        ) : <Typography variant="caption" color="text.secondary">Pilih bulan untuk melihat rincian.</Typography>}
      </Box>
      <svg viewBox={`0 0 100 ${H + 18}`} width="100%" role="img" aria-label="Arus kas bulanan" style={{ display: 'block', overflow: 'visible' }} preserveAspectRatio="none">
        {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1="0" x2="100" y1={H - H * g} y2={H - H * g} stroke="currentColor" strokeOpacity=".08" strokeWidth=".3" />)}
        {points.map((p, i) => {
          const x = slot * i + slot / 2, hi = (p.income / max) * H, he = (p.expense / max) * H;
          return (
            <g key={p.label} tabIndex={0} role="button" aria-label={`${p.label}: masuk ${p.incomeText}, keluar ${p.expenseText}`}
              onClick={() => setSel(i)} onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} style={{ cursor: 'pointer', outline: 'none' }}>
              <rect x={slot * i} y="0" width={slot} height={H + 18} fill="transparent" />
              {sel === i && <rect x={slot * i + 1} y="0" width={slot - 2} height={H} rx="2" fill="currentColor" fillOpacity=".05" />}
              <rect x={x - bw - 0.5} y={H - hi} width={bw} height={Math.max(hi, 0.5)} rx="1.5" fill="var(--mui-palette-success-main)" />
              <rect x={x + 0.5} y={H - he} width={bw} height={Math.max(he, 0.5)} rx="1.5" fill="var(--mui-palette-error-main)" />
              <text x={x} y={H + 11} textAnchor="middle" fontSize="4.5" fill="currentColor" fillOpacity=".6">{p.label}</text>
            </g>
          );
        })}
      </svg>
      <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
        <Legend color="success.main" text="Pemasukan" /><Legend color="error.main" text="Pengeluaran" />
      </Stack>
    </Box>
  );
}

const Legend = ({ color, text }: { color: string; text: string }) => (
  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
    <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: color }} />
    <Typography variant="caption" color="text.secondary">{text}</Typography>
  </Stack>
);

export const DONUT_COLORS = ['#087F5B', '#4A90C2', '#F4B942', '#E76F6F', '#16A36A', '#8AA79B'];
export interface DonutSlice { key: string; name: string; value: number; text: string; percent: string }

/** Donut of expense share + legend list. Slices come from API percentages, display only. */
export function DonutChart({ slices }: { slices: DonutSlice[] }) {
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const R = 15.9155; // circumference = 100
  let offset = 25;
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ alignItems: 'center' }}>
      <Box sx={{ width: 160, height: 160, flexShrink: 0 }}>
        <svg viewBox="0 0 42 42" role="img" aria-label="Pengeluaran per kategori" width="100%" height="100%">
          <circle cx="21" cy="21" r={R} fill="none" stroke="currentColor" strokeOpacity=".08" strokeWidth="5" />
          {slices.map((s, i) => {
            const len = (s.value / total) * 100;
            const el = (
              <circle key={s.key} cx="21" cy="21" r={R} fill="none" stroke={DONUT_COLORS[i % DONUT_COLORS.length]} strokeWidth="5"
                strokeDasharray={`${len} ${100 - len}`} strokeDashoffset={offset}><title>{`${s.name} ${s.percent}%`}</title></circle>
            );
            offset -= len;
            return el;
          })}
        </svg>
      </Box>
      <Stack spacing={1} sx={{ flex: 1, minWidth: 0, width: '100%' }}>
        {slices.map((s, i) => (
          <Stack key={s.key} direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', flexShrink: 0, bgcolor: DONUT_COLORS[i % DONUT_COLORS.length] }} />
              <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{s.name}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{s.text} ({s.percent}%)</Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
