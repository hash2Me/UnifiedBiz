-- ============================================================================
-- UnifiedBiz DBMS — Phase 2: Performance Indexes
-- ============================================================================

USE unifiedbiz;

-- Required core indexes for sales, inventory, and general ledger scans
CREATE INDEX idx_sales_invoices_date ON sales_invoices (invoice_date);
CREATE INDEX idx_sales_invoices_customer ON sales_invoices (customer_id);
CREATE INDEX idx_stock_movements_product ON stock_movements (product_id);
CREATE INDEX idx_journal_details_account ON journal_entry_details (account_id);

-- Supporting composite indexes for reporting and time-series queries
CREATE INDEX idx_journal_entries_date ON journal_entries (entry_date);
CREATE INDEX idx_purchase_orders_date ON purchase_orders (purchase_date);
CREATE INDEX idx_expenses_date ON expenses (expense_date);
CREATE INDEX idx_attendance_date ON attendance (attendance_date);
CREATE INDEX idx_payroll_month_status ON payroll (pay_month, status);
CREATE INDEX idx_audit_logs_table_date ON audit_logs (table_name, changed_at);
