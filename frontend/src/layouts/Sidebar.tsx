import { Avatar, Box, Button, List, ListItemButton, ListItemIcon, ListItemText, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { ChartIcon, DebtIcon, HomeIcon, ListIcon, LogoutIcon, PieIcon, SavingsIcon, SettingsIcon, SwapIcon, TagIcon, WalletIcon } from '../components/icons';

export interface NavItem { to: string; label: string; icon: ReactNode }
export const SIDEBAR_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Beranda', icon: <HomeIcon /> },
  { to: '/transactions', label: 'Transaksi', icon: <ListIcon /> },
  { to: '/accounts', label: 'Akun', icon: <WalletIcon /> },
  { to: '/reports', label: 'Laporan', icon: <ChartIcon /> },
  { to: '/budgets', label: 'Anggaran', icon: <PieIcon /> },
  { to: '/savings', label: 'Tabungan', icon: <SavingsIcon /> },
  { to: '/transfers', label: 'Transfer', icon: <SwapIcon /> },
  { to: '/debts', label: 'Utang', icon: <DebtIcon /> },
  { to: '/categories', label: 'Kategori', icon: <TagIcon /> },
  { to: '/settings', label: 'Pengaturan', icon: <SettingsIcon /> },
];
export const SIDEBAR_WIDTH = 260;

/** Desktop-only left navigation with active indicator and user block. */
export function Sidebar({ userName, onLogout }: { userName?: string; onLogout: () => void }) {
  return (
    <Box component="aside" sx={{ position: 'fixed', inset: '0 auto 0 0', width: SIDEBAR_WIDTH, p: 2, display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderRight: 1, borderColor: 'divider' }}>
      <Typography variant="h5" component="p" sx={{ color: 'primary.main', px: 1.5, py: 1.5, mb: 1 }}>Finora</Typography>
      <Box component="nav" aria-label="Menu samping" sx={{ flex: 1, overflowY: 'auto' }}>
        <List disablePadding sx={{ display: 'grid', gap: 0.5 }}>
          {SIDEBAR_ITEMS.map((m) => (
            <ListItemButton key={m.to} component={NavLink} to={m.to} sx={{
              minHeight: 46, borderRadius: 3, color: 'text.secondary',
              '&.active': { color: 'primary.main', bgcolor: 'color-mix(in srgb, var(--mui-palette-primary-main) 12%, transparent)', '& .MuiListItemText-primary': { fontWeight: 700 } },
            }}>
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>{m.icon}</ListItemIcon>
              <ListItemText primary={m.label} />
            </ListItemButton>
          ))}
        </List>
      </Box>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', p: 1.5, mt: 1, borderTop: 1, borderColor: 'divider' }}>
        <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36 }}>{(userName ?? '?').charAt(0).toUpperCase()}</Avatar>
        <Typography variant="body2" noWrap sx={{ flex: 1, fontWeight: 600 }}>{userName}</Typography>
        <Button size="small" color="error" startIcon={<LogoutIcon />} onClick={onLogout} sx={{ minHeight: 36, px: 1.5 }}>Keluar</Button>
      </Stack>
    </Box>
  );
}
