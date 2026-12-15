import { CircularProgress, CssBaseline, ThemeProvider } from '@mui/material';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { AccountsPage } from '../modules/accounts/AccountsPage';
import { CategoriesPage } from '../modules/categories/CategoriesPage';
import { TransactionsPage } from '../modules/transactions/TransactionsPage';
import { AuthProvider, useAuth } from '../modules/auth/AuthContext';
import { LoginPage } from '../modules/auth/LoginPage';
import { theme } from '../theme/theme';

function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) return <CircularProgress aria-label="Memuat" sx={{ m: 4 }} />;
  return user ? <AppLayout /> : <Navigate to="/login" replace />;
}

export function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireAuth />}>
              <Route path="/accounts" element={<AccountsPage />} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/accounts" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
