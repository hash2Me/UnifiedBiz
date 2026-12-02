# UnifiedBiz Entity-Relationship Diagram (3NF)

Complete 24-table normalized schema (`MySQL 8.0 · InnoDB · utf8mb4`). For a print-ready A3/A4 landscape proposal handout, open [`docs/erd_printable.html`](erd_printable.html) in a browser (or visit `/erd-print` while the app is running) and click **Print / Save as PDF**.

```mermaid
erDiagram
    ROLES {
        int role_id PK
        varchar role_name UK
        varchar description
        timestamp created_at
    }
    PERMISSIONS {
        int permission_id PK
        varchar permission_code UK
        varchar module
        varchar description
    }
    ROLE_PERMISSIONS {
        int role_id PK,FK
        int permission_id PK,FK
    }
    USERS {
        int user_id PK
        int role_id FK
        varchar username UK
        varchar email UK
        varchar full_name
        varchar password_hash
        tinyint is_active
        timestamp created_at
    }
    AUDIT_LOGS {
        bigint audit_id PK
        int user_id FK
        varchar table_name
        varchar record_id
        enum action
        json old_value
        json new_value
        timestamp changed_at
    }

    CATEGORIES {
        int category_id PK
        varchar category_name UK
        varchar description
        tinyint is_active
    }
    PRODUCTS {
        int product_id PK
        int category_id FK
        varchar sku UK
        varchar product_name
        varchar unit
        decimal cost_price
        decimal sale_price
        int reorder_level
        tinyint is_active
    }
    STOCK_MOVEMENTS {
        int movement_id PK
        int product_id FK
        enum movement_type
        int quantity_change
        decimal unit_cost
        varchar reference_type
        int reference_id
        int created_by FK
        timestamp created_at
    }
    SUPPLIERS {
        int supplier_id PK
        varchar supplier_name
        varchar contact_person
        varchar email
        varchar phone
        varchar address
        tinyint is_active
    }
    PURCHASE_ORDERS {
        int purchase_id PK
        varchar po_number UK
        int supplier_id FK
        date purchase_date
        enum status
        decimal subtotal
        decimal tax_amount
        decimal total_amount
        decimal paid_amount
        int created_by FK
    }
    PURCHASE_DETAILS {
        int purchase_detail_id PK
        int purchase_id FK
        int product_id FK
        int quantity
        decimal unit_cost
        decimal line_total
    }

    CUSTOMERS {
        int customer_id PK
        varchar customer_name
        varchar email
        varchar phone
        varchar address
        decimal credit_limit
        tinyint is_active
    }
    SALES_INVOICES {
        int invoice_id PK
        varchar invoice_number UK
        int customer_id FK
        date invoice_date
        date due_date
        decimal subtotal
        decimal discount_amount
        decimal tax_amount
        decimal total_amount
        decimal paid_amount
        enum status
        int created_by FK
    }
    SALES_DETAILS {
        int sales_detail_id PK
        int invoice_id FK
        int product_id FK
        int quantity
        decimal unit_price
        decimal discount_percent
        decimal line_total
    }
    PAYMENTS {
        int payment_id PK
        varchar payment_number UK
        int invoice_id FK
        int customer_id FK
        date payment_date
        decimal amount
        enum payment_method
        varchar reference_no
        int created_by FK
    }

    DEPARTMENTS {
        int department_id PK
        varchar department_name UK
        varchar description
        tinyint is_active
    }
    EMPLOYEES {
        int employee_id PK
        varchar employee_code UK
        int department_id FK
        varchar full_name
        varchar email UK
        varchar phone
        varchar designation
        date hire_date
        tinyint is_active
    }
    ATTENDANCE {
        int attendance_id PK
        int employee_id FK
        date attendance_date
        enum status
        varchar remarks
        int recorded_by FK
    }
    EMPLOYEE_LOANS {
        int loan_id PK
        int employee_id FK
        date loan_date
        decimal principal_amount
        decimal monthly_installment
        decimal remaining_balance
        enum status
        int created_by FK
    }
    SALARY_STRUCTURES {
        int structure_id PK
        int employee_id UK,FK
        decimal basic_salary
        decimal house_allowance
        decimal transport_allowance
        decimal medical_allowance
        decimal tax_rate
        date effective_from
    }
    BONUSES {
        int bonus_id PK
        int employee_id FK
        char pay_month
        decimal amount
        varchar reason
        int created_by FK
    }
    DEDUCTIONS {
        int deduction_id PK
        int employee_id FK
        char pay_month
        decimal amount
        varchar reason
        int created_by FK
    }
    PAYROLL {
        int payroll_id PK
        int employee_id FK
        char pay_month
        decimal basic_salary
        decimal allowances
        decimal bonuses_total
        decimal gross_salary
        decimal deductions_total
        decimal absence_deduction
        decimal loan_deduction
        decimal tax_deduction
        decimal net_salary
        enum status
        int generated_by FK
        int approved_by FK
        int locked_by FK
    }

    ACCOUNTS {
        int account_id PK
        varchar account_code UK
        varchar account_name
        enum account_type
        int parent_account_id FK
        tinyint is_active
    }
    EXPENSES {
        int expense_id PK
        varchar expense_number UK
        date expense_date
        int expense_account_id FK
        int payment_account_id FK
        decimal amount
        varchar vendor_name
        varchar description
        int created_by FK
    }
    JOURNAL_ENTRIES {
        int journal_entry_id PK
        varchar entry_number UK
        date entry_date
        varchar reference_type
        int reference_id
        varchar description
        int created_by FK
    }
    JOURNAL_ENTRY_DETAILS {
        int journal_detail_id PK
        int journal_entry_id FK
        int account_id FK
        decimal debit
        decimal credit
    }

    ROLES ||--o{ USERS : assigns
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : mapped_to
    USERS ||--o{ AUDIT_LOGS : triggers_change

    CATEGORIES ||--o{ PRODUCTS : classifies
    PRODUCTS ||--o{ STOCK_MOVEMENTS : tracks
    PRODUCTS ||--o{ PURCHASE_DETAILS : purchased_in
    PRODUCTS ||--o{ SALES_DETAILS : sold_in
    SUPPLIERS ||--o{ PURCHASE_ORDERS : supplies
    PURCHASE_ORDERS ||--|{ PURCHASE_DETAILS : contains

    CUSTOMERS ||--o{ SALES_INVOICES : billed_to
    SALES_INVOICES ||--|{ SALES_DETAILS : contains
    SALES_INVOICES ||--o{ PAYMENTS : settled_by
    CUSTOMERS ||--o{ PAYMENTS : makes

    DEPARTMENTS ||--o{ EMPLOYEES : employs
    EMPLOYEES ||--o{ ATTENDANCE : logs
    EMPLOYEES ||--o{ EMPLOYEE_LOANS : borrows
    EMPLOYEES ||--|| SALARY_STRUCTURES : has
    EMPLOYEES ||--o{ BONUSES : earns
    EMPLOYEES ||--o{ DEDUCTIONS : incurs
    EMPLOYEES ||--o{ PAYROLL : paid_via

    ACCOUNTS ||--o{ ACCOUNTS : parent_of
    ACCOUNTS ||--o{ EXPENSES : categorizes
    ACCOUNTS ||--o{ JOURNAL_ENTRY_DETAILS : posted_to
    JOURNAL_ENTRIES ||--|{ JOURNAL_ENTRY_DETAILS : balances
```

## Key Relational Constraints (3NF)
- **Third Normal Form (3NF)**: Derived values like current stock on hand are computed dynamically from `stock_movements` via `vw_current_stock` rather than stored redundantly on `products`.
- **Financial Immutability (`ON DELETE RESTRICT`)**: Invoices, payments, purchases, payroll runs, accounts, and journal entries cannot be orphaned or silently cascade-deleted.
- **Historical Price Snapshot**: `sales_details.unit_price` preserves the transaction price at sale time independently of future `products.sale_price` updates.
- **Single-Sided Ledger Check**: `journal_entry_details` enforces `(debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0)`.
- **Composite & Unique Keys**: `role_permissions(role_id, permission_id)` composite PK, `attendance(employee_id, attendance_date)` UNIQUE, and `payroll(employee_id, pay_month)` UNIQUE.
