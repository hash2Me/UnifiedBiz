-- ============================================================================
-- UnifiedBiz DBMS — Phase 3: Stored Procedures & ACID Transactions
-- Every mutating procedure uses START TRANSACTION / COMMIT with an EXIT HANDLER
-- that rolls back cleanly on SQL exceptions and re-signals errors.
-- ============================================================================

USE unifiedbiz;

DELIMITER //

-- ----------------------------------------------------------------------------
-- 1. sp_post_journal_entry
-- Validates double-entry balance (SUM(debit) = SUM(credit) > 0) before posting
-- p_lines_json format: [{"account_code":"1000","debit":100,"credit":0}, ...]
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_post_journal_entry //
CREATE PROCEDURE sp_post_journal_entry(
  IN p_entry_date DATE,
  IN p_reference_type VARCHAR(40),
  IN p_reference_id INT,
  IN p_description VARCHAR(255),
  IN p_lines_json JSON,
  IN p_created_by INT,
  OUT p_journal_entry_id INT
)
BEGIN
  DECLARE v_len INT DEFAULT 0;
  DECLARE v_idx INT DEFAULT 0;
  DECLARE v_total_debit DECIMAL(14,2) DEFAULT 0.00;
  DECLARE v_total_credit DECIMAL(14,2) DEFAULT 0.00;
  DECLARE v_account_code VARCHAR(20);
  DECLARE v_account_id INT;
  DECLARE v_debit DECIMAL(14,2);
  DECLARE v_credit DECIMAL(14,2);
  DECLARE v_entry_number VARCHAR(30);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  SET v_len = COALESCE(JSON_LENGTH(p_lines_json), 0);
  IF v_len < 2 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Journal entry requires at least two lines.';
  END IF;

  START TRANSACTION;

  SET v_idx = 0;
  WHILE v_idx < v_len DO
    SET v_debit = ROUND(COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].debit'))) AS DECIMAL(14,2)), 0.00), 2);
    SET v_credit = ROUND(COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].credit'))) AS DECIMAL(14,2)), 0.00), 2);

    IF (v_debit > 0 AND v_credit > 0) OR (v_debit = 0 AND v_credit = 0) OR v_debit < 0 OR v_credit < 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Each journal line must have strictly one positive side (debit or credit).';
    END IF;

    SET v_total_debit = v_total_debit + v_debit;
    SET v_total_credit = v_total_credit + v_credit;
    SET v_idx = v_idx + 1;
  END WHILE;

  IF v_total_debit <= 0 OR ABS(v_total_debit - v_total_credit) > 0.001 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Unbalanced journal entry: total debits must equal total credits.';
  END IF;

  SET v_entry_number = CONCAT('JE-', DATE_FORMAT(p_entry_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(journal_entry_id), 0) + 1 FROM journal_entries), 4, '0'));

  INSERT INTO journal_entries (entry_number, entry_date, reference_type, reference_id, description, created_by)
  VALUES (v_entry_number, p_entry_date, p_reference_type, p_reference_id, p_description, p_created_by);

  SET p_journal_entry_id = LAST_INSERT_ID();

  SET v_idx = 0;
  WHILE v_idx < v_len DO
    SET v_account_code = JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].account_code')));
    SET v_debit = ROUND(COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].debit'))) AS DECIMAL(14,2)), 0.00), 2);
    SET v_credit = ROUND(COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].credit'))) AS DECIMAL(14,2)), 0.00), 2);

    SELECT account_id INTO v_account_id
    FROM accounts
    WHERE account_code = v_account_code AND is_active = 1
    LIMIT 1;

    IF v_account_id IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Referenced account code does not exist or is inactive.';
    END IF;

    INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit)
    VALUES (p_journal_entry_id, v_account_id, v_debit, v_credit);

    SET v_account_id = NULL;
    SET v_idx = v_idx + 1;
  END WHILE;

  COMMIT;
END //

-- ----------------------------------------------------------------------------
-- 2. sp_record_payment
-- Records customer payment against an invoice and posts Cash / AR journal entry
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_record_payment //
CREATE PROCEDURE sp_record_payment(
  IN p_invoice_id INT,
  IN p_payment_date DATE,
  IN p_amount DECIMAL(14,2),
  IN p_payment_method VARCHAR(20),
  IN p_reference_no VARCHAR(80),
  IN p_notes VARCHAR(255),
  IN p_created_by INT,
  OUT p_payment_id INT
)
BEGIN
  DECLARE v_customer_id INT;
  DECLARE v_total_amount DECIMAL(14,2);
  DECLARE v_paid_amount DECIMAL(14,2);
  DECLARE v_new_paid DECIMAL(14,2);
  DECLARE v_invoice_no VARCHAR(30);
  DECLARE v_pay_no VARCHAR(30);
  DECLARE v_cash_acc INT;
  DECLARE v_ar_acc INT;
  DECLARE v_je_id INT;
  DECLARE v_je_no VARCHAR(30);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF p_amount <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Payment amount must be greater than zero.';
  END IF;

  START TRANSACTION;

  SELECT customer_id, total_amount, paid_amount, invoice_number
  INTO v_customer_id, v_total_amount, v_paid_amount, v_invoice_no
  FROM sales_invoices
  WHERE invoice_id = p_invoice_id
  FOR UPDATE;

  IF v_customer_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Sales invoice not found.';
  END IF;

  SET v_new_paid = ROUND(v_paid_amount + p_amount, 2);
  IF v_new_paid > v_total_amount THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Payment exceeds remaining invoice balance.';
  END IF;

  SET v_pay_no = CONCAT('PAY-', DATE_FORMAT(p_payment_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(payment_id), 0) + 1 FROM payments), 4, '0'));

  INSERT INTO payments (payment_number, invoice_id, customer_id, payment_date, amount, payment_method, reference_no, notes, created_by)
  VALUES (v_pay_no, p_invoice_id, v_customer_id, p_payment_date, p_amount, p_payment_method, COALESCE(p_reference_no, ''), COALESCE(p_notes, ''), p_created_by);

  SET p_payment_id = LAST_INSERT_ID();

  UPDATE sales_invoices
  SET paid_amount = v_new_paid,
      status = CASE WHEN v_new_paid >= v_total_amount THEN 'paid' ELSE 'partial' END
  WHERE invoice_id = p_invoice_id;

  SELECT account_id INTO v_cash_acc FROM accounts WHERE account_code = '1000' LIMIT 1;
  SELECT account_id INTO v_ar_acc FROM accounts WHERE account_code = '1100' LIMIT 1;

  SET v_je_no = CONCAT('JE-', DATE_FORMAT(p_payment_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(journal_entry_id), 0) + 1 FROM journal_entries), 4, '0'));

  INSERT INTO journal_entries (entry_number, entry_date, reference_type, reference_id, description, created_by)
  VALUES (v_je_no, p_payment_date, 'payment', p_payment_id, CONCAT('Payment ', v_pay_no, ' for invoice ', v_invoice_no), p_created_by);
  SET v_je_id = LAST_INSERT_ID();

  INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit) VALUES
    (v_je_id, v_cash_acc, p_amount, 0.00),
    (v_je_id, v_ar_acc, 0.00, p_amount);

  COMMIT;
END //

-- ----------------------------------------------------------------------------
-- 3. sp_create_sales_invoice
-- Locks product rows (FOR UPDATE), checks stock, inserts invoice + lines +
-- stock movements, posts Revenue & COGS journal entry, and records optional payment
-- p_lines_json: [{"product_id":1,"quantity":2,"unit_price":500,"discount_percent":0}]
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_create_sales_invoice //
CREATE PROCEDURE sp_create_sales_invoice(
  IN p_customer_id INT,
  IN p_invoice_date DATE,
  IN p_due_date DATE,
  IN p_discount_amount DECIMAL(14,2),
  IN p_tax_rate DECIMAL(5,4),
  IN p_notes VARCHAR(255),
  IN p_lines_json JSON,
  IN p_created_by INT,
  IN p_initial_paid DECIMAL(14,2),
  IN p_payment_method VARCHAR(20),
  OUT p_invoice_id INT
)
BEGIN
  DECLARE v_len INT DEFAULT 0;
  DECLARE v_idx INT DEFAULT 0;
  DECLARE v_product_id INT;
  DECLARE v_qty INT;
  DECLARE v_unit_price DECIMAL(12,2);
  DECLARE v_disc_pct DECIMAL(5,2);
  DECLARE v_cost_price DECIMAL(12,2);
  DECLARE v_avail INT;
  DECLARE v_line_total DECIMAL(14,2);
  DECLARE v_subtotal DECIMAL(14,2) DEFAULT 0.00;
  DECLARE v_tax_amount DECIMAL(14,2) DEFAULT 0.00;
  DECLARE v_total_amount DECIMAL(14,2) DEFAULT 0.00;
  DECLARE v_total_cogs DECIMAL(14,2) DEFAULT 0.00;
  DECLARE v_inv_no VARCHAR(30);
  DECLARE v_je_id INT;
  DECLARE v_je_no VARCHAR(30);
  DECLARE v_ar_acc INT;
  DECLARE v_rev_acc INT;
  DECLARE v_tax_acc INT;
  DECLARE v_cogs_acc INT;
  DECLARE v_inv_acc INT;
  DECLARE v_cash_acc INT;
  DECLARE v_pay_no VARCHAR(30);
  DECLARE v_pay_id INT;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  SET v_len = COALESCE(JSON_LENGTH(p_lines_json), 0);
  IF v_len = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Sales invoice must contain at least one line item.';
  END IF;

  START TRANSACTION;

  SET v_inv_no = CONCAT('INV-', DATE_FORMAT(p_invoice_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(invoice_id), 0) + 1 FROM sales_invoices), 4, '0'));

  INSERT INTO sales_invoices (
    invoice_number, customer_id, invoice_date, due_date, subtotal,
    discount_amount, tax_amount, total_amount, paid_amount, status, notes, created_by
  )
  VALUES (
    v_inv_no, p_customer_id, p_invoice_date, p_due_date, 0.00,
    COALESCE(p_discount_amount, 0.00), 0.00, 0.00, 0.00, 'unpaid', COALESCE(p_notes, ''), p_created_by
  );
  SET p_invoice_id = LAST_INSERT_ID();

  SET v_idx = 0;
  WHILE v_idx < v_len DO
    SET v_product_id = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].product_id'))) AS UNSIGNED);
    SET v_qty = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].quantity'))) AS SIGNED);
    SET v_unit_price = ROUND(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].unit_price'))) AS DECIMAL(12,2)), 2);
    SET v_disc_pct = ROUND(COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].discount_percent'))) AS DECIMAL(5,2)), 0.00), 2);

    IF v_qty <= 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Line quantity must be greater than zero.';
    END IF;

    -- Pessimistic row lock on product and movement rows to prevent concurrent overselling
    SELECT cost_price INTO v_cost_price FROM products WHERE product_id = v_product_id FOR UPDATE;
    IF v_cost_price IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product not found.';
    END IF;

    SELECT COALESCE(SUM(quantity_change), 0) INTO v_avail
    FROM stock_movements
    WHERE product_id = v_product_id
    FOR UPDATE;

    IF v_avail < v_qty THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock available for requested product.';
    END IF;

    SET v_line_total = ROUND(v_qty * v_unit_price * (1 - (v_disc_pct / 100)), 2);
    SET v_subtotal = ROUND(v_subtotal + v_line_total, 2);
    SET v_total_cogs = ROUND(v_total_cogs + (v_qty * v_cost_price), 2);

    INSERT INTO sales_details (invoice_id, product_id, quantity, unit_price, discount_percent, line_total)
    VALUES (p_invoice_id, v_product_id, v_qty, v_unit_price, v_disc_pct, v_line_total);

    INSERT INTO stock_movements (product_id, movement_type, quantity_change, unit_cost, reference_type, reference_id, notes, created_by)
    VALUES (v_product_id, 'sale', -v_qty, v_cost_price, 'sales_invoice', p_invoice_id, CONCAT('Sale ', v_inv_no), p_created_by);

    SET v_cost_price = NULL;
    SET v_idx = v_idx + 1;
  END WHILE;

  SET v_tax_amount = ROUND(GREATEST(0, v_subtotal - COALESCE(p_discount_amount, 0.00)) * COALESCE(p_tax_rate, 0.00), 2);
  SET v_total_amount = ROUND(GREATEST(0, v_subtotal - COALESCE(p_discount_amount, 0.00)) + v_tax_amount, 2);

  UPDATE sales_invoices
  SET subtotal = v_subtotal,
      tax_amount = v_tax_amount,
      total_amount = v_total_amount
  WHERE invoice_id = p_invoice_id;

  -- Post Double-Entry Accounting for Sale (AR vs Revenue/Tax, and COGS vs Inventory)
  SELECT account_id INTO v_ar_acc FROM accounts WHERE account_code = '1100' LIMIT 1;
  SELECT account_id INTO v_rev_acc FROM accounts WHERE account_code = '4000' LIMIT 1;
  SELECT account_id INTO v_tax_acc FROM accounts WHERE account_code = '2200' LIMIT 1;
  SELECT account_id INTO v_cogs_acc FROM accounts WHERE account_code = '5000' LIMIT 1;
  SELECT account_id INTO v_inv_acc FROM accounts WHERE account_code = '1200' LIMIT 1;
  SELECT account_id INTO v_cash_acc FROM accounts WHERE account_code = '1000' LIMIT 1;

  SET v_je_no = CONCAT('JE-', DATE_FORMAT(p_invoice_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(journal_entry_id), 0) + 1 FROM journal_entries), 4, '0'));
  INSERT INTO journal_entries (entry_number, entry_date, reference_type, reference_id, description, created_by)
  VALUES (v_je_no, p_invoice_date, 'sales_invoice', p_invoice_id, CONCAT('Sales invoice ', v_inv_no), p_created_by);
  SET v_je_id = LAST_INSERT_ID();

  INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit) VALUES
    (v_je_id, v_ar_acc, v_total_amount, 0.00),
    (v_je_id, v_rev_acc, 0.00, ROUND(v_total_amount - v_tax_amount, 2));

  IF v_tax_amount > 0 THEN
    INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit)
    VALUES (v_je_id, v_tax_acc, 0.00, v_tax_amount);
  END IF;

  IF v_total_cogs > 0 THEN
    INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit) VALUES
      (v_je_id, v_cogs_acc, v_total_cogs, 0.00),
      (v_je_id, v_inv_acc, 0.00, v_total_cogs);
  END IF;

  -- Record initial payment inside the same atomic transaction if paid > 0
  IF COALESCE(p_initial_paid, 0.00) > 0 THEN
    IF p_initial_paid > v_total_amount THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Initial payment exceeds invoice total.';
    END IF;
    SET v_pay_no = CONCAT('PAY-', DATE_FORMAT(p_invoice_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(payment_id), 0) + 1 FROM payments), 4, '0'));
    INSERT INTO payments (payment_number, invoice_id, customer_id, payment_date, amount, payment_method, reference_no, notes, created_by)
    VALUES (v_pay_no, p_invoice_id, p_customer_id, p_invoice_date, p_initial_paid, COALESCE(p_payment_method, 'cash'), v_inv_no, 'Initial invoice payment', p_created_by);
    SET v_pay_id = LAST_INSERT_ID();

    UPDATE sales_invoices
    SET paid_amount = p_initial_paid,
        status = CASE WHEN p_initial_paid >= v_total_amount THEN 'paid' ELSE 'partial' END
    WHERE invoice_id = p_invoice_id;

    SET v_je_no = CONCAT('JE-', DATE_FORMAT(p_invoice_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(journal_entry_id), 0) + 1 FROM journal_entries), 4, '0'));
    INSERT INTO journal_entries (entry_number, entry_date, reference_type, reference_id, description, created_by)
    VALUES (v_je_no, p_invoice_date, 'payment', v_pay_id, CONCAT('Payment ', v_pay_no, ' for ', v_inv_no), p_created_by);
    SET v_je_id = LAST_INSERT_ID();

    INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit) VALUES
      (v_je_id, v_cash_acc, p_initial_paid, 0.00),
      (v_je_id, v_ar_acc, 0.00, p_initial_paid);
  END IF;

  COMMIT;
END //

-- ----------------------------------------------------------------------------
-- 4. sp_receive_purchase
-- Inserts purchase order, increases stock via stock_movements, updates product
-- weighted-average cost_price, and posts Inventory vs Cash / Accounts Payable
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_receive_purchase //
CREATE PROCEDURE sp_receive_purchase(
  IN p_supplier_id INT,
  IN p_purchase_date DATE,
  IN p_tax_amount DECIMAL(14,2),
  IN p_paid_amount DECIMAL(14,2),
  IN p_notes VARCHAR(255),
  IN p_lines_json JSON,
  IN p_created_by INT,
  OUT p_purchase_id INT
)
BEGIN
  DECLARE v_len INT DEFAULT 0;
  DECLARE v_idx INT DEFAULT 0;
  DECLARE v_product_id INT;
  DECLARE v_qty INT;
  DECLARE v_unit_cost DECIMAL(12,2);
  DECLARE v_line_total DECIMAL(14,2);
  DECLARE v_subtotal DECIMAL(14,2) DEFAULT 0.00;
  DECLARE v_total_amount DECIMAL(14,2) DEFAULT 0.00;
  DECLARE v_old_qty INT DEFAULT 0;
  DECLARE v_old_cost DECIMAL(12,2) DEFAULT 0.00;
  DECLARE v_po_no VARCHAR(30);
  DECLARE v_je_id INT;
  DECLARE v_je_no VARCHAR(30);
  DECLARE v_inv_acc INT;
  DECLARE v_ap_acc INT;
  DECLARE v_cash_acc INT;
  DECLARE v_ap_amount DECIMAL(14,2);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  SET v_len = COALESCE(JSON_LENGTH(p_lines_json), 0);
  IF v_len = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase order requires at least one item.';
  END IF;

  START TRANSACTION;

  SET v_po_no = CONCAT('PO-', DATE_FORMAT(p_purchase_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(purchase_id), 0) + 1 FROM purchase_orders), 4, '0'));

  INSERT INTO purchase_orders (
    po_number, supplier_id, purchase_date, status, subtotal, tax_amount, total_amount, paid_amount, notes, created_by
  )
  VALUES (
    v_po_no, p_supplier_id, p_purchase_date, 'received', 0.00, COALESCE(p_tax_amount, 0.00), 0.00, COALESCE(p_paid_amount, 0.00), COALESCE(p_notes, ''), p_created_by
  );
  SET p_purchase_id = LAST_INSERT_ID();

  SET v_idx = 0;
  WHILE v_idx < v_len DO
    SET v_product_id = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].product_id'))) AS UNSIGNED);
    SET v_qty = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].quantity'))) AS SIGNED);
    SET v_unit_cost = ROUND(CAST(JSON_UNQUOTE(JSON_EXTRACT(p_lines_json, CONCAT('$[', v_idx, '].unit_cost'))) AS DECIMAL(12,2)), 2);

    IF v_qty <= 0 OR v_unit_cost < 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Purchase quantity must be positive and cost non-negative.';
    END IF;

    SELECT cost_price INTO v_old_cost FROM products WHERE product_id = v_product_id FOR UPDATE;
    SELECT COALESCE(SUM(quantity_change), 0) INTO v_old_qty FROM stock_movements WHERE product_id = v_product_id FOR UPDATE;

    SET v_line_total = ROUND(v_qty * v_unit_cost, 2);
    SET v_subtotal = ROUND(v_subtotal + v_line_total, 2);

    INSERT INTO purchase_details (purchase_id, product_id, quantity, unit_cost, line_total)
    VALUES (p_purchase_id, v_product_id, v_qty, v_unit_cost, v_line_total);

    INSERT INTO stock_movements (product_id, movement_type, quantity_change, unit_cost, reference_type, reference_id, notes, created_by)
    VALUES (v_product_id, 'purchase', v_qty, v_unit_cost, 'purchase_order', p_purchase_id, CONCAT('Purchase ', v_po_no), p_created_by);

    -- Update weighted-average product cost price
    IF (v_old_qty + v_qty) > 0 THEN
      UPDATE products
      SET cost_price = ROUND(((GREATEST(0, v_old_qty) * v_old_cost) + (v_qty * v_unit_cost)) / (GREATEST(0, v_old_qty) + v_qty), 2)
      WHERE product_id = v_product_id;
    END IF;

    SET v_idx = v_idx + 1;
  END WHILE;

  SET v_total_amount = ROUND(v_subtotal + COALESCE(p_tax_amount, 0.00), 2);
  IF COALESCE(p_paid_amount, 0.00) > v_total_amount THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Paid amount cannot exceed purchase total.';
  END IF;

  UPDATE purchase_orders
  SET subtotal = v_subtotal,
      total_amount = v_total_amount,
      status = CASE
        WHEN COALESCE(p_paid_amount, 0.00) >= v_total_amount THEN 'paid'
        WHEN COALESCE(p_paid_amount, 0.00) > 0 THEN 'partial'
        ELSE 'received'
      END
  WHERE purchase_id = p_purchase_id;

  SELECT account_id INTO v_inv_acc FROM accounts WHERE account_code = '1200' LIMIT 1;
  SELECT account_id INTO v_ap_acc FROM accounts WHERE account_code = '2000' LIMIT 1;
  SELECT account_id INTO v_cash_acc FROM accounts WHERE account_code = '1000' LIMIT 1;

  SET v_je_no = CONCAT('JE-', DATE_FORMAT(p_purchase_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(journal_entry_id), 0) + 1 FROM journal_entries), 4, '0'));
  INSERT INTO journal_entries (entry_number, entry_date, reference_type, reference_id, description, created_by)
  VALUES (v_je_no, p_purchase_date, 'purchase_order', p_purchase_id, CONCAT('Purchase ', v_po_no), p_created_by);
  SET v_je_id = LAST_INSERT_ID();

  INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit)
  VALUES (v_je_id, v_inv_acc, v_total_amount, 0.00);

  IF COALESCE(p_paid_amount, 0.00) > 0 THEN
    INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit)
    VALUES (v_je_id, v_cash_acc, 0.00, p_paid_amount);
  END IF;

  SET v_ap_amount = ROUND(v_total_amount - COALESCE(p_paid_amount, 0.00), 2);
  IF v_ap_amount > 0 THEN
    INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit)
    VALUES (v_je_id, v_ap_acc, 0.00, v_ap_amount);
  END IF;

  COMMIT;
END //

-- ----------------------------------------------------------------------------
-- 5. sp_record_expense
-- Records operating expense and posts balanced journal entry
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_record_expense //
CREATE PROCEDURE sp_record_expense(
  IN p_expense_date DATE,
  IN p_expense_account_id INT,
  IN p_payment_account_id INT,
  IN p_amount DECIMAL(14,2),
  IN p_vendor_name VARCHAR(120),
  IN p_description VARCHAR(255),
  IN p_created_by INT,
  OUT p_expense_id INT
)
BEGIN
  DECLARE v_exp_no VARCHAR(30);
  DECLARE v_je_no VARCHAR(30);
  DECLARE v_je_id INT;

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  IF p_amount <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Expense amount must be greater than zero.';
  END IF;

  START TRANSACTION;

  SET v_exp_no = CONCAT('EXP-', DATE_FORMAT(p_expense_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(expense_id), 0) + 1 FROM expenses), 4, '0'));

  INSERT INTO expenses (expense_number, expense_date, expense_account_id, payment_account_id, amount, vendor_name, description, created_by)
  VALUES (v_exp_no, p_expense_date, p_expense_account_id, p_payment_account_id, p_amount, COALESCE(p_vendor_name, ''), p_description, p_created_by);
  SET p_expense_id = LAST_INSERT_ID();

  SET v_je_no = CONCAT('JE-', DATE_FORMAT(p_expense_date, '%Y%m'), '-', LPAD((SELECT COALESCE(MAX(journal_entry_id), 0) + 1 FROM journal_entries), 4, '0'));
  INSERT INTO journal_entries (entry_number, entry_date, reference_type, reference_id, description, created_by)
  VALUES (v_je_no, p_expense_date, 'expense', p_expense_id, CONCAT('Expense ', v_exp_no, ': ', p_description), p_created_by);
  SET v_je_id = LAST_INSERT_ID();

  INSERT INTO journal_entry_details (journal_entry_id, account_id, debit, credit) VALUES
    (v_je_id, p_expense_account_id, p_amount, 0.00),
    (v_je_id, p_payment_account_id, 0.00, p_amount);

  COMMIT;
END //

-- ----------------------------------------------------------------------------
-- 6. sp_generate_monthly_payroll(p_pay_month)
-- Computes basic + allowances + bonuses - deductions - absence_deduction -
-- loan_installment - tax for every active employee; skips locked rows.
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_generate_monthly_payroll //
CREATE PROCEDURE sp_generate_monthly_payroll(
  IN p_pay_month CHAR(7),
  IN p_generated_by INT
)
BEGIN
  DECLARE v_done INT DEFAULT 0;
  DECLARE v_emp_id INT;
  DECLARE v_basic DECIMAL(12,2);
  DECLARE v_allowances DECIMAL(12,2);
  DECLARE v_tax_rate DECIMAL(5,4);
  DECLARE v_bonuses DECIMAL(12,2);
  DECLARE v_deductions DECIMAL(12,2);
  DECLARE v_absent_days INT;
  DECLARE v_absence_ded DECIMAL(12,2);
  DECLARE v_loan_ded DECIMAL(12,2);
  DECLARE v_gross DECIMAL(12,2);
  DECLARE v_tax_ded DECIMAL(12,2);
  DECLARE v_net DECIMAL(12,2);
  DECLARE v_existing_status VARCHAR(20);

  DECLARE cur_emp CURSOR FOR
    SELECT e.employee_id, ss.basic_salary,
           (ss.house_allowance + ss.transport_allowance + ss.medical_allowance) AS allowances,
           ss.tax_rate
    FROM employees e
    JOIN salary_structures ss ON ss.employee_id = e.employee_id
    WHERE e.is_active = 1;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = 1;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  OPEN cur_emp;
  emp_loop: LOOP
    FETCH cur_emp INTO v_emp_id, v_basic, v_allowances, v_tax_rate;
    IF v_done = 1 THEN
      LEAVE emp_loop;
    END IF;

    SET v_existing_status = NULL;
    SELECT status INTO v_existing_status
    FROM payroll
    WHERE employee_id = v_emp_id AND pay_month = p_pay_month
    LIMIT 1;

    -- Skip locked or already approved payroll rows
    IF v_existing_status IN ('approved', 'locked') THEN
      ITERATE emp_loop;
    END IF;

    SELECT COALESCE(SUM(amount), 0.00) INTO v_bonuses
    FROM bonuses WHERE employee_id = v_emp_id AND pay_month = p_pay_month;

    SELECT COALESCE(SUM(amount), 0.00) INTO v_deductions
    FROM deductions WHERE employee_id = v_emp_id AND pay_month = p_pay_month;

    SELECT COUNT(*) INTO v_absent_days
    FROM attendance
    WHERE employee_id = v_emp_id
      AND DATE_FORMAT(attendance_date, '%Y-%m') = p_pay_month
      AND status = 'absent';

    SET v_absence_ded = ROUND(((v_basic + v_allowances) / 30.0) * v_absent_days, 2);

    SELECT COALESCE(SUM(LEAST(remaining_balance, monthly_installment)), 0.00) INTO v_loan_ded
    FROM employee_loans
    WHERE employee_id = v_emp_id AND status = 'active' AND remaining_balance > 0;

    SET v_gross = ROUND(v_basic + v_allowances + v_bonuses, 2);
    SET v_tax_ded = ROUND(v_gross * v_tax_rate, 2);
    SET v_net = GREATEST(0.00, ROUND(v_gross - v_deductions - v_absence_ded - v_loan_ded - v_tax_ded, 2));

    IF v_existing_status = 'draft' THEN
      UPDATE payroll
      SET basic_salary = v_basic,
          allowances = v_allowances,
          bonuses_total = v_bonuses,
          gross_salary = v_gross,
          deductions_total = v_deductions,
          absence_deduction = v_absence_ded,
          loan_deduction = v_loan_ded,
          tax_deduction = v_tax_ded,
          net_salary = v_net,
          generated_by = p_generated_by
      WHERE employee_id = v_emp_id AND pay_month = p_pay_month;
    ELSE
      INSERT INTO payroll (
        employee_id, pay_month, basic_salary, allowances, bonuses_total, gross_salary,
        deductions_total, absence_deduction, loan_deduction, tax_deduction, net_salary,
        status, generated_by
      )
      VALUES (
        v_emp_id, p_pay_month, v_basic, v_allowances, v_bonuses, v_gross,
        v_deductions, v_absence_ded, v_loan_ded, v_tax_ded, v_net,
        'draft', p_generated_by
      );
    END IF;
  END LOOP;
  CLOSE cur_emp;

  COMMIT;
END //

-- ----------------------------------------------------------------------------
-- 7. sp_trial_balance(from_date, to_date)
-- Returns date-filtered Trial Balance across all accounts
-- ----------------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_trial_balance //
CREATE PROCEDURE sp_trial_balance(
  IN p_from_date DATE,
  IN p_to_date DATE
)
BEGIN
  SELECT
    a.account_id,
    a.account_code,
    a.account_name,
    a.account_type,
    COALESCE(SUM(CASE WHEN je.entry_date BETWEEN p_from_date AND p_to_date THEN jed.debit ELSE 0.00 END), 0.00) AS total_debit,
    COALESCE(SUM(CASE WHEN je.entry_date BETWEEN p_from_date AND p_to_date THEN jed.credit ELSE 0.00 END), 0.00) AS total_credit,
    CASE
      WHEN a.account_type IN ('asset', 'expense')
        THEN COALESCE(SUM(CASE WHEN je.entry_date BETWEEN p_from_date AND p_to_date THEN jed.debit - jed.credit ELSE 0.00 END), 0.00)
      ELSE COALESCE(SUM(CASE WHEN je.entry_date BETWEEN p_from_date AND p_to_date THEN jed.credit - jed.debit ELSE 0.00 END), 0.00)
    END AS net_balance
  FROM accounts a
  LEFT JOIN journal_entry_details jed ON jed.account_id = a.account_id
  LEFT JOIN journal_entries je ON je.journal_entry_id = jed.journal_entry_id
  GROUP BY a.account_id, a.account_code, a.account_name, a.account_type
  ORDER BY a.account_code;
END //

DELIMITER ;
