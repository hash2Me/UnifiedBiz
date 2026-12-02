-- ============================================================================
-- UnifiedBiz DBMS — Phase 4: Database Security & Least-Privilege Accounts
-- Replace placeholder passwords before running in any shared environment.
-- ============================================================================

-- 1. Application Service Account (No DROP, ALTER, CREATE, or global SUPER)
CREATE USER IF NOT EXISTS 'unifiedbiz_app'@'localhost' IDENTIFIED BY 'ChangeMe_AppUser!2026';
CREATE USER IF NOT EXISTS 'unifiedbiz_app'@'%' IDENTIFIED BY 'ChangeMe_AppUser!2026';

GRANT SELECT, INSERT, UPDATE ON unifiedbiz.* TO 'unifiedbiz_app'@'localhost';
GRANT SELECT, INSERT, UPDATE ON unifiedbiz.* TO 'unifiedbiz_app'@'%';

-- Stored procedures encapsulate transactional stock, invoice, payroll, and journal writes
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_create_sales_invoice TO 'unifiedbiz_app'@'localhost';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_create_sales_invoice TO 'unifiedbiz_app'@'%';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_record_payment TO 'unifiedbiz_app'@'localhost';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_record_payment TO 'unifiedbiz_app'@'%';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_receive_purchase TO 'unifiedbiz_app'@'localhost';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_receive_purchase TO 'unifiedbiz_app'@'%';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_record_expense TO 'unifiedbiz_app'@'localhost';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_record_expense TO 'unifiedbiz_app'@'%';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_generate_monthly_payroll TO 'unifiedbiz_app'@'localhost';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_generate_monthly_payroll TO 'unifiedbiz_app'@'%';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_post_journal_entry TO 'unifiedbiz_app'@'localhost';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_post_journal_entry TO 'unifiedbiz_app'@'%';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_trial_balance TO 'unifiedbiz_app'@'localhost';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_trial_balance TO 'unifiedbiz_app'@'%';

-- 2. Read-Only Reporting Account (Views & Analytical Queries only)
CREATE USER IF NOT EXISTS 'unifiedbiz_readonly'@'localhost' IDENTIFIED BY 'ChangeMe_ReadOnly!2026';
CREATE USER IF NOT EXISTS 'unifiedbiz_readonly'@'%' IDENTIFIED BY 'ChangeMe_ReadOnly!2026';

GRANT SELECT ON unifiedbiz.vw_current_stock TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.vw_low_stock TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.vw_customer_balances TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.vw_monthly_sales TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.vw_trial_balance TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.vw_payroll_summary TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.sales_invoices TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.sales_details TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.products TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.accounts TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.journal_entries TO 'unifiedbiz_readonly'@'localhost';
GRANT SELECT ON unifiedbiz.journal_entry_details TO 'unifiedbiz_readonly'@'localhost';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_trial_balance TO 'unifiedbiz_readonly'@'localhost';

GRANT SELECT ON unifiedbiz.vw_current_stock TO 'unifiedbiz_readonly'@'%';
GRANT SELECT ON unifiedbiz.vw_low_stock TO 'unifiedbiz_readonly'@'%';
GRANT SELECT ON unifiedbiz.vw_customer_balances TO 'unifiedbiz_readonly'@'%';
GRANT SELECT ON unifiedbiz.vw_monthly_sales TO 'unifiedbiz_readonly'@'%';
GRANT SELECT ON unifiedbiz.vw_trial_balance TO 'unifiedbiz_readonly'@'%';
GRANT SELECT ON unifiedbiz.vw_payroll_summary TO 'unifiedbiz_readonly'@'%';
GRANT EXECUTE ON PROCEDURE unifiedbiz.sp_trial_balance TO 'unifiedbiz_readonly'@'%';

FLUSH PRIVILEGES;
