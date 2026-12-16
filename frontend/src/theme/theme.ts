import { createTheme } from '@mui/material';

export const theme = createTheme({
  cssVariables: { colorSchemeSelector: 'media' },
  colorSchemes: { light: { palette: { primary: { main: '#2563EB' } } }, dark: { palette: { primary: { main: '#60A5FA' } } } },
  shape: { borderRadius: 16 },
  typography: { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', button: { textTransform: 'none', fontWeight: 600 } },
  components: {
    MuiButton: { styleOverrides: { root: { minHeight: 44 } } },
    MuiIconButton: { styleOverrides: { root: { minWidth: 44, minHeight: 44 } } },
    MuiPaper: { defaultProps: { elevation: 0, variant: 'outlined' } },
    MuiTextField: { defaultProps: { fullWidth: true } },
  },
});
