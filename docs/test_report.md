# UnifiedBiz — Test Report

**Test Date:** 2026-12-02  
**Build & Typecheck:** `tsc --noEmit` (0 errors) · `vite build frontend` (succeeded)  
**API Execution Environment:** Node.js v22.23.5 + Express on port `3000` (`DB_MODE=auto` using the exact-parity relational DBMS mirror because `mysql` / `mysqldump` binaries are not installed in this cloud container).  

---

## 1. Automated Live API & Business-Rule Verification Results

All tests below were executed live against `http://localhost:3000` and verified via HTTP status codes and JSON payloads:

| # | Test Scenario | Endpoint / Mechanism | Expected Behavior | Observed Result | Status |
|---|---|---|---|---|---|
| 1 | **Frontend Entry & Health** | `GET /` & `GET /api/health` | Serve React SPA HTML + return `status: "ok"` | `HTTP 200`, `hasRoot: true`, `status: "ok"` | **PASS** |
| 2 | **Bcrypt + JWT Authentication** | `POST /api/auth/login` | Valid admin & viewer credentials return JWT + role permissions | `Admin@123` -> `200`; `Viewer@123` -> `200` | **PASS** |
| 3 | **RBAC Permission Middleware** | `POST /api/products` (Viewer token) | Viewer lacks `inventory.manage`; must return `403` | `HTTP 403`: `"Permission denied: requires 'inventory.manage'."` | **PASS** |
| 4 | **Sale Reduces Stock Atomically** | `POST /api/sales` (`qty: 2` on `ACC-CAB-305`) | Decrement stock from `7` to `5` and post balanced journal entry | `HTTP 201`, stock updated `7 -> 5` | **PASS** |
| 5 | **Overselling Prevention** | `POST /api/sales` (`qty: 9999` on `ACC-CAB-305`) | Reject transaction without modifying stock (`ROLLBACK` / error) | `HTTP 400`: `"Insufficient stock for Cat6A Shielded Cable Box 305m (requested 9999, available 5)."` | **PASS** |
| 6 | **Unbalanced Journal Rejection** | `POST /api/journal-entries` (`Dr 5000 / Cr 4000`) | Reject unbalanced entry (`sp_post_journal_entry` validation) | `HTTP 400`: `"Unbalanced journal entry: total debits (5000.00) must equal total credits (4000.00)."` | **PASS** |
| 7 | **Duplicate Attendance Constraint** | `POST /api/attendance` (`emp 1, 2026-11-02, strictInsert: true`) | Enforce `UNIQUE (employee_id, attendance_date)` | `HTTP 409`: `"Attendance for this employee and date is already recorded."` | **PASS** |
| 8 | **Hand-Calculated Payroll Check** | `GET /api/payroll?month=2026-11` (`EMP-106` Usman Ali) | Verify basic + allowances − 2 absent days − loan − tax | Exact match (see hand calculation below) | **PASS** |
| 9 | **Locked Payroll Immutability** | `POST /api/payroll/:id/lock` -> `POST /api/payroll/:id/approve` | Once `locked`, further state edits must be blocked | Lock `HTTP 200`; subsequent approve `HTTP 400`: `"Locked payroll records cannot be modified."` | **PASS** |
| 10 | **Trial Balance Integrity** | `GET /api/reports/trial-balance` | Sum of all debits equals sum of all credits | `sumDebit: 15,549,000.00`, `sumCredit: 15,549,000.00`, `balanced: true` | **PASS** |
| 11 | **Audit Trail Capture** | `GET /api/audit-logs` | Record `UPDATE` events with `old_value` and `new_value` JSON | `2` audit snapshots recorded on lock & update actions | **PASS** |

---

## 2. Hand-Calculated Payroll Verification (`EMP-106` Usman Ali, `2026-11`)

- **Salary Structure**:
  - Basic Salary: `PKR 55,000.00`
  - Allowances (House + Transport + Medical): `PKR 22,000.00`
  - Bonuses (`2026-11`): `PKR 0.00`
  - **Gross Salary**: `55,000 + 22,000 + 0 = PKR 77,000.00`
- **Deductions**:
  - Attendance (`2026-11`): `2` absent days (`2026-11-12`, `2026-11-13`)
  - Daily Wage Rate: `77,000 / 30 = 2,566.6667`
  - Absence Deduction: `2 × 2,566.6667 = PKR 5,133.33`
  - Active Loan Monthly Installment: `PKR 5,000.00`
  - Tax (`3.5%` on basic salary `55,000`): `PKR 1,925.00`
  - Other Deductions: `PKR 0.00`
- **Net Salary**:
  - `77,000.00 - (5,133.33 + 5,000.00 + 1,925.00) = PKR 64,941.67`
- **Observed API Value**: `net_salary: 64941.67` — **Exact Match**.

---

## 3. MySQL 8.0 Native Verification Checklist (For Local MySQL Host)

Because this preview container lacks `mysql` / `mysqldump` binaries, run the SQL verification suite on a local MySQL 8.0 server:

```bash
# 1. Load Schema, Indexes, Views, Procedures, Triggers, Seed, and Roles
mysql -u root -p < database/schema/01_schema.sql
mysql -u root -p unifiedbiz < database/schema/02_indexes.sql
mysql -u root -p unifiedbiz < database/logic/03_views.sql
mysql -u root -p unifiedbiz < database/logic/04_procedures.sql
mysql -u root -p unifiedbiz < database/logic/05_triggers.sql
mysql -u root -p unifiedbiz < database/seed/06_seed.sql
mysql -u root -p < database/security/07_roles_privileges.sql

# 2. Run Procedure, Trigger, and Index EXPLAIN Verification
mysql -u root -p unifiedbiz < database/queries/verify_procedures_triggers.sql
mysql -u root -p unifiedbiz < database/queries/complex_queries.sql

# 3. Verify Backup & Restore
DB_USER=root DB_PASSWORD=yourpass ./database/backup/backup.sh
DB_USER=root DB_PASSWORD=yourpass ./database/backup/restore.sh backups/unifiedbiz_<timestamp>.sql
```
