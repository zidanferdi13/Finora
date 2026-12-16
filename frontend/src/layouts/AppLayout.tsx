import { Box, Button, Container, List, ListItemButton, ListItemIcon, ListItemText, useMediaQuery, useTheme } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BottomNav } from '../components/BottomNav';
import { BottomSheet } from '../components/BottomSheet';
import { ChartIcon, DebtIcon, LogoutIcon, SavingsIcon, SettingsIcon, SwapIcon, TagIcon, WalletIcon } from '../components/icons';
import { useAuth } from '../modules/auth/AuthContext';
import { TopHeader } from './TopHeader';
import { SIDEBAR_ITEMS, SIDEBAR_WIDTH, Sidebar } from './Sidebar';

const MORE = [
  { to: '/transfers', label: 'Transfer', icon: <SwapIcon /> },
  { to: '/savings', label: 'Tabungan', icon: <SavingsIcon /> },
  { to: '/debts', label: 'Utang', icon: <DebtIcon /> },
  { to: '/reports', label: 'Laporan', icon: <ChartIcon /> },
  { to: '/accounts', label: 'Akun', icon: <WalletIcon /> },
  { to: '/categories', label: 'Kategori', icon: <TagIcon /> },
  { to: '/settings', label: 'Pengaturan', icon: <SettingsIcon /> },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const desktop = useMediaQuery(useTheme().breakpoints.up('md'));
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE.some((m) => pathname.startsWith(m.to));
  const title = SIDEBAR_ITEMS.find((i) => pathname.startsWith(i.to))?.label ?? 'Finora';
  return (
    <Box sx={{ minHeight: '100dvh', pl: desktop ? `${SIDEBAR_WIDTH}px` : 0, pb: desktop ? 0 : 'calc(96px + env(safe-area-inset-bottom))' }}>
      {desktop && <Sidebar userName={user?.name} onLogout={() => void logout()} />}
      <TopHeader title={title} desktop={desktop} userName={user?.name} onLogout={() => void logout()} />
      <Container component="main" maxWidth="lg" sx={{ py: 2 }}>
        <Box sx={{ maxWidth: desktop ? undefined : 560, mx: 'auto' }}><Outlet /></Box>
      </Container>
      {!desktop && <BottomNav onAdd={() => navigate('/transactions?new=1')} onMore={() => setMoreOpen(true)} moreActive={moreActive} />}
      <BottomSheet open={moreOpen} title="Menu lainnya" onClose={() => setMoreOpen(false)}>
        <List disablePadding>
          {MORE.map((m) => (
            <ListItemButton key={m.to} component={RouterLink} to={m.to} onClick={() => setMoreOpen(false)} sx={{ minHeight: 48, borderRadius: 3 }}>
              <ListItemIcon>{m.icon}</ListItemIcon><ListItemText primary={m.label} />
            </ListItemButton>
          ))}
        </List>
        <Button fullWidth color="error" startIcon={<LogoutIcon />} onClick={() => void logout()} sx={{ mt: 1 }}>Keluar</Button>
      </BottomSheet>
    </Box>
  );
}
