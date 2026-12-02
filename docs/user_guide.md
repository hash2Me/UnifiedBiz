# UnifiedBiz — User Guide

Welcome to **UnifiedBiz**, an integrated business management and double-entry accounting workspace.

---

## 1. Signing In & Navigation

1. Open the application in your browser (`http://localhost:3000`).
2. Enter your email/username and password on the split-screen Login page (or use one of the demo role quick-fill buttons during evaluation).
3. After signing in:
   - **Left Sidebar**: Displays only modules permitted by your assigned role. Use the collapse button to toggle between full labels and icon-only mode.
   - **Global Search (`/`)**: Press `/` anywhere to jump to matching products, customers, invoices, or employees.
   - **Theme & Currency**: Toggle Light/Dark mode in the top bar; switch display currency (`PKR`, `USD`, `EUR`) from the user avatar menu.
   - **Low-Stock Bell**: Click the bell icon to inspect SKUs at or below their reorder threshold and jump directly to Purchase Orders.

---

## 2. Inventory (`Products & Categories`, `Stock Ledger`)

- **Products & Categories**: Search, filter by category or stock alert status, sort columns, add new categories/products, edit pricing (logged to `audit_logs`), or deactivate obsolete items.
- **Stock Ledger**: Inspect every stock movement (`purchase`, `sale`, `return`, `adjustment`). Click **Adjust Stock** to record manual count adjustments or customer returns. Negative stock balances are blocked automatically.

---

## 3. Purchasing (`Purchase Orders`, `Suppliers`)

- **Suppliers**: Maintain vendor contact profiles.
- **Purchase Orders**: Click **Receive Purchase** (or click **Reorder** on a low-stock alert) to add line items, taxes, and initial payment. Submitting runs `sp_receive_purchase`, atomically creating the PO, incrementing stock, and posting Debit Inventory / Credit Cash or Accounts Payable.

---

## 4. Sales (`Sales Invoices`, `Customers`, `Payments`)

- **Customers**: View billed totals, payments, and live receivable balances from `vw_customer_balances`.
- **Sales Invoices**:
  - Click **New Invoice** to launch the Invoice Builder.
  - Search and select a customer, add products from the quick-search bar, adjust quantities, prices, and line discounts. Live stock warnings appear if requested quantity exceeds stock on hand.
  - Click **Save Invoice** or **Save & Print** to open the clean print-ready invoice layout (`Ctrl/Cmd + P`).
- **Payments**: Click **Record Payment** to apply cash, bank transfer, cheque, or card payments against unpaid/partial invoices via `sp_record_payment`.

---

## 5. People (`Employees`, `Departments`, `Attendance Grid`, `Salary Structures`, `Payroll`)

- **Employees & Loans**: Manage staff records and issue advance loans with fixed monthly installments.
- **Attendance Grid**: Select a month (`YYYY-MM`) and click any employee-day cell to cycle `P` (Present) → `A` (Absent) → `L` (Leave) → `Lt` (Late). Summary totals update per employee.
- **Salary Structures**: Adjust basic salary, allowances, and income tax rate (audited automatically).
- **Payroll**: Follow the 4-step workflow (`Select Month` → `Review Calculations` → `Approve` → `Lock & Post`). Add month-specific bonuses/deductions before generating, approve draft rows, lock approved rows to post the payroll journal entry, and click **Payslip** for a printable statement.

---

## 6. Accounting & Reports

- **Chart of Accounts**: Expand/collapse account hierarchies and add new sub-accounts.
- **Operating Expenses**: Record vendor expenses via `sp_record_expense`.
- **Journal Entries**: Post manual multi-line entries via `sp_post_journal_entry`. The live **Balanced / Out of Balance** banner prevents submitting unbalanced debits and credits.
- **Financial Reports**: Switch tabs between **Trial Balance**, **Profit & Loss**, **Sales Report**, **Stock Valuation**, and **Payroll Summary**, filter by date/month, and export **CSV** or **Print / PDF**.

---

## 7. Admin (`Users & Roles`, `Audit Log`)

- **Users & Roles**: Create user accounts, enable/disable access, and toggle granular permissions in the Role Permissions Matrix.
- **Audit Log**: Filter database trigger audit history by table, action (`INSERT`/`UPDATE`/`DELETE`), or date, and click **Inspect Diff** for a side-by-side Before/After JSON comparison.
