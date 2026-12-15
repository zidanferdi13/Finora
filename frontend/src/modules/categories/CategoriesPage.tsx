import {
  Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Tab, Tabs, TextField, Typography,
  List, ListItem, ListItemText, Paper,
} from '@mui/material';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError } from '../../services/api';
import {
  CATEGORY_TYPE_LABEL, createCategory, deleteCategory, listCategories, updateCategory, type Category, type CategoryType,
} from './categories.api';

function CategoryDialog({ category, type, onClose, onSaved }: {
  category: Category | null; type: CategoryType; onClose: () => void; onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [color, setColor] = useState(category?.color ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const colorInvalid = color !== '' && !/^#[0-9A-Fa-f]{6}$/.test(color);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (category) await updateCategory(category.id, { name: name.trim(), color: color || null });
      else await createCategory({ name: name.trim(), type, color: color || null });
      await onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Tidak dapat terhubung ke server');
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" component="form" onSubmit={submit}>
      <DialogTitle>{category ? 'Ubah kategori' : `Kategori ${CATEGORY_TYPE_LABEL[type].toLowerCase()} baru`}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Nama" required value={name} onChange={(e) => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField label="Warna (#RRGGBB)" value={color} onChange={(e) => setColor(e.target.value)} error={colorInvalid} helperText={colorInvalid ? 'Format #RRGGBB' : undefined} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Batal</Button>
        <Button type="submit" variant="contained" disabled={busy || !name.trim() || colorInvalid}>Simpan</Button>
      </DialogActions>
    </Dialog>
  );
}

export function CategoriesPage() {
  const [type, setType] = useState<CategoryType>('EXPENSE');
  const [items, setItems] = useState<Category[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Category | 'new' | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setItems((await listCategories({ type, isActive: true })).items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat kategori');
    }
  }, [type]);
  useEffect(() => { setItems(null); void load(); }, [load]);

  const remove = async (c: Category) => {
    try {
      await deleteCategory(c.id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus kategori');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h5" component="h1">Kategori</Typography>
        <Button variant="contained" onClick={() => setEditing('new')}>Tambah kategori</Button>
      </Stack>
      <Tabs value={type} onChange={(_, v: CategoryType) => setType(v)}>
        <Tab value="EXPENSE" label="Pengeluaran" />
        <Tab value="INCOME" label="Pemasukan" />
      </Tabs>
      {error && <Alert severity="error">{error}</Alert>}
      {items && (
        <Paper>
          <List disablePadding>
            {items.map((c) => (
              <ListItem
                key={c.id} divider
                secondaryAction={c.isSystem ? <Chip size="small" label="Bawaan" /> : (
                  <Stack direction="row">
                    <Button size="small" aria-label={`Ubah ${c.name}`} onClick={() => setEditing(c)}>Ubah</Button>
                    <Button size="small" color="error" aria-label={`Hapus ${c.name}`} onClick={() => void remove(c)}>Hapus</Button>
                  </Stack>
                )}
              >
                <ListItemText primary={c.name} />
              </ListItem>
            ))}
          </List>
        </Paper>
      )}
      {editing && (
        <CategoryDialog
          category={editing === 'new' ? null : editing} type={type}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await load(); }}
        />
      )}
    </Stack>
  );
}
