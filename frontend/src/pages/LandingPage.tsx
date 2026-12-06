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
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-bold text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">UnifiedBiz</span>
              <span className="ml-2 hidden rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-xs font-medium text-indigo-300 sm:inline-block">
                ERP Platform
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-7 text-sm text-slate-300 md:flex">
            <a href="#modules" className="transition hover:text-white">
              Modules
            </a>
            <a href="#adopt" className="transition hover:text-white">
              How to Adopt
            </a>
            <a href="#roles" className="transition hover:text-white">
              Team Access
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
            >
              Sign In
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/80">
        <div className="mx-auto max-w-6xl px-6 py-20 md:py-28">
          <div className="max-w-3xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Unified Business Operations, Finance & Workforce
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl">
              Run your entire firm from{' '}
              <span className="bg-gradient-to-r from-indigo-400 to-cyan-300 bg-clip-text text-transparent">
                one unified platform.
              </span>
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-300">
              UnifiedBiz brings together Sales, Inventory, Purchasing, HR &amp; Payroll, and
              Double-Entry Accounting in a single, role-secured workspace—built for growing firms
              that want clarity without juggling disconnected tools.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
              >
                Launch Live Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#adopt"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                How a Firm Adopts It
              </a>
            </div>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                >
                  <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.label}</p>
                    <p className="text-xs text-slate-400">{item.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Modules Section */}
      <section id="modules" className="border-b border-slate-800/80 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              Everything your operations team needs
            </h2>
            <p className="mt-3 text-slate-400">
              Every module shares a single relational data model, so a sale updates inventory and
              accounting automatically.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 transition hover:border-indigo-500/40 hover:bg-slate-900"
                >
                  <div className="mb-4 inline-flex rounded-lg bg-indigo-500/10 p-2.5 text-indigo-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{mod.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{mod.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How a Firm Adopts UnifiedBiz */}
      <section id="adopt" className="border-b border-slate-800/80 bg-slate-900/30 py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              How your firm can adopt UnifiedBiz
            </h2>
            <p className="mt-3 text-slate-400">
              Go from exploring the live sandbox to running your firm&apos;s production workspace in
              four straightforward steps.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {ADOPTION_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex flex-col rounded-xl border border-slate-800 bg-slate-950/80 p-6"
              >
                <span className="text-xs font-bold tracking-widest text-indigo-400">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team Access / CTA */}
      <section id="roles" className="py-20">
        <div className="mx-auto max-w-4xl px-6 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-white">
            Ready to see it in action?
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-400">
            Sign in with any of the pre-configured role accounts on the login page to explore
            UnifiedBiz as an Admin, Sales &amp; Inventory Manager, HR &amp; Payroll Officer,
            Accountant, or Viewer.
          </p>
          <div className="mt-8 flex justify-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
            >
              Go to Sign In &amp; Demo Accounts
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-xs text-slate-500 sm:flex-row">
          <p>UnifiedBiz &mdash; Unified Business Management System</p>
          <p>React 19 &bull; Express &bull; TypeScript &bull; MySQL 8.0</p>
        </div>
      </footer>
    </div>
  );
}
