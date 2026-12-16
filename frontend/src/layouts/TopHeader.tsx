import { Avatar, Box, Breadcrumbs, Container, IconButton, ListItemIcon, Menu, MenuItem, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { LogoutIcon, SettingsIcon } from '../components/icons';

interface Props { title: string; desktop: boolean; userName?: string; onLogout: () => void }

/** Sticky header: breadcrumb on desktop, brand on mobile, profile menu on both. No search/notifications: no backend for them. */
export function TopHeader({ title, desktop, userName, onLogout }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  const initial = (userName ?? '?').charAt(0).toUpperCase();
  return (
    <Box component="header" sx={{ position: 'sticky', top: 0, zIndex: 10, pt: 'env(safe-area-inset-top)', bgcolor: 'color-mix(in srgb, var(--mui-palette-background-default) 88%, transparent)', backdropFilter: 'blur(8px)' }}>
      <Container maxWidth="lg" sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1 }}>
        {desktop ? (
          <Breadcrumbs aria-label="Breadcrumb">
            <Typography color="text.secondary">Finora</Typography>
            <Typography color="text.primary" sx={{ fontWeight: 700 }} aria-current="page">{title}</Typography>
          </Breadcrumbs>
        ) : (
          <Typography variant="h6" component="p" sx={{ fontWeight: 800, color: 'primary.main' }}>Finora</Typography>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {desktop && <Typography variant="body2" color="text.secondary">{userName}</Typography>}
          <IconButton aria-label="Menu profil" aria-haspopup="menu" aria-expanded={!!anchor} onClick={(e) => setAnchor(e.currentTarget)}>
            <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32, fontSize: 14 }}>{initial}</Avatar>
          </IconButton>
        </Box>
      </Container>
      <Menu anchorEl={anchor} open={!!anchor} onClose={close}>
        <MenuItem component={RouterLink} to="/settings" onClick={close}><ListItemIcon><SettingsIcon fontSize="small" /></ListItemIcon>Pengaturan</MenuItem>
        <MenuItem onClick={() => { close(); onLogout(); }} sx={{ color: 'error.main' }}><ListItemIcon sx={{ color: 'inherit' }}><LogoutIcon fontSize="small" /></ListItemIcon>Keluar</MenuItem>
      </Menu>
    </Box>
  );
}
