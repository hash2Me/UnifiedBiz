-- ============================================================================
-- UnifiedBiz DBMS — Phase 3 Verification Script
-- Tests views, stored procedures, negative-stock trigger, locked-payroll
-- trigger, unbalanced journal rejection, and audit triggers on MySQL 8.0.
-- ============================================================================

USE unifiedbiz;

-- 1. Inspect views
SELECT * FROM vw_current_stock;
SELECT * FROM vw_low_stock;
SELECT * FROM vw_customer_balances;
SELECT * FROM vw_monthly_sales;
SELECT * FROM vw_trial_balance;
SELECT * FROM vw_payroll_summary;

-- 2. Test Trial Balance procedure
CALL sp_trial_balance('2026-11-01', '2026-11-30');

-- 3. Test Audit trigger (update product price while setting @app_user_id)
SET @app_user_id = 1;
UPDATE products SET sale_price = 27000.00 WHERE product_id = 1;
SELECT audit_id, user_id, table_name, record_id, action, old_value, new_value, changed_at
FROM audit_logs
ORDER BY audit_id DESC
LIMIT 5;

-- 4. Test expected rejections (run individually in MySQL client to observe SQLSTATE 45000):
-- (a) Overselling beyond current stock:
-- CALL sp_create_sales_invoice(1, CURDATE(), CURDATE(), 0, 0.05, 'Oversell test', '[{"product_id":4,"quantity":999,"unit_price":31500}]', 1, 0, 'cash', @out_inv);
-- Expected: ERROR 1644 (45000): Insufficient stock available for requested product.

-- (b) Negative stock direct insert blocked by trg_stock_movements_prevent_negative:
-- INSERT INTO stock_movements (product_id, movement_type, quantity_change, unit_cost, reference_type, created_by) VALUES (4, 'adjustment', -999, 0, 'manual', 1);
-- Expected: ERROR 1644 (45000): Operation rejected: inventory stock cannot go negative.

-- (c) Unbalanced journal entry blocked by sp_post_journal_entry:
-- CALL sp_post_journal_entry(CURDATE(), 'manual', NULL, 'Unbalanced test', '[{"account_code":"1000","debit":500,"credit":0},{"account_code":"4000","debit":0,"credit":300}]', 1, @out_je);
-- Expected: ERROR 1644 (45000): Unbalanced journal entry: total debits must equal total credits.

-- (d) Locked payroll modification blocked by trg_payroll_block_locked_update:
-- UPDATE payroll SET status = 'locked', locked_by = 1 WHERE pay_month = '2026-11' LIMIT 1;
-- UPDATE payroll SET net_salary = 999999 WHERE pay_month = '2026-11' AND status = 'locked' LIMIT 1;
-- Expected: ERROR 1644 (45000): Locked payroll records cannot be modified.
