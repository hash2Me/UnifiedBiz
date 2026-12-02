# Architectural Decisions Log — UnifiedBiz

## 1. Unified Dev Entry & AI Studio Port 3000 Compatibility
- **Decision**: Keep standalone `/backend/package.json` and `/frontend/package.json` for standard two-terminal local runs, while wiring the root `package.json` (`npm run dev`) to start Express on `PORT=3000` with Vite middleware serving `/frontend`.
- **Rationale**: Satisfies both standard local repo ergonomics and single-port cloud container execution.

## 2. Database Connectivity Mode (`DB_MODE=auto`)
- **Decision**: Backend uses `mysql2/promise` with raw parameterized SQL and `CALL sp_*` stored procedures as the primary database layer. When `DB_MODE=auto` is enabled and no local MySQL 8.0 daemon is reachable (such as in a MySQL-less preview container), the service switches cleanly to a deterministic in-memory relational mirror implementing identical stored-procedure transactions, row locks, triggers, and views. Setting `DB_MODE=mysql` strictly enforces MySQL 8.0 only.
- **Rationale**: Ensures 100% genuine MySQL 8.0 compatibility without blocking live UI verification in environments lacking `mysqld`.

## 3. Session Storage & Currency Defaults
- **Decision**: JWT Bearer tokens are held strictly in React memory (never `localStorage`) to protect against XSS token exfiltration; only non-sensitive UI preferences (light/dark theme and currency display symbol, defaulting to `PKR`) are stored in `localStorage`.
- **Rationale**: Aligns with secure web session practices while persisting user display preferences.

## 4. Attendance Absence & Payroll Rules
- **Decision**: In `sp_generate_monthly_payroll(p_pay_month)`, daily wage rate is computed as `(basic_salary + allowances) / 30` and multiplied by `absent` days (`attendance.status = 'absent'`) for the target `YYYY-MM` month, plus active employee loan monthly instalments (`remaining_balance > 0`). Months where any payroll row is `locked` skip regeneration for locked rows.
- **Rationale**: Simple, transparent, deterministic formula easily verifiable by hand in test reports.

## 5. Double-Entry Chart of Accounts Codes
- **Decision**: Standard numeric account codes: `1000` Cash & Bank, `1100` Accounts Receivable, `1200` Inventory Asset, `2000` Accounts Payable, `2100` Salaries Payable, `2200` Taxes/Deductions Payable, `3000` Owner's Equity, `4000` Sales Revenue, `5000` Cost of Goods Sold, `5100` Payroll Expense, `5200` Operating Expenses.
- **Rationale**: Clean industry-standard numbering supporting parent/child hierarchy (`parent_account_id`) and automated Trial Balance & Profit and Loss reporting.
