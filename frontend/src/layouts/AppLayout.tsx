import { Box, Button, Container, List, ListItemButton, ListItemIcon, ListItemText, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BottomNav } from '../components/BottomNav';
import { BottomSheet } from '../components/BottomSheet';
import { ChartIcon, DebtIcon, LogoutIcon, SavingsIcon, SwapIcon, TagIcon, WalletIcon } from '../components/icons';
import { useAuth } from '../modules/auth/AuthContext';

const MORE = [
  { to: '/transfers', label: 'Transfer', icon: <SwapIcon /> },
  { to: '/savings', label: 'Tabungan', icon: <SavingsIcon /> },
  { to: '/debts', label: 'Utang', icon: <DebtIcon /> },
  { to: '/reports', label: 'Laporan', icon: <ChartIcon /> },
  { to: '/accounts', label: 'Akun', icon: <WalletIcon /> },
  { to: '/categories', label: 'Kategori', icon: <TagIcon /> },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE.some((m) => pathname.startsWith(m.to));
  return (
    <Box sx={{ minHeight: '100dvh', pb: 'calc(88px + env(safe-area-inset-bottom))' }}>
      <Box component="header" sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Container maxWidth="xs" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1.5 }}>
          <Typography variant="h6" component="p" sx={{ fontWeight: 700, color: 'primary.main' }}>Finora</Typography>
          <Typography variant="body2" color="text.secondary">{user?.name}</Typography>
        </Container>
      </Box>
      <Container component="main" maxWidth="xs" sx={{ py: 2 }}><Outlet /></Container>
      <BottomNav onAdd={() => navigate('/transactions?new=1')} onMore={() => setMoreOpen(true)} moreActive={moreActive} />
      <BottomSheet open={moreOpen} title="Menu lainnya" onClose={() => setMoreOpen(false)}>
        <List disablePadding>
          {MORE.map((m) => (
            <ListItemButton key={m.to} component={RouterLink} to={m.to} onClick={() => setMoreOpen(false)} sx={{ minHeight: 48, borderRadius: 2 }}>
              <ListItemIcon>{m.icon}</ListItemIcon><ListItemText primary={m.label} />
            </ListItemButton>
          ))}
        </List>
        <Button fullWidth color="error" startIcon={<LogoutIcon />} onClick={() => void logout()} sx={{ mt: 1 }}>Keluar</Button>
      </BottomSheet>
    </Box>
  );
}
