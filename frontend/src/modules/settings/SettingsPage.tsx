import { Alert, Avatar, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { ConfirmSheet } from '../../components/ConfirmSheet';
import { EmptyState } from '../../components/EmptyState';
import { LogoutIcon } from '../../components/icons';
import { ListCard } from '../../components/ListCard';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';
import { PageHeader } from '../../components/PageHeader';
import { ApiError } from '../../services/api';
import { useAuth } from '../auth/AuthContext';
import { changePassword, listSessions, revokeSession, type Session, updateProfile } from './settings.api';

const fmt = (iso: string) => new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
// ponytail: UA shown raw (truncated by wrap); parse into browser/OS names if a UA lib is ever added.
const MIN_PASSWORD = 12; // mirrors backend passwordSchema
const deviceOf = (s: Session) => s.userAgent ?? 'Perangkat tidak dikenal';

export function SettingsPage() {
  const { user, logout, updateUser } = useAuth();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<Session | null>(null);
  const [name, setName] = useState(user?.name ?? '');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setError(null); setSessions(await listSessions()); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Gagal memuat sesi'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const confirmRevoke = async () => {
    if (!revoking) return;
    try { await revokeSession(revoking.id); setSuccess('Sesi dicabut'); await load(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Gagal mencabut sesi'); }
    finally { setRevoking(null); }
  };

  const saveName = async () => {
    setBusy(true);
    try { setError(null); updateUser(await updateProfile(name.trim())); setSuccess('Nama diperbarui'); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Gagal memperbarui nama'); }
    finally { setBusy(false); }
  };

  const nextInvalid = next !== '' && next.length < MIN_PASSWORD;
  const confirmInvalid = confirm !== '' && confirm !== next;
  const canChange = current !== '' && next.length >= MIN_PASSWORD && next === confirm;
  const savePassword = async () => {
    setBusy(true);
    try {
      setError(null);
      await changePassword(current, next);
      setCurrent(''); setNext(''); setConfirm('');
      setSuccess('Kata sandi diubah. Perangkat lain keluar otomatis.');
      await load();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Gagal mengubah kata sandi'); }
    finally { setBusy(false); }
  };

  return (
    <Stack spacing={2}>
      <PageHeader title="Pengaturan" description="Profil dan keamanan akun" />
      {error && <Alert severity="error">{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess(null)}>{success}</Alert>}

      <Paper sx={{ p: 2 }} component="section" aria-labelledby="profil-h">
        <Typography id="profil-h" variant="h6" component="h2" sx={{ mb: 1.5 }}>Profil</Typography>
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Avatar sx={{ bgcolor: 'primary.main', width: 56, height: 56, fontSize: 22 }}>{(user?.name ?? '?').charAt(0).toUpperCase()}</Avatar>
          <div style={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>{user?.name}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{user?.email}</Typography>
            <Chip size="small" label={user?.role === 'ADMIN' ? 'Admin' : 'Pengguna'} sx={{ mt: 0.5 }} />
          </div>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          Tampilan mengikuti mode terang/gelap perangkat.
        </Typography>
      </Paper>

      <Paper sx={{ p: 2 }} component="section" aria-labelledby="nama-h">
        <Typography id="nama-h" variant="h6" component="h2" sx={{ mb: 1.5 }}>Ubah nama</Typography>
        <Stack component="form" spacing={2} onSubmit={(e) => { e.preventDefault(); void saveName(); }}>
          <TextField label="Nama" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" slotProps={{ htmlInput: { maxLength: 100 } }} />
          <Button type="submit" variant="contained" disabled={busy || name.trim() === '' || name.trim() === user?.name}>Simpan nama</Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: 2 }} component="section" aria-labelledby="sandi-h">
        <Typography id="sandi-h" variant="h6" component="h2" sx={{ mb: 1.5 }}>Ubah kata sandi</Typography>
        <Stack component="form" spacing={2} onSubmit={(e) => { e.preventDefault(); void savePassword(); }}>
          <TextField label="Kata sandi saat ini" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" slotProps={{ htmlInput: { maxLength: 128 } }} />
          <TextField label="Kata sandi baru" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password"
            error={nextInvalid} helperText={nextInvalid ? `Minimal ${MIN_PASSWORD} karakter` : undefined} slotProps={{ htmlInput: { maxLength: 128 } }} />
          <TextField label="Ulangi kata sandi baru" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password"
            error={confirmInvalid} helperText={confirmInvalid ? 'Tidak sama' : undefined} slotProps={{ htmlInput: { maxLength: 128 } }} />
          <Button type="submit" variant="contained" disabled={busy || !canChange}>Ubah kata sandi</Button>
        </Stack>
      </Paper>

      <Typography variant="h6" component="h2">Sesi aktif</Typography>
      {!sessions && !error && <LoadingSkeleton />}
      {sessions?.length === 0 && <EmptyState message="Tidak ada sesi aktif." />}
      {sessions?.map((s) => (
        <ListCard
          key={s.id}
          title={deviceOf(s)}
          subtitle={`${s.ipAddress ?? 'IP tidak diketahui'} · terakhir dipakai ${fmt(s.lastUsedAt)}`}
          trailing={s.current ? <Chip size="small" color="primary" label="Perangkat ini" /> : undefined}
          actions={s.current ? undefined : <Button size="small" color="error" aria-label={`Cabut sesi ${deviceOf(s)}`} onClick={() => setRevoking(s)}>Cabut</Button>}
        />
      ))}

      <Button color="error" variant="outlined" startIcon={<LogoutIcon />} onClick={() => void logout()}>Keluar</Button>
      <ConfirmSheet open={!!revoking} title="Cabut sesi?" message="Perangkat itu akan keluar dan harus login lagi." confirmLabel="Cabut" onConfirm={() => void confirmRevoke()} onCancel={() => setRevoking(null)} />
    </Stack>
  );
}
