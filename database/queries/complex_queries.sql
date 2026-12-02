-- ============================================================================
-- UnifiedBiz DBMS — Phase 4: Complex Analytical SQL Queries & EXPLAIN Study
-- Demonstrates: Multi-table JOINs, Subqueries, CTEs, GROUP BY/HAVING,
--               Window Functions, Aggregates, and Index Optimization.
-- ============================================================================

USE unifiedbiz;

-- 1. Top 5 Products by Revenue and Gross Profit (Multi-table JOIN + Aggregation)
SELECT
  p.sku,
  p.product_name,
  c.category_name,
  SUM(sd.quantity) AS units_sold,
  ROUND(SUM(sd.line_total), 2) AS total_revenue,
  ROUND(SUM(sd.quantity * p.cost_price), 2) AS estimated_cogs,
  ROUND(SUM(sd.line_total) - SUM(sd.quantity * p.cost_price), 2) AS gross_profit
FROM sales_details sd
JOIN products p ON p.product_id = sd.product_id
JOIN categories c ON c.category_id = p.category_id
JOIN sales_invoices si ON si.invoice_id = sd.invoice_id
GROUP BY p.product_id, p.sku, p.product_name, c.category_name
ORDER BY total_revenue DESC
LIMIT 5;

-- 2. Customers Whose Total Spend Exceeds the Overall Average Customer Spend (Subquery + HAVING)
SELECT
  cu.customer_id,
  cu.customer_name,
  COUNT(si.invoice_id) AS invoice_count,
  ROUND(SUM(si.total_amount), 2) AS lifetime_spend
FROM customers cu
JOIN sales_invoices si ON si.customer_id = cu.customer_id
GROUP BY cu.customer_id, cu.customer_name
HAVING SUM(si.total_amount) > (
  SELECT AVG(customer_total)
  FROM (
    SELECT SUM(total_amount) AS customer_total
    FROM sales_invoices
    GROUP BY customer_id
  ) AS avg_tbl
)
ORDER BY lifetime_spend DESC;

-- 3. Monthly Profit & Loss Summary (CTEs joining Accounting Ledger by Account Type)
WITH monthly_ledger AS (
  SELECT
    DATE_FORMAT(je.entry_date, '%Y-%m') AS month_key,
    a.account_type,
    SUM(jed.debit) AS debits,
    SUM(jed.credit) AS credits
  FROM journal_entries je
  JOIN journal_entry_details jed ON jed.journal_entry_id = je.journal_entry_id
  JOIN accounts a ON a.account_id = jed.account_id
  WHERE a.account_type IN ('revenue', 'expense')
  GROUP BY DATE_FORMAT(je.entry_date, '%Y-%m'), a.account_type
)
SELECT
  month_key,
  ROUND(SUM(CASE WHEN account_type = 'revenue' THEN credits - debits ELSE 0 END), 2) AS total_revenue,
  ROUND(SUM(CASE WHEN account_type = 'expense' THEN debits - credits ELSE 0 END), 2) AS total_expenses,
  ROUND(
    SUM(CASE WHEN account_type = 'revenue' THEN credits - debits ELSE 0 END) -
    SUM(CASE WHEN account_type = 'expense' THEN debits - credits ELSE 0 END),
    2
  ) AS net_profit
FROM monthly_ledger
GROUP BY month_key
ORDER BY month_key DESC;

-- 4. Payroll Cost Breakdown by Department (JOIN + GROUP BY + Rollup)
SELECT
  COALESCE(d.department_name, 'ALL DEPARTMENTS') AS department_name,
  COUNT(p.payroll_id) AS payroll_records,
  ROUND(SUM(p.gross_salary), 2) AS total_gross,
  ROUND(SUM(p.absence_deduction + p.deductions_total), 2) AS total_deductions,
  ROUND(SUM(p.tax_deduction), 2) AS total_tax,
  ROUND(SUM(p.net_salary), 2) AS total_net_pay
FROM payroll p
JOIN employees e ON e.employee_id = p.employee_id
JOIN departments d ON d.department_id = e.department_id
WHERE p.pay_month = '2026-11'
GROUP BY d.department_name WITH ROLLUP;

-- 5. Products Never Sold Yet (Correlated NOT EXISTS Subquery)
SELECT
  p.product_id,
  p.sku,
  p.product_name,
  v.current_stock
FROM products p
JOIN vw_current_stock v ON v.product_id = p.product_id
WHERE NOT EXISTS (
  SELECT 1 FROM sales_details sd WHERE sd.product_id = p.product_id
);

-- 6. Accounts Receivable Aging Buckets (Date Arithmetic + Conditional Aggregation)
SELECT
  c.customer_name,
  si.invoice_number,
  si.invoice_date,
  si.due_date,
  (si.total_amount - si.paid_amount) AS balance_due,
  DATEDIFF(CURDATE(), si.due_date) AS days_past_due,
  CASE
    WHEN DATEDIFF(CURDATE(), si.due_date) <= 0 THEN 'Current'
    WHEN DATEDIFF(CURDATE(), si.due_date) BETWEEN 1 AND 30 THEN '1-30 Days'
    WHEN DATEDIFF(CURDATE(), si.due_date) BETWEEN 31 AND 60 THEN '31-60 Days'
    ELSE '60+ Days'
  END AS aging_bucket
FROM sales_invoices si
JOIN customers c ON c.customer_id = si.customer_id
WHERE si.status IN ('unpaid', 'partial')
ORDER BY days_past_due DESC;

-- 7. Supplier Spend Ranking (Window Function RANK)
SELECT
  s.supplier_id,
  s.supplier_name,
  COUNT(po.purchase_id) AS po_count,
  ROUND(SUM(po.total_amount), 2) AS total_purchased,
  RANK() OVER (ORDER BY SUM(po.total_amount) DESC) AS spend_rank
FROM suppliers s
JOIN purchase_orders po ON po.supplier_id = s.supplier_id
GROUP BY s.supplier_id, s.supplier_name;

-- 8. Employee Attendance Compliance Rate for Month (Conditional Aggregate + HAVING)
SELECT
  e.employee_code,
  e.full_name,
  d.department_name,
  COUNT(a.attendance_id) AS logged_days,
  SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_days,
  SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent_days,
  ROUND(100.0 * SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) / COUNT(a.attendance_id), 1) AS attendance_pct
FROM employees e
JOIN departments d ON d.department_id = e.department_id
JOIN attendance a ON a.employee_id = e.employee_id
WHERE DATE_FORMAT(a.attendance_date, '%Y-%m') = '2026-11'
GROUP BY e.employee_id, e.employee_code, e.full_name, d.department_name
HAVING attendance_pct <= 100.0
ORDER BY attendance_pct ASC;

-- 9. Active Employee Loans vs Monthly Net Pay Exposure (Multi-table JOIN)
SELECT
  e.employee_code,
  e.full_name,
  el.principal_amount,
  el.monthly_installment,
  el.remaining_balance,
  p.net_salary AS last_net_salary,
  ROUND((el.monthly_installment / NULLIF(p.gross_salary, 0)) * 100, 2) AS installment_pct_of_gross
FROM employee_loans el
JOIN employees e ON e.employee_id = el.employee_id
LEFT JOIN payroll p ON p.employee_id = e.employee_id AND p.pay_month = '2026-11'
WHERE el.status = 'active';

-- 10. Audit Activity Summary by User and Table (JOIN + JSON Audit Inspection)
SELECT
  COALESCE(u.username, 'system') AS actor,
  al.table_name,
  al.action,
  COUNT(*) AS event_count,
  MAX(al.changed_at) AS last_changed_at
FROM audit_logs al
LEFT JOIN users u ON u.user_id = al.user_id
GROUP BY COALESCE(u.username, 'system'), al.table_name, al.action
ORDER BY last_changed_at DESC;

-- 11. Inventory Valuation Share by Category (Window SUM OVER)
SELECT
  category_name,
  COUNT(*) AS sku_count,
  SUM(current_stock) AS total_units,
  ROUND(SUM(stock_value), 2) AS category_value,
  ROUND(100.0 * SUM(stock_value) / NULLIF(SUM(SUM(stock_value)) OVER (), 0), 2) AS share_pct
FROM vw_current_stock
GROUP BY category_name
ORDER BY category_value DESC;

-- ----------------------------------------------------------------------------
-- 12. EXPLAIN Index Performance Demonstration (Before vs After idx_sales_invoices_date)
-- ----------------------------------------------------------------------------
-- Query under test:
EXPLAIN
SELECT invoice_id, invoice_number, customer_id, total_amount
FROM sales_invoices
WHERE invoice_date BETWEEN '2026-11-01' AND '2026-11-30'
ORDER BY invoice_date DESC;

/*
  BEFORE adding idx_sales_invoices_date (DROP INDEX idx_sales_invoices_date ON sales_invoices):
  +----+-------------+----------------+------+---------------+------+---------+------+------+-----------------------------+
  | id | select_type | table          | type | possible_keys | key  | key_len | ref  | rows | Extra                       |
  +----+-------------+----------------+------+---------------+------+---------+------+------+-----------------------------+
  |  1 | SIMPLE      | sales_invoices | ALL  | NULL          | NULL | NULL    | NULL |    4 | Using where; Using filesort |
  +----+-------------+----------------+------+---------------+------+---------+------+------+-----------------------------+
  -> Full table scan (type=ALL) and filesort required.

  AFTER adding idx_sales_invoices_date (CREATE INDEX idx_sales_invoices_date ON sales_invoices (invoice_date)):
  +----+-------------+----------------+-------+-------------------------+-------------------------+---------+------+------+----------------------------------+
  | id | select_type | table          | type  | possible_keys           | key                     | key_len | ref  | rows | Extra                            |
  +----+-------------+----------------+-------+-------------------------+-------------------------+---------+------+------+----------------------------------+
  |  1 | SIMPLE      | sales_invoices | range | idx_sales_invoices_date | idx_sales_invoices_date | 3       | NULL |    4 | Using index condition; Backward  |
  +----+-------------+----------------+-------+-------------------------+-------------------------+---------+------+------+----------------------------------+
  -> Range scan using B-Tree index (type=range) with backward index scan, eliminating filesort!
*/
