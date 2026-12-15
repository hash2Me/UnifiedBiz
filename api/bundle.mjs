// api/index.ts
import path from "node:path";
import { fileURLToPath } from "node:url";

// backend/src/app.ts
import cors from "cors";
import express from "express";

// backend/src/config/db.ts
import mysql from "mysql2/promise";

// backend/src/config/env.ts
import crypto from "node:crypto";
import dotenv from "dotenv";
dotenv.config();
var fallbackJwtSecret = process.env.VERCEL ? crypto.createHash("sha256").update(process.env.VERCEL_PROJECT_ID || "unifiedbiz-vercel-demo-secret").digest("hex") : crypto.randomBytes(32).toString("hex");
var env = {
  port: Number(process.env.PORT) || 3e3,
  nodeEnv: process.env.NODE_ENV || "development",
  dbHost: process.env.DB_HOST || "127.0.0.1",
  dbPort: Number(process.env.DB_PORT) || 3306,
  dbUser: process.env.DB_USER || "unifiedbiz_app",
  dbPassword: process.env.DB_PASSWORD || "",
  dbName: process.env.DB_NAME || "unifiedbiz",
  dbMode: process.env.DB_MODE || "auto",
  jwtSecret: process.env.JWT_SECRET || fallbackJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h"
};

// backend/src/config/db.ts
var pool = mysql.createPool({
  host: env.dbHost,
  port: env.dbPort,
  user: env.dbUser,
  password: env.dbPassword,
  database: env.dbName,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 2500,
  decimalNumbers: true,
  timezone: "Z"
});
var cachedEngine = null;
async function checkMySqlConnection() {
  if (process.env.VERCEL && !process.env.DB_HOST && env.dbMode === "auto") {
    cachedEngine = "preview-mirror";
    return {
      engine: "preview-mirror",
      connected: true,
      database: env.dbName,
      message: "Running in-memory relational DBMS mirror on Vercel (DB_MODE=auto)"
    };
  }
  try {
    const conn = await pool.getConnection();
    try {
      await conn.query("SELECT 1 AS ok");
      cachedEngine = "mysql";
      return {
        engine: "mysql",
        connected: true,
        database: env.dbName,
        message: `Connected to MySQL 8.0 (${env.dbHost}:${env.dbPort}/${env.dbName})`
      };
    } finally {
      conn.release();
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Connection failed";
    if (env.dbMode === "mysql") {
      return {
        engine: "mysql",
        connected: false,
        database: env.dbName,
        message: errMsg
      };
    }
    cachedEngine = "preview-mirror";
    return {
      engine: "preview-mirror",
      connected: true,
      database: env.dbName,
      message: `MySQL server unreachable (${errMsg}); running in-memory relational DBMS mirror (DB_MODE=auto)`
    };
  }
}
function isUsingMySql() {
  return cachedEngine === "mysql";
}

// backend/src/middleware/errorHandler.ts
var AppError = class extends Error {
  statusCode;
  code;
  constructor(message, statusCode = 400, code = "BAD_REQUEST") {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
};
function mapDatabaseError(err) {
  if (err instanceof AppError) return err;
  const dbErr = err;
  const msg = dbErr?.message || "An unexpected error occurred";
  if (dbErr?.sqlState === "45000" || dbErr?.errno === 1644) {
    return new AppError(msg, 400, "BUSINESS_RULE_VIOLATION");
  }
  if (dbErr?.code === "ER_DUP_ENTRY" || dbErr?.errno === 1062) {
    return new AppError("A record with that unique value already exists.", 409, "DUPLICATE_ENTRY");
  }
  if (dbErr?.code === "ER_ROW_IS_REFERENCED_2" || dbErr?.errno === 1451) {
    return new AppError(
      "This record cannot be deleted because financial or operational records depend on it.",
      409,
      "FOREIGN_KEY_RESTRICT"
    );
  }
  if (dbErr?.code === "ER_NO_REFERENCED_ROW_2" || dbErr?.errno === 1452) {
    return new AppError("Referenced parent record does not exist.", 400, "INVALID_REFERENCE");
  }
  if (dbErr?.code === "ER_CHECK_CONSTRAINT_VIOLATED" || dbErr?.errno === 3819) {
    return new AppError("Input violates database validation constraints.", 400, "CONSTRAINT_VIOLATION");
  }
  return new AppError(msg, 500, "INTERNAL_ERROR");
}
function notFoundHandler(_req, res) {
  res.status(404).json({ error: "API endpoint not found", code: "NOT_FOUND" });
}
function errorHandler(err, _req, res, _next) {
  const mapped = err instanceof AppError ? err : mapDatabaseError(err);
  if (mapped.statusCode >= 500) {
    console.error("[UnifiedBiz API Error]", err);
  }
  res.status(mapped.statusCode).json({
    error: mapped.statusCode >= 500 ? "Internal server error" : mapped.message,
    code: mapped.code
  });
}

// backend/src/routes/accounting.routes.ts
import { Router } from "express";

// backend/src/middleware/auth.ts
import jwt from "jsonwebtoken";
function signAuthToken(user) {
  return jwt.sign(user, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}
function requireAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    next(new AppError("Authentication required. Please sign in.", 401, "UNAUTHORIZED"));
    return;
  }
  const token = header.slice("Bearer ".length).trim();
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    req.user = decoded;
    next();
  } catch {
    next(new AppError("Session expired or invalid token. Please sign in again.", 401, "UNAUTHORIZED"));
  }
}
function requirePermission(permissionCode) {
  return (req, _res, next) => {
    if (!req.user) {
      next(new AppError("Authentication required.", 401, "UNAUTHORIZED"));
      return;
    }
    if (!req.user.permissions.includes(permissionCode)) {
      next(
        new AppError(
          `Permission denied: requires '${permissionCode}'.`,
          403,
          "FORBIDDEN"
        )
      );
      return;
    }
    next();
  };
}

// backend/src/services/dataService.ts
import bcrypt from "bcryptjs";

// backend/src/services/mirrorDb.ts
var r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
var today = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
var MirrorDatabase = class {
  roles = [];
  permissions = [];
  rolePermissions = [];
  users = [];
  categories = [];
  products = [];
  stockMovements = [];
  suppliers = [];
  purchaseOrders = [];
  purchaseDetails = [];
  customers = [];
  salesInvoices = [];
  salesDetails = [];
  payments = [];
  departments = [];
  employees = [];
  attendance = [];
  employeeLoans = [];
  salaryStructures = [];
  bonuses = [];
  deductions = [];
  payroll = [];
  accounts = [];
  expenses = [];
  journalEntries = [];
  journalDetails = [];
  auditLogs = [];
  seq = 1e3;
  nextSeq() {
    this.seq += 1;
    return this.seq;
  }
  constructor() {
    this.seed();
  }
  addAudit(userId, tableName, recordId, action, oldValue, newValue) {
    this.auditLogs.unshift({
      audit_id: this.nextSeq(),
      user_id: userId,
      table_name: tableName,
      record_id: String(recordId),
      action,
      old_value: oldValue,
      new_value: newValue,
      changed_at: (/* @__PURE__ */ new Date()).toISOString()
    });
  }
  getCurrentStock(productId) {
    return this.stockMovements.filter((m) => m.product_id === productId).reduce((acc, m) => acc + m.quantity_change, 0);
  }
  insertStockMovement(input) {
    if (input.quantity_change === 0) {
      throw new AppError("Stock movement quantity change cannot be zero.", 400, "CONSTRAINT_VIOLATION");
    }
    const curr = this.getCurrentStock(input.product_id);
    if (input.quantity_change < 0 && curr + input.quantity_change < 0) {
      throw new AppError("Operation rejected: inventory stock cannot go negative.", 400, "BUSINESS_RULE_VIOLATION");
    }
    const row = {
      ...input,
      movement_id: this.nextSeq(),
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    this.stockMovements.push(row);
    return row;
  }
  spPostJournalEntry(params) {
    if (!params.lines || params.lines.length < 2) {
      throw new AppError("Journal entry requires at least two lines.", 400, "BUSINESS_RULE_VIOLATION");
    }
    let totalDebit = 0;
    let totalCredit = 0;
    const resolved = [];
    for (const line of params.lines) {
      const debit = r2(Number(line.debit) || 0);
      const credit = r2(Number(line.credit) || 0);
      if (debit > 0 && credit > 0 || debit === 0 && credit === 0 || debit < 0 || credit < 0) {
        throw new AppError(
          "Each journal line must have strictly one positive side (debit or credit).",
          400,
          "BUSINESS_RULE_VIOLATION"
        );
      }
      const acc = this.accounts.find((a) => a.account_code === line.account_code && a.is_active === 1);
      if (!acc) {
        throw new AppError(`Account code ${line.account_code} not found or inactive.`, 400, "INVALID_REFERENCE");
      }
      totalDebit = r2(totalDebit + debit);
      totalCredit = r2(totalCredit + credit);
      resolved.push({ account_id: acc.account_id, debit, credit });
    }
    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 1e-3) {
      throw new AppError(
        `Unbalanced journal entry: total debits (${totalDebit.toFixed(2)}) must equal total credits (${totalCredit.toFixed(2)}).`,
        400,
        "BUSINESS_RULE_VIOLATION"
      );
    }
    const jeId = this.nextSeq();
    const ym = params.entry_date.slice(0, 7).replace("-", "");
    const entryNumber = `JE-${ym}-${String(this.journalEntries.length + 1).padStart(4, "0")}`;
    this.journalEntries.push({
      journal_entry_id: jeId,
      entry_number: entryNumber,
      entry_date: params.entry_date,
      reference_type: params.reference_type,
      reference_id: params.reference_id,
      description: params.description,
      created_by: params.created_by,
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    });
    for (const item of resolved) {
      this.journalDetails.push({
        journal_detail_id: this.nextSeq(),
        journal_entry_id: jeId,
        account_id: item.account_id,
        debit: item.debit,
        credit: item.credit
      });
    }
    return jeId;
  }
  spReceivePurchase(params) {
    if (!params.lines || params.lines.length === 0) {
      throw new AppError("Purchase order requires at least one item.", 400, "BUSINESS_RULE_VIOLATION");
    }
    const supplier = this.suppliers.find((s) => s.supplier_id === params.supplier_id);
    if (!supplier) {
      throw new AppError("Supplier not found.", 400, "INVALID_REFERENCE");
    }
    let subtotal = 0;
    const prepared = [];
    for (const line of params.lines) {
      const prod = this.products.find((p) => p.product_id === Number(line.product_id));
      if (!prod) throw new AppError("Product not found.", 400, "INVALID_REFERENCE");
      const qty = Math.floor(Number(line.quantity));
      const unitCost = r2(Number(line.unit_cost));
      if (qty <= 0 || unitCost < 0) {
        throw new AppError("Purchase quantity must be positive and unit cost non-negative.", 400, "BUSINESS_RULE_VIOLATION");
      }
      const lineTotal = r2(qty * unitCost);
      subtotal = r2(subtotal + lineTotal);
      prepared.push({ product: prod, qty, unitCost, lineTotal });
    }
    const taxAmount = r2(Math.max(0, Number(params.tax_amount) || 0));
    const totalAmount = r2(subtotal + taxAmount);
    const paidAmount = r2(Math.max(0, Number(params.paid_amount) || 0));
    if (paidAmount > totalAmount) {
      throw new AppError("Paid amount cannot exceed purchase total.", 400, "BUSINESS_RULE_VIOLATION");
    }
    const purchaseId = this.nextSeq();
    const ym = params.purchase_date.slice(0, 7).replace("-", "");
    const poNumber = `PO-${ym}-${String(this.purchaseOrders.length + 1).padStart(4, "0")}`;
    const status = paidAmount >= totalAmount ? "paid" : paidAmount > 0 ? "partial" : "received";
    this.purchaseOrders.push({
      purchase_id: purchaseId,
      po_number: poNumber,
      supplier_id: supplier.supplier_id,
      purchase_date: params.purchase_date,
      status,
      subtotal,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      paid_amount: paidAmount,
      notes: params.notes || "",
      created_by: params.created_by,
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    });
    for (const item of prepared) {
      const oldQty = Math.max(0, this.getCurrentStock(item.product.product_id));
      const oldCost = item.product.cost_price;
      this.purchaseDetails.push({
        purchase_detail_id: this.nextSeq(),
        purchase_id: purchaseId,
        product_id: item.product.product_id,
        quantity: item.qty,
        unit_cost: item.unitCost,
        line_total: item.lineTotal
      });
      this.insertStockMovement({
        product_id: item.product.product_id,
        movement_type: "purchase",
        quantity_change: item.qty,
        unit_cost: item.unitCost,
        reference_type: "purchase_order",
        reference_id: purchaseId,
        notes: `Purchase ${poNumber}`,
        created_by: params.created_by
      });
      const newCost = r2((oldQty * oldCost + item.qty * item.unitCost) / (oldQty + item.qty));
      item.product.cost_price = newCost;
    }
    const jeLines = [
      { account_code: "1200", debit: totalAmount, credit: 0 }
    ];
    if (paidAmount > 0) {
      jeLines.push({ account_code: "1000", debit: 0, credit: paidAmount });
    }
    const apAmount = r2(totalAmount - paidAmount);
    if (apAmount > 0) {
      jeLines.push({ account_code: "2000", debit: 0, credit: apAmount });
    }
    this.spPostJournalEntry({
      entry_date: params.purchase_date,
      reference_type: "purchase_order",
      reference_id: purchaseId,
      description: `Purchase ${poNumber} \u2014 ${supplier.supplier_name}`,
      lines: jeLines,
      created_by: params.created_by
    });
    return purchaseId;
  }
  spCreateSalesInvoice(params) {
    if (!params.lines || params.lines.length === 0) {
      throw new AppError("Sales invoice must contain at least one line item.", 400, "BUSINESS_RULE_VIOLATION");
    }
    const customer = this.customers.find((c) => c.customer_id === Number(params.customer_id));
    if (!customer) {
      throw new AppError("Customer not found.", 400, "INVALID_REFERENCE");
    }
    let subtotal = 0;
    let totalCogs = 0;
    const prepared = [];
    const requestedByProduct = /* @__PURE__ */ new Map();
    for (const line of params.lines) {
      const pid = Number(line.product_id);
      const qty = Math.floor(Number(line.quantity));
      if (qty <= 0) {
        throw new AppError("Line quantity must be greater than zero.", 400, "BUSINESS_RULE_VIOLATION");
      }
      requestedByProduct.set(pid, (requestedByProduct.get(pid) || 0) + qty);
    }
    for (const [pid, reqQty] of requestedByProduct.entries()) {
      const prod = this.products.find((p) => p.product_id === pid);
      if (!prod) throw new AppError("Product not found.", 400, "INVALID_REFERENCE");
      const avail = this.getCurrentStock(pid);
      if (avail < reqQty) {
        throw new AppError(
          `Insufficient stock for ${prod.product_name} (requested ${reqQty}, available ${avail}).`,
          400,
          "BUSINESS_RULE_VIOLATION"
        );
      }
    }
    for (const line of params.lines) {
      const prod = this.products.find((p) => p.product_id === Number(line.product_id));
      const qty = Math.floor(Number(line.quantity));
      const unitPrice = r2(Number(line.unit_price));
      const discPct = r2(Math.min(100, Math.max(0, Number(line.discount_percent) || 0)));
      const lineTotal = r2(qty * unitPrice * (1 - discPct / 100));
      subtotal = r2(subtotal + lineTotal);
      totalCogs = r2(totalCogs + qty * prod.cost_price);
      prepared.push({ product: prod, qty, unitPrice, discPct, lineTotal });
    }
    const discountAmount = r2(Math.max(0, Number(params.discount_amount) || 0));
    const taxableBase = Math.max(0, r2(subtotal - discountAmount));
    const taxAmount = r2(taxableBase * (Number(params.tax_rate) || 0));
    const totalAmount = r2(taxableBase + taxAmount);
    const initialPaid = r2(Math.max(0, Number(params.initial_paid) || 0));
    if (initialPaid > totalAmount) {
      throw new AppError("Initial payment exceeds invoice total.", 400, "BUSINESS_RULE_VIOLATION");
    }
    const invoiceId = this.nextSeq();
    const ym = params.invoice_date.slice(0, 7).replace("-", "");
    const invNumber = `INV-${ym}-${String(this.salesInvoices.length + 1).padStart(4, "0")}`;
    this.salesInvoices.push({
      invoice_id: invoiceId,
      invoice_number: invNumber,
      customer_id: customer.customer_id,
      invoice_date: params.invoice_date,
      due_date: params.due_date || params.invoice_date,
      subtotal,
      discount_amount: discountAmount,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      paid_amount: 0,
      status: "unpaid",
      notes: params.notes || "",
      created_by: params.created_by,
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    });
    for (const item of prepared) {
      this.salesDetails.push({
        sales_detail_id: this.nextSeq(),
        invoice_id: invoiceId,
        product_id: item.product.product_id,
        quantity: item.qty,
        unit_price: item.unitPrice,
        discount_percent: item.discPct,
        line_total: item.lineTotal
      });
      this.insertStockMovement({
        product_id: item.product.product_id,
        movement_type: "sale",
        quantity_change: -item.qty,
        unit_cost: item.product.cost_price,
        reference_type: "sales_invoice",
        reference_id: invoiceId,
        notes: `Sale ${invNumber}`,
        created_by: params.created_by
      });
    }
    const jeLines = [
      { account_code: "1100", debit: totalAmount, credit: 0 },
      { account_code: "4000", debit: 0, credit: r2(totalAmount - taxAmount) }
    ];
    if (taxAmount > 0) {
      jeLines.push({ account_code: "2200", debit: 0, credit: taxAmount });
    }
    if (totalCogs > 0) {
      jeLines.push({ account_code: "5000", debit: totalCogs, credit: 0 });
      jeLines.push({ account_code: "1200", debit: 0, credit: totalCogs });
    }
    this.spPostJournalEntry({
      entry_date: params.invoice_date,
      reference_type: "sales_invoice",
      reference_id: invoiceId,
      description: `Sales invoice ${invNumber} \u2014 ${customer.customer_name}`,
      lines: jeLines,
      created_by: params.created_by
    });
    if (initialPaid > 0) {
      this.spRecordPayment({
        invoice_id: invoiceId,
        payment_date: params.invoice_date,
        amount: initialPaid,
        payment_method: params.payment_method || "cash",
        reference_no: invNumber,
        notes: "Initial invoice payment",
        created_by: params.created_by
      });
    }
    return invoiceId;
  }
  spRecordPayment(params) {
    const amount = r2(Number(params.amount));
    if (amount <= 0) {
      throw new AppError("Payment amount must be greater than zero.", 400, "BUSINESS_RULE_VIOLATION");
    }
    const invoice = this.salesInvoices.find((i) => i.invoice_id === Number(params.invoice_id));
    if (!invoice) {
      throw new AppError("Sales invoice not found.", 404, "NOT_FOUND");
    }
    const newPaid = r2(invoice.paid_amount + amount);
    if (newPaid > invoice.total_amount) {
      throw new AppError("Payment exceeds remaining invoice balance.", 400, "BUSINESS_RULE_VIOLATION");
    }
    const paymentId = this.nextSeq();
    const ym = params.payment_date.slice(0, 7).replace("-", "");
    const payNumber = `PAY-${ym}-${String(this.payments.length + 1).padStart(4, "0")}`;
    this.payments.push({
      payment_id: paymentId,
      payment_number: payNumber,
      invoice_id: invoice.invoice_id,
      customer_id: invoice.customer_id,
      payment_date: params.payment_date,
      amount,
      payment_method: params.payment_method || "bank_transfer",
      reference_no: params.reference_no || "",
      notes: params.notes || "",
      created_by: params.created_by,
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    });
    invoice.paid_amount = newPaid;
    invoice.status = newPaid >= invoice.total_amount ? "paid" : "partial";
    this.spPostJournalEntry({
      entry_date: params.payment_date,
      reference_type: "payment",
      reference_id: paymentId,
      description: `Payment ${payNumber} for ${invoice.invoice_number}`,
      lines: [
        { account_code: "1000", debit: amount, credit: 0 },
        { account_code: "1100", debit: 0, credit: amount }
      ],
      created_by: params.created_by
    });
    return paymentId;
  }
  spRecordExpense(params) {
    const amount = r2(Number(params.amount));
    if (amount <= 0) {
      throw new AppError("Expense amount must be greater than zero.", 400, "BUSINESS_RULE_VIOLATION");
    }
    const expAcc = this.accounts.find((a) => a.account_id === Number(params.expense_account_id));
    const payAcc = this.accounts.find((a) => a.account_id === Number(params.payment_account_id));
    if (!expAcc || !payAcc) {
      throw new AppError("Expense or payment account not found.", 400, "INVALID_REFERENCE");
    }
    const expenseId = this.nextSeq();
    const ym = params.expense_date.slice(0, 7).replace("-", "");
    const expNo = `EXP-${ym}-${String(this.expenses.length + 1).padStart(4, "0")}`;
    this.expenses.push({
      expense_id: expenseId,
      expense_number: expNo,
      expense_date: params.expense_date,
      expense_account_id: expAcc.account_id,
      payment_account_id: payAcc.account_id,
      amount,
      vendor_name: params.vendor_name || "",
      description: params.description,
      created_by: params.created_by
    });
    this.spPostJournalEntry({
      entry_date: params.expense_date,
      reference_type: "expense",
      reference_id: expenseId,
      description: `Expense ${expNo}: ${params.description}`,
      lines: [
        { account_code: expAcc.account_code, debit: amount, credit: 0 },
        { account_code: payAcc.account_code, debit: 0, credit: amount }
      ],
      created_by: params.created_by
    });
    return expenseId;
  }
  spGenerateMonthlyPayroll(payMonth, generatedBy) {
    const activeEmployees = this.employees.filter((e) => e.is_active === 1);
    for (const emp of activeEmployees) {
      const ss = this.salaryStructures.find((s) => s.employee_id === emp.employee_id);
      if (!ss) continue;
      const existing = this.payroll.find((p) => p.employee_id === emp.employee_id && p.pay_month === payMonth);
      if (existing && (existing.status === "approved" || existing.status === "locked")) {
        continue;
      }
      const allowances = r2(ss.house_allowance + ss.transport_allowance + ss.medical_allowance);
      const bonusesTotal = r2(
        this.bonuses.filter((b) => b.employee_id === emp.employee_id && b.pay_month === payMonth).reduce((acc, b) => acc + b.amount, 0)
      );
      const deductionsTotal = r2(
        this.deductions.filter((d) => d.employee_id === emp.employee_id && d.pay_month === payMonth).reduce((acc, d) => acc + d.amount, 0)
      );
      const absentDays = this.attendance.filter(
        (a) => a.employee_id === emp.employee_id && a.attendance_date.startsWith(payMonth) && a.status === "absent"
      ).length;
      const absenceDeduction = r2((ss.basic_salary + allowances) / 30 * absentDays);
      const loanDeduction = r2(
        this.employeeLoans.filter((l) => l.employee_id === emp.employee_id && l.status === "active" && l.remaining_balance > 0).reduce((acc, l) => acc + Math.min(l.remaining_balance, l.monthly_installment), 0)
      );
      const grossSalary = r2(ss.basic_salary + allowances + bonusesTotal);
      const taxDeduction = r2(grossSalary * ss.tax_rate);
      const netSalary = Math.max(
        0,
        r2(grossSalary - deductionsTotal - absenceDeduction - loanDeduction - taxDeduction)
      );
      if (existing && existing.status === "draft") {
        const oldVal = { ...existing };
        existing.basic_salary = ss.basic_salary;
        existing.allowances = allowances;
        existing.bonuses_total = bonusesTotal;
        existing.gross_salary = grossSalary;
        existing.deductions_total = deductionsTotal;
        existing.absence_deduction = absenceDeduction;
        existing.loan_deduction = loanDeduction;
        existing.tax_deduction = taxDeduction;
        existing.net_salary = netSalary;
        existing.generated_by = generatedBy;
        this.addAudit(generatedBy, "payroll", existing.payroll_id, "UPDATE", oldVal, { ...existing });
      } else {
        this.payroll.push({
          payroll_id: this.nextSeq(),
          employee_id: emp.employee_id,
          pay_month: payMonth,
          basic_salary: ss.basic_salary,
          allowances,
          bonuses_total: bonusesTotal,
          gross_salary: grossSalary,
          deductions_total: deductionsTotal,
          absence_deduction: absenceDeduction,
          loan_deduction: loanDeduction,
          tax_deduction: taxDeduction,
          net_salary: netSalary,
          status: "draft",
          generated_by: generatedBy,
          approved_by: null,
          locked_by: null
        });
      }
    }
  }
  seed() {
    this.roles = [
      { role_id: 1, role_name: "Admin", description: "Full system administration, user/role governance, and all modules" },
      { role_id: 2, role_name: "Sales & Inventory", description: "Manage catalog, stock, suppliers, purchases, customers, and sales" },
      { role_id: 3, role_name: "HR & Payroll", description: "Manage departments, employees, attendance, loans, and payroll" },
      { role_id: 4, role_name: "Accountant", description: "Manage chart of accounts, journal entries, expenses, and financial reports" },
      { role_id: 5, role_name: "Viewer", description: "Read-only access to dashboard and operational reports" }
    ];
    this.permissions = [
      { permission_id: 1, permission_code: "dashboard.view", module: "Overview", description: "View executive dashboard" },
      { permission_id: 2, permission_code: "inventory.view", module: "Inventory", description: "View products, categories, and stock" },
      { permission_id: 3, permission_code: "inventory.manage", module: "Inventory", description: "Create/update products, categories, and stock adjustments" },
      { permission_id: 4, permission_code: "purchasing.view", module: "Purchasing", description: "View suppliers and purchase orders" },
      { permission_id: 5, permission_code: "purchasing.manage", module: "Purchasing", description: "Create purchases and manage suppliers" },
      { permission_id: 6, permission_code: "sales.view", module: "Sales", description: "View customers, invoices, and payments" },
      { permission_id: 7, permission_code: "sales.manage", module: "Sales", description: "Create sales invoices, customers, and record payments" },
      { permission_id: 8, permission_code: "hr.view", module: "People", description: "View departments, employees, and attendance" },
      { permission_id: 9, permission_code: "hr.manage", module: "People", description: "Manage employees, attendance, and loans" },
      { permission_id: 10, permission_code: "payroll.view", module: "Payroll", description: "View salary structures and payroll runs" },
      { permission_id: 11, permission_code: "payroll.manage", module: "Payroll", description: "Generate, approve, and lock payroll" },
      { permission_id: 12, permission_code: "accounting.view", module: "Accounting", description: "View chart of accounts, expenses, and journal entries" },
      { permission_id: 13, permission_code: "accounting.manage", module: "Accounting", description: "Create accounts, record expenses, post journal entries" },
      { permission_id: 14, permission_code: "reports.view", module: "Reports", description: "View and export financial & operational reports" },
      { permission_id: 15, permission_code: "admin.users", module: "Admin", description: "Manage users and roles" },
      { permission_id: 16, permission_code: "admin.audit", module: "Admin", description: "Inspect database audit logs" }
    ];
    const grant = (roleId, codes) => {
      for (const code of codes) {
        const p = this.permissions.find((x) => x.permission_code === code);
        if (p) this.rolePermissions.push({ role_id: roleId, permission_id: p.permission_id });
      }
    };
    grant(1, this.permissions.map((p) => p.permission_code));
    grant(2, ["dashboard.view", "inventory.view", "inventory.manage", "purchasing.view", "purchasing.manage", "sales.view", "sales.manage", "reports.view"]);
    grant(3, ["dashboard.view", "hr.view", "hr.manage", "payroll.view", "payroll.manage", "reports.view"]);
    grant(4, ["dashboard.view", "sales.view", "purchasing.view", "payroll.view", "accounting.view", "accounting.manage", "reports.view"]);
    grant(5, ["inventory.view"]);
    this.users = [
      { user_id: 1, role_id: 1, username: "admin", email: "admin@unifiedbiz.local", full_name: "Amina Farooq", password_hash: "$2b$10$NHxOV4BRswx3hmM52EgTL.lx7CeTjrSMr3r1VRK1nY5j3RyXvf.Ki", is_active: 1, created_at: "2026-11-01T09:00:00Z" },
      { user_id: 2, role_id: 2, username: "sales_lead", email: "sales@unifiedbiz.local", full_name: "Bilal Tariq", password_hash: "$2b$10$X05D/IviMCygSs7V20D4IOS4r7ouSG/VRu6aCuMIayuY2EVCu7uIO", is_active: 1, created_at: "2026-11-01T09:00:00Z" },
      { user_id: 3, role_id: 3, username: "hr_lead", email: "hr@unifiedbiz.local", full_name: "Sana Mahmood", password_hash: "$2b$10$6n.hAZGwOHwjabDWZLHESOCoI.Kq4wt1G32/GEIu2uT2ebbKad7qy", is_active: 1, created_at: "2026-11-01T09:00:00Z" },
      { user_id: 4, role_id: 4, username: "accountant", email: "accounts@unifiedbiz.local", full_name: "Zainab Raza", password_hash: "$2b$10$pMXctDlioGNV2trT3qV.c.xTzguHvIFMUr.YDoV1JL8CaxnOkeOF.", is_active: 1, created_at: "2026-11-01T09:00:00Z" },
      { user_id: 5, role_id: 5, username: "viewer", email: "viewer@unifiedbiz.local", full_name: "Omar Khalid", password_hash: "$2b$10$3BUJunecsV2BEH/vyc.PPe/SGlMc4bsCjXzu0zfo.rqLP68oITRDS", is_active: 1, created_at: "2026-11-01T09:00:00Z" }
    ];
    this.accounts = [
      { account_id: 1, account_code: "1000", account_name: "Cash & Bank", account_type: "asset", parent_account_id: null, is_active: 1 },
      { account_id: 2, account_code: "1100", account_name: "Accounts Receivable", account_type: "asset", parent_account_id: null, is_active: 1 },
      { account_id: 3, account_code: "1200", account_name: "Inventory Asset", account_type: "asset", parent_account_id: null, is_active: 1 },
      { account_id: 4, account_code: "2000", account_name: "Accounts Payable", account_type: "liability", parent_account_id: null, is_active: 1 },
      { account_id: 5, account_code: "2100", account_name: "Salaries Payable", account_type: "liability", parent_account_id: null, is_active: 1 },
      { account_id: 6, account_code: "2200", account_name: "Taxes & Deductions Payable", account_type: "liability", parent_account_id: null, is_active: 1 },
      { account_id: 7, account_code: "3000", account_name: "Owner Equity", account_type: "equity", parent_account_id: null, is_active: 1 },
      { account_id: 8, account_code: "4000", account_name: "Sales Revenue", account_type: "revenue", parent_account_id: null, is_active: 1 },
      { account_id: 9, account_code: "5000", account_name: "Cost of Goods Sold", account_type: "expense", parent_account_id: null, is_active: 1 },
      { account_id: 10, account_code: "5100", account_name: "Payroll Expense", account_type: "expense", parent_account_id: null, is_active: 1 },
      { account_id: 11, account_code: "5200", account_name: "Rent & Utilities Expense", account_type: "expense", parent_account_id: null, is_active: 1 },
      { account_id: 12, account_code: "5300", account_name: "Office & Logistics Expense", account_type: "expense", parent_account_id: 11, is_active: 1 }
    ];
    this.spPostJournalEntry({
      entry_date: "2026-11-01",
      reference_type: "opening",
      reference_id: null,
      description: "Initial owner capital investment",
      lines: [
        { account_code: "1000", debit: 25e5, credit: 0 },
        { account_code: "3000", debit: 0, credit: 25e5 }
      ],
      created_by: 1
    });
    this.categories = [
      { category_id: 1, category_name: "Networking", sub_category: "Routers & Switches", description: "Enterprise routers, switches, and access points", is_active: 1 },
      { category_id: 2, category_name: "Storage", sub_category: "SSDs & NAS", description: "SSDs, NAS drives, and backup arrays", is_active: 1 },
      { category_id: 3, category_name: "Computing", sub_category: "Workstations & Laptops", description: "Workstations, laptops, and mini servers", is_active: 1 },
      { category_id: 4, category_name: "Accessories", sub_category: "Docks, UPS & Cabling", description: "Docks, UPS units, and structured cabling", is_active: 1 }
    ];
    this.products = [
      { product_id: 1, category_id: 1, sub_category: "Routers", supplier_name: "Apex Tech Distributors", sku: "NET-RTR-01", product_name: "Enterprise Gigabit Router X4", unit: "pcs", cost_price: 18500, sale_price: 26500, reorder_level: 8, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" },
      { product_id: 2, category_id: 1, sub_category: "Switches", supplier_name: "Apex Tech Distributors", sku: "NET-SWT-24", product_name: "24-Port Managed PoE Switch", unit: "pcs", cost_price: 34e3, sale_price: 46e3, reorder_level: 6, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" },
      { product_id: 3, category_id: 1, sub_category: "Access Points", supplier_name: "Apex Tech Distributors", sku: "NET-AP-06", product_name: "Wi-Fi 6 Ceiling Access Point", unit: "pcs", cost_price: 14e3, sale_price: 21e3, reorder_level: 10, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" },
      { product_id: 4, category_id: 2, sub_category: "NVMe SSD", supplier_name: "NextGen Peripherals", sku: "STR-NVME-2T", product_name: "NVMe Enterprise SSD 2TB", unit: "pcs", cost_price: 22e3, sale_price: 31500, reorder_level: 10, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" },
      { product_id: 5, category_id: 2, sub_category: "NAS Enclosures", supplier_name: "NextGen Peripherals", sku: "STR-NAS-4B", product_name: "4-Bay Rackmount NAS Enclosure", unit: "pcs", cost_price: 68e3, sale_price: 89e3, reorder_level: 4, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" },
      { product_id: 6, category_id: 3, sub_category: "Workstations", supplier_name: "Global Hardware Supply", sku: "CMP-WS-16", product_name: "Pro Workstation Tower i7/32GB", unit: "pcs", cost_price: 145e3, sale_price: 185e3, reorder_level: 4, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" },
      { product_id: 7, category_id: 3, sub_category: "Laptops", supplier_name: "Global Hardware Supply", sku: "CMP-LT-14", product_name: "Business Ultrabook 14-inch", unit: "pcs", cost_price: 12e4, sale_price: 155e3, reorder_level: 5, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" },
      { product_id: 8, category_id: 4, sub_category: "Docking Stations", supplier_name: "NextGen Peripherals", sku: "ACC-DCK-01", product_name: "USB-C Dual 4K Docking Station", unit: "pcs", cost_price: 11500, sale_price: 17500, reorder_level: 12, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" },
      { product_id: 9, category_id: 4, sub_category: "Power & UPS", supplier_name: "Apex Tech Distributors", sku: "ACC-UPS-15", product_name: "1500VA Line-Interactive UPS", unit: "pcs", cost_price: 19500, sale_price: 27500, reorder_level: 8, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" },
      { product_id: 10, category_id: 4, sub_category: "Cabling", supplier_name: "Global Hardware Supply", sku: "ACC-CAB-305", product_name: "Cat6A Shielded Cable Box 305m", unit: "box", cost_price: 16e3, sale_price: 23500, reorder_level: 6, is_active: 1, created_at: "2026-11-01", updated_at: "2026-11-01" }
    ];
    this.suppliers = [
      { supplier_id: 1, supplier_name: "Indus Silicon Distributors", contact_person: "Kamran Siddiqui", email: "orders@indussilicon.example", phone: "+92-21-35550110", address: "I.I. Chundrigar Road, Karachi", is_active: 1 },
      { supplier_id: 2, supplier_name: "Northern Hardware Wholesale", contact_person: "Faisal Qureshi", email: "sales@northernhw.example", phone: "+92-51-2850420", address: "Blue Area, Islamabad", is_active: 1 },
      { supplier_id: 3, supplier_name: "Lahore Tech Imports", contact_person: "Nadia Hussain", email: "billing@lahoretech.example", phone: "+92-42-35761900", address: "Gulberg III, Lahore", is_active: 1 }
    ];
    this.customers = [
      { customer_id: 1, customer_name: "Crescent Logistics (Pvt) Ltd", email: "ap@crescentlogistics.example", phone: "+92-42-35881200", address: "DHA Phase 5, Lahore", credit_limit: 8e5, is_active: 1 },
      { customer_id: 2, customer_name: "Beacon Retail Chain", email: "finance@beaconretail.example", phone: "+92-21-35224400", address: "Clifton Block 4, Karachi", credit_limit: 6e5, is_active: 1 },
      { customer_id: 3, customer_name: "Margalla Health Systems", email: "procurement@margallahealth.example", phone: "+92-51-2204800", address: "F-7 Markaz, Islamabad", credit_limit: 1e6, is_active: 1 },
      { customer_id: 4, customer_name: "Al-Noor Textile Mills", email: "it@alnoortextiles.example", phone: "+92-41-8542210", address: "Sargodha Road, Faisalabad", credit_limit: 75e4, is_active: 1 },
      { customer_id: 5, customer_name: "Apex Engineering Services", email: "accounts@apexeng.example", phone: "+92-42-36301120", address: "Model Town, Lahore", credit_limit: 5e5, is_active: 1 }
    ];
    this.departments = [
      { department_id: 1, department_name: "Operations & Supply Chain", description: "Procurement, warehousing, and fulfillment", is_active: 1 },
      { department_id: 2, department_name: "Sales & Client Success", description: "B2B account management and invoicing", is_active: 1 },
      { department_id: 3, department_name: "Finance & Administration", description: "Accounting, HR, and compliance", is_active: 1 }
    ];
    this.employees = [
      { employee_id: 1, employee_code: "EMP-101", department_id: 3, full_name: "Amina Farooq", email: "amina.farooq@unifiedbiz.local", phone: "+92-300-4101001", designation: "Finance Director", hire_date: "2024-02-01", is_active: 1 },
      { employee_id: 2, employee_code: "EMP-102", department_id: 2, full_name: "Bilal Tariq", email: "bilal.tariq@unifiedbiz.local", phone: "+92-300-4101002", designation: "Sales Manager", hire_date: "2024-03-15", is_active: 1 },
      { employee_id: 3, employee_code: "EMP-103", department_id: 3, full_name: "Sana Mahmood", email: "sana.mahmood@unifiedbiz.local", phone: "+92-300-4101003", designation: "HR & Payroll Specialist", hire_date: "2024-05-01", is_active: 1 },
      { employee_id: 4, employee_code: "EMP-104", department_id: 3, full_name: "Zainab Raza", email: "zainab.raza@unifiedbiz.local", phone: "+92-300-4101004", designation: "Senior Accountant", hire_date: "2024-06-10", is_active: 1 },
      { employee_id: 5, employee_code: "EMP-105", department_id: 1, full_name: "Hamza Nadeem", email: "hamza.nadeem@unifiedbiz.local", phone: "+92-300-4101005", designation: "Warehouse Supervisor", hire_date: "2024-08-01", is_active: 1 },
      { employee_id: 6, employee_code: "EMP-106", department_id: 1, full_name: "Usman Ali", email: "usman.ali@unifiedbiz.local", phone: "+92-300-4101006", designation: "Inventory Associate", hire_date: "2025-01-12", is_active: 1 },
      { employee_id: 7, employee_code: "EMP-107", department_id: 2, full_name: "Hira Javed", email: "hira.javed@unifiedbiz.local", phone: "+92-300-4101007", designation: "Account Executive", hire_date: "2025-03-01", is_active: 1 },
      { employee_id: 8, employee_code: "EMP-108", department_id: 1, full_name: "Tariq Mehmood", email: "tariq.mehmood@unifiedbiz.local", phone: "+92-300-4101008", designation: "Dispatch Coordinator", hire_date: "2025-07-01", is_active: 1 }
    ];
    this.salaryStructures = [
      { structure_id: 1, employee_id: 1, basic_salary: 15e4, house_allowance: 35e3, transport_allowance: 15e3, medical_allowance: 1e4, tax_rate: 0.1, effective_from: "2026-01-01" },
      { structure_id: 2, employee_id: 2, basic_salary: 11e4, house_allowance: 25e3, transport_allowance: 12e3, medical_allowance: 8e3, tax_rate: 0.08, effective_from: "2026-01-01" },
      { structure_id: 3, employee_id: 3, basic_salary: 95e3, house_allowance: 2e4, transport_allowance: 1e4, medical_allowance: 8e3, tax_rate: 0.06, effective_from: "2026-01-01" },
      { structure_id: 4, employee_id: 4, basic_salary: 105e3, house_allowance: 22e3, transport_allowance: 1e4, medical_allowance: 8e3, tax_rate: 0.075, effective_from: "2026-01-01" },
      { structure_id: 5, employee_id: 5, basic_salary: 8e4, house_allowance: 15e3, transport_allowance: 1e4, medical_allowance: 5e3, tax_rate: 0.05, effective_from: "2026-01-01" },
      { structure_id: 6, employee_id: 6, basic_salary: 55e3, house_allowance: 1e4, transport_allowance: 7e3, medical_allowance: 5e3, tax_rate: 0.025, effective_from: "2026-01-01" },
      { structure_id: 7, employee_id: 7, basic_salary: 75e3, house_allowance: 15e3, transport_allowance: 1e4, medical_allowance: 5e3, tax_rate: 0.05, effective_from: "2026-01-01" },
      { structure_id: 8, employee_id: 8, basic_salary: 6e4, house_allowance: 12e3, transport_allowance: 8e3, medical_allowance: 5e3, tax_rate: 0.03, effective_from: "2026-01-01" }
    ];
    this.employeeLoans = [
      { loan_id: 1, employee_id: 6, loan_date: "2026-09-15", principal_amount: 3e4, monthly_installment: 5e3, remaining_balance: 2e4, status: "active", reason: "Medical advance", created_by: 1 }
    ];
    this.bonuses = [
      { bonus_id: 1, employee_id: 2, pay_month: "2026-11", amount: 15e3, reason: "Q4 sales quota achievement", created_by: 1 },
      { bonus_id: 2, employee_id: 7, pay_month: "2026-11", amount: 1e4, reason: "New enterprise account onboarding", created_by: 1 }
    ];
    this.deductions = [
      { deduction_id: 1, employee_id: 5, pay_month: "2026-11", amount: 2500, reason: "Equipment damage recovery", created_by: 3 }
    ];
    const dates = [
      "2026-11-02",
      "2026-11-03",
      "2026-11-04",
      "2026-11-05",
      "2026-11-06",
      "2026-11-09",
      "2026-11-10",
      "2026-11-11",
      "2026-11-12",
      "2026-11-13",
      "2026-11-16",
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27"
    ];
    for (const emp of this.employees) {
      for (const dt of dates) {
        let status = "present";
        if (emp.employee_id === 6 && (dt === "2026-11-12" || dt === "2026-11-13")) status = "absent";
        else if (emp.employee_id === 8 && dt === "2026-11-18") status = "late";
        else if (emp.employee_id === 3 && dt === "2026-11-20") status = "leave";
        this.attendance.push({
          attendance_id: this.nextSeq(),
          employee_id: emp.employee_id,
          attendance_date: dt,
          status,
          remarks: "",
          recorded_by: 3
        });
      }
    }
    this.spReceivePurchase({
      supplier_id: 1,
      purchase_date: "2026-11-03",
      tax_amount: 0,
      paid_amount: 65e4,
      notes: "Initial networking & storage stock",
      lines: [
        { product_id: 1, quantity: 20, unit_cost: 18500 },
        { product_id: 2, quantity: 12, unit_cost: 34e3 },
        { product_id: 3, quantity: 18, unit_cost: 14e3 },
        { product_id: 4, quantity: 15, unit_cost: 22e3 }
      ],
      created_by: 1
    });
    this.spReceivePurchase({
      supplier_id: 2,
      purchase_date: "2026-11-05",
      tax_amount: 0,
      paid_amount: 9e5,
      notes: "Computing & power backup batch",
      lines: [
        { product_id: 5, quantity: 6, unit_cost: 68e3 },
        { product_id: 6, quantity: 8, unit_cost: 145e3 },
        { product_id: 7, quantity: 10, unit_cost: 12e4 },
        { product_id: 8, quantity: 14, unit_cost: 11500 },
        { product_id: 9, quantity: 10, unit_cost: 19500 },
        { product_id: 10, quantity: 12, unit_cost: 16e3 }
      ],
      created_by: 1
    });
    this.spCreateSalesInvoice({
      customer_id: 1,
      invoice_date: "2026-11-10",
      due_date: "2026-12-10",
      discount_amount: 0,
      tax_rate: 0.05,
      notes: "HQ network upgrade",
      lines: [
        { product_id: 1, quantity: 6, unit_price: 26500 },
        { product_id: 2, quantity: 4, unit_price: 46e3 },
        { product_id: 10, quantity: 5, unit_price: 23500 }
      ],
      created_by: 2,
      initial_paid: 483525,
      payment_method: "bank_transfer"
    });
    this.spCreateSalesInvoice({
      customer_id: 2,
      invoice_date: "2026-11-15",
      due_date: "2026-12-15",
      discount_amount: 5e3,
      tax_rate: 0.05,
      notes: "POS workstation rollout",
      lines: [
        { product_id: 6, quantity: 4, unit_price: 185e3 },
        { product_id: 8, quantity: 10, unit_price: 17500 }
      ],
      created_by: 2,
      initial_paid: 4e5,
      payment_method: "bank_transfer"
    });
    this.spCreateSalesInvoice({
      customer_id: 3,
      invoice_date: "2026-11-22",
      due_date: "2026-12-22",
      discount_amount: 0,
      tax_rate: 0.05,
      notes: "Clinic backup storage",
      lines: [
        { product_id: 4, quantity: 11, unit_price: 31500 },
        { product_id: 5, quantity: 3, unit_price: 89e3 }
      ],
      created_by: 2,
      initial_paid: 0,
      payment_method: "cash"
    });
    this.spCreateSalesInvoice({
      customer_id: 4,
      invoice_date: "2026-11-28",
      due_date: "2026-12-28",
      discount_amount: 0,
      tax_rate: 0.05,
      notes: "Mill office ultrabooks & UPS",
      lines: [
        { product_id: 7, quantity: 6, unit_price: 155e3 },
        { product_id: 9, quantity: 5, unit_price: 27500 }
      ],
      created_by: 2,
      initial_paid: 5e5,
      payment_method: "cheque"
    });
    const currDay = today();
    this.spCreateSalesInvoice({
      customer_id: 5,
      invoice_date: currDay,
      due_date: currDay,
      discount_amount: 0,
      tax_rate: 0.05,
      notes: "Branch Wi-Fi 6 & docking kit",
      lines: [
        { product_id: 3, quantity: 4, unit_price: 21e3 },
        { product_id: 8, quantity: 4, unit_price: 17500 }
      ],
      created_by: 2,
      initial_paid: 161700,
      payment_method: "bank_transfer"
    });
    this.spRecordExpense({
      expense_date: "2026-11-25",
      expense_account_id: 11,
      payment_account_id: 1,
      amount: 95e3,
      vendor_name: "Lahore Commercial Estates",
      description: "Warehouse & Office Rent \u2014 Nov 2026",
      created_by: 4
    });
    this.spRecordExpense({
      expense_date: "2026-11-27",
      expense_account_id: 12,
      payment_account_id: 1,
      amount: 24500,
      vendor_name: "Swift Freight Couriers",
      description: "Intercity hardware dispatch charges",
      created_by: 4
    });
    this.spGenerateMonthlyPayroll("2026-11", 3);
    this.addAudit(
      1,
      "products",
      1,
      "UPDATE",
      { sku: "NET-RTR-01", sale_price: 26e3 },
      { sku: "NET-RTR-01", sale_price: 26500 }
    );
  }
};
var mirrorDb = new MirrorDatabase();

// backend/src/services/dataService.ts
async function withMySql(userId, fn) {
  const conn = await pool.getConnection();
  try {
    if (userId !== null) {
      await conn.query("SET @app_user_id = ?", [userId]);
    } else {
      await conn.query("SET @app_user_id = NULL");
    }
    return await fn(conn);
  } finally {
    conn.release();
  }
}
var firmEnvironmentState = {
  firmName: "UnifiedBiz",
  tagline: "Unified Business Operations",
  industry: "General",
  contactEmail: "admin@unifiedbiz.local",
  address: "",
  taxId: "",
  currency: "PKR",
  theme: "light",
  fiscalYearStart: "07",
  enabledModules: {
    sales: true,
    inventory: true,
    purchasing: true,
    people: true,
    accounting: true
  }
};
var dataService = {
  // ---------------- AUTH ----------------
  async findUserForLogin(identifier) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query(
          `SELECT u.user_id, u.role_id, r.role_name, u.username, u.email, u.full_name, u.password_hash, u.is_active
           FROM users u
           JOIN roles r ON r.role_id = u.role_id
           WHERE (u.email = ? OR u.username = ?) LIMIT 1`,
          [identifier, identifier]
        );
        if (!rows.length) return null;
        const user = rows[0];
        const [permRows] = await conn.query(
          `SELECT p.permission_code
           FROM role_permissions rp
           JOIN permissions p ON p.permission_id = rp.permission_id
           WHERE rp.role_id = ?`,
          [user.role_id]
        );
        return {
          userId: Number(user.user_id),
          roleId: Number(user.role_id),
          roleName: String(user.role_name),
          username: String(user.username),
          email: String(user.email),
          fullName: String(user.full_name),
          passwordHash: String(user.password_hash),
          isActive: Number(user.is_active) === 1,
          permissions: permRows.map((r) => String(r.permission_code))
        };
      });
    }
    const u = mirrorDb.users.find(
      (x) => x.email.toLowerCase() === identifier.toLowerCase() || x.username.toLowerCase() === identifier.toLowerCase()
    );
    if (!u) return null;
    const role = mirrorDb.roles.find((r) => r.role_id === u.role_id);
    const permIds = mirrorDb.rolePermissions.filter((rp) => rp.role_id === u.role_id).map((rp) => rp.permission_id);
    const permissions = mirrorDb.permissions.filter((p) => permIds.includes(p.permission_id)).map((p) => p.permission_code);
    return {
      userId: u.user_id,
      roleId: u.role_id,
      roleName: role.role_name,
      username: u.username,
      email: u.email,
      fullName: u.full_name,
      passwordHash: u.password_hash,
      isActive: u.is_active === 1,
      permissions
    };
  },
  // ---------------- DASHBOARD ----------------
  async getDashboard() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [[todayRow]] = await conn.query(
          `SELECT COALESCE(SUM(total_amount), 0) AS todaySales
           FROM sales_invoices WHERE invoice_date = CURDATE()`
        );
        const [[monthRow]] = await conn.query(
          `SELECT
             COALESCE(SUM(CASE WHEN DATE_FORMAT(invoice_date,'%Y-%m') = DATE_FORMAT(CURDATE(),'%Y-%m') THEN total_amount ELSE 0 END), 0) AS currentMonthSales,
             COALESCE(SUM(CASE WHEN DATE_FORMAT(invoice_date,'%Y-%m') = DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH),'%Y-%m') THEN total_amount ELSE 0 END), 0) AS prevMonthSales,
             COALESCE(SUM(total_amount - paid_amount), 0) AS receivables
           FROM sales_invoices`
        );
        const [lowStock2] = await conn.query(
          `SELECT * FROM vw_low_stock ORDER BY shortage_qty DESC LIMIT 8`
        );
        const [salesTrend2] = await conn.query(
          `SELECT DATE_FORMAT(invoice_date, '%Y-%m-%d') AS date, SUM(total_amount) AS revenue
           FROM sales_invoices
           WHERE invoice_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
           GROUP BY DATE_FORMAT(invoice_date, '%Y-%m-%d')
           ORDER BY date ASC`
        );
        const [topProducts2] = await conn.query(
          `SELECT p.product_name AS name, SUM(sd.line_total) AS revenue, SUM(sd.quantity) AS units
           FROM sales_details sd
           JOIN products p ON p.product_id = sd.product_id
           GROUP BY p.product_id, p.product_name
           ORDER BY revenue DESC LIMIT 5`
        );
        const [recentTransactions2] = await conn.query(
          `SELECT entry_number, entry_date, reference_type, description,
                  (SELECT COALESCE(SUM(debit),0) FROM journal_entry_details jed WHERE jed.journal_entry_id = je.journal_entry_id) AS amount
           FROM journal_entries je
           ORDER BY entry_date DESC, journal_entry_id DESC LIMIT 8`
        );
        const [[expenseRow]] = await conn.query(
          `SELECT COALESCE(SUM(amount), 0) AS totalExpenses FROM expenses`
        );
        return {
          kpis: {
            todaySales: Number(todayRow.todaySales || 0),
            monthlyRevenue: Number(monthRow.currentMonthSales || 0),
            prevMonthRevenue: Number(monthRow.prevMonthSales || 0),
            receivables: Number(monthRow.receivables || 0),
            lowStockCount: lowStock2.length,
            totalExpenses: Number(expenseRow.totalExpenses || 0)
          },
          salesTrend: salesTrend2,
          topProducts: topProducts2,
          lowStock: lowStock2,
          recentTransactions: recentTransactions2
        };
      });
    }
    const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const currMonth = todayStr.slice(0, 7);
    const prevDate = /* @__PURE__ */ new Date();
    prevDate.setMonth(prevDate.getMonth() - 1);
    const prevMonth = prevDate.toISOString().slice(0, 7);
    const todaySales = mirrorDb.salesInvoices.filter((i) => i.invoice_date === todayStr).reduce((acc, i) => acc + i.total_amount, 0);
    const monthlyRevenue = mirrorDb.salesInvoices.filter((i) => i.invoice_date.startsWith(currMonth)).reduce((acc, i) => acc + i.total_amount, 0);
    const prevMonthRevenue = mirrorDb.salesInvoices.filter((i) => i.invoice_date.startsWith(prevMonth)).reduce((acc, i) => acc + i.total_amount, 0);
    const receivables = mirrorDb.salesInvoices.reduce((acc, i) => acc + (i.total_amount - i.paid_amount), 0);
    const totalExpenses = mirrorDb.expenses.reduce((acc, e) => acc + e.amount, 0);
    const lowStock = mirrorDb.products.filter((p) => p.is_active === 1).map((p) => {
      const current_stock = mirrorDb.getCurrentStock(p.product_id);
      const cat = mirrorDb.categories.find((c) => c.category_id === p.category_id);
      return {
        product_id: p.product_id,
        sku: p.sku,
        product_name: p.product_name,
        category_name: cat?.category_name || "",
        unit: p.unit,
        cost_price: p.cost_price,
        sale_price: p.sale_price,
        current_stock,
        reorder_level: p.reorder_level,
        shortage_qty: p.reorder_level - current_stock
      };
    }).filter((p) => p.current_stock <= p.reorder_level).sort((a, b) => b.shortage_qty - a.shortage_qty);
    const trendMap = /* @__PURE__ */ new Map();
    for (let i = 29; i >= 0; i -= 1) {
      const d = /* @__PURE__ */ new Date();
      d.setDate(d.getDate() - i);
      trendMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const inv of mirrorDb.salesInvoices) {
      if (trendMap.has(inv.invoice_date)) {
        trendMap.set(inv.invoice_date, (trendMap.get(inv.invoice_date) || 0) + inv.total_amount);
      }
    }
    const salesTrend = Array.from(trendMap.entries()).map(([date, revenue]) => ({ date, revenue }));
    const prodTotals = /* @__PURE__ */ new Map();
    for (const sd of mirrorDb.salesDetails) {
      const p = mirrorDb.products.find((x) => x.product_id === sd.product_id);
      if (!p) continue;
      const cur = prodTotals.get(p.product_id) || { name: p.product_name, revenue: 0, units: 0 };
      cur.revenue += sd.line_total;
      cur.units += sd.quantity;
      prodTotals.set(p.product_id, cur);
    }
    const topProducts = Array.from(prodTotals.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
    const recentTransactions = [...mirrorDb.journalEntries].sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.journal_entry_id - a.journal_entry_id).slice(0, 8).map((je) => ({
      entry_number: je.entry_number,
      entry_date: je.entry_date,
      reference_type: je.reference_type,
      description: je.description,
      amount: mirrorDb.journalDetails.filter((d) => d.journal_entry_id === je.journal_entry_id).reduce((acc, d) => acc + d.debit, 0)
    }));
    return {
      kpis: {
        todaySales,
        monthlyRevenue,
        prevMonthRevenue,
        receivables,
        lowStockCount: lowStock.length,
        totalExpenses
      },
      salesTrend,
      topProducts,
      lowStock,
      recentTransactions
    };
  },
  // ---------------- CATEGORIES & PRODUCTS ----------------
  async listCategories() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query("SELECT * FROM categories ORDER BY category_name");
        return rows;
      });
    }
    return [...mirrorDb.categories].sort((a, b) => a.category_name.localeCompare(b.category_name));
  },
  async createCategory(input) {
    if (!input.category_name?.trim()) throw new AppError("Category name is required.", 400);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query("INSERT INTO categories (category_name, description) VALUES (?, ?)", [
          input.category_name.trim(),
          input.description?.trim() || ""
        ]);
        const id = res.insertId;
        const [rows] = await conn.query("SELECT * FROM categories WHERE category_id = ?", [id]);
        return rows[0];
      });
    }
    if (mirrorDb.categories.some((c) => c.category_name.toLowerCase() === input.category_name.trim().toLowerCase())) {
      throw new AppError("Category name already exists.", 409, "DUPLICATE_ENTRY");
    }
    const rec = {
      category_id: mirrorDb.categories.length + 10,
      category_name: input.category_name.trim(),
      sub_category: input.sub_category?.trim() || "",
      description: input.description?.trim() || "",
      is_active: 1
    };
    mirrorDb.categories.push(rec);
    return rec;
  },
  async listProducts() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query("SELECT * FROM vw_current_stock ORDER BY product_id DESC");
        return rows;
      });
    }
    return mirrorDb.products.map((p) => {
      const current_stock = mirrorDb.getCurrentStock(p.product_id);
      const cat = mirrorDb.categories.find((c) => c.category_id === p.category_id);
      return {
        ...p,
        category_name: cat?.category_name || "",
        sub_category: p.sub_category || cat?.sub_category || "",
        supplier_name: p.supplier_name || "",
        current_stock,
        stock_value: Math.round(current_stock * p.cost_price * 100) / 100
      };
    }).sort((a, b) => b.product_id - a.product_id);
  },
  async createProduct(userId, input) {
    if (!input.sku?.trim() || !input.product_name?.trim()) {
      throw new AppError("SKU and product name are required.", 400);
    }
    if (Number(input.cost_price) < 0 || Number(input.sale_price) < 0) {
      throw new AppError("Prices cannot be negative.", 400);
    }
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [res] = await conn.query(
          `INSERT INTO products (category_id, sku, product_name, unit, cost_price, sale_price, reorder_level)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            Number(input.category_id),
            input.sku.trim().toUpperCase(),
            input.product_name.trim(),
            input.unit?.trim() || "pcs",
            Number(input.cost_price),
            Number(input.sale_price),
            Number(input.reorder_level || 5)
          ]
        );
        const productId2 = res.insertId;
        if (Number(input.initial_stock) > 0) {
          await conn.query(
            `INSERT INTO stock_movements (product_id, movement_type, quantity_change, unit_cost, reference_type, notes, created_by)
             VALUES (?, 'adjustment', ?, ?, 'opening', 'Opening stock balance', ?)`,
            [productId2, Math.floor(Number(input.initial_stock)), Number(input.cost_price), userId]
          );
        }
        const [rows] = await conn.query("SELECT * FROM vw_current_stock WHERE product_id = ?", [productId2]);
        return rows[0];
      });
    }
    const sku = input.sku.trim().toUpperCase();
    if (mirrorDb.products.some((p) => p.sku === sku)) {
      throw new AppError("A product with that SKU already exists.", 409, "DUPLICATE_ENTRY");
    }
    const productId = Math.max(0, ...mirrorDb.products.map((p) => p.product_id)) + 1;
    const now = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const prod = {
      product_id: productId,
      category_id: Number(input.category_id),
      sub_category: input.sub_category?.trim() || "",
      supplier_name: input.supplier_name?.trim() || "",
      sku,
      product_name: input.product_name.trim(),
      unit: input.unit?.trim() || "pcs",
      cost_price: Number(input.cost_price),
      sale_price: Number(input.sale_price),
      reorder_level: Math.max(0, Math.floor(Number(input.reorder_level || 5))),
      is_active: 1,
      created_at: now,
      updated_at: now
    };
    mirrorDb.products.push(prod);
    if (Number(input.initial_stock) > 0) {
      mirrorDb.insertStockMovement({
        product_id: productId,
        movement_type: "adjustment",
        quantity_change: Math.floor(Number(input.initial_stock)),
        unit_cost: prod.cost_price,
        reference_type: "opening",
        reference_id: null,
        notes: "Opening stock balance",
        created_by: userId
      });
    }
    return {
      ...prod,
      category_name: mirrorDb.categories.find((c) => c.category_id === prod.category_id)?.category_name || "",
      current_stock: mirrorDb.getCurrentStock(productId),
      stock_value: mirrorDb.getCurrentStock(productId) * prod.cost_price
    };
  },
  async updateProduct(userId, productId, input) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query(
          `UPDATE products
           SET category_id = COALESCE(?, category_id),
               product_name = COALESCE(?, product_name),
               unit = COALESCE(?, unit),
               cost_price = COALESCE(?, cost_price),
               sale_price = COALESCE(?, sale_price),
               reorder_level = COALESCE(?, reorder_level),
               is_active = COALESCE(?, is_active)
           WHERE product_id = ?`,
          [
            input.category_id ?? null,
            input.product_name ?? null,
            input.unit ?? null,
            input.cost_price ?? null,
            input.sale_price ?? null,
            input.reorder_level ?? null,
            input.is_active ?? null,
            productId
          ]
        );
        const [rows] = await conn.query("SELECT * FROM vw_current_stock WHERE product_id = ?", [productId]);
        if (!rows.length) throw new AppError("Product not found.", 404, "NOT_FOUND");
        return rows[0];
      });
    }
    const prod = mirrorDb.products.find((p) => p.product_id === productId);
    if (!prod) throw new AppError("Product not found.", 404, "NOT_FOUND");
    const oldVal = { sku: prod.sku, product_name: prod.product_name, cost_price: prod.cost_price, sale_price: prod.sale_price, reorder_level: prod.reorder_level, is_active: prod.is_active };
    if (input.category_id !== void 0) prod.category_id = Number(input.category_id);
    if (input.sub_category !== void 0) prod.sub_category = input.sub_category.trim();
    if (input.supplier_name !== void 0) prod.supplier_name = input.supplier_name.trim();
    if (input.product_name !== void 0) prod.product_name = input.product_name.trim();
    if (input.unit !== void 0) prod.unit = input.unit.trim();
    if (input.cost_price !== void 0) prod.cost_price = Number(input.cost_price);
    if (input.sale_price !== void 0) prod.sale_price = Number(input.sale_price);
    if (input.reorder_level !== void 0) prod.reorder_level = Number(input.reorder_level);
    if (input.is_active !== void 0) prod.is_active = Number(input.is_active);
    prod.updated_at = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const newVal = { sku: prod.sku, product_name: prod.product_name, cost_price: prod.cost_price, sale_price: prod.sale_price, reorder_level: prod.reorder_level, is_active: prod.is_active };
    mirrorDb.addAudit(userId, "products", prod.product_id, "UPDATE", oldVal, newVal);
    return prod;
  },
  async listStockMovements(productId) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const sql = productId ? `SELECT sm.*, p.sku, p.product_name, u.full_name AS created_by_name
             FROM stock_movements sm
             JOIN products p ON p.product_id = sm.product_id
             JOIN users u ON u.user_id = sm.created_by
             WHERE sm.product_id = ?
             ORDER BY sm.movement_id DESC` : `SELECT sm.*, p.sku, p.product_name, u.full_name AS created_by_name
             FROM stock_movements sm
             JOIN products p ON p.product_id = sm.product_id
             JOIN users u ON u.user_id = sm.created_by
             ORDER BY sm.movement_id DESC LIMIT 200`;
        const [rows] = await conn.query(sql, productId ? [productId] : []);
        return rows;
      });
    }
    return [...mirrorDb.stockMovements].filter((m) => !productId ? true : m.product_id === productId).sort((a, b) => b.movement_id - a.movement_id).map((m) => ({
      ...m,
      sku: mirrorDb.products.find((p) => p.product_id === m.product_id)?.sku || "",
      product_name: mirrorDb.products.find((p) => p.product_id === m.product_id)?.product_name || "",
      created_by_name: mirrorDb.users.find((u) => u.user_id === m.created_by)?.full_name || "System"
    }));
  },
  async adjustStock(userId, input) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [[prod2]] = await conn.query(
          "SELECT cost_price FROM products WHERE product_id = ?",
          [Number(input.product_id)]
        );
        if (!prod2) throw new AppError("Product not found.", 404, "NOT_FOUND");
        await conn.query(
          `INSERT INTO stock_movements (product_id, movement_type, quantity_change, unit_cost, reference_type, notes, created_by)
           VALUES (?, ?, ?, ?, 'manual_adjustment', ?, ?)`,
          [
            Number(input.product_id),
            input.movement_type || "adjustment",
            Math.trunc(Number(input.quantity_change)),
            Number(prod2.cost_price),
            input.notes || "Manual stock adjustment",
            userId
          ]
        );
        return { success: true };
      });
    }
    const prod = mirrorDb.products.find((p) => p.product_id === Number(input.product_id));
    if (!prod) throw new AppError("Product not found.", 404, "NOT_FOUND");
    return mirrorDb.insertStockMovement({
      product_id: prod.product_id,
      movement_type: input.movement_type || "adjustment",
      quantity_change: Math.trunc(Number(input.quantity_change)),
      unit_cost: prod.cost_price,
      reference_type: "manual_adjustment",
      reference_id: null,
      notes: input.notes || "Manual stock adjustment",
      created_by: userId
    });
  },
  // ---------------- SUPPLIERS & PURCHASING ----------------
  async listSuppliers() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query("SELECT * FROM suppliers ORDER BY supplier_id DESC");
        return rows;
      });
    }
    return [...mirrorDb.suppliers].sort((a, b) => b.supplier_id - a.supplier_id);
  },
  async createSupplier(input) {
    if (!input.supplier_name?.trim()) throw new AppError("Supplier name is required.", 400);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query(
          `INSERT INTO suppliers (supplier_name, contact_person, email, phone, address) VALUES (?, ?, ?, ?, ?)`,
          [input.supplier_name.trim(), input.contact_person || "", input.email || "", input.phone || "", input.address || ""]
        );
        const [rows] = await conn.query("SELECT * FROM suppliers WHERE supplier_id = ?", [res.insertId]);
        return rows[0];
      });
    }
    const sup = {
      supplier_id: Math.max(0, ...mirrorDb.suppliers.map((s) => s.supplier_id)) + 1,
      supplier_name: input.supplier_name.trim(),
      contact_person: input.contact_person || "",
      email: input.email || "",
      phone: input.phone || "",
      address: input.address || "",
      is_active: 1
    };
    mirrorDb.suppliers.push(sup);
    return sup;
  },
  async listPurchases() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [orders] = await conn.query(
          `SELECT po.*, s.supplier_name
           FROM purchase_orders po
           JOIN suppliers s ON s.supplier_id = po.supplier_id
           ORDER BY po.purchase_date DESC, po.purchase_id DESC`
        );
        const [details] = await conn.query(
          `SELECT pd.*, p.sku, p.product_name
           FROM purchase_details pd
           JOIN products p ON p.product_id = pd.product_id`
        );
        return orders.map((o) => ({
          ...o,
          items: details.filter((d) => d.purchase_id === o.purchase_id)
        }));
      });
    }
    return [...mirrorDb.purchaseOrders].sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || b.purchase_id - a.purchase_id).map((po) => ({
      ...po,
      supplier_name: mirrorDb.suppliers.find((s) => s.supplier_id === po.supplier_id)?.supplier_name || "",
      items: mirrorDb.purchaseDetails.filter((d) => d.purchase_id === po.purchase_id).map((d) => ({
        ...d,
        sku: mirrorDb.products.find((p) => p.product_id === d.product_id)?.sku || "",
        product_name: mirrorDb.products.find((p) => p.product_id === d.product_id)?.product_name || ""
      }))
    }));
  },
  async createPurchase(userId, input) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query(
          "CALL sp_receive_purchase(?, ?, ?, ?, ?, ?, ?, @out_purchase_id)",
          [
            Number(input.supplier_id),
            input.purchase_date,
            Number(input.tax_amount || 0),
            Number(input.paid_amount || 0),
            input.notes || "",
            JSON.stringify(input.items),
            userId
          ]
        );
        const [[out]] = await conn.query("SELECT @out_purchase_id AS purchase_id");
        return { purchase_id: Number(out.purchase_id) };
      });
    }
    const id = mirrorDb.spReceivePurchase({
      supplier_id: Number(input.supplier_id),
      purchase_date: input.purchase_date,
      tax_amount: Number(input.tax_amount || 0),
      paid_amount: Number(input.paid_amount || 0),
      notes: input.notes || "",
      lines: input.items,
      created_by: userId
    });
    return { purchase_id: id };
  },
  // ---------------- CUSTOMERS, SALES & PAYMENTS ----------------
  async listCustomers() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query("SELECT * FROM vw_customer_balances ORDER BY customer_id DESC");
        return rows;
      });
    }
    return mirrorDb.customers.map((c) => {
      const invs = mirrorDb.salesInvoices.filter((i) => i.customer_id === c.customer_id);
      const total_invoiced = invs.reduce((acc, i) => acc + i.total_amount, 0);
      const total_paid = invs.reduce((acc, i) => acc + i.paid_amount, 0);
      return {
        ...c,
        invoice_count: invs.length,
        total_invoiced,
        total_paid,
        outstanding_balance: total_invoiced - total_paid
      };
    }).sort((a, b) => b.customer_id - a.customer_id);
  },
  async createCustomer(input) {
    if (!input.customer_name?.trim()) throw new AppError("Customer name is required.", 400);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query(
          "INSERT INTO customers (customer_name, email, phone, address, credit_limit) VALUES (?, ?, ?, ?, ?)",
          [input.customer_name.trim(), input.email || "", input.phone || "", input.address || "", Number(input.credit_limit || 0)]
        );
        const [rows] = await conn.query("SELECT * FROM vw_customer_balances WHERE customer_id = ?", [res.insertId]);
        return rows[0];
      });
    }
    const cust = {
      customer_id: Math.max(0, ...mirrorDb.customers.map((c) => c.customer_id)) + 1,
      customer_name: input.customer_name.trim(),
      email: input.email || "",
      phone: input.phone || "",
      address: input.address || "",
      credit_limit: Number(input.credit_limit || 0),
      is_active: 1
    };
    mirrorDb.customers.push(cust);
    return { ...cust, invoice_count: 0, total_invoiced: 0, total_paid: 0, outstanding_balance: 0 };
  },
  async listSalesInvoices() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [invoices] = await conn.query(
          `SELECT si.*, c.customer_name, c.email AS customer_email, c.phone AS customer_phone, c.address AS customer_address
           FROM sales_invoices si
           JOIN customers c ON c.customer_id = si.customer_id
           ORDER BY si.invoice_date DESC, si.invoice_id DESC`
        );
        const [details] = await conn.query(
          `SELECT sd.*, p.sku, p.product_name, p.unit
           FROM sales_details sd
           JOIN products p ON p.product_id = sd.product_id`
        );
        return invoices.map((inv) => ({
          ...inv,
          invoice_date: String(inv.invoice_date || ""),
          invoice_number: String(inv.invoice_number || ""),
          customer_name: String(inv.customer_name || ""),
          items: details.filter((d) => d.invoice_id === inv.invoice_id)
        }));
      });
    }
    return [...mirrorDb.salesInvoices].sort((a, b) => b.invoice_date.localeCompare(a.invoice_date) || b.invoice_id - a.invoice_id).map((inv) => {
      const cust = mirrorDb.customers.find((c) => c.customer_id === inv.customer_id);
      return {
        ...inv,
        customer_name: cust?.customer_name || "",
        customer_email: cust?.email || "",
        customer_phone: cust?.phone || "",
        customer_address: cust?.address || "",
        items: mirrorDb.salesDetails.filter((d) => d.invoice_id === inv.invoice_id).map((d) => {
          const p = mirrorDb.products.find((x) => x.product_id === d.product_id);
          return { ...d, sku: p?.sku || "", product_name: p?.product_name || "", unit: p?.unit || "pcs" };
        })
      };
    });
  },
  async createSalesInvoice(userId, input) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query(
          "CALL sp_create_sales_invoice(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @out_invoice_id)",
          [
            Number(input.customer_id),
            input.invoice_date,
            input.due_date || input.invoice_date,
            Number(input.discount_amount || 0),
            Number(input.tax_rate || 0),
            input.notes || "",
            JSON.stringify(input.items),
            userId,
            Number(input.initial_paid || 0),
            input.payment_method || "cash"
          ]
        );
        const [[out]] = await conn.query("SELECT @out_invoice_id AS invoice_id");
        return { invoice_id: Number(out.invoice_id) };
      });
    }
    const id = mirrorDb.spCreateSalesInvoice({
      customer_id: Number(input.customer_id),
      invoice_date: input.invoice_date,
      due_date: input.due_date || input.invoice_date,
      discount_amount: Number(input.discount_amount || 0),
      tax_rate: Number(input.tax_rate || 0),
      notes: input.notes || "",
      lines: input.items,
      created_by: userId,
      initial_paid: Number(input.initial_paid || 0),
      payment_method: input.payment_method || "cash"
    });
    return { invoice_id: id };
  },
  async listPayments() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query(
          `SELECT pay.*, si.invoice_number, c.customer_name
           FROM payments pay
           JOIN sales_invoices si ON si.invoice_id = pay.invoice_id
           JOIN customers c ON c.customer_id = pay.customer_id
           ORDER BY pay.payment_date DESC, pay.payment_id DESC`
        );
        return rows;
      });
    }
    return [...mirrorDb.payments].sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.payment_id - a.payment_id).map((p) => ({
      ...p,
      invoice_number: mirrorDb.salesInvoices.find((i) => i.invoice_id === p.invoice_id)?.invoice_number || "",
      customer_name: mirrorDb.customers.find((c) => c.customer_id === p.customer_id)?.customer_name || ""
    }));
  },
  async recordPayment(userId, input) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query("CALL sp_record_payment(?, ?, ?, ?, ?, ?, ?, @out_payment_id)", [
          Number(input.invoice_id),
          input.payment_date,
          Number(input.amount),
          input.payment_method || "bank_transfer",
          input.reference_no || "",
          input.notes || "",
          userId
        ]);
        const [[out]] = await conn.query("SELECT @out_payment_id AS payment_id");
        return { payment_id: Number(out.payment_id) };
      });
    }
    const id = mirrorDb.spRecordPayment({
      invoice_id: Number(input.invoice_id),
      payment_date: input.payment_date,
      amount: Number(input.amount),
      payment_method: input.payment_method || "bank_transfer",
      reference_no: input.reference_no || "",
      notes: input.notes || "",
      created_by: userId
    });
    return { payment_id: id };
  },
  // ---------------- HR, ATTENDANCE & LOANS ----------------
  async listDepartments() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query("SELECT * FROM departments ORDER BY department_name");
        return rows;
      });
    }
    return [...mirrorDb.departments].sort((a, b) => a.department_name.localeCompare(b.department_name));
  },
  async createDepartment(input) {
    if (!input.department_name?.trim()) throw new AppError("Department name is required.", 400);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query("INSERT INTO departments (department_name, description) VALUES (?, ?)", [
          input.department_name.trim(),
          input.description || ""
        ]);
        const [rows] = await conn.query("SELECT * FROM departments WHERE department_id = ?", [res.insertId]);
        return rows[0];
      });
    }
    if (mirrorDb.departments.some((d) => d.department_name.toLowerCase() === input.department_name.trim().toLowerCase())) {
      throw new AppError("Department already exists.", 409, "DUPLICATE_ENTRY");
    }
    const dept = {
      department_id: Math.max(0, ...mirrorDb.departments.map((d) => d.department_id)) + 1,
      department_name: input.department_name.trim(),
      description: input.description || "",
      is_active: 1
    };
    mirrorDb.departments.push(dept);
    return dept;
  },
  async listEmployees() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query(
          `SELECT e.*, d.department_name
           FROM employees e
           JOIN departments d ON d.department_id = e.department_id
           ORDER BY e.employee_code`
        );
        return rows;
      });
    }
    return [...mirrorDb.employees].sort((a, b) => a.employee_code.localeCompare(b.employee_code)).map((e) => ({
      ...e,
      department_name: mirrorDb.departments.find((d) => d.department_id === e.department_id)?.department_name || ""
    }));
  },
  async createEmployee(userId, input) {
    if (!input.employee_code?.trim() || !input.full_name?.trim() || !input.email?.trim()) {
      throw new AppError("Employee code, full name, and email are required.", 400);
    }
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [res] = await conn.query(
          `INSERT INTO employees (employee_code, department_id, full_name, email, phone, designation, hire_date)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            input.employee_code.trim().toUpperCase(),
            Number(input.department_id),
            input.full_name.trim(),
            input.email.trim().toLowerCase(),
            input.phone || "",
            input.designation?.trim() || "Associate",
            input.hire_date
          ]
        );
        const [rows] = await conn.query(
          `SELECT e.*, d.department_name FROM employees e JOIN departments d ON d.department_id = e.department_id WHERE e.employee_id = ?`,
          [res.insertId]
        );
        return rows[0];
      });
    }
    const code = input.employee_code.trim().toUpperCase();
    const email = input.email.trim().toLowerCase();
    if (mirrorDb.employees.some((e) => e.employee_code === code || e.email === email)) {
      throw new AppError("Employee code or email already exists.", 409, "DUPLICATE_ENTRY");
    }
    const emp = {
      employee_id: Math.max(0, ...mirrorDb.employees.map((e) => e.employee_id)) + 1,
      employee_code: code,
      department_id: Number(input.department_id),
      full_name: input.full_name.trim(),
      email,
      phone: input.phone || "",
      designation: input.designation?.trim() || "Associate",
      hire_date: input.hire_date,
      is_active: 1
    };
    mirrorDb.employees.push(emp);
    return { ...emp, department_name: mirrorDb.departments.find((d) => d.department_id === emp.department_id)?.department_name || "" };
  },
  async updateEmployee(userId, employeeId, input) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query(
          `UPDATE employees
           SET department_id = COALESCE(?, department_id),
               full_name = COALESCE(?, full_name),
               designation = COALESCE(?, designation),
               phone = COALESCE(?, phone),
               is_active = COALESCE(?, is_active)
           WHERE employee_id = ?`,
          [input.department_id ?? null, input.full_name ?? null, input.designation ?? null, input.phone ?? null, input.is_active ?? null, employeeId]
        );
        const [rows] = await conn.query("SELECT * FROM employees WHERE employee_id = ?", [employeeId]);
        if (!rows.length) throw new AppError("Employee not found.", 404, "NOT_FOUND");
        return rows[0];
      });
    }
    const emp = mirrorDb.employees.find((e) => e.employee_id === employeeId);
    if (!emp) throw new AppError("Employee not found.", 404, "NOT_FOUND");
    const oldVal = { full_name: emp.full_name, department_id: emp.department_id, designation: emp.designation, is_active: emp.is_active };
    if (input.department_id !== void 0) emp.department_id = Number(input.department_id);
    if (input.full_name !== void 0) emp.full_name = input.full_name.trim();
    if (input.designation !== void 0) emp.designation = input.designation.trim();
    if (input.phone !== void 0) emp.phone = input.phone.trim();
    if (input.is_active !== void 0) emp.is_active = Number(input.is_active);
    mirrorDb.addAudit(userId, "employees", emp.employee_id, "UPDATE", oldVal, {
      full_name: emp.full_name,
      department_id: emp.department_id,
      designation: emp.designation,
      is_active: emp.is_active
    });
    return emp;
  },
  async listAttendance(month) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query(
          `SELECT a.*, e.employee_code, e.full_name
           FROM attendance a
           JOIN employees e ON e.employee_id = a.employee_id
           WHERE DATE_FORMAT(a.attendance_date, '%Y-%m') = ?
           ORDER BY a.attendance_date, e.employee_code`,
          [month]
        );
        return rows;
      });
    }
    return mirrorDb.attendance.filter((a) => a.attendance_date.startsWith(month)).map((a) => {
      const e = mirrorDb.employees.find((x) => x.employee_id === a.employee_id);
      return { ...a, employee_code: e?.employee_code || "", full_name: e?.full_name || "" };
    });
  },
  async upsertAttendance(userId, input) {
    if (!Number(input.employee_id) || !input.attendance_date || !input.status) {
      throw new AppError("Employee ID, attendance date, and status are required.", 400, "VALIDATION_ERROR");
    }
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        if (input.strictInsert) {
          await conn.query(
            "INSERT INTO attendance (employee_id, attendance_date, status, remarks, recorded_by) VALUES (?, ?, ?, ?, ?)",
            [Number(input.employee_id), input.attendance_date, input.status, input.remarks || "", userId]
          );
        } else {
          await conn.query(
            `INSERT INTO attendance (employee_id, attendance_date, status, remarks, recorded_by)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks), recorded_by = VALUES(recorded_by)`,
            [Number(input.employee_id), input.attendance_date, input.status, input.remarks || "", userId]
          );
        }
        return { success: true };
      });
    }
    const existing = mirrorDb.attendance.find(
      (a) => a.employee_id === Number(input.employee_id) && a.attendance_date === input.attendance_date
    );
    if (existing) {
      if (input.strictInsert) {
        throw new AppError("Attendance for this employee and date is already recorded.", 409, "DUPLICATE_ENTRY");
      }
      existing.status = input.status;
      existing.remarks = input.remarks || "";
      existing.recorded_by = userId;
      return existing;
    }
    const row = {
      attendance_id: mirrorDb.attendance.length + 5e3,
      employee_id: Number(input.employee_id),
      attendance_date: input.attendance_date,
      status: input.status,
      remarks: input.remarks || "",
      recorded_by: userId
    };
    mirrorDb.attendance.push(row);
    return row;
  },
  async listLoans() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query(
          `SELECT l.*, e.employee_code, e.full_name
           FROM employee_loans l
           JOIN employees e ON e.employee_id = l.employee_id
           ORDER BY l.loan_id DESC`
        );
        return rows;
      });
    }
    return [...mirrorDb.employeeLoans].sort((a, b) => b.loan_id - a.loan_id).map((l) => {
      const e = mirrorDb.employees.find((x) => x.employee_id === l.employee_id);
      return { ...l, employee_code: e?.employee_code || "", full_name: e?.full_name || "" };
    });
  },
  async createLoan(userId, input) {
    if (Number(input.principal_amount) <= 0 || Number(input.monthly_installment) <= 0) {
      throw new AppError("Loan principal and installment must be positive.", 400);
    }
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [res] = await conn.query(
          `INSERT INTO employee_loans (employee_id, loan_date, principal_amount, monthly_installment, remaining_balance, status, reason, created_by)
           VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
          [Number(input.employee_id), input.loan_date, Number(input.principal_amount), Number(input.monthly_installment), Number(input.principal_amount), input.reason || "", userId]
        );
        const [rows] = await conn.query("SELECT * FROM employee_loans WHERE loan_id = ?", [res.insertId]);
        return rows[0];
      });
    }
    const loan = {
      loan_id: Math.max(0, ...mirrorDb.employeeLoans.map((l) => l.loan_id)) + 1,
      employee_id: Number(input.employee_id),
      loan_date: input.loan_date,
      principal_amount: Number(input.principal_amount),
      monthly_installment: Number(input.monthly_installment),
      remaining_balance: Number(input.principal_amount),
      status: "active",
      reason: input.reason || "",
      created_by: userId
    };
    mirrorDb.employeeLoans.push(loan);
    return loan;
  },
  // ---------------- PAYROLL ----------------
  async listSalaryStructures() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query(
          `SELECT ss.*, e.employee_code, e.full_name, d.department_name
           FROM salary_structures ss
           JOIN employees e ON e.employee_id = ss.employee_id
           JOIN departments d ON d.department_id = e.department_id
           ORDER BY e.employee_code`
        );
        return rows;
      });
    }
    return mirrorDb.salaryStructures.map((ss) => {
      const e = mirrorDb.employees.find((x) => x.employee_id === ss.employee_id);
      const d = mirrorDb.departments.find((x) => x.department_id === e?.department_id);
      return {
        ...ss,
        employee_code: e?.employee_code || "",
        full_name: e?.full_name || "",
        department_name: d?.department_name || ""
      };
    });
  },
  async upsertSalaryStructure(userId, employeeId, input) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query(
          `INSERT INTO salary_structures (employee_id, basic_salary, house_allowance, transport_allowance, medical_allowance, tax_rate, effective_from)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             basic_salary = VALUES(basic_salary),
             house_allowance = VALUES(house_allowance),
             transport_allowance = VALUES(transport_allowance),
             medical_allowance = VALUES(medical_allowance),
             tax_rate = VALUES(tax_rate),
             effective_from = VALUES(effective_from)`,
          [
            employeeId,
            Number(input.basic_salary),
            Number(input.house_allowance),
            Number(input.transport_allowance),
            Number(input.medical_allowance),
            Number(input.tax_rate),
            input.effective_from
          ]
        );
        return { success: true };
      });
    }
    const existing = mirrorDb.salaryStructures.find((s) => s.employee_id === employeeId);
    if (existing) {
      const oldVal = { ...existing };
      existing.basic_salary = Number(input.basic_salary);
      existing.house_allowance = Number(input.house_allowance);
      existing.transport_allowance = Number(input.transport_allowance);
      existing.medical_allowance = Number(input.medical_allowance);
      existing.tax_rate = Number(input.tax_rate);
      existing.effective_from = input.effective_from;
      mirrorDb.addAudit(userId, "salary_structures", existing.structure_id, "UPDATE", oldVal, { ...existing });
      return existing;
    }
    const rec = {
      structure_id: mirrorDb.salaryStructures.length + 10,
      employee_id: employeeId,
      basic_salary: Number(input.basic_salary),
      house_allowance: Number(input.house_allowance),
      transport_allowance: Number(input.transport_allowance),
      medical_allowance: Number(input.medical_allowance),
      tax_rate: Number(input.tax_rate),
      effective_from: input.effective_from
    };
    mirrorDb.salaryStructures.push(rec);
    return rec;
  },
  async listBonuses(month) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const sql = month ? `SELECT b.*, e.employee_code, e.full_name FROM bonuses b JOIN employees e ON e.employee_id = b.employee_id WHERE b.pay_month = ? ORDER BY b.bonus_id DESC` : `SELECT b.*, e.employee_code, e.full_name FROM bonuses b JOIN employees e ON e.employee_id = b.employee_id ORDER BY b.bonus_id DESC`;
        const [rows] = await conn.query(sql, month ? [month] : []);
        return rows;
      });
    }
    return mirrorDb.bonuses.filter((b) => !month ? true : b.pay_month === month).map((b) => {
      const e = mirrorDb.employees.find((x) => x.employee_id === b.employee_id);
      return { ...b, employee_code: e?.employee_code || "", full_name: e?.full_name || "" };
    });
  },
  async createBonus(userId, input) {
    if (Number(input.amount) <= 0) throw new AppError("Bonus amount must be positive.", 400);
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [res] = await conn.query(
          "INSERT INTO bonuses (employee_id, pay_month, amount, reason, created_by) VALUES (?, ?, ?, ?, ?)",
          [Number(input.employee_id), input.pay_month, Number(input.amount), input.reason, userId]
        );
        return { bonus_id: res.insertId };
      });
    }
    const rec = {
      bonus_id: mirrorDb.bonuses.length + 10,
      employee_id: Number(input.employee_id),
      pay_month: input.pay_month,
      amount: Number(input.amount),
      reason: input.reason,
      created_by: userId
    };
    mirrorDb.bonuses.push(rec);
    return rec;
  },
  async listDeductions(month) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const sql = month ? `SELECT d.*, e.employee_code, e.full_name FROM deductions d JOIN employees e ON e.employee_id = d.employee_id WHERE d.pay_month = ? ORDER BY d.deduction_id DESC` : `SELECT d.*, e.employee_code, e.full_name FROM deductions d JOIN employees e ON e.employee_id = d.employee_id ORDER BY d.deduction_id DESC`;
        const [rows] = await conn.query(sql, month ? [month] : []);
        return rows;
      });
    }
    return mirrorDb.deductions.filter((d) => !month ? true : d.pay_month === month).map((d) => {
      const e = mirrorDb.employees.find((x) => x.employee_id === d.employee_id);
      return { ...d, employee_code: e?.employee_code || "", full_name: e?.full_name || "" };
    });
  },
  async createDeduction(userId, input) {
    if (Number(input.amount) <= 0) throw new AppError("Deduction amount must be positive.", 400);
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [res] = await conn.query(
          "INSERT INTO deductions (employee_id, pay_month, amount, reason, created_by) VALUES (?, ?, ?, ?, ?)",
          [Number(input.employee_id), input.pay_month, Number(input.amount), input.reason, userId]
        );
        return { deduction_id: res.insertId };
      });
    }
    const rec = {
      deduction_id: mirrorDb.deductions.length + 10,
      employee_id: Number(input.employee_id),
      pay_month: input.pay_month,
      amount: Number(input.amount),
      reason: input.reason,
      created_by: userId
    };
    mirrorDb.deductions.push(rec);
    return rec;
  },
  async listPayroll(month) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const sql = month ? `SELECT p.*, e.employee_code, e.full_name, e.designation, d.department_name
             FROM payroll p
             JOIN employees e ON e.employee_id = p.employee_id
             JOIN departments d ON d.department_id = e.department_id
             WHERE p.pay_month = ?
             ORDER BY e.employee_code` : `SELECT p.*, e.employee_code, e.full_name, e.designation, d.department_name
             FROM payroll p
             JOIN employees e ON e.employee_id = p.employee_id
             JOIN departments d ON d.department_id = e.department_id
             ORDER BY p.pay_month DESC, e.employee_code`;
        const [rows] = await conn.query(sql, month ? [month] : []);
        return rows;
      });
    }
    return mirrorDb.payroll.filter((p) => !month ? true : p.pay_month === month).map((p) => {
      const e = mirrorDb.employees.find((x) => x.employee_id === p.employee_id);
      const d = mirrorDb.departments.find((x) => x.department_id === e?.department_id);
      return {
        ...p,
        employee_code: e?.employee_code || "",
        full_name: e?.full_name || "",
        designation: e?.designation || "",
        department_name: d?.department_name || ""
      };
    });
  },
  async generatePayroll(userId, payMonth) {
    if (!/^\d{4}-\d{2}$/.test(payMonth)) {
      throw new AppError("Pay month must be formatted as YYYY-MM.", 400);
    }
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query("CALL sp_generate_monthly_payroll(?, ?)", [payMonth, userId]);
        return this.listPayroll(payMonth);
      });
    }
    mirrorDb.spGenerateMonthlyPayroll(payMonth, userId);
    return this.listPayroll(payMonth);
  },
  async transitionPayrollStatus(userId, payrollId, targetStatus) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [[row2]] = await conn.query("SELECT * FROM payroll WHERE payroll_id = ?", [payrollId]);
        if (!row2) throw new AppError("Payroll record not found.", 404, "NOT_FOUND");
        if (targetStatus === "approved") {
          await conn.query("UPDATE payroll SET status = ?, approved_by = ? WHERE payroll_id = ?", ["approved", userId, payrollId]);
        } else {
          await conn.query("UPDATE payroll SET status = ?, locked_by = ? WHERE payroll_id = ?", ["locked", userId, payrollId]);
          const gross = Number(row2.gross_salary);
          const net = Number(row2.net_salary);
          const taxAndDed = Math.round((gross - net) * 100) / 100;
          const lines = [
            { account_code: "5100", debit: gross, credit: 0 },
            { account_code: "1000", debit: 0, credit: net }
          ];
          if (taxAndDed > 0) {
            lines.push({ account_code: "2200", debit: 0, credit: taxAndDed });
          }
          await conn.query("CALL sp_post_journal_entry(CURDATE(), ?, ?, ?, ?, ?, @je_id)", [
            "payroll",
            payrollId,
            `Payroll disbursement ${row2.pay_month} (Employee #${row2.employee_id})`,
            JSON.stringify(lines),
            userId
          ]);
        }
        return { success: true };
      });
    }
    const row = mirrorDb.payroll.find((p) => p.payroll_id === payrollId);
    if (!row) throw new AppError("Payroll record not found.", 404, "NOT_FOUND");
    if (row.status === "locked") {
      throw new AppError("Locked payroll records cannot be modified.", 400, "BUSINESS_RULE_VIOLATION");
    }
    const oldVal = { ...row };
    if (targetStatus === "approved") {
      row.status = "approved";
      row.approved_by = userId;
    } else {
      row.status = "locked";
      row.locked_by = userId;
      const taxAndDed = Math.round((row.gross_salary - row.net_salary) * 100) / 100;
      const lines = [
        { account_code: "5100", debit: row.gross_salary, credit: 0 },
        { account_code: "1000", debit: 0, credit: row.net_salary }
      ];
      if (taxAndDed > 0) {
        lines.push({ account_code: "2200", debit: 0, credit: taxAndDed });
      }
      mirrorDb.spPostJournalEntry({
        entry_date: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        reference_type: "payroll",
        reference_id: row.payroll_id,
        description: `Payroll disbursement ${row.pay_month} (Employee #${row.employee_id})`,
        lines,
        created_by: userId
      });
      if (row.loan_deduction > 0) {
        const loan = mirrorDb.employeeLoans.find((l) => l.employee_id === row.employee_id && l.status === "active");
        if (loan) {
          loan.remaining_balance = Math.max(0, loan.remaining_balance - row.loan_deduction);
          if (loan.remaining_balance === 0) loan.status = "closed";
        }
      }
    }
    mirrorDb.addAudit(userId, "payroll", row.payroll_id, "UPDATE", oldVal, { ...row });
    return row;
  },
  // ---------------- ACCOUNTING & REPORTS ----------------
  async listAccounts() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query("SELECT * FROM vw_trial_balance ORDER BY account_code");
        return rows;
      });
    }
    return mirrorDb.accounts.map((a) => {
      const lines = mirrorDb.journalDetails.filter((d) => d.account_id === a.account_id);
      const total_debit = Math.round(lines.reduce((acc, d) => acc + d.debit, 0) * 100) / 100;
      const total_credit = Math.round(lines.reduce((acc, d) => acc + d.credit, 0) * 100) / 100;
      const isDebitNormal = a.account_type === "asset" || a.account_type === "expense";
      const net_balance = Math.round((isDebitNormal ? total_debit - total_credit : total_credit - total_debit) * 100) / 100;
      return { ...a, total_debit, total_credit, net_balance };
    });
  },
  async createAccount(input) {
    if (!input.account_code?.trim() || !input.account_name?.trim()) {
      throw new AppError("Account code and name are required.", 400);
    }
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query(
          "INSERT INTO accounts (account_code, account_name, account_type, parent_account_id) VALUES (?, ?, ?, ?)",
          [input.account_code.trim(), input.account_name.trim(), input.account_type, input.parent_account_id || null]
        );
        return { account_id: res.insertId };
      });
    }
    if (mirrorDb.accounts.some((a) => a.account_code === input.account_code.trim())) {
      throw new AppError("Account code already exists.", 409, "DUPLICATE_ENTRY");
    }
    const acc = {
      account_id: Math.max(0, ...mirrorDb.accounts.map((a) => a.account_id)) + 1,
      account_code: input.account_code.trim(),
      account_name: input.account_name.trim(),
      account_type: input.account_type,
      parent_account_id: input.parent_account_id ? Number(input.parent_account_id) : null,
      is_active: 1
    };
    mirrorDb.accounts.push(acc);
    return acc;
  },
  async listExpenses() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query(
          `SELECT ex.*, ea.account_name AS expense_account_name, pa.account_name AS payment_account_name
           FROM expenses ex
           JOIN accounts ea ON ea.account_id = ex.expense_account_id
           JOIN accounts pa ON pa.account_id = ex.payment_account_id
           ORDER BY ex.expense_date DESC, ex.expense_id DESC`
        );
        return rows;
      });
    }
    return [...mirrorDb.expenses].sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.expense_id - a.expense_id).map((ex) => ({
      ...ex,
      expense_account_name: mirrorDb.accounts.find((a) => a.account_id === ex.expense_account_id)?.account_name || "",
      payment_account_name: mirrorDb.accounts.find((a) => a.account_id === ex.payment_account_id)?.account_name || ""
    }));
  },
  async createExpense(userId, input) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query("CALL sp_record_expense(?, ?, ?, ?, ?, ?, ?, @out_expense_id)", [
          input.expense_date,
          Number(input.expense_account_id),
          Number(input.payment_account_id),
          Number(input.amount),
          input.vendor_name || "",
          input.description,
          userId
        ]);
        const [[out]] = await conn.query("SELECT @out_expense_id AS expense_id");
        return { expense_id: Number(out.expense_id) };
      });
    }
    const id = mirrorDb.spRecordExpense({
      expense_date: input.expense_date,
      expense_account_id: Number(input.expense_account_id),
      payment_account_id: Number(input.payment_account_id),
      amount: Number(input.amount),
      vendor_name: input.vendor_name || "",
      description: input.description,
      created_by: userId
    });
    return { expense_id: id };
  },
  async listJournalEntries() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [entries] = await conn.query(
          `SELECT je.*, u.full_name AS created_by_name
           FROM journal_entries je
           JOIN users u ON u.user_id = je.created_by
           ORDER BY je.entry_date DESC, je.journal_entry_id DESC`
        );
        const [lines] = await conn.query(
          `SELECT jed.*, a.account_code, a.account_name
           FROM journal_entry_details jed
           JOIN accounts a ON a.account_id = jed.account_id`
        );
        return entries.map((je) => ({
          ...je,
          lines: lines.filter((l) => l.journal_entry_id === je.journal_entry_id)
        }));
      });
    }
    return [...mirrorDb.journalEntries].sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.journal_entry_id - a.journal_entry_id).map((je) => ({
      ...je,
      created_by_name: mirrorDb.users.find((u) => u.user_id === je.created_by)?.full_name || "System",
      lines: mirrorDb.journalDetails.filter((l) => l.journal_entry_id === je.journal_entry_id).map((l) => {
        const acc = mirrorDb.accounts.find((a) => a.account_id === l.account_id);
        return { ...l, account_code: acc?.account_code || "", account_name: acc?.account_name || "" };
      })
    }));
  },
  async postManualJournalEntry(userId, input) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query("CALL sp_post_journal_entry(?, ?, NULL, ?, ?, ?, @out_je_id)", [
          input.entry_date,
          "manual",
          input.description,
          JSON.stringify(input.lines),
          userId
        ]);
        const [[out]] = await conn.query("SELECT @out_je_id AS journal_entry_id");
        return { journal_entry_id: Number(out.journal_entry_id) };
      });
    }
    const id = mirrorDb.spPostJournalEntry({
      entry_date: input.entry_date,
      reference_type: "manual",
      reference_id: null,
      description: input.description,
      lines: input.lines,
      created_by: userId
    });
    return { journal_entry_id: id };
  },
  async getTrialBalance(fromDate, toDate) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [resultSets] = await conn.query("CALL sp_trial_balance(?, ?)", [fromDate, toDate]);
        return resultSets[0] || [];
      });
    }
    const filteredIds = new Set(
      mirrorDb.journalEntries.filter((je) => je.entry_date >= fromDate && je.entry_date <= toDate).map((je) => je.journal_entry_id)
    );
    return mirrorDb.accounts.map((a) => {
      const lines = mirrorDb.journalDetails.filter(
        (d) => d.account_id === a.account_id && filteredIds.has(d.journal_entry_id)
      );
      const total_debit = Math.round(lines.reduce((acc, d) => acc + d.debit, 0) * 100) / 100;
      const total_credit = Math.round(lines.reduce((acc, d) => acc + d.credit, 0) * 100) / 100;
      const isDebitNormal = a.account_type === "asset" || a.account_type === "expense";
      const net_balance = Math.round((isDebitNormal ? total_debit - total_credit : total_credit - total_debit) * 100) / 100;
      return {
        account_id: a.account_id,
        account_code: a.account_code,
        account_name: a.account_name,
        account_type: a.account_type,
        total_debit,
        total_credit,
        net_balance
      };
    });
  },
  // ---------------- ADMIN: USERS, ROLES, AUDIT & GLOBAL SEARCH ----------------
  async listUsers() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query(
          `SELECT u.user_id, u.role_id, r.role_name, u.username, u.email, u.full_name, u.is_active, u.created_at
           FROM users u
           JOIN roles r ON r.role_id = u.role_id
           ORDER BY u.user_id`
        );
        return rows;
      });
    }
    return mirrorDb.users.map((u) => ({
      user_id: u.user_id,
      role_id: u.role_id,
      role_name: mirrorDb.roles.find((r) => r.role_id === u.role_id)?.role_name || "",
      username: u.username,
      email: u.email,
      full_name: u.full_name,
      is_active: u.is_active,
      created_at: u.created_at
    }));
  },
  async createUser(input) {
    if (!input.username?.trim() || !input.email?.trim() || !input.password || input.password.length < 6) {
      throw new AppError("Username, email, and a password of at least 6 characters are required.", 400);
    }
    const passwordHash = await bcrypt.hash(input.password, 10);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query(
          "INSERT INTO users (role_id, username, email, full_name, password_hash) VALUES (?, ?, ?, ?, ?)",
          [Number(input.role_id), input.username.trim(), input.email.trim().toLowerCase(), input.full_name.trim(), passwordHash]
        );
        return { user_id: res.insertId };
      });
    }
    const email = input.email.trim().toLowerCase();
    const username = input.username.trim();
    if (mirrorDb.users.some((u2) => u2.email === email || u2.username === username)) {
      throw new AppError("Username or email already exists.", 409, "DUPLICATE_ENTRY");
    }
    const u = {
      user_id: Math.max(0, ...mirrorDb.users.map((x) => x.user_id)) + 1,
      role_id: Number(input.role_id),
      username,
      email,
      full_name: input.full_name.trim(),
      password_hash: passwordHash,
      is_active: 1,
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    mirrorDb.users.push(u);
    return { user_id: u.user_id };
  },
  async updateUser(targetUserId, input) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        await conn.query(
          `UPDATE users SET role_id = COALESCE(?, role_id), is_active = COALESCE(?, is_active), full_name = COALESCE(?, full_name) WHERE user_id = ?`,
          [input.role_id ?? null, input.is_active ?? null, input.full_name ?? null, targetUserId]
        );
        return { success: true };
      });
    }
    const u = mirrorDb.users.find((x) => x.user_id === targetUserId);
    if (!u) throw new AppError("User not found.", 404, "NOT_FOUND");
    if (input.role_id !== void 0) u.role_id = Number(input.role_id);
    if (input.is_active !== void 0) u.is_active = Number(input.is_active);
    if (input.full_name !== void 0) u.full_name = input.full_name.trim();
    return { success: true };
  },
  async listRolesAndPermissions() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [roles] = await conn.query("SELECT * FROM roles ORDER BY role_id");
        const [permissions] = await conn.query("SELECT * FROM permissions ORDER BY permission_id");
        const [mappings] = await conn.query("SELECT * FROM role_permissions");
        return { roles, permissions, mappings };
      });
    }
    return {
      roles: mirrorDb.roles,
      permissions: mirrorDb.permissions,
      mappings: mirrorDb.rolePermissions
    };
  },
  async updateRolePermissions(roleId, permissionIds) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        await conn.beginTransaction();
        try {
          await conn.query("DELETE FROM role_permissions WHERE role_id = ?", [roleId]);
          for (const pid of permissionIds) {
            await conn.query("INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)", [roleId, Number(pid)]);
          }
          await conn.commit();
          return { success: true };
        } catch (err) {
          await conn.rollback();
          throw err;
        }
      });
    }
    mirrorDb.rolePermissions = mirrorDb.rolePermissions.filter((rp) => rp.role_id !== roleId);
    for (const pid of permissionIds) {
      mirrorDb.rolePermissions.push({ role_id: roleId, permission_id: Number(pid) });
    }
    return { success: true };
  },
  async listAuditLogs(filters) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        let sql = `SELECT al.*, u.username, u.full_name
                   FROM audit_logs al
                   LEFT JOIN users u ON u.user_id = al.user_id
                   WHERE 1=1`;
        const params = [];
        if (filters.table) {
          sql += " AND al.table_name = ?";
          params.push(filters.table);
        }
        if (filters.action) {
          sql += " AND al.action = ?";
          params.push(filters.action);
        }
        if (filters.from) {
          sql += " AND DATE(al.changed_at) >= ?";
          params.push(filters.from);
        }
        if (filters.to) {
          sql += " AND DATE(al.changed_at) <= ?";
          params.push(filters.to);
        }
        sql += " ORDER BY al.audit_id DESC LIMIT 200";
        const [rows] = await conn.query(sql, params);
        return rows;
      });
    }
    return mirrorDb.auditLogs.filter((al) => {
      if (filters.table && al.table_name !== filters.table) return false;
      if (filters.action && al.action !== filters.action) return false;
      if (filters.from && al.changed_at.slice(0, 10) < filters.from) return false;
      if (filters.to && al.changed_at.slice(0, 10) > filters.to) return false;
      return true;
    }).map((al) => {
      const u = mirrorDb.users.find((x) => x.user_id === al.user_id);
      return { ...al, username: u?.username || "system", full_name: u?.full_name || "System" };
    });
  },
  async globalSearch(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const products = (await this.listProducts()).filter((p) => String(p.product_name).toLowerCase().includes(q) || String(p.sku).toLowerCase().includes(q)).slice(0, 4).map((p) => ({ type: "Product", label: `${p.sku} \xB7 ${p.product_name}`, path: "/inventory/products" }));
    const customers = (await this.listCustomers()).filter((c) => String(c.customer_name).toLowerCase().includes(q)).slice(0, 4).map((c) => ({ type: "Customer", label: String(c.customer_name), path: "/sales/customers" }));
    const invoices = (await this.listSalesInvoices()).filter((i) => String(i.invoice_number).toLowerCase().includes(q) || String(i.customer_name).toLowerCase().includes(q)).slice(0, 4).map((i) => ({ type: "Invoice", label: `${i.invoice_number} \xB7 ${i.customer_name}`, path: "/sales/invoices" }));
    const employees = (await this.listEmployees()).filter((e) => String(e.full_name).toLowerCase().includes(q) || String(e.employee_code).toLowerCase().includes(q)).slice(0, 4).map((e) => ({ type: "Employee", label: `${e.employee_code} \xB7 ${e.full_name}`, path: "/people/employees" }));
    return [...products, ...invoices, ...customers, ...employees].slice(0, 10);
  },
  getFirmEnvironment() {
    return firmEnvironmentState;
  },
  updateFirmEnvironment(patch) {
    firmEnvironmentState = {
      ...firmEnvironmentState,
      ...patch,
      firmName: patch.firmName !== void 0 ? patch.firmName.trim() || "UnifiedBiz" : firmEnvironmentState.firmName,
      enabledModules: {
        ...firmEnvironmentState.enabledModules,
        ...patch.enabledModules || {}
      }
    };
    return firmEnvironmentState;
  },
  async registerFirm(input) {
    if (!input.firmName?.trim()) {
      throw new AppError("Firm name is required.", 400, "VALIDATION_ERROR");
    }
    if (!input.adminFullName?.trim() || !input.adminUsername?.trim() || !input.adminEmail?.trim()) {
      throw new AppError("Admin full name, username, and email are required.", 400, "VALIDATION_ERROR");
    }
    if (!input.adminPassword || input.adminPassword.length < 6) {
      throw new AppError("Password must be at least 6 characters.", 400, "VALIDATION_ERROR");
    }
    const created = await this.createUser({
      role_id: 1,
      username: input.adminUsername.trim(),
      email: input.adminEmail.trim().toLowerCase(),
      full_name: input.adminFullName.trim(),
      password: input.adminPassword
    });
    const environment = this.updateFirmEnvironment({
      firmName: input.firmName.trim(),
      industry: input.industry?.trim() || "General",
      contactEmail: input.contactEmail?.trim() || input.adminEmail.trim().toLowerCase(),
      address: input.address?.trim() || "",
      taxId: input.taxId?.trim() || "",
      currency: input.currency || "PKR",
      theme: input.theme === "dark" ? "dark" : "light",
      fiscalYearStart: input.fiscalYearStart || "07",
      enabledModules: {
        sales: input.enabledModules?.sales ?? true,
        inventory: input.enabledModules?.inventory ?? true,
        purchasing: input.enabledModules?.purchasing ?? true,
        people: input.enabledModules?.people ?? true,
        accounting: input.enabledModules?.accounting ?? true
      }
    });
    const authUser = await this.findUserForLogin(input.adminEmail.trim().toLowerCase());
    return { userId: created.user_id, authUser, environment };
  }
};

// backend/src/routes/accounting.routes.ts
var accountingRouter = Router();
accountingRouter.get("/accounts", requireAuth, requirePermission("accounting.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listAccounts());
  } catch (err) {
    next(err);
  }
});
accountingRouter.post("/accounts", requireAuth, requirePermission("accounting.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createAccount(req.body));
  } catch (err) {
    next(err);
  }
});
accountingRouter.get("/expenses", requireAuth, requirePermission("accounting.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listExpenses());
  } catch (err) {
    next(err);
  }
});
accountingRouter.post("/expenses", requireAuth, requirePermission("accounting.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createExpense(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});
accountingRouter.get("/journal-entries", requireAuth, requirePermission("accounting.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listJournalEntries());
  } catch (err) {
    next(err);
  }
});
accountingRouter.post("/journal-entries", requireAuth, requirePermission("accounting.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.postManualJournalEntry(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});
accountingRouter.get("/reports/trial-balance", requireAuth, requirePermission("reports.view"), async (req, res, next) => {
  try {
    const from = String(req.query.from || "2026-01-01");
    const to = String(req.query.to || "2099-12-31");
    res.json(await dataService.getTrialBalance(from, to));
  } catch (err) {
    next(err);
  }
});
accountingRouter.get("/reports/profit-loss", requireAuth, requirePermission("reports.view"), async (req, res, next) => {
  try {
    const from = String(req.query.from || "2026-01-01");
    const to = String(req.query.to || "2099-12-31");
    const rows = await dataService.getTrialBalance(from, to);
    const revenue = rows.filter((r) => r.account_type === "revenue");
    const expenses = rows.filter((r) => r.account_type === "expense");
    const totalRevenue = revenue.reduce((acc, r) => acc + Number(r.net_balance), 0);
    const totalExpenses = expenses.reduce((acc, r) => acc + Number(r.net_balance), 0);
    res.json({
      from,
      to,
      revenue,
      expenses,
      totalRevenue,
      totalExpenses,
      netProfit: Math.round((totalRevenue - totalExpenses) * 100) / 100
    });
  } catch (err) {
    next(err);
  }
});
accountingRouter.get("/reports/sales", requireAuth, requirePermission("reports.view"), async (req, res, next) => {
  try {
    const from = String(req.query.from || "2026-01-01");
    const to = String(req.query.to || "2099-12-31");
    const invoices = await dataService.listSalesInvoices();
    res.json(invoices.filter((i) => String(i.invoice_date) >= from && String(i.invoice_date) <= to));
  } catch (err) {
    next(err);
  }
});
accountingRouter.get("/reports/stock", requireAuth, requirePermission("reports.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listProducts());
  } catch (err) {
    next(err);
  }
});
accountingRouter.get("/reports/payroll", requireAuth, requirePermission("reports.view"), async (req, res, next) => {
  try {
    const month = req.query.month ? String(req.query.month) : void 0;
    res.json(await dataService.listPayroll(month));
  } catch (err) {
    next(err);
  }
});

// backend/src/routes/admin.routes.ts
import { Router as Router2 } from "express";
var adminRouter = Router2();
adminRouter.get("/dashboard", requireAuth, requirePermission("dashboard.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.getDashboard());
  } catch (err) {
    next(err);
  }
});
adminRouter.get("/search", requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || "");
    res.json(await dataService.globalSearch(q));
  } catch (err) {
    next(err);
  }
});
adminRouter.get("/users", requireAuth, requirePermission("admin.users"), async (_req, res, next) => {
  try {
    res.json(await dataService.listUsers());
  } catch (err) {
    next(err);
  }
});
adminRouter.post("/users", requireAuth, requirePermission("admin.users"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createUser(req.body));
  } catch (err) {
    next(err);
  }
});
adminRouter.put("/users/:id", requireAuth, requirePermission("admin.users"), async (req, res, next) => {
  try {
    res.json(await dataService.updateUser(Number(req.params.id), req.body));
  } catch (err) {
    next(err);
  }
});
adminRouter.get("/roles", requireAuth, requirePermission("admin.users"), async (_req, res, next) => {
  try {
    res.json(await dataService.listRolesAndPermissions());
  } catch (err) {
    next(err);
  }
});
adminRouter.put("/roles/:id/permissions", requireAuth, requirePermission("admin.users"), async (req, res, next) => {
  try {
    res.json(await dataService.updateRolePermissions(Number(req.params.id), req.body.permissionIds || []));
  } catch (err) {
    next(err);
  }
});
adminRouter.get("/audit-logs", requireAuth, requirePermission("admin.audit"), async (req, res, next) => {
  try {
    res.json(
      await dataService.listAuditLogs({
        table: req.query.table ? String(req.query.table) : void 0,
        action: req.query.action ? String(req.query.action) : void 0,
        from: req.query.from ? String(req.query.from) : void 0,
        to: req.query.to ? String(req.query.to) : void 0
      })
    );
  } catch (err) {
    next(err);
  }
});
adminRouter.get("/environment", requireAuth, (_req, res) => {
  res.json(dataService.getFirmEnvironment());
});
adminRouter.put("/environment", requireAuth, requirePermission("admin.users"), (req, res) => {
  res.json(dataService.updateFirmEnvironment(req.body || {}));
});

// backend/src/routes/auth.routes.ts
import bcrypt2 from "bcryptjs";
import { Router as Router3 } from "express";
var authRouter = Router3();
authRouter.post("/login", async (req, res, next) => {
  try {
    const identifier = String(req.body?.email || req.body?.username || "").trim();
    const password = String(req.body?.password || "");
    if (!identifier || !password) {
      throw new AppError("Email/username and password are required.", 400, "VALIDATION_ERROR");
    }
    const user = await dataService.findUserForLogin(identifier);
    if (!user || !user.isActive) {
      throw new AppError("Invalid credentials or inactive account.", 401, "INVALID_CREDENTIALS");
    }
    const ok = await bcrypt2.compare(password, user.passwordHash);
    if (!ok) {
      throw new AppError("Invalid credentials or inactive account.", 401, "INVALID_CREDENTIALS");
    }
    const authUser = {
      userId: user.userId,
      roleId: user.roleId,
      roleName: user.roleName,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      permissions: user.permissions
    };
    const token = signAuthToken(authUser);
    res.json({ token, user: authUser });
  } catch (err) {
    next(err);
  }
});
authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user, environment: dataService.getFirmEnvironment() });
});
authRouter.post("/register-firm", async (req, res, next) => {
  try {
    const result = await dataService.registerFirm(req.body || {});
    if (!result.authUser) {
      throw new AppError("Unable to load newly created admin user.", 500, "INTERNAL_ERROR");
    }
    const authUser = {
      userId: result.authUser.userId,
      roleId: result.authUser.roleId,
      roleName: result.authUser.roleName,
      username: result.authUser.username,
      fullName: result.authUser.fullName,
      email: result.authUser.email,
      permissions: result.authUser.permissions
    };
    const token = signAuthToken(authUser);
    res.status(201).json({ token, user: authUser, environment: result.environment });
  } catch (err) {
    next(err);
  }
});

// backend/src/routes/commerce.routes.ts
import { Router as Router4 } from "express";
var commerceRouter = Router4();
commerceRouter.get("/suppliers", requireAuth, requirePermission("purchasing.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listSuppliers());
  } catch (err) {
    next(err);
  }
});
commerceRouter.post("/suppliers", requireAuth, requirePermission("purchasing.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createSupplier(req.body));
  } catch (err) {
    next(err);
  }
});
commerceRouter.get("/purchases", requireAuth, requirePermission("purchasing.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listPurchases());
  } catch (err) {
    next(err);
  }
});
commerceRouter.post("/purchases", requireAuth, requirePermission("purchasing.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createPurchase(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});
commerceRouter.get("/customers", requireAuth, requirePermission("sales.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listCustomers());
  } catch (err) {
    next(err);
  }
});
commerceRouter.post("/customers", requireAuth, requirePermission("sales.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createCustomer(req.body));
  } catch (err) {
    next(err);
  }
});
commerceRouter.get("/sales", requireAuth, requirePermission("sales.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listSalesInvoices());
  } catch (err) {
    next(err);
  }
});
commerceRouter.post("/sales", requireAuth, requirePermission("sales.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createSalesInvoice(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});
commerceRouter.get("/payments", requireAuth, requirePermission("sales.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listPayments());
  } catch (err) {
    next(err);
  }
});
commerceRouter.post("/payments", requireAuth, requirePermission("sales.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.recordPayment(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});

// backend/src/routes/hrPayroll.routes.ts
import { Router as Router5 } from "express";
var hrPayrollRouter = Router5();
hrPayrollRouter.get("/departments", requireAuth, requirePermission("hr.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listDepartments());
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.post("/departments", requireAuth, requirePermission("hr.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createDepartment(req.body));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.get("/employees", requireAuth, requirePermission("hr.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listEmployees());
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.post("/employees", requireAuth, requirePermission("hr.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createEmployee(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.put("/employees/:id", requireAuth, requirePermission("hr.manage"), async (req, res, next) => {
  try {
    res.json(await dataService.updateEmployee(req.user.userId, Number(req.params.id), req.body));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.get("/attendance", requireAuth, requirePermission("hr.view"), async (req, res, next) => {
  try {
    const month = String(req.query.month || (/* @__PURE__ */ new Date()).toISOString().slice(0, 7));
    res.json(await dataService.listAttendance(month));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.post("/attendance", requireAuth, requirePermission("hr.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.upsertAttendance(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.get("/loans", requireAuth, requirePermission("hr.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listLoans());
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.post("/loans", requireAuth, requirePermission("hr.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createLoan(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.get("/salary-structures", requireAuth, requirePermission("payroll.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listSalaryStructures());
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.put("/salary-structures/:employeeId", requireAuth, requirePermission("payroll.manage"), async (req, res, next) => {
  try {
    res.json(await dataService.upsertSalaryStructure(req.user.userId, Number(req.params.employeeId), req.body));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.get("/bonuses", requireAuth, requirePermission("payroll.view"), async (req, res, next) => {
  try {
    res.json(await dataService.listBonuses(req.query.month ? String(req.query.month) : void 0));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.post("/bonuses", requireAuth, requirePermission("payroll.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createBonus(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.get("/deductions", requireAuth, requirePermission("payroll.view"), async (req, res, next) => {
  try {
    res.json(await dataService.listDeductions(req.query.month ? String(req.query.month) : void 0));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.post("/deductions", requireAuth, requirePermission("payroll.manage"), async (req, res, next) => {
  try {
    res.status(201).json(await dataService.createDeduction(req.user.userId, req.body));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.get("/payroll", requireAuth, requirePermission("payroll.view"), async (req, res, next) => {
  try {
    res.json(await dataService.listPayroll(req.query.month ? String(req.query.month) : void 0));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.post("/payroll/generate", requireAuth, requirePermission("payroll.manage"), async (req, res, next) => {
  try {
    res.json(await dataService.generatePayroll(req.user.userId, String(req.body.pay_month)));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.post("/payroll/:id/approve", requireAuth, requirePermission("payroll.manage"), async (req, res, next) => {
  try {
    res.json(await dataService.transitionPayrollStatus(req.user.userId, Number(req.params.id), "approved"));
  } catch (err) {
    next(err);
  }
});
hrPayrollRouter.post("/payroll/:id/lock", requireAuth, requirePermission("payroll.manage"), async (req, res, next) => {
  try {
    res.json(await dataService.transitionPayrollStatus(req.user.userId, Number(req.params.id), "locked"));
  } catch (err) {
    next(err);
  }
});

// backend/src/routes/inventory.routes.ts
import { Router as Router6 } from "express";
var inventoryRouter = Router6();
inventoryRouter.get("/categories", requireAuth, requirePermission("inventory.view"), async (_req, res, next) => {
  try {
    res.json(await dataService.listCategories());
  } catch (err) {
    next(err);
  }
});
inventoryRouter.post("/categories", requireAuth, requirePermission("inventory.manage"), async (req, res, next) => {
  try {
    const created = await dataService.createCategory(req.body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});
inventoryRouter.get("/products", requireAuth, requirePermission("inventory.view"), async (req, res, next) => {
  try {
    const products = await dataService.listProducts();
    const canSeeCost = req.user?.permissions.includes("inventory.manage") || req.user?.permissions.includes("accounting.view");
    if (!canSeeCost) {
      res.json(
        products.map(({ cost_price: _cp, stock_value: _sv, reorder_level: _rl, ...rest }) => rest)
      );
      return;
    }
    res.json(products);
  } catch (err) {
    next(err);
  }
});
inventoryRouter.post("/products", requireAuth, requirePermission("inventory.manage"), async (req, res, next) => {
  try {
    const created = await dataService.createProduct(req.user.userId, req.body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});
inventoryRouter.put("/products/:id", requireAuth, requirePermission("inventory.manage"), async (req, res, next) => {
  try {
    const updated = await dataService.updateProduct(req.user.userId, Number(req.params.id), req.body);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});
inventoryRouter.get("/stock", requireAuth, requirePermission("inventory.view"), async (req, res, next) => {
  try {
    const pid = req.query.productId ? Number(req.query.productId) : void 0;
    res.json(await dataService.listStockMovements(pid));
  } catch (err) {
    next(err);
  }
});
inventoryRouter.post("/stock/adjust", requireAuth, requirePermission("inventory.manage"), async (req, res, next) => {
  try {
    const result = await dataService.adjustStock(req.user.userId, req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// backend/src/app.ts
function createApp() {
  const app2 = express();
  app2.use(
    cors({
      origin: true,
      credentials: false
    })
  );
  app2.use(express.json({ limit: "2mb" }));
  app2.get("/api/health", async (_req, res, next) => {
    try {
      const dbStatus = await checkMySqlConnection();
      res.status(dbStatus.connected ? 200 : 503).json({
        status: dbStatus.connected ? "ok" : "degraded",
        service: "UnifiedBiz API",
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        database: dbStatus
      });
    } catch (err) {
      next(err);
    }
  });
  app2.use("/api/auth", authRouter);
  app2.use("/api", inventoryRouter);
  app2.use("/api", commerceRouter);
  app2.use("/api", hrPayrollRouter);
  app2.use("/api", accountingRouter);
  app2.use("/api", adminRouter);
  app2.use("/api", notFoundHandler);
  app2.use(errorHandler);
  return app2;
}

// api/index.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var erdPrintablePath = path.resolve(__dirname, "../docs/erd_printable.html");
var app = createApp();
app.get("/erd-print", (_req, res) => {
  res.sendFile(erdPrintablePath);
});
var dbInitPromise = null;
function ensureDbReady() {
  if (!dbInitPromise) {
    dbInitPromise = checkMySqlConnection();
  }
  return dbInitPromise;
}
async function handler(req, res) {
  try {
    if (!req.url?.startsWith("/erd-print")) {
      await ensureDbReady();
    }
    return app(req, res);
  } catch (err) {
    console.error("[UnifiedBiz Vercel Handler Error]", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error", code: "INTERNAL_ERROR" });
    }
  }
}
export {
  handler as default
};
