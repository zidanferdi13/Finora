import { Box, ButtonBase, Fab, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { HomeIcon, ListIcon, MoreIcon, PieIcon, PlusIcon } from './icons';

const itemSx = {
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.25,
  minHeight: 60, color: 'text.secondary', '& .MuiTypography-root': { fontWeight: 600, fontSize: 11 }, '&.active, &[aria-current="page"]': { color: 'primary.main' },
} as const;

function Tab({ to, label, icon }: { to: string; label: string; icon: ReactNode }) {
  return (
    <ButtonBase component={NavLink} to={to} sx={itemSx}>
      {icon}<Typography variant="caption">{label}</Typography>
    </ButtonBase>
  );
}

interface Props { onAdd: () => void; onMore: () => void; moreActive: boolean }

/** Fixed bottom tab bar: 3 tabs, centre add button, More. Labels always shown beside icons. */
export function BottomNav({ onAdd, onMore, moreActive }: Props) {
  return (
    <Box component="nav" aria-label="Navigasi utama" sx={{
      position: 'fixed', bottom: 0, left: 0, right: 0, bgcolor: 'background.paper', borderTop: 1, borderColor: 'divider', boxShadow: '0 -4px 20px rgba(23,43,37,.06)', borderTopLeftRadius: 24, borderTopRightRadius: 24,
      pb: 'env(safe-area-inset-bottom)', zIndex: (t) => t.zIndex.appBar,
    }}>
      <Box sx={{ maxWidth: 480, mx: 'auto', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', alignItems: 'center' }}>
        <Tab to="/dashboard" label="Beranda" icon={<HomeIcon />} />
        <Tab to="/transactions" label="Transaksi" icon={<ListIcon />} />
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: -3 }}>
          <Fab color="primary" aria-label="Catat transaksi" onClick={onAdd}><PlusIcon /></Fab>
        </Box>
        <Tab to="/budgets" label="Anggaran" icon={<PieIcon />} />
        <ButtonBase onClick={onMore} aria-current={moreActive ? 'page' : undefined} sx={{ ...itemSx, ...(moreActive && { color: 'primary.main' }) }}>
          <MoreIcon /><Typography variant="caption">Lainnya</Typography>
        </ButtonBase>
      </Box>
    </Box>
  );
}
