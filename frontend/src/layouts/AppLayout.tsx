import { AppBar, Box, Button, Container, Toolbar, Typography } from '@mui/material';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../modules/auth/AuthContext';

export function AppLayout() {
  const { user, logout } = useAuth();
  return (
    <Box sx={{ minHeight: '100dvh' }}>
      <AppBar position="static" color="default" elevation={1}>
        <Toolbar>
          <Typography variant="h6" sx={{ mr: 3 }}>Finora</Typography>
          <Box component="nav" aria-label="Navigasi utama" sx={{ flexGrow: 1, display: 'flex', gap: 1, overflowX: 'auto' }}>
            <Button component={NavLink} to="/dashboard">Dashboard</Button>
            <Button component={NavLink} to="/transactions">Transaksi</Button>
            <Button component={NavLink} to="/transfers">Transfer</Button>
            <Button component={NavLink} to="/budgets">Anggaran</Button>
            <Button component={NavLink} to="/savings">Tabungan</Button>
            <Button component={NavLink} to="/debts">Utang</Button>
            <Button component={NavLink} to="/reports">Laporan</Button>
            <Button component={NavLink} to="/accounts">Akun</Button>
            <Button component={NavLink} to="/categories">Kategori</Button>
          </Box>
          <Typography variant="body2" sx={{ mr: 2 }}>{user?.name}</Typography>
          <Button onClick={() => void logout()}>Keluar</Button>
        </Toolbar>
      </AppBar>
      <Container component="main" sx={{ py: 3 }}><Outlet /></Container>
    </Box>
  );
}
