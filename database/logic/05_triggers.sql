-- ============================================================================
-- UnifiedBiz DBMS — Phase 3: Triggers (Integrity, Locking & Audit Trail)
-- ============================================================================

USE unifiedbiz;

DELIMITER //

-- 1. Prevent stock from ever dropping below zero
DROP TRIGGER IF EXISTS trg_stock_movements_prevent_negative //
CREATE TRIGGER trg_stock_movements_prevent_negative
BEFORE INSERT ON stock_movements
FOR EACH ROW
BEGIN
  DECLARE v_current_stock INT DEFAULT 0;

  IF NEW.quantity_change < 0 THEN
    SELECT COALESCE(SUM(quantity_change), 0)
    INTO v_current_stock
    FROM stock_movements
    WHERE product_id = NEW.product_id;

    IF (v_current_stock + NEW.quantity_change) < 0 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Operation rejected: inventory stock cannot go negative.';
    END IF;
  END IF;
END //

-- 2. Block updates or deletes on locked payroll rows
DROP TRIGGER IF EXISTS trg_payroll_block_locked_update //
CREATE TRIGGER trg_payroll_block_locked_update
BEFORE UPDATE ON payroll
FOR EACH ROW
BEGIN
  IF OLD.status = 'locked' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Locked payroll records cannot be modified.';
  END IF;
END //

DROP TRIGGER IF EXISTS trg_payroll_block_locked_delete //
CREATE TRIGGER trg_payroll_block_locked_delete
BEFORE DELETE ON payroll
FOR EACH ROW
BEGIN
  IF OLD.status = 'locked' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Locked payroll records cannot be deleted.';
  END IF;
END //

-- 3. Audit Triggers: Products
DROP TRIGGER IF EXISTS trg_audit_products_update //
CREATE TRIGGER trg_audit_products_update
AFTER UPDATE ON products
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'products',
    CAST(OLD.product_id AS CHAR),
    'UPDATE',
    JSON_OBJECT('sku', OLD.sku, 'product_name', OLD.product_name, 'cost_price', OLD.cost_price, 'sale_price', OLD.sale_price, 'reorder_level', OLD.reorder_level, 'is_active', OLD.is_active),
    JSON_OBJECT('sku', NEW.sku, 'product_name', NEW.product_name, 'cost_price', NEW.cost_price, 'sale_price', NEW.sale_price, 'reorder_level', NEW.reorder_level, 'is_active', NEW.is_active)
  );
END //

DROP TRIGGER IF EXISTS trg_audit_products_delete //
CREATE TRIGGER trg_audit_products_delete
AFTER DELETE ON products
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'products',
    CAST(OLD.product_id AS CHAR),
    'DELETE',
    JSON_OBJECT('sku', OLD.sku, 'product_name', OLD.product_name, 'cost_price', OLD.cost_price, 'sale_price', OLD.sale_price),
    NULL
  );
END //

-- 4. Audit Triggers: Employees
DROP TRIGGER IF EXISTS trg_audit_employees_update //
CREATE TRIGGER trg_audit_employees_update
AFTER UPDATE ON employees
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'employees',
    CAST(OLD.employee_id AS CHAR),
    'UPDATE',
    JSON_OBJECT('full_name', OLD.full_name, 'department_id', OLD.department_id, 'designation', OLD.designation, 'is_active', OLD.is_active),
    JSON_OBJECT('full_name', NEW.full_name, 'department_id', NEW.department_id, 'designation', NEW.designation, 'is_active', NEW.is_active)
  );
END //

DROP TRIGGER IF EXISTS trg_audit_employees_delete //
CREATE TRIGGER trg_audit_employees_delete
AFTER DELETE ON employees
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'employees',
    CAST(OLD.employee_id AS CHAR),
    'DELETE',
    JSON_OBJECT('employee_code', OLD.employee_code, 'full_name', OLD.full_name, 'designation', OLD.designation),
    NULL
  );
END //

-- 5. Audit Triggers: SalaryStructures
DROP TRIGGER IF EXISTS trg_audit_salary_structures_update //
CREATE TRIGGER trg_audit_salary_structures_update
AFTER UPDATE ON salary_structures
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'salary_structures',
    CAST(OLD.structure_id AS CHAR),
    'UPDATE',
    JSON_OBJECT('basic_salary', OLD.basic_salary, 'house_allowance', OLD.house_allowance, 'transport_allowance', OLD.transport_allowance, 'medical_allowance', OLD.medical_allowance, 'tax_rate', OLD.tax_rate),
    JSON_OBJECT('basic_salary', NEW.basic_salary, 'house_allowance', NEW.house_allowance, 'transport_allowance', NEW.transport_allowance, 'medical_allowance', NEW.medical_allowance, 'tax_rate', NEW.tax_rate)
  );
END //

DROP TRIGGER IF EXISTS trg_audit_salary_structures_delete //
CREATE TRIGGER trg_audit_salary_structures_delete
AFTER DELETE ON salary_structures
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'salary_structures',
    CAST(OLD.structure_id AS CHAR),
    'DELETE',
    JSON_OBJECT('employee_id', OLD.employee_id, 'basic_salary', OLD.basic_salary, 'tax_rate', OLD.tax_rate),
    NULL
  );
END //

-- 6. Audit Triggers: Accounts
DROP TRIGGER IF EXISTS trg_audit_accounts_update //
CREATE TRIGGER trg_audit_accounts_update
AFTER UPDATE ON accounts
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'accounts',
    CAST(OLD.account_id AS CHAR),
    'UPDATE',
    JSON_OBJECT('account_code', OLD.account_code, 'account_name', OLD.account_name, 'account_type', OLD.account_type, 'is_active', OLD.is_active),
    JSON_OBJECT('account_code', NEW.account_code, 'account_name', NEW.account_name, 'account_type', NEW.account_type, 'is_active', NEW.is_active)
  );
END //

DROP TRIGGER IF EXISTS trg_audit_accounts_delete //
CREATE TRIGGER trg_audit_accounts_delete
AFTER DELETE ON accounts
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'accounts',
    CAST(OLD.account_id AS CHAR),
    'DELETE',
    JSON_OBJECT('account_code', OLD.account_code, 'account_name', OLD.account_name),
    NULL
  );
END //

-- 7. Audit Triggers: Payroll
DROP TRIGGER IF EXISTS trg_audit_payroll_update //
CREATE TRIGGER trg_audit_payroll_update
AFTER UPDATE ON payroll
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'payroll',
    CAST(OLD.payroll_id AS CHAR),
    'UPDATE',
    JSON_OBJECT('pay_month', OLD.pay_month, 'gross_salary', OLD.gross_salary, 'net_salary', OLD.net_salary, 'status', OLD.status),
    JSON_OBJECT('pay_month', NEW.pay_month, 'gross_salary', NEW.gross_salary, 'net_salary', NEW.net_salary, 'status', NEW.status)
  );
END //

DROP TRIGGER IF EXISTS trg_audit_payroll_delete //
CREATE TRIGGER trg_audit_payroll_delete
AFTER DELETE ON payroll
FOR EACH ROW
BEGIN
  INSERT INTO audit_logs (user_id, table_name, record_id, action, old_value, new_value)
  VALUES (
    @app_user_id,
    'payroll',
    CAST(OLD.payroll_id AS CHAR),
    'DELETE',
    JSON_OBJECT('employee_id', OLD.employee_id, 'pay_month', OLD.pay_month, 'net_salary', OLD.net_salary, 'status', OLD.status),
    NULL
  );
END //

DELIMITER ;
