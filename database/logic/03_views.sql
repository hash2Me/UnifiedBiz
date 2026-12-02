-- ============================================================================
-- UnifiedBiz DBMS — Phase 3: Views
-- ============================================================================

USE unifiedbiz;

-- 1. Current stock derived from stock_movements ledger (3NF)
CREATE OR REPLACE VIEW vw_current_stock AS
SELECT
  p.product_id,
  p.sku,
  p.product_name,
  c.category_id,
  c.category_name,
  p.unit,
  p.cost_price,
  p.sale_price,
  p.reorder_level,
  p.is_active,
  COALESCE(SUM(sm.quantity_change), 0) AS current_stock,
  ROUND(COALESCE(SUM(sm.quantity_change), 0) * p.cost_price, 2) AS stock_value
FROM products p
JOIN categories c ON c.category_id = p.category_id
LEFT JOIN stock_movements sm ON sm.product_id = p.product_id
GROUP BY
  p.product_id, p.sku, p.product_name, c.category_id, c.category_name,
  p.unit, p.cost_price, p.sale_price, p.reorder_level, p.is_active;

-- 2. Low-stock products needing replenishment
CREATE OR REPLACE VIEW vw_low_stock AS
SELECT
  product_id,
  sku,
  product_name,
  category_name,
  unit,
  cost_price,
  sale_price,
  current_stock,
  reorder_level,
  (reorder_level - current_stock) AS shortage_qty
FROM vw_current_stock
WHERE is_active = 1 AND current_stock <= reorder_level;

-- 3. Customer receivables summary
CREATE OR REPLACE VIEW vw_customer_balances AS
SELECT
  c.customer_id,
  c.customer_name,
  c.email,
  c.phone,
  c.credit_limit,
  COUNT(si.invoice_id) AS invoice_count,
  COALESCE(SUM(si.total_amount), 0.00) AS total_invoiced,
  COALESCE(SUM(si.paid_amount), 0.00) AS total_paid,
  COALESCE(SUM(si.total_amount - si.paid_amount), 0.00) AS outstanding_balance
FROM customers c
LEFT JOIN sales_invoices si ON si.customer_id = c.customer_id
GROUP BY c.customer_id, c.customer_name, c.email, c.phone, c.credit_limit;

-- 4. Monthly sales revenue & collections summary
CREATE OR REPLACE VIEW vw_monthly_sales AS
SELECT
  DATE_FORMAT(invoice_date, '%Y-%m') AS sales_month,
  COUNT(*) AS invoice_count,
  ROUND(SUM(subtotal), 2) AS total_subtotal,
  ROUND(SUM(discount_amount), 2) AS total_discount,
  ROUND(SUM(tax_amount), 2) AS total_tax,
  ROUND(SUM(total_amount), 2) AS total_sales,
  ROUND(SUM(paid_amount), 2) AS total_collected,
  ROUND(SUM(total_amount - paid_amount), 2) AS total_outstanding
FROM sales_invoices
GROUP BY DATE_FORMAT(invoice_date, '%Y-%m')
ORDER BY sales_month DESC;

-- 5. Live Trial Balance across Chart of Accounts
CREATE OR REPLACE VIEW vw_trial_balance AS
SELECT
  a.account_id,
  a.account_code,
  a.account_name,
  a.account_type,
  a.parent_account_id,
  COALESCE(SUM(jed.debit), 0.00) AS total_debit,
  COALESCE(SUM(jed.credit), 0.00) AS total_credit,
  CASE
    WHEN a.account_type IN ('asset', 'expense')
      THEN COALESCE(SUM(jed.debit), 0.00) - COALESCE(SUM(jed.credit), 0.00)
    ELSE COALESCE(SUM(jed.credit), 0.00) - COALESCE(SUM(jed.debit), 0.00)
  END AS net_balance
FROM accounts a
LEFT JOIN journal_entry_details jed ON jed.account_id = a.account_id
GROUP BY a.account_id, a.account_code, a.account_name, a.account_type, a.parent_account_id
ORDER BY a.account_code;

-- 6. Monthly Payroll Summary by month and status
CREATE OR REPLACE VIEW vw_payroll_summary AS
SELECT
  p.pay_month,
  COUNT(*) AS employee_count,
  ROUND(SUM(p.basic_salary), 2) AS total_basic,
  ROUND(SUM(p.allowances), 2) AS total_allowances,
  ROUND(SUM(p.bonuses_total), 2) AS total_bonuses,
  ROUND(SUM(p.gross_salary), 2) AS total_gross,
  ROUND(SUM(p.deductions_total), 2) AS total_deductions,
  ROUND(SUM(p.absence_deduction), 2) AS total_absence_deduction,
  ROUND(SUM(p.loan_deduction), 2) AS total_loan_deduction,
  ROUND(SUM(p.tax_deduction), 2) AS total_tax,
  ROUND(SUM(p.net_salary), 2) AS total_net,
  SUM(CASE WHEN p.status = 'draft' THEN 1 ELSE 0 END) AS draft_count,
  SUM(CASE WHEN p.status = 'approved' THEN 1 ELSE 0 END) AS approved_count,
  SUM(CASE WHEN p.status = 'locked' THEN 1 ELSE 0 END) AS locked_count
FROM payroll p
GROUP BY p.pay_month
ORDER BY p.pay_month DESC;
