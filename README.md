# UnifiedBiz — Integrated Business Management & Accounting System

UnifiedBiz is a Database Management Systems (DBMS) capstone project implementing an integrated **Inventory, Purchasing, Sales, HR/Payroll, Double-Entry Accounting, RBAC, and Audit** platform. Core business integrity rules—stock row-locking, double-entry ledger balancing, payroll computation, negative-stock prevention, and JSON audit trails—live inside **MySQL 8.0** stored procedures, triggers, views, constraints, and ACID transactions rather than relying solely on application code.

---

## Key Features

- **Database-First Integrity (MySQL 8.0 / InnoDB / `utf8mb4`)**:
  - 24 normalized 3NF tables with `ON DELETE RESTRICT` on financial records, `UNIQUE`, `CHECK`, `NOT NULL`, and composite keys.
  - 6 analytical views (`vw_current_stock`, `vw_low_stock`, `vw_customer_balances`, `vw_monthly_sales`, `vw_trial_balance`, `vw_payroll_summary`).
  - 7 transactional stored procedures (`START TRANSACTION` / `COMMIT` with `EXIT HANDLER FOR SQLEXCEPTION ROLLBACK`): `sp_create_sales_invoice`, `sp_record_payment`, `sp_receive_purchase`, `sp_record_expense`, `sp_generate_monthly_payroll`, `sp_post_journal_entry`, and `sp_trial_balance`.
  - Triggers preventing negative stock (`BEFORE INSERT`), blocking edits/deletes on locked payroll (`BEFORE UPDATE/DELETE`), and capturing JSON `old_value` / `new_value` audit snapshots (`AFTER UPDATE/DELETE`).
- **Node.js + Express Backend (`mysql2`, No ORM)**:
  - Parameterized raw SQL queries & `CALL sp_*` stored procedure invocation.
  - `bcrypt` password hashing (cost 10), JWT authentication, and granular RBAC middleware (`requireAuth`, `requirePermission`).
  - `DB_MODE=auto` fallback mirror for MySQL-less preview environments (`DB_MODE=mysql` enforces strict MySQL 8.0).
- **React + Vite Fintech Dashboard**:
  - Light/Dark mode design-token UI (`#0F766E` teal primary, tabular numerals, configurable currency defaulting to `PKR`, `DD MMM YYYY` dates).
  - Interactive Sales Invoice Builder with live stock warnings & print CSS, Monthly Attendance Grid, Stepper Payroll with printable Payslips, Expandable Chart of Accounts, Live-Balanced Journal Entry Builder, CSV/PDF Reports, and Audit Diff Viewer.

---

## Tech Stack

- **Database:** MySQL 8.0 (InnoDB, `utf8mb4`)
- **Backend:** Node.js (LTS), Express, TypeScript, `mysql2`, `bcrypt`, `jsonwebtoken`
- **Frontend:** React 19, Vite, React Router, Recharts, Lucide Icons, CSS Design Tokens

---

## Prerequisites

- **Node.js** v20+ (LTS) and `npm`
- **MySQL 8.0+** (`mysql` CLI & `mysqldump` for native DB & backups)

---

## Local Setup & Database Installation

### 1. Configure Environment Variables
```bash
cp .env.example .env
```
Edit `.env` with your MySQL credentials and a strong `JWT_SECRET` (set `DB_MODE=mysql` to enforce live MySQL 8.0, or leave `DB_MODE=auto` for automatic fallback):
```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=unifiedbiz
DB_MODE=mysql
JWT_SECRET=replace_with_a_long_random_secret_key
PORT=3000
```

### 2. Initialize MySQL 8.0 Database (in exact order)
```bash
mysql -u root -p < database/schema/01_schema.sql
mysql -u root -p unifiedbiz < database/schema/02_indexes.sql
mysql -u root -p unifiedbiz < database/logic/03_views.sql
mysql -u root -p unifiedbiz < database/logic/04_procedures.sql
mysql -u root -p unifiedbiz < database/logic/05_triggers.sql
mysql -u root -p unifiedbiz < database/seed/06_seed.sql
mysql -u root -p < database/security/07_roles_privileges.sql
```

### 3. Install Dependencies & Run
```bash
npm install
npm run dev
```
The unified Express API + Vite React app runs at **`http://localhost:3000`**.

For production builds:
```bash
npm run build
npm start
```

---

## Default Login Credentials

> **Security Notice:** These seeded accounts are for local evaluation only. **Change all passwords immediately after first login.**

| Role | Email | Password | Permissions |
|---|---|---|---|
| **Admin** | `admin@unifiedbiz.local` | `Admin@123` | Full access (all 16 permissions, Users/Roles, Audit Log) |
| **Sales & Inventory** | `sales@unifiedbiz.local` | `Sales@123` | Dashboard, Inventory, Purchasing, Sales, Reports |
| **HR & Payroll** | `hr@unifiedbiz.local` | `Hr@123` | Dashboard, HR, Attendance, Loans, Payroll, Reports |
| **Accountant** | `accounts@unifiedbiz.local` | `Account@123` | Dashboard, View Sales/Purchases/Payroll, Accounting, Reports |
| **Viewer** | `viewer@unifiedbiz.local` | `Viewer@123` | Read-only access across modules |

---

## Repository Structure

```text
/database
  /schema        01_schema.sql, 02_indexes.sql
  /logic         03_views.sql, 04_procedures.sql, 05_triggers.sql
  /seed          06_seed.sql
  /security      07_roles_privileges.sql
  /backup        backup.sh, restore.sh, backup.bat, restore.bat
  /queries       complex_queries.sql, verify_procedures_triggers.sql
/backend         Express API (raw parameterized mysql2 + RBAC + DB mirror)
/frontend        React (Vite) SPA with design tokens, Recharts & print views
/docs            erd.md, decisions.md, user_guide.md, test_report.md
.env.example     Environment template (never commit .env)
```

---

## Documentation & Verification

- **ER Diagram & 3NF Notes:** [`docs/erd.md`](docs/erd.md)
- **Architectural Decisions:** [`docs/decisions.md`](docs/decisions.md)
- **User Walkthrough:** [`docs/user_guide.md`](docs/user_guide.md)
- **Test Report & Hand Calculations:** [`docs/test_report.md`](docs/test_report.md)
- **Backup / Restore Scripts:** `./database/backup/backup.sh` & `./database/backup/restore.sh` (plus `.bat` equivalents for Windows)

---

*Disclaimer: UnifiedBiz is an academic DBMS engineering prototype intended for coursework and local evaluation. Perform a full security, tax compliance, and infrastructure audit before using in a live commercial production environment.*
