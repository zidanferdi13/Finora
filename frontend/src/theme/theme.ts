import { createTheme } from '@mui/material';

/** Finora design tokens (emerald/mint fintech). Money colours: income green, expense red. */
export const tint = (cssVar: string, pct = 12) => `color-mix(in srgb, var(${cssVar}) ${pct}%, transparent)`;
export const CARD_RADIUS = 20;
const SHADOW = '0 1px 2px rgba(23,43,37,.04), 0 4px 16px rgba(23,43,37,.05)';

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'media' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#087F5B', dark: '#065F46', light: '#DDF5EA', contrastText: '#fff' },
        success: { main: '#16A36A' }, error: { main: '#E76F6F' }, warning: { main: '#F4B942' }, info: { main: '#4A90C2' },
        background: { default: '#F5F9F7', paper: '#FFFFFF' },
        text: { primary: '#172B25', secondary: '#5F6F68', disabled: '#A0ADA6' },
        divider: 'rgba(23,43,37,.08)',
      },
    },
    dark: {
      palette: {
        primary: { main: '#34D399', dark: '#087F5B', contrastText: '#052e22' },
        success: { main: '#34D399' }, error: { main: '#F28B8B' }, warning: { main: '#F4B942' }, info: { main: '#7DB7DE' },
        background: { default: '#0E1A16', paper: '#15241F' },
        text: { primary: '#E8F1ED', secondary: '#A0B2AA' },
      },
    },
  },
  shape: { borderRadius: 16 },
  typography: {
    fontFamily: '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    h4: { fontWeight: 800, letterSpacing: '-0.02em' },
    h5: { fontWeight: 800, letterSpacing: '-0.01em' },
    h6: { fontWeight: 700 },
    subtitle1: { fontWeight: 700 },
    subtitle2: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 700 },
  },
  components: {
    MuiCssBaseline: { styleOverrides: { body: { WebkitFontSmoothing: 'antialiased' }, '*:focus-visible': { outlineOffset: 2 } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 44, borderRadius: 999, paddingInline: 20, transition: 'background-color .15s, transform .1s', '&:active': { transform: 'scale(.98)' } } },
    },
    MuiIconButton: { styleOverrides: { root: { minWidth: 44, minHeight: 44 } } },
    MuiPaper: { defaultProps: { elevation: 0, variant: 'outlined' }, styleOverrides: { root: { borderRadius: CARD_RADIUS, boxShadow: SHADOW, borderColor: 'var(--mui-palette-divider)' } } },
    MuiTextField: { defaultProps: { fullWidth: true } },
    MuiOutlinedInput: { styleOverrides: { root: { borderRadius: 14, backgroundColor: 'var(--mui-palette-background-paper)' } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: 14 } } },
    MuiPagination: { defaultProps: { color: 'primary' } },
  },
});
