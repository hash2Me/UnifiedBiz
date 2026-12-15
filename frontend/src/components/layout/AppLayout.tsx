import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  Building2,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Receipt,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Truck,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { apiFetch } from '../../api/client.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { Breadcrumb, Button } from '../ui/index.ts';

interface NavItem {
  label: string;
  to: string;
  permission: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  section: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    section: 'Overview',
    items: [{ label: 'Dashboard', to: '/', permission: 'dashboard.view', icon: LayoutDashboard }],
  },
  {
    section: 'Sales',
    items: [
      { label: 'Sales Invoices', to: '/sales/invoices', permission: 'sales.view', icon: FileText },
      { label: 'Customers', to: '/sales/customers', permission: 'sales.view', icon: UserCheck },
      { label: 'Payments', to: '/sales/payments', permission: 'sales.view', icon: CreditCard },
    ],
  },
  {
    section: 'Inventory',
    items: [
      { label: 'Products & Categories', to: '/inventory/products', permission: 'inventory.view', icon: Package },
      { label: 'Stock Ledger', to: '/inventory/stock', permission: 'inventory.view', icon: Boxes },
    ],
  },
  {
    section: 'Purchasing',
    items: [
      { label: 'Purchase Orders', to: '/purchasing/orders', permission: 'purchasing.view', icon: ShoppingBag },
      { label: 'Suppliers', to: '/purchasing/suppliers', permission: 'purchasing.view', icon: Truck },
    ],
  },
  {
    section: 'People',
    items: [
      { label: 'Employees', to: '/people/employees', permission: 'hr.view', icon: Users },
      { label: 'Departments', to: '/people/departments', permission: 'hr.view', icon: Building2 },
      { label: 'Attendance Grid', to: '/people/attendance', permission: 'hr.view', icon: CalendarCheck2 },
      { label: 'Salary Structures', to: '/people/salaries', permission: 'payroll.view', icon: Wallet },
      { label: 'Payroll', to: '/people/payroll', permission: 'payroll.view', icon: ArrowLeftRight },
    ],
  },
  {
    section: 'Accounting',
    items: [
      { label: 'Chart of Accounts', to: '/accounting/accounts', permission: 'accounting.view', icon: BookOpen },
      { label: 'Journal Entries', to: '/accounting/journals', permission: 'accounting.view', icon: Receipt },
      { label: 'Expenses', to: '/accounting/expenses', permission: 'accounting.view', icon: Wallet },
    ],
  },
  {
    section: 'Reports',
    items: [{ label: 'Financial Reports', to: '/reports', permission: 'reports.view', icon: BarChart3 }],
  },
  {
    section: 'Admin',
    items: [
      { label: 'Users & Roles', to: '/admin/users', permission: 'admin.users', icon: ShieldCheck },
      { label: 'App Environment', to: '/admin/environment', permission: 'admin.users', icon: Settings2 },
      { label: 'Audit Log', to: '/admin/audit', permission: 'admin.audit', icon: History },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/sales/invoices': 'Sales Invoices',
  '/sales/customers': 'Customers',
  '/sales/payments': 'Payments',
  '/inventory/products': 'Products & Categories',
  '/inventory/stock': 'Stock Ledger',
  '/purchasing/orders': 'Purchase Orders',
  '/purchasing/suppliers': 'Suppliers',
  '/people/employees': 'Employees',
  '/people/departments': 'Departments',
  '/people/attendance': 'Attendance Grid',
  '/people/salaries': 'Salary Structures',
  '/people/payroll': 'Payroll',
  '/accounting/accounts': 'Chart of Accounts',
  '/accounting/journals': 'Journal Entries',
  '/accounting/expenses': 'Expenses',
  '/reports': 'Financial Reports',
  '/admin/users': 'Users & Roles',
  '/admin/environment': 'App Environment',
  '/admin/audit': 'Audit Log',
};

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout, hasPermission } = useAuth();
  const { theme, toggleTheme, currency, setCurrency, environment } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ type: string; label: string; path: string }>>([]);
  const [showBell, setShowBell] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [lowStockAlerts, setLowStockAlerts] = useState<Array<{ product_id: number; sku: string; product_name: string; current_stock: number; reorder_level: number }>>([]);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // "/" keyboard shortcut focuses global search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setShowBell(false);
        setShowUserMenu(false);
        setSearchResults([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!hasPermission('inventory.view')) return;
    apiFetch<Array<{ product_id: number; sku: string; product_name: string; current_stock: number; reorder_level: number; is_active: number }>>('/products')
      .then((list) => {
        setLowStockAlerts(list.filter((p) => p.is_active === 1 && p.current_stock <= p.reorder_level));
      })
      .catch(() => undefined);
  }, [hasPermission, location.pathname]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (!searchQuery.trim()) {
        setSearchResults([]);
        return;
      }
      apiFetch<Array<{ type: string; label: string; path: string }>>(`/search?q=${encodeURIComponent(searchQuery)}`)
        .then(setSearchResults)
        .catch(() => setSearchResults([]));
    }, 180);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const SECTION_MODULE_MAP: Record<string, keyof typeof environment.enabledModules> = {
    Sales: 'sales',
    Inventory: 'inventory',
    Purchasing: 'purchasing',
    People: 'people',
    Accounting: 'accounting',
  };

  const visibleGroups = NAV_GROUPS.filter((g) => {
    const modKey = SECTION_MODULE_MAP[g.section];
    return !modKey || environment.enabledModules[modKey];
  })
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => hasPermission(i.permission)),
    }))
    .filter((g) => g.items.length > 0);

  const firmDisplayName = environment.firmName || 'UnifiedBiz';
  const firmBadge = firmDisplayName
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const pageTitle = ROUTE_TITLES[location.pathname] || firmDisplayName;
  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className={`sidebar no-print ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <NavLink to="/" className="brand-mark" onClick={() => setMobileOpen(false)}>
            <span className="brand-badge">{firmBadge}</span>
            {!collapsed && <span>{firmDisplayName}</span>}
          </NavLink>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </Button>
        </div>

        <nav className="sidebar-nav" aria-label="Main Navigation">
          {visibleGroups.map((group) => (
            <div key={group.section}>
              {!collapsed && <div className="nav-section-label">{group.section}</div>}
              <div className="nav-list">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                    >
                      <Icon size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
                      {!collapsed && <span>{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        <header className="topbar no-print">
          <div className="topbar-left">
            <Button
              variant="ghost"
              size="sm"
              className="mobile-only"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle navigation menu"
            >
              <Menu size={18} />
            </Button>
            <div>
              <Breadcrumb items={[{ label: firmDisplayName, to: '/' }, { label: pageTitle }]} />
            </div>
          </div>

          <div className="topbar-right">
            <div className="global-search-box">
              <Search size={15} className="table-search-icon" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search (press /)..."
                aria-label="Global search"
                className="field-control table-search-input"
                style={{ minHeight: '34px', fontSize: '13px' }}
              />
              {searchResults.length > 0 && (
                <div className="global-search-dropdown">
                  {searchResults.map((r, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="search-result-btn"
                      onClick={() => {
                        navigate(r.path);
                        setSearchQuery('');
                        setSearchResults([]);
                      }}
                    >
                      <span>{r.label}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>{r.type}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </Button>

            <div style={{ position: 'relative' }}>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowBell((b) => !b);
                  setShowUserMenu(false);
                }}
                aria-label="Low stock notifications"
              >
                <Bell size={18} />
                {lowStockAlerts.length > 0 && (
                  <span
                    className="num"
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      background: 'var(--color-warning-bg)',
                      color: 'var(--color-warning)',
                      padding: '1px 6px',
                      borderRadius: '999px',
                    }}
                  >
                    {lowStockAlerts.length}
                  </span>
                )}
              </Button>
              {showBell && (
                <div className="popover-menu">
                  <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-color)', fontWeight: 600, fontSize: '13px' }}>
                    Low Stock Alerts ({lowStockAlerts.length})
                  </div>
                  <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
                    {lowStockAlerts.length === 0 ? (
                      <div style={{ padding: '16px', fontSize: '13px', color: 'var(--text-muted)' }}>
                        All active SKUs are above reorder levels.
                      </div>
                    ) : (
                      lowStockAlerts.map((item) => (
                        <button
                          key={item.product_id}
                          type="button"
                          className="search-result-btn"
                          style={{ borderBottom: '1px solid var(--border-color)' }}
                          onClick={() => {
                            setShowBell(false);
                            navigate('/purchasing/orders');
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 500 }}>{item.product_name}</div>
                            <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                              {item.sku} · Reorder at {item.reorder_level}
                            </div>
                          </div>
                          <span className="badge badge-warning num">{item.current_stock} left</span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setShowUserMenu((u) => !u);
                  setShowBell(false);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '999px',
                  padding: '4px 10px 4px 4px',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '999px',
                    background: 'var(--color-primary)',
                    color: '#fff',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {initials}
                </span>
                <span style={{ textAlign: 'left', lineHeight: 1.2 }}>
                  <span style={{ display: 'block', fontSize: '12.5px', fontWeight: 600 }}>{user?.fullName}</span>
                  <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)' }}>{user?.roleName}</span>
                </span>
              </button>

              {showUserMenu && (
                <div className="popover-menu" style={{ width: '240px' }}>
                  <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-color)' }}>
                    <div style={{ fontWeight: 600, fontSize: '13px' }}>{user?.fullName}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{user?.email}</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--color-primary)', marginTop: '2px' }}>{user?.roleName}</div>
                  </div>
                  <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-color)' }}>
                    <label style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                      Display Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="field-control"
                      style={{ minHeight: '30px', padding: '4px 8px', fontSize: '12.5px' }}
                    >
                      <option value="PKR">PKR (Pakistani Rupee)</option>
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    className="search-result-btn"
                    style={{ color: 'var(--color-danger)', padding: '11px 14px' }}
                    onClick={() => {
                      setShowUserMenu(false);
                      logout();
                      navigate('/login');
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 500 }}>
                      <LogOut size={15} /> Sign Out
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="content-container">{children}</main>
      </div>
    </div>
  );
}
