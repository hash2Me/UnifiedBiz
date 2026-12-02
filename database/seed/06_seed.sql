-- ============================================================================
-- UnifiedBiz DBMS — Phase 3: Seed Data & Stored Procedure Transactions
-- ============================================================================

USE unifiedbiz;

-- 1. Roles (5 roles)
INSERT INTO roles (role_id, role_name, description) VALUES
  (1, 'Admin', 'Full system administration, user/role governance, and all modules'),
  (2, 'Sales & Inventory', 'Manage catalog, stock, suppliers, purchases, customers, and sales'),
  (3, 'HR & Payroll', 'Manage departments, employees, attendance, loans, and payroll'),
  (4, 'Accountant', 'Manage chart of accounts, journal entries, expenses, and financial reports'),
  (5, 'Viewer', 'Read-only access to dashboard and operational reports');

-- 2. Granular Permissions
INSERT INTO permissions (permission_id, permission_code, module, description) VALUES
  (1, 'dashboard.view', 'Overview', 'View executive dashboard'),
  (2, 'inventory.view', 'Inventory', 'View products, categories, and stock'),
  (3, 'inventory.manage', 'Inventory', 'Create/update products, categories, and stock adjustments'),
  (4, 'purchasing.view', 'Purchasing', 'View suppliers and purchase orders'),
  (5, 'purchasing.manage', 'Purchasing', 'Create purchases and manage suppliers'),
  (6, 'sales.view', 'Sales', 'View customers, invoices, and payments'),
  (7, 'sales.manage', 'Sales', 'Create sales invoices, customers, and record payments'),
  (8, 'hr.view', 'People', 'View departments, employees, and attendance'),
  (9, 'hr.manage', 'People', 'Manage employees, attendance, and loans'),
  (10, 'payroll.view', 'Payroll', 'View salary structures and payroll runs'),
  (11, 'payroll.manage', 'Payroll', 'Generate, approve, and lock payroll'),
  (12, 'accounting.view', 'Accounting', 'View chart of accounts, expenses, and journal entries'),
  (13, 'accounting.manage', 'Accounting', 'Create accounts, record expenses, post journal entries'),
  (14, 'reports.view', 'Reports', 'View and export financial & operational reports'),
  (15, 'admin.users', 'Admin', 'Manage users and roles'),
  (16, 'admin.audit', 'Admin', 'Inspect database audit logs');

-- Role -> Permission mappings
INSERT INTO role_permissions (role_id, permission_id)
SELECT 1, permission_id FROM permissions;

INSERT INTO role_permissions (role_id, permission_id)
SELECT 2, permission_id FROM permissions
WHERE permission_code IN ('dashboard.view','inventory.view','inventory.manage','purchasing.view','purchasing.manage','sales.view','sales.manage','reports.view');

INSERT INTO role_permissions (role_id, permission_id)
SELECT 3, permission_id FROM permissions
WHERE permission_code IN ('dashboard.view','hr.view','hr.manage','payroll.view','payroll.manage','reports.view');

INSERT INTO role_permissions (role_id, permission_id)
SELECT 4, permission_id FROM permissions
WHERE permission_code IN ('dashboard.view','sales.view','purchasing.view','payroll.view','accounting.view','accounting.manage','reports.view');

INSERT INTO role_permissions (role_id, permission_id)
SELECT 5, permission_id FROM permissions
WHERE permission_code IN ('dashboard.view','inventory.view','sales.view','purchasing.view','reports.view');

-- 3. Seed Users (bcrypt cost=10; default demo passwords documented in README.md)
INSERT INTO users (user_id, role_id, username, email, full_name, password_hash, is_active) VALUES
  (1, 1, 'admin', 'admin@unifiedbiz.local', 'Amina Farooq', '$2b$10$NHxOV4BRswx3hmM52EgTL.lx7CeTjrSMr3r1VRK1nY5j3RyXvf.Ki', 1),
  (2, 2, 'sales_lead', 'sales@unifiedbiz.local', 'Bilal Tariq', '$2b$10$X05D/IviMCygSs7V20D4IOS4r7ouSG/VRu6aCuMIayuY2EVCu7uIO', 1),
  (3, 3, 'hr_lead', 'hr@unifiedbiz.local', 'Sana Mahmood', '$2b$10$6n.hAZGwOHwjabDWZLHESOCoI.Kq4wt1G32/GEIu2uT2ebbKad7qy', 1),
  (4, 4, 'accountant', 'accounts@unifiedbiz.local', 'Zainab Raza', '$2b$10$pMXctDlioGNV2trT3qV.c.xTzguHvIFMUr.YDoV1JL8CaxnOkeOF.', 1),
  (5, 5, 'viewer', 'viewer@unifiedbiz.local', 'Omar Khalid', '$2b$10$3BUJunecsV2BEH/vyc.PPe/SGlMc4bsCjXzu0zfo.rqLP68oITRDS', 1);

-- 4. Chart of Accounts (Hierarchical)
INSERT INTO accounts (account_id, account_code, account_name, account_type, parent_account_id) VALUES
  (1, '1000', 'Cash & Bank', 'asset', NULL),
  (2, '1100', 'Accounts Receivable', 'asset', NULL),
  (3, '1200', 'Inventory Asset', 'asset', NULL),
  (4, '2000', 'Accounts Payable', 'liability', NULL),
  (5, '2100', 'Salaries Payable', 'liability', NULL),
  (6, '2200', 'Taxes & Deductions Payable', 'liability', NULL),
  (7, '3000', 'Owner Equity', 'equity', NULL),
  (8, '4000', 'Sales Revenue', 'revenue', NULL),
  (9, '5000', 'Cost of Goods Sold', 'expense', NULL),
  (10, '5100', 'Payroll Expense', 'expense', NULL),
  (11, '5200', 'Rent & Utilities Expense', 'expense', NULL),
  (12, '5300', 'Office & Logistics Expense', 'expense', 11);

-- Opening capital balance via sp_post_journal_entry
SET @je_open = NULL;
CALL sp_post_journal_entry(
  '2026-11-01',
  'opening',
  NULL,
  'Initial owner capital investment',
  '[{"account_code":"1000","debit":2500000.00,"credit":0},{"account_code":"3000","debit":0,"credit":2500000.00}]',
  1,
  @je_open
);

-- 5. Categories & 10 Products
INSERT INTO categories (category_id, category_name, description) VALUES
  (1, 'Networking', 'Enterprise routers, switches, and access points'),
  (2, 'Storage', 'SSDs, NAS drives, and backup arrays'),
  (3, 'Computing', 'Workstations, laptops, and mini servers'),
  (4, 'Accessories', 'Docks, UPS units, and structured cabling');

INSERT INTO products (product_id, category_id, sku, product_name, unit, cost_price, sale_price, reorder_level) VALUES
  (1, 1, 'NET-RTR-01', 'Enterprise Gigabit Router X4', 'pcs', 18500.00, 26500.00, 8),
  (2, 1, 'NET-SWT-24', '24-Port Managed PoE Switch', 'pcs', 34000.00, 46000.00, 6),
  (3, 1, 'NET-AP-06', 'Wi-Fi 6 Ceiling Access Point', 'pcs', 14000.00, 21000.00, 10),
  (4, 2, 'STR-NVME-2T', 'NVMe Enterprise SSD 2TB', 'pcs', 22000.00, 31500.00, 10),
  (5, 2, 'STR-NAS-4B', '4-Bay Rackmount NAS Enclosure', 'pcs', 68000.00, 89000.00, 4),
  (6, 3, 'CMP-WS-16', 'Pro Workstation Tower i7/32GB', 'pcs', 145000.00, 185000.00, 4),
  (7, 3, 'CMP-LT-14', 'Business Ultrabook 14-inch', 'pcs', 120000.00, 155000.00, 5),
  (8, 4, 'ACC-DCK-01', 'USB-C Dual 4K Docking Station', 'pcs', 11500.00, 17500.00, 12),
  (9, 4, 'ACC-UPS-15', '1500VA Line-Interactive UPS', 'pcs', 19500.00, 27500.00, 8),
  (10, 4, 'ACC-CAB-305', 'Cat6A Shielded Cable Box 305m', 'box', 16000.00, 23500.00, 6);

-- 6. Suppliers (3) & Customers (5)
INSERT INTO suppliers (supplier_id, supplier_name, contact_person, email, phone, address) VALUES
  (1, 'Indus Silicon Distributors', 'Kamran Siddiqui', 'orders@indussilicon.example', '+92-21-35550110', 'I.I. Chundrigar Road, Karachi'),
  (2, 'Northern Hardware Wholesale', 'Faisal Qureshi', 'sales@northernhw.example', '+92-51-2850420', 'Blue Area, Islamabad'),
  (3, 'Lahore Tech Imports', 'Nadia Hussain', 'billing@lahoretech.example', '+92-42-35761900', 'Gulberg III, Lahore');

INSERT INTO customers (customer_id, customer_name, email, phone, address, credit_limit) VALUES
  (1, 'Crescent Logistics (Pvt) Ltd', 'ap@crescentlogistics.example', '+92-42-35881200', 'DHA Phase 5, Lahore', 800000.00),
  (2, 'Beacon Retail Chain', 'finance@beaconretail.example', '+92-21-35224400', 'Clifton Block 4, Karachi', 600000.00),
  (3, 'Margalla Health Systems', 'procurement@margallahealth.example', '+92-51-2204800', 'F-7 Markaz, Islamabad', 1000000.00),
  (4, 'Al-Noor Textile Mills', 'it@alnoortextiles.example', '+92-41-8542210', 'Sargodha Road, Faisalabad', 750000.00),
  (5, 'Apex Engineering Services', 'accounts@apexeng.example', '+92-42-36301120', 'Model Town, Lahore', 500000.00);

-- 7. Departments (3) & Employees (8) + Salary Structures
INSERT INTO departments (department_id, department_name, description) VALUES
  (1, 'Operations & Supply Chain', 'Procurement, warehousing, and fulfillment'),
  (2, 'Sales & Client Success', 'B2B account management and invoicing'),
  (3, 'Finance & Administration', 'Accounting, HR, and compliance');

INSERT INTO employees (employee_id, employee_code, department_id, full_name, email, phone, designation, hire_date) VALUES
  (1, 'EMP-101', 3, 'Amina Farooq', 'amina.farooq@unifiedbiz.local', '+92-300-4101001', 'Finance Director', '2024-02-01'),
  (2, 'EMP-102', 2, 'Bilal Tariq', 'bilal.tariq@unifiedbiz.local', '+92-300-4101002', 'Sales Manager', '2024-03-15'),
  (3, 'EMP-103', 3, 'Sana Mahmood', 'sana.mahmood@unifiedbiz.local', '+92-300-4101003', 'HR & Payroll Specialist', '2024-05-01'),
  (4, 'EMP-104', 3, 'Zainab Raza', 'zainab.raza@unifiedbiz.local', '+92-300-4101004', 'Senior Accountant', '2024-06-10'),
  (5, 'EMP-105', 1, 'Hamza Nadeem', 'hamza.nadeem@unifiedbiz.local', '+92-300-4101005', 'Warehouse Supervisor', '2024-08-01'),
  (6, 'EMP-106', 1, 'Usman Ali', 'usman.ali@unifiedbiz.local', '+92-300-4101006', 'Inventory Associate', '2025-01-12'),
  (7, 'EMP-107', 2, 'Hira Javed', 'hira.javed@unifiedbiz.local', '+92-300-4101007', 'Account Executive', '2025-03-01'),
  (8, 'EMP-108', 1, 'Tariq Mehmood', 'tariq.mehmood@unifiedbiz.local', '+92-300-4101008', 'Dispatch Coordinator', '2025-07-01');

INSERT INTO salary_structures (employee_id, basic_salary, house_allowance, transport_allowance, medical_allowance, tax_rate, effective_from) VALUES
  (1, 150000.00, 35000.00, 15000.00, 10000.00, 0.1000, '2026-01-01'),
  (2, 110000.00, 25000.00, 12000.00, 8000.00, 0.0800, '2026-01-01'),
  (3, 95000.00, 20000.00, 10000.00, 8000.00, 0.0600, '2026-01-01'),
  (4, 105000.00, 22000.00, 10000.00, 8000.00, 0.0750, '2026-01-01'),
  (5, 80000.00, 15000.00, 10000.00, 5000.00, 0.0500, '2026-01-01'),
  (6, 55000.00, 10000.00, 7000.00, 5000.00, 0.0250, '2026-01-01'),
  (7, 75000.00, 15000.00, 10000.00, 5000.00, 0.0500, '2026-01-01'),
  (8, 60000.00, 12000.00, 8000.00, 5000.00, 0.0300, '2026-01-01');

-- 8. Sample Loan, Bonus, Deduction & Full Month Attendance (2026-11)
INSERT INTO employee_loans (employee_id, loan_date, principal_amount, monthly_installment, remaining_balance, status, reason, created_by) VALUES
  (6, '2026-09-15', 30000.00, 5000.00, 20000.00, 'active', 'Medical advance', 1);

INSERT INTO bonuses (employee_id, pay_month, amount, reason, created_by) VALUES
  (2, '2026-11', 15000.00, 'Q4 sales quota achievement', 1),
  (7, '2026-11', 10000.00, 'New enterprise account onboarding', 1);

INSERT INTO deductions (employee_id, pay_month, amount, reason, created_by) VALUES
  (5, '2026-11', 2500.00, 'Equipment damage recovery', 3);

-- Attendance for 2026-11 (key working days for 8 employees)
INSERT INTO attendance (employee_id, attendance_date, status, remarks, recorded_by)
SELECT e.employee_id, d.dt,
  CASE
    WHEN e.employee_id = 6 AND d.dt IN ('2026-11-12', '2026-11-13') THEN 'absent'
    WHEN e.employee_id = 8 AND d.dt = '2026-11-18' THEN 'late'
    WHEN e.employee_id = 3 AND d.dt = '2026-11-20' THEN 'leave'
    ELSE 'present'
  END,
  '',
  3
FROM employees e
CROSS JOIN (
  SELECT '2026-11-02' AS dt UNION ALL SELECT '2026-11-03' UNION ALL SELECT '2026-11-04' UNION ALL
  SELECT '2026-11-05' UNION ALL SELECT '2026-11-06' UNION ALL SELECT '2026-11-09' UNION ALL
  SELECT '2026-11-10' UNION ALL SELECT '2026-11-11' UNION ALL SELECT '2026-11-12' UNION ALL
  SELECT '2026-11-13' UNION ALL SELECT '2026-11-16' UNION ALL SELECT '2026-11-17' UNION ALL
  SELECT '2026-11-18' UNION ALL SELECT '2026-11-19' UNION ALL SELECT '2026-11-20' UNION ALL
  SELECT '2026-11-23' UNION ALL SELECT '2026-11-24' UNION ALL SELECT '2026-11-25' UNION ALL
  SELECT '2026-11-26' UNION ALL SELECT '2026-11-27'
) d;

-- 9. Purchases Executed via Stored Procedure sp_receive_purchase
SET @po1 = NULL;
CALL sp_receive_purchase(
  1, '2026-11-03', 0.00, 650000.00, 'Initial networking & storage stock',
  '[{"product_id":1,"quantity":20,"unit_cost":18500},{"product_id":2,"quantity":12,"unit_cost":34000},{"product_id":3,"quantity":18,"unit_cost":14000},{"product_id":4,"quantity":15,"unit_cost":22000}]',
  1, @po1
);

SET @po2 = NULL;
CALL sp_receive_purchase(
  2, '2026-11-05', 0.00, 900000.00, 'Computing & power backup batch',
  '[{"product_id":5,"quantity":6,"unit_cost":68000},{"product_id":6,"quantity":8,"unit_cost":145000},{"product_id":7,"quantity":10,"unit_cost":120000},{"product_id":8,"quantity":14,"unit_cost":11500},{"product_id":9,"quantity":10,"unit_cost":19500},{"product_id":10,"quantity":12,"unit_cost":16000}]',
  1, @po2
);

-- 10. Sales Invoices & Payments Executed via Stored Procedures
SET @inv1 = NULL;
CALL sp_create_sales_invoice(
  1, '2026-11-10', '2026-12-10', 0.00, 0.0500, 'HQ network upgrade',
  '[{"product_id":1,"quantity":6,"unit_price":26500},{"product_id":2,"quantity":4,"unit_price":46000},{"product_id":10,"quantity":5,"unit_price":23500}]',
  2, 483525.00, 'bank_transfer', @inv1
);

SET @inv2 = NULL;
CALL sp_create_sales_invoice(
  2, '2026-11-15', '2026-12-15', 5000.00, 0.0500, 'POS workstation rollout',
  '[{"product_id":6,"quantity":4,"unit_price":185000},{"product_id":8,"quantity":10,"unit_price":17500}]',
  2, 400000.00, 'bank_transfer', @inv2
);

SET @inv3 = NULL;
CALL sp_create_sales_invoice(
  3, '2026-11-22', '2026-12-22', 0.00, 0.0500, 'Clinic backup storage (drops product 4 below reorder level)',
  '[{"product_id":4,"quantity":11,"unit_price":31500},{"product_id":5,"quantity":3,"unit_price":89000}]',
  2, 0.00, 'cash', @inv3
);

SET @inv4 = NULL;
CALL sp_create_sales_invoice(
  4, '2026-11-28', '2026-12-28', 0.00, 0.0500, 'Mill office ultrabooks & UPS',
  '[{"product_id":7,"quantity":6,"unit_price":155000},{"product_id":9,"quantity":5,"unit_price":27500}]',
  2, 500000.00, 'cheque', @inv4
);

-- 11. Operating Expense Executed via sp_record_expense
SET @exp1 = NULL;
CALL sp_record_expense('2026-11-25', 11, 1, 95000.00, 'Lahore Commercial Estates', 'Warehouse & Office Rent — Nov 2026', 4, @exp1);

SET @exp2 = NULL;
CALL sp_record_expense('2026-11-27', 12, 1, 24500.00, 'Swift Freight Couriers', 'Intercity hardware dispatch charges', 4, @exp2);

-- 12. Generate Monthly Payroll via sp_generate_monthly_payroll
CALL sp_generate_monthly_payroll('2026-11', 3);
