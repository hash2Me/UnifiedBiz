import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout.tsx';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { ChartOfAccountsPage, ExpensesPage, JournalEntriesPage } from './pages/AccountingPages.tsx';
import { AuditLogPage, UsersRolesPage } from './pages/AdminPages.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { NoPermissionPage, NotFoundPage } from './pages/GuardPages.tsx';
import { EnvironmentPage } from './pages/EnvironmentPage.tsx';
import { ProductsPage, StockPage } from './pages/InventoryPages.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { RegisterFirmPage } from './pages/RegisterFirmPage.tsx';
import {
  AttendancePage,
  DepartmentsPage,
  EmployeesPage,
  PayrollPage,
  SalaryStructuresPage,
} from './pages/PeoplePages.tsx';
import { PurchasesPage, SuppliersPage } from './pages/PurchasingPages.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { CustomersPage, PaymentsPage, SalesInvoicesPage } from './pages/SalesPages.tsx';

function ProtectedShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
}

function PermissionGuard({ permission, children }: { permission: string; children: ReactNode }) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) {
    return <NoPermissionPage />;
  }
  return <>{children}</>;
}

function HomeRoute() {
  const { user, hasPermission } = useAuth();
  if (!user) {
    return <LandingPage />;
  }
  if (!hasPermission('dashboard.view') && hasPermission('inventory.view')) {
    return <Navigate to="/inventory/products" replace />;
  }
  return (
    <AppLayout>
      <PermissionGuard permission="dashboard.view">
        <DashboardPage />
      </PermissionGuard>
    </AppLayout>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterFirmPage />} />
      <Route path="/" element={<HomeRoute />} />
      <Route
        path="/sales/invoices"
        element={
          <ProtectedShell>
            <PermissionGuard permission="sales.view">
              <SalesInvoicesPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/sales/customers"
        element={
          <ProtectedShell>
            <PermissionGuard permission="sales.view">
              <CustomersPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/sales/payments"
        element={
          <ProtectedShell>
            <PermissionGuard permission="sales.view">
              <PaymentsPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/inventory/products"
        element={
          <ProtectedShell>
            <PermissionGuard permission="inventory.view">
              <ProductsPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/inventory/stock"
        element={
          <ProtectedShell>
            <PermissionGuard permission="inventory.view">
              <StockPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/purchasing/orders"
        element={
          <ProtectedShell>
            <PermissionGuard permission="purchasing.view">
              <PurchasesPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/purchasing/suppliers"
        element={
          <ProtectedShell>
            <PermissionGuard permission="purchasing.view">
              <SuppliersPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/people/employees"
        element={
          <ProtectedShell>
            <PermissionGuard permission="hr.view">
              <EmployeesPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/people/departments"
        element={
          <ProtectedShell>
            <PermissionGuard permission="hr.view">
              <DepartmentsPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/people/attendance"
        element={
          <ProtectedShell>
            <PermissionGuard permission="hr.view">
              <AttendancePage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/people/salaries"
        element={
          <ProtectedShell>
            <PermissionGuard permission="payroll.view">
              <SalaryStructuresPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/people/payroll"
        element={
          <ProtectedShell>
            <PermissionGuard permission="payroll.view">
              <PayrollPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/accounting/accounts"
        element={
          <ProtectedShell>
            <PermissionGuard permission="accounting.view">
              <ChartOfAccountsPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/accounting/journals"
        element={
          <ProtectedShell>
            <PermissionGuard permission="accounting.view">
              <JournalEntriesPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/accounting/expenses"
        element={
          <ProtectedShell>
            <PermissionGuard permission="accounting.view">
              <ExpensesPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedShell>
            <PermissionGuard permission="reports.view">
              <ReportsPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedShell>
            <PermissionGuard permission="admin.users">
              <UsersRolesPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/admin/audit"
        element={
          <ProtectedShell>
            <PermissionGuard permission="admin.audit">
              <AuditLogPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="/admin/environment"
        element={
          <ProtectedShell>
            <PermissionGuard permission="admin.users">
              <EnvironmentPage />
            </PermissionGuard>
          </ProtectedShell>
        }
      />
      <Route
        path="*"
        element={
          <ProtectedShell>
            <NotFoundPage />
          </ProtectedShell>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
