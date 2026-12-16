import { Alert, Button, Chip, Stack, Tab, Tabs, TextField } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { ColorPicker } from '../../components/ColorPicker';
import { EmptyState } from '../../components/EmptyState';
import { FormDialog } from '../../components/FormDialog';
import { ListCard } from '../../components/ListCard';
import { PageHeader } from '../../components/PageHeader';
import { useConfirmAction } from '../../components/useConfirmAction';
import { ApiError } from '../../services/api';
import {
  CATEGORY_TYPE_LABEL, createCategory, deleteCategory, listCategories, updateCategory, type Category, type CategoryType,
} from './categories.api';

function CategoryDialog({ category, type, onClose, onSaved }: {
  category: Category | null; type: CategoryType; onClose: () => void; onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [color, setColor] = useState(category?.color ?? '');

  const submit = async () => {
    if (category) await updateCategory(category.id, { name: name.trim(), color: color || null });
    else await createCategory({ name: name.trim(), type, color: color || null });
    await onSaved();
  };

  return (
    <FormDialog
      title={category ? 'Ubah kategori' : `Kategori ${CATEGORY_TYPE_LABEL[type].toLowerCase()} baru`}
      valid={Boolean(name.trim())} onClose={onClose} onSubmit={submit}
    >
      <TextField label="Nama" required value={name} onChange={(e) => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
      <ColorPicker value={color} onChange={setColor} />
    </FormDialog>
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

  const { confirm, sheet } = useConfirmAction();

  return (
    <Stack spacing={2}>
      <PageHeader title="Kategori" action={<Button variant="contained" onClick={() => setEditing('new')}>Tambah kategori</Button>} />
      <Tabs value={type} onChange={(_, v: CategoryType) => setType(v)} variant="fullWidth">
        <Tab value="EXPENSE" label="Pengeluaran" />
        <Tab value="INCOME" label="Pemasukan" />
      </Tabs>
      {error && <Alert severity="error">{error}</Alert>}
      {items && items.length === 0 && <EmptyState message="Belum ada kategori." />}
      {items?.map((c) => (
        <ListCard
          key={c.id}
          title={c.name}
          trailing={c.isSystem ? <Chip size="small" label="Bawaan" /> : undefined}
          actions={c.isSystem ? undefined : (
            <>
              <Button size="small" aria-label={`Ubah ${c.name}`} onClick={() => setEditing(c)}>Ubah</Button>
              <Button size="small" color="error" aria-label={`Hapus ${c.name}`} onClick={() => confirm('Hapus kategori?', `Kategori “${c.name}” akan disembunyikan. Riwayat transaksi tetap tersimpan.`, () => remove(c))}>Hapus</Button>
            </>
          )}
        />
      ))}
      {editing && (
        <CategoryDialog
          category={editing === 'new' ? null : editing} type={type}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await load(); }}
        />
      )}
      {sheet}
    </Stack>
  );
}
