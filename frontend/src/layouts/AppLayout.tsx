import { AppBar, Box, Button, Container, Toolbar, Typography } from '@mui/material';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../modules/auth/AuthContext';

export function AppLayout() {
  const { user, logout } = useAuth();
  return (
    <Box sx={{ minHeight: '100dvh' }}>
      <AppBar position="static" color="default" elevation={1}>
        <Toolbar>
          <Typography variant="h6" sx={{ flexGrow: 1 }}>Finora</Typography>
          <Typography variant="body2" sx={{ mr: 2 }}>{user?.name}</Typography>
          <Button onClick={() => void logout()}>Keluar</Button>
        </Toolbar>
      </AppBar>
      <Container component="main" sx={{ py: 3 }}><Outlet /></Container>
    </Box>
  );
}
