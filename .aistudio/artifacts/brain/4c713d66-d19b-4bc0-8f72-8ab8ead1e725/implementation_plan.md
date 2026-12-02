# UnifiedBiz — Integrated Business Management & Accounting System

UnifiedBiz is a full-stack business management and double-entry accounting platform built as a Database Management Systems (DBMS) showcase where core business invariants—stock locking, automatic general ledger posting, payroll calculation, and row-level auditing—live inside MySQL 8.0 stored procedures, triggers, views, and ACID transactions, paired with a raw-SQL Express API and a polished fintech React dashboard.

## User Review & Critical Decisions

> [!IMPORTANT]
> **MySQL 8.0 Availability in the AI Studio Sandbox**
> This cloud container runs Node.js 22 and Git, but does **not** have `mysql`, `mysqld`, or `mysqldump` binaries installed, and outbound TCP to external databases is restricted. To satisfy both your MySQL 8.0 DBMS requirements and a live interactive preview here:
> - **Recommended Default (`DB_MODE=auto`)**: We will author the complete, genuine MySQL 8.0 SQL suite (DDL, constraints, indexes, views, stored procedures, triggers, seed data, RBAC grants, `mysqldump` backup/restore scripts, and complex analytical queries) and build the Express backend on `mysql2/promise` with raw parameterized SQL. When running against a real MySQL 8.0 server, all queries and `CALL sp_*` procedures execute directly in MySQL; if MySQL is unreachable in the AI Studio preview environment, a seamless in-memory relational engine mirrors the same procedure/trigger rules so the entire UI works live.
> - **Alternative**: Configure strict `mysql2`-only mode (the live preview in this container will return database-unavailable errors until run locally against MySQL 8.0).

> [!NOTE]
> **Workspace Transition & Phased Git Commits**
> An initial single-file prototype currently occupies the workspace root. Once approved, we will transition cleanly into the structured multi-tier workspace (`/database`, `/backend`, `/frontend`, `/docs`), initialize Git if needed, wire the root startup script so the preview continues booting on port 3000, and commit each phase sequentially.

- **Confirmed Design Direction**: Clean fintech dashboard aesthetic with light mode default, persisted dark mode toggle, CSS variable tokens (`#0F766E` deep teal primary, neutral slate surfaces), Inter typography with tabular numerals, `PKR` default configurable currency, `DD MMM YYYY` dates, Recharts visualizations, and full accessibility/keyboard support.

---

## 1. Overview & Core Concept

- **What It Does**: Unifies inventory control, purchasing, sales invoicing, customer/supplier sub-ledgers, HR attendance, monthly payroll processing, double-entry accounting, financial reporting, RBAC administration, and immutable change auditing in one cohesive system.
- **Target Audience & Personas**:
  - **System Administrator**: Manages users, roles, granular permissions, and inspects the audit diff log.
  - **Sales & Inventory Staff**: Manages product catalogs, stock adjustments, suppliers, purchases, customers, and multi-line sales invoices.
  - **HR & Payroll Officer**: Records daily employee attendance on a monthly grid, manages loans/bonuses/deductions, and runs the 4-step payroll workflow.
  - **Accountant / Finance Manager**: Maintains the hierarchical Chart of Accounts, posts balanced manual journal entries, records operating expenses, and exports Trial Balance and Profit & Loss reports.
  - **Viewer / Executive**: Monitors KPIs, financial trends, and read-only reports.
- **Key Value**: Demonstrates genuine relational database engineering (3NF normalization, pessimistic row locking with `SELECT ... FOR UPDATE`, atomic journal balancing via `SIGNAL SQLSTATE`, and trigger-driven before/after JSON audit trails) through an intuitive, modern business interface.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Split-Screen Sign-In**: Left brand panel featuring UnifiedBiz identity and a custom geometric fintech illustration; right form with password visibility toggle, inline validation, and loading state. JWT access tokens remain strictly in React memory; theme preference and currency format persist locally.
  2. **Executive Dashboard**: Four KPI cards (Today's Sales, Monthly Revenue, Accounts Receivable, Low-Stock Items) with period-over-period indicators, a 30-day Sales Revenue area/line chart, a Top 5 Products bar chart (Recharts), an actionable Low-Stock reorder list, and a Recent Transactions table.
  3. **Sales Invoice Builder & Print View**: Searchable customer selector, product line-item search with per-line stock availability indicators, editable quantity/price/discount, live subtotal/tax/total math, and a "Save & Print" view using clean `@media print` invoice formatting.
  4. **Monthly Attendance & 4-Step Payroll**: Interactive `Employees x Days` matrix (`P / A / L / Late` click-to-cycle with employee summary totals) feeding directly into a 4-stage Payroll stepper (`Select Month -> Review Calculations -> Approve -> Lock`) with printable payslips and lock enforcement.
  5. **Accounting & Audit Diffing**: Expandable parent-child Chart of Accounts tree, multi-line Journal Entry composer with a live balanced/out-of-balance guard that blocks unbalanced submissions, Trial Balance & P&L reports with date filters and CSV/PDF print export, and a filterable Audit Log showing side-by-side before/after field diffs.

- **Visual Identity & Theme**:
  - **Aesthetic Direction**: Calm, data-dense fintech workstation built on an 8px spacing grid, 8–12px border radii, single-elevation flat cards with 1px hairline borders, and subtle 150–200ms compositor transitions (`prefers-reduced-motion` respected).
  - **Color Tokens**: Light canvas (`#F8FAFC` page, `#FFFFFF` cards, `#0F172A` text) and dark canvas (`#0B1220` page, `#111A2E` cards, `#F1F5F9` text) driven by shared CSS custom properties. Deep teal (`#0F766E`) reserved strictly (<10% screen area) for primary CTAs, active navigation, and focus rings; semantic green, amber, crimson, and slate-blue paired with explicit text labels for statuses.
  - **Typography**: `Inter` across headings (`24px/600` page title, `18px/600` section title) and body (`14px/400`), paired with `JetBrains Mono` / `tabular-nums` on all right-aligned financial figures (`PKR 125,400.00`), quantities, and account codes.
  - **Navigation & Ergonomics**: Collapsible icon-and-label sidebar grouped by business domain (filtered dynamically by role permissions; blocked routes display a clear No Permission state), top bar with breadcrumbs, `/` global search shortcut, low-stock notification popover, theme switch, and user menu. Full mobile drawer support and horizontal table scroll containers.

- **Interactive Feedback & Reusable Kit**:
  - Shared UI primitives (`Button`, `Input`, `Select`, `DatePicker`, `DataTable`, `Badge`, `Card`, `KpiCard`, `Modal`, `SlideOver`, `Toast`, `ConfirmDialog`, `EmptyState`, `Skeleton`, `Tabs`, `Breadcrumb`, `Stepper`, `Tooltip`).
  - Every mutation displays inline validation, disabled loading states, human-readable error messages (translating SQL `SIGNAL` or constraint violations cleanly), confirmation dialogs before destructive/deactivation actions, and toast feedback.

---

## 3. Key Product Decisions & Trade-Offs

- **Database-First Business Logic vs. Application-Layer Logic**:
  - *Chosen Approach*: Encapsulate stock reservation (`SELECT ... FOR UPDATE`), journal balancing, payroll computation, and audit logging inside MySQL 8.0 stored procedures and triggers; the Express API invokes `CALL sp_*` via parameterized `mysql2` queries.
  - *Why*: Fulfills the core DBMS academic objective and guarantees ACID consistency regardless of which client connects to MySQL.
  - *Trade-Off*: Stored procedures are harder to unit-test in isolation than JS functions, so we pair them with dedicated SQL verification scripts and a transparent API error mapper.

- **MySQL 8.0 Preview Continuity (`DB_MODE=auto`)**:
  - *Chosen Approach*: Keep `mysql2/promise` raw SQL as the primary database adapter, with a deterministic in-memory relational engine that activates only if MySQL is unreachable in the cloud sandbox.
  - *Why*: Ensures zero fake data or ORM shortcuts in production/local MySQL 8.0 setups while allowing immediate interactive evaluation of the full React UI inside AI Studio.

- **Plain CSS Design Token System vs. Utility-Heavy Markup**:
  - *Chosen Approach*: Build a clean, modular CSS variable design system (`tokens.css` + component/layout stylesheets) as requested in the tech stack and design spec, paired with `lucide-react` and `recharts`.
  - *Why*: Guarantees exact control over light/dark CSS variables, `@media print` invoices/payslips, and zero external CSS framework lock-in.

- **In-Memory JWT Session Storage**:
  - *Chosen Approach*: Store JWT Bearer tokens strictly in React state/memory (never `localStorage`) while persisting only non-sensitive UI preferences (theme, currency symbol).
  - *Why*: Prevents token theft via XSS while keeping SPA navigation instant across protected routes.

---

## 4. Technical Architecture & Data Strategy

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        React Frontend (Vite + Router)                      │
│  Login ─► Role-Filtered Sidebar & Topbar ─► Domain Modules & Recharts      │
│  Shared UI Kit (Tokens Light/Dark, SlideOver, DataTable, Print CSS)        │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │ HTTPS / JSON (Authorization: Bearer JWT)
┌─────────────────────────────────────▼──────────────────────────────────────┐
│                       Node.js + Express REST API                           │
│  Auth (bcrypt + JWT) ─► requireAuth / requirePermission ─► Input Validator │
│  Parameterized mysql2/promise Pool (CALL sp_* & Raw SQL; No ORM)           │
└─────────────────────────────────────┬──────────────────────────────────────┘
                                      │
          ┌───────────────────────────┴───────────────────────────┐
          ▼ (MySQL 8.0 Available)                                 ▼ (Sandbox Fallback)
┌──────────────────────────────┐                        ┌──────────────────────────────┐
│     MySQL 8.0 (InnoDB)       │                        │  In-Memory Relational Mirror │
│  3NF Tables + FK RESTRICT    │                        │  Same SP/Trigger Invariants  │
│  Views, SPs, Triggers, Audit │                        │  for AI Studio Live Preview  │
└──────────────────────────────┘                        └──────────────────────────────┘
```

- **Relational Schema & 3NF Domains**:
  - **Security & Audit**: `roles`, `permissions`, `role_permissions` (composite PK), `users`, and `audit_logs` (populated by `AFTER UPDATE` / `AFTER DELETE` triggers on products, employees, salary structures, accounts, and payroll).
  - **Inventory & Supply Chain**: `categories`, `products` (unique SKU, non-negative price/cost checks), `stock_movements` (immutable ledger enforced by negative-stock prevention trigger), `suppliers`, `purchase_orders`, `purchase_details`.
  - **Sales & Receivables**: `customers`, `sales_invoices`, `sales_details` (captures historical `unit_price` at sale time), `payments` (`ON DELETE RESTRICT` across financial tables).
  - **HR & Payroll**: `departments`, `employees`, `attendance` (unique `(employee_id, attendance_date)`), `employee_loans`, `salary_structures`, `bonuses`, `deductions`, `payroll` (unique `(employee_id, pay_month)` with `draft -> approved -> locked` trigger protection).
  - **Double-Entry Accounting**: `accounts` (self-referencing hierarchy), `expenses`, `journal_entries`, `journal_entry_details` (CHECK constraint ensuring single-sided positive debit or credit per line).
- **Security Safeguards**: Passwords hashed with `bcrypt`; private credentials (`DB_PASSWORD`, `JWT_SECRET`) read strictly from server-side environment variables with `.env.example` templates; all SQL operations use parameterized placeholders (`?`); role permissions enforced server-side on every endpoint; least-privilege MySQL application and read-only reporting roles defined in SQL security scripts.
- **Execution Sequence (7 Phases)**:
  1. Workspace & backend/frontend skeletons + health check + `.gitignore`/`.env.example`.
  2. MySQL 8.0 DDL schema, constraints, indexes, and Mermaid ERD (`docs/erd.md`).
  3. Views, transactional stored procedures, triggers, and realistic seed data.
  4. MySQL RBAC grants, `mysqldump` backup/restore scripts (`.sh` & `.bat`), and 10+ analytical queries with `EXPLAIN` index analysis.
  5. Express API routes, JWT/bcrypt auth, permission guards, and HTTP test suite.
  6. Complete fintech React frontend implementing all screens, light/dark themes, Recharts analytics, print views, and audit diffing.
  7. End-to-end verification, `docs/test_report.md`, `docs/user_guide.md`, `docs/decisions.md`, and final `README.md`.
