# UnifiedBiz Entity-Relationship Diagram (3NF)

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : mapped_to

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

    USERS ||--o{ AUDIT_LOGS : triggers_change
```

## Key Relational Constraints
- **Third Normal Form (3NF)**: Derived values like current stock on hand are computed dynamically from `stock_movements` rather than stored redundantly on `products`.
- **Financial Immutability (`ON DELETE RESTRICT`)**: Invoices, payments, purchases, payroll runs, accounts, and journal entries cannot be orphaned or silently cascade-deleted.
- **Historical Price Snapshot**: `sales_details.unit_price` preserves the transaction price at sale time independently of future `products.sale_price` updates.
- **Single-Sided Ledger Check**: `journal_entry_details` enforces `(debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0)`.
