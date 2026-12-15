import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  Database,
  Layers,
  Lock,
  Package,
  ShieldCheck,
  ShoppingCart,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import '../styles/landing.css';

const MODULES = [
  {
    icon: ShoppingCart,
    title: 'Sales & Commerce',
    description:
      'Manage customer accounts, issue sales invoices, and track incoming payments with automatic ledger updates.',
  },
  {
    icon: Package,
    title: 'Inventory & Purchasing',
    description:
      'Monitor real-time stock levels, manage product catalogs, coordinate suppliers, and process purchase orders.',
  },
  {
    icon: Users,
    title: 'HR & Payroll',
    description:
      'Organize departments, track employee attendance, define salary structures, and run monthly payroll.',
  },
  {
    icon: BookOpen,
    title: 'Accounting & Finance',
    description:
      'Maintain a double-entry Chart of Accounts, post journal entries, record expenses, and generate financial reports.',
  },
  {
    icon: BarChart3,
    title: 'Executive Analytics',
    description:
      'Real-time KPIs across revenue, cash flow, stock valuation, and workforce metrics in one unified dashboard.',
  },
  {
    icon: ShieldCheck,
    title: 'Admin & Audit Trail',
    description:
      'Granular Role-Based Access Control (RBAC) across 5 roles with an immutable audit log of every action.',
  },
];

const ADOPTION_STEPS = [
  {
    step: '01',
    title: 'Explore the Live Sandbox',
    description:
      'Click "Sign In" and test UnifiedBiz immediately using the built-in demo accounts for Admin, Sales, HR, Accountant, or Viewer roles.',
  },
  {
    step: '02',
    title: 'Deploy for Your Firm',
    description:
      'Host on Vercel or your own Node.js server and connect a MySQL 8.0 database (DB_MODE=mysql) with a secure JWT_SECRET.',
  },
  {
    step: '03',
    title: 'Create Firm & Staff Accounts',
    description:
      'Sign in as Admin, open Admin → Users & Roles, and create accounts for your team with least-privilege permissions.',
  },
  {
    step: '04',
    title: 'Configure & Go Live',
    description:
      'Import your Chart of Accounts, Departments, Products, Suppliers, and Customers—then run daily operations from one place.',
  },
];

const HIGHLIGHTS = [
  { icon: Layers, label: 'All-in-One ERP', detail: 'Commerce, Inventory, HR & Accounting' },
  { icon: Lock, label: '5-Role RBAC', detail: 'Least-privilege access control' },
  { icon: Database, label: 'MySQL 8.0 Ready', detail: 'With instant in-memory preview mode' },
];

export function LandingPage() {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-header-inner">
          <div className="landing-brand">
            <div className="landing-brand-icon">
              <Building2 size={20} />
            </div>
            <span className="landing-brand-name">UnifiedBiz</span>
            <span className="landing-badge">ERP Platform</span>
          </div>

          <nav className="landing-nav">
            <a href="#modules">Modules</a>
            <a href="#adopt">How to Adopt</a>
            <a href="#roles">Team Access</a>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Link to="/register" className="landing-btn-secondary">
              Register Firm
            </Link>
            <Link to="/login" className="landing-btn-primary">
              Sign In
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </header>

      <section className="landing-hero">
        <div className="landing-container">
          <div className="landing-hero-content">
            <span className="landing-badge">
              <CheckCircle2 size={14} />
              Unified Business Operations, Finance &amp; Workforce
            </span>
            <h1>
              Run your entire firm from{' '}
              <span className="landing-hero-accent">one unified platform.</span>
            </h1>
            <p>
              UnifiedBiz brings together Sales, Inventory, Purchasing, HR &amp; Payroll, and
              Double-Entry Accounting in a single, role-secured workspace—built for growing firms
              that want clarity without juggling disconnected tools.
            </p>
            <div className="landing-hero-actions">
              <Link to="/register" className="landing-btn-primary">
                Register Your Firm
                <ArrowRight size={16} />
              </Link>
              <Link to="/login" className="landing-btn-secondary">
                Launch Live Demo
              </Link>
              <a href="#adopt" className="landing-btn-secondary">
                How a Firm Adopts It
              </a>
            </div>
          </div>

          <div className="landing-highlights">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="landing-highlight-card">
                  <div className="landing-icon-box">
                    <Icon size={18} />
                  </div>
                  <div>
                    <p className="landing-highlight-title">{item.label}</p>
                    <p className="landing-highlight-detail">{item.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="modules" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-header">
            <h2>Everything your operations team needs</h2>
            <p>
              Every module shares a single relational data model, so a sale updates inventory and
              accounting automatically.
            </p>
          </div>

          <div className="landing-grid-3">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div key={mod.title} className="landing-card">
                  <div className="landing-icon-box">
                    <Icon size={20} />
                  </div>
                  <h3>{mod.title}</h3>
                  <p>{mod.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="adopt" className="landing-section landing-section-alt">
        <div className="landing-container">
          <div className="landing-section-header">
            <h2>How your firm can adopt UnifiedBiz</h2>
            <p>
              Go from exploring the live sandbox to running your firm&apos;s production workspace in
              four straightforward steps.
            </p>
          </div>

          <div className="landing-grid-4">
            {ADOPTION_STEPS.map((item) => (
              <div key={item.step} className="landing-card">
                <span className="landing-step-num">STEP {item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="roles" className="landing-cta">
        <div className="landing-container">
          <h2>Ready to see it in action?</h2>
          <p>
            Sign in with any of the pre-configured role accounts on the login page to explore
            UnifiedBiz as an Admin, Sales &amp; Inventory Manager, HR &amp; Payroll Officer,
            Accountant, or Viewer.
          </p>
          <Link to="/login" className="landing-btn-primary">
            Go to Sign In &amp; Demo Accounts
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <span>UnifiedBiz &mdash; Unified Business Management System</span>
          <span>React 19 &bull; Express &bull; TypeScript &bull; MySQL 8.0</span>
        </div>
      </footer>
    </div>
  );
}
