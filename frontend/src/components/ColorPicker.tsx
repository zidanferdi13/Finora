import { Box, ButtonBase, FormControl, FormLabel, Stack } from '@mui/material';

// Backend hanya terima #RRGGBB; user cukup klik.
const COLORS: { name: string; hex: string }[] = [
  { name: 'Merah', hex: '#E53935' }, { name: 'Oranye', hex: '#FB8C00' }, { name: 'Kuning', hex: '#FDD835' },
  { name: 'Hijau', hex: '#43A047' }, { name: 'Tosca', hex: '#00897B' }, { name: 'Biru', hex: '#1E88E5' },
  { name: 'Nila', hex: '#3949AB' }, { name: 'Ungu', hex: '#8E24AA' }, { name: 'Pink', hex: '#D81B60' },
  { name: 'Cokelat', hex: '#6D4C41' }, { name: 'Abu-abu', hex: '#757575' }, { name: 'Hitam', hex: '#212121' },
];

export function ColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const known = COLORS.some((c) => c.hex.toLowerCase() === value.toLowerCase());
  // ponytail: warna lama non-preset tetap tampil sebagai pilihan; tidak ada input bebas.
  const options = value && !known ? [...COLORS, { name: 'Warna saat ini', hex: value }] : COLORS;
  return (
    <FormControl component="fieldset">
      <FormLabel component="legend" sx={{ mb: 1 }}>Warna</FormLabel>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5 }} role="radiogroup" aria-label="Warna">
        <ButtonBase
          role="radio" aria-checked={value === ''} aria-label="Tanpa warna" onClick={() => onChange('')}
          sx={{ ...swatch, border: 2, borderColor: value === '' ? 'primary.main' : 'divider', fontSize: 12, color: 'text.secondary' }}
        >
          —
        </ButtonBase>
        {options.map((c) => {
          const on = c.hex.toLowerCase() === value.toLowerCase();
          return (
            <ButtonBase
              key={c.hex} role="radio" aria-checked={on} aria-label={c.name} onClick={() => onChange(c.hex)}
              sx={{ ...swatch, bgcolor: c.hex, outline: on ? 3 : 0, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: 2 }}
            >
              {on && <Box component="span" sx={{ color: '#fff', fontWeight: 700, textShadow: '0 0 2px #000' }}>✓</Box>}
            </ButtonBase>
          );
        })}
      </Stack>
    </FormControl>
  );
}

const swatch = { width: 40, height: 40, borderRadius: '50%' } as const;
