import { CircularProgress, CssBaseline, ThemeProvider } from '@mui/material';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { AccountsPage } from '../modules/accounts/AccountsPage';
import { CategoriesPage } from '../modules/categories/CategoriesPage';
import { BudgetsPage } from '../modules/budgets/BudgetsPage';
import { DebtsPage } from '../modules/debts/DebtsPage';
import { ReportsPage } from '../modules/reports/ReportsPage';
import { SavingsPage } from '../modules/savings/SavingsPage';
import { DashboardPage } from '../modules/dashboard/DashboardPage';
import { SettingsPage } from '../modules/settings/SettingsPage';
import { TransfersPage } from '../modules/transfers/TransfersPage';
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
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/accounts" element={<AccountsPage />} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/transfers" element={<TransfersPage />} />
              <Route path="/budgets" element={<BudgetsPage />} />
              <Route path="/savings" element={<SavingsPage />} />
              <Route path="/debts" element={<DebtsPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
