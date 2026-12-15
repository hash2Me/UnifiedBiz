import { AppError } from '../middleware/errorHandler.ts';

const r2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;
const today = (): string => new Date().toISOString().slice(0, 10);

export interface RoleRecord {
  role_id: number;
  role_name: string;
  description: string;
}

export interface PermissionRecord {
  permission_id: number;
  permission_code: string;
  module: string;
  description: string;
}

export interface UserRecord {
  user_id: number;
  role_id: number;
  username: string;
  email: string;
  full_name: string;
  password_hash: string;
  is_active: number;
  created_at: string;
}

export interface CategoryRecord {
  category_id: number;
  category_name: string;
  sub_category?: string;
  description: string;
  is_active: number;
}

export interface ProductRecord {
  product_id: number;
  category_id: number;
  sub_category?: string;
  supplier_name?: string;
  sku: string;
  product_name: string;
  unit: string;
  cost_price: number;
  sale_price: number;
  reorder_level: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface StockMovementRecord {
  movement_id: number;
  product_id: number;
  movement_type: 'purchase' | 'sale' | 'return' | 'adjustment';
  quantity_change: number;
  unit_cost: number;
  reference_type: string;
  reference_id: number | null;
  notes: string;
  created_by: number;
  created_at: string;
}

export interface SupplierRecord {
  supplier_id: number;
  supplier_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  is_active: number;
}

export interface PurchaseOrderRecord {
  purchase_id: number;
  po_number: string;
  supplier_id: number;
  purchase_date: string;
  status: 'received' | 'partial' | 'paid';
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  notes: string;
  created_by: number;
  created_at: string;
}

export interface PurchaseDetailRecord {
  purchase_detail_id: number;
  purchase_id: number;
  product_id: number;
  quantity: number;
  unit_cost: number;
  line_total: number;
}

export interface CustomerRecord {
  customer_id: number;
  customer_name: string;
  email: string;
  phone: string;
  address: string;
  credit_limit: number;
  is_active: number;
}

export interface SalesInvoiceRecord {
  invoice_id: number;
  invoice_number: string;
  customer_id: number;
  invoice_date: string;
  due_date: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  status: 'unpaid' | 'partial' | 'paid';
  notes: string;
  created_by: number;
  created_at: string;
}

export interface SalesDetailRecord {
  sales_detail_id: number;
  invoice_id: number;
  product_id: number;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  line_total: number;
}

export interface PaymentRecord {
  payment_id: number;
  payment_number: string;
  invoice_id: number;
  customer_id: number;
  payment_date: string;
  amount: number;
  payment_method: 'cash' | 'bank_transfer' | 'cheque' | 'card';
  reference_no: string;
  notes: string;
  created_by: number;
  created_at: string;
}

export interface DepartmentRecord {
  department_id: number;
  department_name: string;
  description: string;
  is_active: number;
}

export interface EmployeeRecord {
  employee_id: number;
  employee_code: string;
  department_id: number;
  full_name: string;
  email: string;
  phone: string;
  designation: string;
  hire_date: string;
  is_active: number;
}

export interface AttendanceRecord {
  attendance_id: number;
  employee_id: number;
  attendance_date: string;
  status: 'present' | 'absent' | 'leave' | 'late';
  remarks: string;
  recorded_by: number;
}

export interface LoanRecord {
  loan_id: number;
  employee_id: number;
  loan_date: string;
  principal_amount: number;
  monthly_installment: number;
  remaining_balance: number;
  status: 'active' | 'closed';
  reason: string;
  created_by: number;
}

export interface SalaryStructureRecord {
  structure_id: number;
  employee_id: number;
  basic_salary: number;
  house_allowance: number;
  transport_allowance: number;
  medical_allowance: number;
  tax_rate: number;
  effective_from: string;
}

export interface BonusRecord {
  bonus_id: number;
  employee_id: number;
  pay_month: string;
  amount: number;
  reason: string;
  created_by: number;
}

export interface DeductionRecord {
  deduction_id: number;
  employee_id: number;
  pay_month: string;
  amount: number;
  reason: string;
  created_by: number;
}

export interface PayrollRecord {
  payroll_id: number;
  employee_id: number;
  pay_month: string;
  basic_salary: number;
  allowances: number;
  bonuses_total: number;
  gross_salary: number;
  deductions_total: number;
  absence_deduction: number;
  loan_deduction: number;
  tax_deduction: number;
  net_salary: number;
  status: 'draft' | 'approved' | 'locked';
  generated_by: number;
  approved_by: number | null;
  locked_by: number | null;
}

export interface AccountRecord {
  account_id: number;
  account_code: string;
  account_name: string;
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  parent_account_id: number | null;
  is_active: number;
}

export interface ExpenseRecord {
  expense_id: number;
  expense_number: string;
  expense_date: string;
  expense_account_id: number;
  payment_account_id: number;
  amount: number;
  vendor_name: string;
  description: string;
  created_by: number;
}

export interface JournalEntryRecord {
  journal_entry_id: number;
  entry_number: string;
  entry_date: string;
  reference_type: string;
  reference_id: number | null;
  description: string;
  created_by: number;
  created_at: string;
}

export interface JournalDetailRecord {
  journal_detail_id: number;
  journal_entry_id: number;
  account_id: number;
  debit: number;
  credit: number;
}

export interface AuditLogRecord {
  audit_id: number;
  user_id: number | null;
  table_name: string;
  record_id: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  changed_at: string;
}

class MirrorDatabase {
  public roles: RoleRecord[] = [];
  public permissions: PermissionRecord[] = [];
  public rolePermissions: Array<{ role_id: number; permission_id: number }> = [];
  public users: UserRecord[] = [];
  public categories: CategoryRecord[] = [];
  public products: ProductRecord[] = [];
  public stockMovements: StockMovementRecord[] = [];
  public suppliers: SupplierRecord[] = [];
  public purchaseOrders: PurchaseOrderRecord[] = [];
  public purchaseDetails: PurchaseDetailRecord[] = [];
  public customers: CustomerRecord[] = [];
  public salesInvoices: SalesInvoiceRecord[] = [];
  public salesDetails: SalesDetailRecord[] = [];
  public payments: PaymentRecord[] = [];
  public departments: DepartmentRecord[] = [];
  public employees: EmployeeRecord[] = [];
  public attendance: AttendanceRecord[] = [];
  public employeeLoans: LoanRecord[] = [];
  public salaryStructures: SalaryStructureRecord[] = [];
  public bonuses: BonusRecord[] = [];
  public deductions: DeductionRecord[] = [];
  public payroll: PayrollRecord[] = [];
  public accounts: AccountRecord[] = [];
  public expenses: ExpenseRecord[] = [];
  public journalEntries: JournalEntryRecord[] = [];
  public journalDetails: JournalDetailRecord[] = [];
  public auditLogs: AuditLogRecord[] = [];

  private seq = 1000;
  private nextSeq(): number {
    this.seq += 1;
    return this.seq;
  }

  constructor() {
    this.seed();
  }

  public addAudit(
    userId: number | null,
    tableName: string,
    recordId: number | string,
    action: 'INSERT' | 'UPDATE' | 'DELETE',
    oldValue: Record<string, unknown> | null,
    newValue: Record<string, unknown> | null,
  ): void {
    this.auditLogs.unshift({
      audit_id: this.nextSeq(),
      user_id: userId,
      table_name: tableName,
      record_id: String(recordId),
      action,
      old_value: oldValue,
      new_value: newValue,
      changed_at: new Date().toISOString(),
    });
  }

  public getCurrentStock(productId: number): number {
    return this.stockMovements
      .filter((m) => m.product_id === productId)
      .reduce((acc, m) => acc + m.quantity_change, 0);
  }

  public insertStockMovement(input: Omit<StockMovementRecord, 'movement_id' | 'created_at'>): StockMovementRecord {
    if (input.quantity_change === 0) {
      throw new AppError('Stock movement quantity change cannot be zero.', 400, 'CONSTRAINT_VIOLATION');
    }
    const curr = this.getCurrentStock(input.product_id);
    if (input.quantity_change < 0 && curr + input.quantity_change < 0) {
      throw new AppError('Operation rejected: inventory stock cannot go negative.', 400, 'BUSINESS_RULE_VIOLATION');
    }
    const row: StockMovementRecord = {
      ...input,
      movement_id: this.nextSeq(),
      created_at: new Date().toISOString(),
    };
    this.stockMovements.push(row);
    return row;
  }

  public spPostJournalEntry(params: {
    entry_date: string;
    reference_type: string;
    reference_id: number | null;
    description: string;
    lines: Array<{ account_code: string; debit: number; credit: number }>;
    created_by: number;
  }): number {
    if (!params.lines || params.lines.length < 2) {
      throw new AppError('Journal entry requires at least two lines.', 400, 'BUSINESS_RULE_VIOLATION');
    }

    let totalDebit = 0;
    let totalCredit = 0;
    const resolved: Array<{ account_id: number; debit: number; credit: number }> = [];

    for (const line of params.lines) {
      const debit = r2(Number(line.debit) || 0);
      const credit = r2(Number(line.credit) || 0);
      if ((debit > 0 && credit > 0) || (debit === 0 && credit === 0) || debit < 0 || credit < 0) {
        throw new AppError(
          'Each journal line must have strictly one positive side (debit or credit).',
          400,
          'BUSINESS_RULE_VIOLATION',
        );
      }
      const acc = this.accounts.find((a) => a.account_code === line.account_code && a.is_active === 1);
      if (!acc) {
        throw new AppError(`Account code ${line.account_code} not found or inactive.`, 400, 'INVALID_REFERENCE');
      }
      totalDebit = r2(totalDebit + debit);
      totalCredit = r2(totalCredit + credit);
      resolved.push({ account_id: acc.account_id, debit, credit });
    }

    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.001) {
      throw new AppError(
        `Unbalanced journal entry: total debits (${totalDebit.toFixed(2)}) must equal total credits (${totalCredit.toFixed(2)}).`,
        400,
        'BUSINESS_RULE_VIOLATION',
      );
    }

    const jeId = this.nextSeq();
    const ym = params.entry_date.slice(0, 7).replace('-', '');
    const entryNumber = `JE-${ym}-${String(this.journalEntries.length + 1).padStart(4, '0')}`;

    this.journalEntries.push({
      journal_entry_id: jeId,
      entry_number: entryNumber,
      entry_date: params.entry_date,
      reference_type: params.reference_type,
      reference_id: params.reference_id,
      description: params.description,
      created_by: params.created_by,
      created_at: new Date().toISOString(),
    });

    for (const item of resolved) {
      this.journalDetails.push({
        journal_detail_id: this.nextSeq(),
        journal_entry_id: jeId,
        account_id: item.account_id,
        debit: item.debit,
        credit: item.credit,
      });
    }

    return jeId;
  }

  public spReceivePurchase(params: {
    supplier_id: number;
    purchase_date: string;
    tax_amount: number;
    paid_amount: number;
    notes: string;
    lines: Array<{ product_id: number; quantity: number; unit_cost: number }>;
    created_by: number;
  }): number {
    if (!params.lines || params.lines.length === 0) {
      throw new AppError('Purchase order requires at least one item.', 400, 'BUSINESS_RULE_VIOLATION');
    }
    const supplier = this.suppliers.find((s) => s.supplier_id === params.supplier_id);
    if (!supplier) {
      throw new AppError('Supplier not found.', 400, 'INVALID_REFERENCE');
    }

    let subtotal = 0;
    const prepared: Array<{ product: ProductRecord; qty: number; unitCost: number; lineTotal: number }> = [];

    for (const line of params.lines) {
      const prod = this.products.find((p) => p.product_id === Number(line.product_id));
      if (!prod) throw new AppError('Product not found.', 400, 'INVALID_REFERENCE');
      const qty = Math.floor(Number(line.quantity));
      const unitCost = r2(Number(line.unit_cost));
      if (qty <= 0 || unitCost < 0) {
        throw new AppError('Purchase quantity must be positive and unit cost non-negative.', 400, 'BUSINESS_RULE_VIOLATION');
      }
      const lineTotal = r2(qty * unitCost);
      subtotal = r2(subtotal + lineTotal);
      prepared.push({ product: prod, qty, unitCost, lineTotal });
    }

    const taxAmount = r2(Math.max(0, Number(params.tax_amount) || 0));
    const totalAmount = r2(subtotal + taxAmount);
    const paidAmount = r2(Math.max(0, Number(params.paid_amount) || 0));
    if (paidAmount > totalAmount) {
      throw new AppError('Paid amount cannot exceed purchase total.', 400, 'BUSINESS_RULE_VIOLATION');
    }

    const purchaseId = this.nextSeq();
    const ym = params.purchase_date.slice(0, 7).replace('-', '');
    const poNumber = `PO-${ym}-${String(this.purchaseOrders.length + 1).padStart(4, '0')}`;
    const status: PurchaseOrderRecord['status'] =
      paidAmount >= totalAmount ? 'paid' : paidAmount > 0 ? 'partial' : 'received';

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
      notes: params.notes || '',
      created_by: params.created_by,
      created_at: new Date().toISOString(),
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
        line_total: item.lineTotal,
      });

      this.insertStockMovement({
        product_id: item.product.product_id,
        movement_type: 'purchase',
        quantity_change: item.qty,
        unit_cost: item.unitCost,
        reference_type: 'purchase_order',
        reference_id: purchaseId,
        notes: `Purchase ${poNumber}`,
        created_by: params.created_by,
      });

      const newCost = r2(((oldQty * oldCost) + (item.qty * item.unitCost)) / (oldQty + item.qty));
      item.product.cost_price = newCost;
    }

    const jeLines: Array<{ account_code: string; debit: number; credit: number }> = [
      { account_code: '1200', debit: totalAmount, credit: 0 },
    ];
    if (paidAmount > 0) {
      jeLines.push({ account_code: '1000', debit: 0, credit: paidAmount });
    }
    const apAmount = r2(totalAmount - paidAmount);
    if (apAmount > 0) {
      jeLines.push({ account_code: '2000', debit: 0, credit: apAmount });
    }

    this.spPostJournalEntry({
      entry_date: params.purchase_date,
      reference_type: 'purchase_order',
      reference_id: purchaseId,
      description: `Purchase ${poNumber} — ${supplier.supplier_name}`,
      lines: jeLines,
      created_by: params.created_by,
    });

    return purchaseId;
  }

  public spCreateSalesInvoice(params: {
    customer_id: number;
    invoice_date: string;
    due_date: string;
    discount_amount: number;
    tax_rate: number;
    notes: string;
    lines: Array<{ product_id: number; quantity: number; unit_price: number; discount_percent?: number }>;
    created_by: number;
    initial_paid: number;
    payment_method: 'cash' | 'bank_transfer' | 'cheque' | 'card';
  }): number {
    if (!params.lines || params.lines.length === 0) {
      throw new AppError('Sales invoice must contain at least one line item.', 400, 'BUSINESS_RULE_VIOLATION');
    }
    const customer = this.customers.find((c) => c.customer_id === Number(params.customer_id));
    if (!customer) {
      throw new AppError('Customer not found.', 400, 'INVALID_REFERENCE');
    }

    let subtotal = 0;
    let totalCogs = 0;
    const prepared: Array<{
      product: ProductRecord;
      qty: number;
      unitPrice: number;
      discPct: number;
      lineTotal: number;
    }> = [];

    // Aggregate requested qty per product to guard against duplicate lines overselling
    const requestedByProduct = new Map<number, number>();
    for (const line of params.lines) {
      const pid = Number(line.product_id);
      const qty = Math.floor(Number(line.quantity));
      if (qty <= 0) {
        throw new AppError('Line quantity must be greater than zero.', 400, 'BUSINESS_RULE_VIOLATION');
      }
      requestedByProduct.set(pid, (requestedByProduct.get(pid) || 0) + qty);
    }
    for (const [pid, reqQty] of requestedByProduct.entries()) {
      const prod = this.products.find((p) => p.product_id === pid);
      if (!prod) throw new AppError('Product not found.', 400, 'INVALID_REFERENCE');
      const avail = this.getCurrentStock(pid);
      if (avail < reqQty) {
        throw new AppError(
          `Insufficient stock for ${prod.product_name} (requested ${reqQty}, available ${avail}).`,
          400,
          'BUSINESS_RULE_VIOLATION',
        );
      }
    }

    for (const line of params.lines) {
      const prod = this.products.find((p) => p.product_id === Number(line.product_id))!;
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
      throw new AppError('Initial payment exceeds invoice total.', 400, 'BUSINESS_RULE_VIOLATION');
    }

    const invoiceId = this.nextSeq();
    const ym = params.invoice_date.slice(0, 7).replace('-', '');
    const invNumber = `INV-${ym}-${String(this.salesInvoices.length + 1).padStart(4, '0')}`;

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
      status: 'unpaid',
      notes: params.notes || '',
      created_by: params.created_by,
      created_at: new Date().toISOString(),
    });

    for (const item of prepared) {
      this.salesDetails.push({
        sales_detail_id: this.nextSeq(),
        invoice_id: invoiceId,
        product_id: item.product.product_id,
        quantity: item.qty,
        unit_price: item.unitPrice,
        discount_percent: item.discPct,
        line_total: item.lineTotal,
      });

      this.insertStockMovement({
        product_id: item.product.product_id,
        movement_type: 'sale',
        quantity_change: -item.qty,
        unit_cost: item.product.cost_price,
        reference_type: 'sales_invoice',
        reference_id: invoiceId,
        notes: `Sale ${invNumber}`,
        created_by: params.created_by,
      });
    }

    const jeLines: Array<{ account_code: string; debit: number; credit: number }> = [
      { account_code: '1100', debit: totalAmount, credit: 0 },
      { account_code: '4000', debit: 0, credit: r2(totalAmount - taxAmount) },
    ];
    if (taxAmount > 0) {
      jeLines.push({ account_code: '2200', debit: 0, credit: taxAmount });
    }
    if (totalCogs > 0) {
      jeLines.push({ account_code: '5000', debit: totalCogs, credit: 0 });
      jeLines.push({ account_code: '1200', debit: 0, credit: totalCogs });
    }

    this.spPostJournalEntry({
      entry_date: params.invoice_date,
      reference_type: 'sales_invoice',
      reference_id: invoiceId,
      description: `Sales invoice ${invNumber} — ${customer.customer_name}`,
      lines: jeLines,
      created_by: params.created_by,
    });

    if (initialPaid > 0) {
      this.spRecordPayment({
        invoice_id: invoiceId,
        payment_date: params.invoice_date,
        amount: initialPaid,
        payment_method: params.payment_method || 'cash',
        reference_no: invNumber,
        notes: 'Initial invoice payment',
        created_by: params.created_by,
      });
    }

    return invoiceId;
  }

  public spRecordPayment(params: {
    invoice_id: number;
    payment_date: string;
    amount: number;
    payment_method: 'cash' | 'bank_transfer' | 'cheque' | 'card';
    reference_no: string;
    notes: string;
    created_by: number;
  }): number {
    const amount = r2(Number(params.amount));
    if (amount <= 0) {
      throw new AppError('Payment amount must be greater than zero.', 400, 'BUSINESS_RULE_VIOLATION');
    }
    const invoice = this.salesInvoices.find((i) => i.invoice_id === Number(params.invoice_id));
    if (!invoice) {
      throw new AppError('Sales invoice not found.', 404, 'NOT_FOUND');
    }
    const newPaid = r2(invoice.paid_amount + amount);
    if (newPaid > invoice.total_amount) {
      throw new AppError('Payment exceeds remaining invoice balance.', 400, 'BUSINESS_RULE_VIOLATION');
    }

    const paymentId = this.nextSeq();
    const ym = params.payment_date.slice(0, 7).replace('-', '');
    const payNumber = `PAY-${ym}-${String(this.payments.length + 1).padStart(4, '0')}`;

    this.payments.push({
      payment_id: paymentId,
      payment_number: payNumber,
      invoice_id: invoice.invoice_id,
      customer_id: invoice.customer_id,
      payment_date: params.payment_date,
      amount,
      payment_method: params.payment_method || 'bank_transfer',
      reference_no: params.reference_no || '',
      notes: params.notes || '',
      created_by: params.created_by,
      created_at: new Date().toISOString(),
    });

    invoice.paid_amount = newPaid;
    invoice.status = newPaid >= invoice.total_amount ? 'paid' : 'partial';

    this.spPostJournalEntry({
      entry_date: params.payment_date,
      reference_type: 'payment',
      reference_id: paymentId,
      description: `Payment ${payNumber} for ${invoice.invoice_number}`,
      lines: [
        { account_code: '1000', debit: amount, credit: 0 },
        { account_code: '1100', debit: 0, credit: amount },
      ],
      created_by: params.created_by,
    });

    return paymentId;
  }

  public spRecordExpense(params: {
    expense_date: string;
    expense_account_id: number;
    payment_account_id: number;
    amount: number;
    vendor_name: string;
    description: string;
    created_by: number;
  }): number {
    const amount = r2(Number(params.amount));
    if (amount <= 0) {
      throw new AppError('Expense amount must be greater than zero.', 400, 'BUSINESS_RULE_VIOLATION');
    }
    const expAcc = this.accounts.find((a) => a.account_id === Number(params.expense_account_id));
    const payAcc = this.accounts.find((a) => a.account_id === Number(params.payment_account_id));
    if (!expAcc || !payAcc) {
      throw new AppError('Expense or payment account not found.', 400, 'INVALID_REFERENCE');
    }

    const expenseId = this.nextSeq();
    const ym = params.expense_date.slice(0, 7).replace('-', '');
    const expNo = `EXP-${ym}-${String(this.expenses.length + 1).padStart(4, '0')}`;

    this.expenses.push({
      expense_id: expenseId,
      expense_number: expNo,
      expense_date: params.expense_date,
      expense_account_id: expAcc.account_id,
      payment_account_id: payAcc.account_id,
      amount,
      vendor_name: params.vendor_name || '',
      description: params.description,
      created_by: params.created_by,
    });

    this.spPostJournalEntry({
      entry_date: params.expense_date,
      reference_type: 'expense',
      reference_id: expenseId,
      description: `Expense ${expNo}: ${params.description}`,
      lines: [
        { account_code: expAcc.account_code, debit: amount, credit: 0 },
        { account_code: payAcc.account_code, debit: 0, credit: amount },
      ],
      created_by: params.created_by,
    });

    return expenseId;
  }

  public spGenerateMonthlyPayroll(payMonth: string, generatedBy: number): void {
    const activeEmployees = this.employees.filter((e) => e.is_active === 1);
    for (const emp of activeEmployees) {
      const ss = this.salaryStructures.find((s) => s.employee_id === emp.employee_id);
      if (!ss) continue;

      const existing = this.payroll.find((p) => p.employee_id === emp.employee_id && p.pay_month === payMonth);
      if (existing && (existing.status === 'approved' || existing.status === 'locked')) {
        continue;
      }

      const allowances = r2(ss.house_allowance + ss.transport_allowance + ss.medical_allowance);
      const bonusesTotal = r2(
        this.bonuses
          .filter((b) => b.employee_id === emp.employee_id && b.pay_month === payMonth)
          .reduce((acc, b) => acc + b.amount, 0),
      );
      const deductionsTotal = r2(
        this.deductions
          .filter((d) => d.employee_id === emp.employee_id && d.pay_month === payMonth)
          .reduce((acc, d) => acc + d.amount, 0),
      );
      const absentDays = this.attendance.filter(
        (a) => a.employee_id === emp.employee_id && a.attendance_date.startsWith(payMonth) && a.status === 'absent',
      ).length;
      const absenceDeduction = r2(((ss.basic_salary + allowances) / 30) * absentDays);
      const loanDeduction = r2(
        this.employeeLoans
          .filter((l) => l.employee_id === emp.employee_id && l.status === 'active' && l.remaining_balance > 0)
          .reduce((acc, l) => acc + Math.min(l.remaining_balance, l.monthly_installment), 0),
      );
      const grossSalary = r2(ss.basic_salary + allowances + bonusesTotal);
      const taxDeduction = r2(grossSalary * ss.tax_rate);
      const netSalary = Math.max(
        0,
        r2(grossSalary - deductionsTotal - absenceDeduction - loanDeduction - taxDeduction),
      );

      if (existing && existing.status === 'draft') {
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
        this.addAudit(generatedBy, 'payroll', existing.payroll_id, 'UPDATE', oldVal, { ...existing });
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
          status: 'draft',
          generated_by: generatedBy,
          approved_by: null,
          locked_by: null,
        });
      }
    }
  }

  private seed(): void {
    this.roles = [
      { role_id: 1, role_name: 'Admin', description: 'Full system administration, user/role governance, and all modules' },
      { role_id: 2, role_name: 'Sales & Inventory', description: 'Manage catalog, stock, suppliers, purchases, customers, and sales' },
      { role_id: 3, role_name: 'HR & Payroll', description: 'Manage departments, employees, attendance, loans, and payroll' },
      { role_id: 4, role_name: 'Accountant', description: 'Manage chart of accounts, journal entries, expenses, and financial reports' },
      { role_id: 5, role_name: 'Viewer', description: 'Read-only access to dashboard and operational reports' },
    ];

    this.permissions = [
      { permission_id: 1, permission_code: 'dashboard.view', module: 'Overview', description: 'View executive dashboard' },
      { permission_id: 2, permission_code: 'inventory.view', module: 'Inventory', description: 'View products, categories, and stock' },
      { permission_id: 3, permission_code: 'inventory.manage', module: 'Inventory', description: 'Create/update products, categories, and stock adjustments' },
      { permission_id: 4, permission_code: 'purchasing.view', module: 'Purchasing', description: 'View suppliers and purchase orders' },
      { permission_id: 5, permission_code: 'purchasing.manage', module: 'Purchasing', description: 'Create purchases and manage suppliers' },
      { permission_id: 6, permission_code: 'sales.view', module: 'Sales', description: 'View customers, invoices, and payments' },
      { permission_id: 7, permission_code: 'sales.manage', module: 'Sales', description: 'Create sales invoices, customers, and record payments' },
      { permission_id: 8, permission_code: 'hr.view', module: 'People', description: 'View departments, employees, and attendance' },
      { permission_id: 9, permission_code: 'hr.manage', module: 'People', description: 'Manage employees, attendance, and loans' },
      { permission_id: 10, permission_code: 'payroll.view', module: 'Payroll', description: 'View salary structures and payroll runs' },
      { permission_id: 11, permission_code: 'payroll.manage', module: 'Payroll', description: 'Generate, approve, and lock payroll' },
      { permission_id: 12, permission_code: 'accounting.view', module: 'Accounting', description: 'View chart of accounts, expenses, and journal entries' },
      { permission_id: 13, permission_code: 'accounting.manage', module: 'Accounting', description: 'Create accounts, record expenses, post journal entries' },
      { permission_id: 14, permission_code: 'reports.view', module: 'Reports', description: 'View and export financial & operational reports' },
      { permission_id: 15, permission_code: 'admin.users', module: 'Admin', description: 'Manage users and roles' },
      { permission_id: 16, permission_code: 'admin.audit', module: 'Admin', description: 'Inspect database audit logs' },
    ];

    const grant = (roleId: number, codes: string[]) => {
      for (const code of codes) {
        const p = this.permissions.find((x) => x.permission_code === code);
        if (p) this.rolePermissions.push({ role_id: roleId, permission_id: p.permission_id });
      }
    };
    grant(1, this.permissions.map((p) => p.permission_code));
    grant(2, ['dashboard.view', 'inventory.view', 'inventory.manage', 'purchasing.view', 'purchasing.manage', 'sales.view', 'sales.manage', 'reports.view']);
    grant(3, ['dashboard.view', 'hr.view', 'hr.manage', 'payroll.view', 'payroll.manage', 'reports.view']);
    grant(4, ['dashboard.view', 'sales.view', 'purchasing.view', 'payroll.view', 'accounting.view', 'accounting.manage', 'reports.view']);
    grant(5, ['inventory.view']);

    this.users = [
      { user_id: 1, role_id: 1, username: 'admin', email: 'admin@unifiedbiz.local', full_name: 'Amina Farooq', password_hash: '$2b$10$NHxOV4BRswx3hmM52EgTL.lx7CeTjrSMr3r1VRK1nY5j3RyXvf.Ki', is_active: 1, created_at: '2026-11-01T09:00:00Z' },
      { user_id: 2, role_id: 2, username: 'sales_lead', email: 'sales@unifiedbiz.local', full_name: 'Bilal Tariq', password_hash: '$2b$10$X05D/IviMCygSs7V20D4IOS4r7ouSG/VRu6aCuMIayuY2EVCu7uIO', is_active: 1, created_at: '2026-11-01T09:00:00Z' },
      { user_id: 3, role_id: 3, username: 'hr_lead', email: 'hr@unifiedbiz.local', full_name: 'Sana Mahmood', password_hash: '$2b$10$6n.hAZGwOHwjabDWZLHESOCoI.Kq4wt1G32/GEIu2uT2ebbKad7qy', is_active: 1, created_at: '2026-11-01T09:00:00Z' },
      { user_id: 4, role_id: 4, username: 'accountant', email: 'accounts@unifiedbiz.local', full_name: 'Zainab Raza', password_hash: '$2b$10$pMXctDlioGNV2trT3qV.c.xTzguHvIFMUr.YDoV1JL8CaxnOkeOF.', is_active: 1, created_at: '2026-11-01T09:00:00Z' },
      { user_id: 5, role_id: 5, username: 'viewer', email: 'viewer@unifiedbiz.local', full_name: 'Omar Khalid', password_hash: '$2b$10$3BUJunecsV2BEH/vyc.PPe/SGlMc4bsCjXzu0zfo.rqLP68oITRDS', is_active: 1, created_at: '2026-11-01T09:00:00Z' },
    ];

    this.accounts = [
      { account_id: 1, account_code: '1000', account_name: 'Cash & Bank', account_type: 'asset', parent_account_id: null, is_active: 1 },
      { account_id: 2, account_code: '1100', account_name: 'Accounts Receivable', account_type: 'asset', parent_account_id: null, is_active: 1 },
      { account_id: 3, account_code: '1200', account_name: 'Inventory Asset', account_type: 'asset', parent_account_id: null, is_active: 1 },
      { account_id: 4, account_code: '2000', account_name: 'Accounts Payable', account_type: 'liability', parent_account_id: null, is_active: 1 },
      { account_id: 5, account_code: '2100', account_name: 'Salaries Payable', account_type: 'liability', parent_account_id: null, is_active: 1 },
      { account_id: 6, account_code: '2200', account_name: 'Taxes & Deductions Payable', account_type: 'liability', parent_account_id: null, is_active: 1 },
      { account_id: 7, account_code: '3000', account_name: 'Owner Equity', account_type: 'equity', parent_account_id: null, is_active: 1 },
      { account_id: 8, account_code: '4000', account_name: 'Sales Revenue', account_type: 'revenue', parent_account_id: null, is_active: 1 },
      { account_id: 9, account_code: '5000', account_name: 'Cost of Goods Sold', account_type: 'expense', parent_account_id: null, is_active: 1 },
      { account_id: 10, account_code: '5100', account_name: 'Payroll Expense', account_type: 'expense', parent_account_id: null, is_active: 1 },
      { account_id: 11, account_code: '5200', account_name: 'Rent & Utilities Expense', account_type: 'expense', parent_account_id: null, is_active: 1 },
      { account_id: 12, account_code: '5300', account_name: 'Office & Logistics Expense', account_type: 'expense', parent_account_id: 11, is_active: 1 },
    ];

    this.spPostJournalEntry({
      entry_date: '2026-11-01',
      reference_type: 'opening',
      reference_id: null,
      description: 'Initial owner capital investment',
      lines: [
        { account_code: '1000', debit: 2500000, credit: 0 },
        { account_code: '3000', debit: 0, credit: 2500000 },
      ],
      created_by: 1,
    });

    this.categories = [
      { category_id: 1, category_name: 'Networking', sub_category: 'Routers & Switches', description: 'Enterprise routers, switches, and access points', is_active: 1 },
      { category_id: 2, category_name: 'Storage', sub_category: 'SSDs & NAS', description: 'SSDs, NAS drives, and backup arrays', is_active: 1 },
      { category_id: 3, category_name: 'Computing', sub_category: 'Workstations & Laptops', description: 'Workstations, laptops, and mini servers', is_active: 1 },
      { category_id: 4, category_name: 'Accessories', sub_category: 'Docks, UPS & Cabling', description: 'Docks, UPS units, and structured cabling', is_active: 1 },
    ];

    this.products = [
      { product_id: 1, category_id: 1, sub_category: 'Routers', supplier_name: 'Apex Tech Distributors', sku: 'NET-RTR-01', product_name: 'Enterprise Gigabit Router X4', unit: 'pcs', cost_price: 18500, sale_price: 26500, reorder_level: 8, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
      { product_id: 2, category_id: 1, sub_category: 'Switches', supplier_name: 'Apex Tech Distributors', sku: 'NET-SWT-24', product_name: '24-Port Managed PoE Switch', unit: 'pcs', cost_price: 34000, sale_price: 46000, reorder_level: 6, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
      { product_id: 3, category_id: 1, sub_category: 'Access Points', supplier_name: 'Apex Tech Distributors', sku: 'NET-AP-06', product_name: 'Wi-Fi 6 Ceiling Access Point', unit: 'pcs', cost_price: 14000, sale_price: 21000, reorder_level: 10, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
      { product_id: 4, category_id: 2, sub_category: 'NVMe SSD', supplier_name: 'NextGen Peripherals', sku: 'STR-NVME-2T', product_name: 'NVMe Enterprise SSD 2TB', unit: 'pcs', cost_price: 22000, sale_price: 31500, reorder_level: 10, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
      { product_id: 5, category_id: 2, sub_category: 'NAS Enclosures', supplier_name: 'NextGen Peripherals', sku: 'STR-NAS-4B', product_name: '4-Bay Rackmount NAS Enclosure', unit: 'pcs', cost_price: 68000, sale_price: 89000, reorder_level: 4, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
      { product_id: 6, category_id: 3, sub_category: 'Workstations', supplier_name: 'Global Hardware Supply', sku: 'CMP-WS-16', product_name: 'Pro Workstation Tower i7/32GB', unit: 'pcs', cost_price: 145000, sale_price: 185000, reorder_level: 4, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
      { product_id: 7, category_id: 3, sub_category: 'Laptops', supplier_name: 'Global Hardware Supply', sku: 'CMP-LT-14', product_name: 'Business Ultrabook 14-inch', unit: 'pcs', cost_price: 120000, sale_price: 155000, reorder_level: 5, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
      { product_id: 8, category_id: 4, sub_category: 'Docking Stations', supplier_name: 'NextGen Peripherals', sku: 'ACC-DCK-01', product_name: 'USB-C Dual 4K Docking Station', unit: 'pcs', cost_price: 11500, sale_price: 17500, reorder_level: 12, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
      { product_id: 9, category_id: 4, sub_category: 'Power & UPS', supplier_name: 'Apex Tech Distributors', sku: 'ACC-UPS-15', product_name: '1500VA Line-Interactive UPS', unit: 'pcs', cost_price: 19500, sale_price: 27500, reorder_level: 8, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
      { product_id: 10, category_id: 4, sub_category: 'Cabling', supplier_name: 'Global Hardware Supply', sku: 'ACC-CAB-305', product_name: 'Cat6A Shielded Cable Box 305m', unit: 'box', cost_price: 16000, sale_price: 23500, reorder_level: 6, is_active: 1, created_at: '2026-11-01', updated_at: '2026-11-01' },
    ];

    this.suppliers = [
      { supplier_id: 1, supplier_name: 'Indus Silicon Distributors', contact_person: 'Kamran Siddiqui', email: 'orders@indussilicon.example', phone: '+92-21-35550110', address: 'I.I. Chundrigar Road, Karachi', is_active: 1 },
      { supplier_id: 2, supplier_name: 'Northern Hardware Wholesale', contact_person: 'Faisal Qureshi', email: 'sales@northernhw.example', phone: '+92-51-2850420', address: 'Blue Area, Islamabad', is_active: 1 },
      { supplier_id: 3, supplier_name: 'Lahore Tech Imports', contact_person: 'Nadia Hussain', email: 'billing@lahoretech.example', phone: '+92-42-35761900', address: 'Gulberg III, Lahore', is_active: 1 },
    ];

    this.customers = [
      { customer_id: 1, customer_name: 'Crescent Logistics (Pvt) Ltd', email: 'ap@crescentlogistics.example', phone: '+92-42-35881200', address: 'DHA Phase 5, Lahore', credit_limit: 800000, is_active: 1 },
      { customer_id: 2, customer_name: 'Beacon Retail Chain', email: 'finance@beaconretail.example', phone: '+92-21-35224400', address: 'Clifton Block 4, Karachi', credit_limit: 600000, is_active: 1 },
      { customer_id: 3, customer_name: 'Margalla Health Systems', email: 'procurement@margallahealth.example', phone: '+92-51-2204800', address: 'F-7 Markaz, Islamabad', credit_limit: 1000000, is_active: 1 },
      { customer_id: 4, customer_name: 'Al-Noor Textile Mills', email: 'it@alnoortextiles.example', phone: '+92-41-8542210', address: 'Sargodha Road, Faisalabad', credit_limit: 750000, is_active: 1 },
      { customer_id: 5, customer_name: 'Apex Engineering Services', email: 'accounts@apexeng.example', phone: '+92-42-36301120', address: 'Model Town, Lahore', credit_limit: 500000, is_active: 1 },
    ];

    this.departments = [
      { department_id: 1, department_name: 'Operations & Supply Chain', description: 'Procurement, warehousing, and fulfillment', is_active: 1 },
      { department_id: 2, department_name: 'Sales & Client Success', description: 'B2B account management and invoicing', is_active: 1 },
      { department_id: 3, department_name: 'Finance & Administration', description: 'Accounting, HR, and compliance', is_active: 1 },
    ];

    this.employees = [
      { employee_id: 1, employee_code: 'EMP-101', department_id: 3, full_name: 'Amina Farooq', email: 'amina.farooq@unifiedbiz.local', phone: '+92-300-4101001', designation: 'Finance Director', hire_date: '2024-02-01', is_active: 1 },
      { employee_id: 2, employee_code: 'EMP-102', department_id: 2, full_name: 'Bilal Tariq', email: 'bilal.tariq@unifiedbiz.local', phone: '+92-300-4101002', designation: 'Sales Manager', hire_date: '2024-03-15', is_active: 1 },
      { employee_id: 3, employee_code: 'EMP-103', department_id: 3, full_name: 'Sana Mahmood', email: 'sana.mahmood@unifiedbiz.local', phone: '+92-300-4101003', designation: 'HR & Payroll Specialist', hire_date: '2024-05-01', is_active: 1 },
      { employee_id: 4, employee_code: 'EMP-104', department_id: 3, full_name: 'Zainab Raza', email: 'zainab.raza@unifiedbiz.local', phone: '+92-300-4101004', designation: 'Senior Accountant', hire_date: '2024-06-10', is_active: 1 },
      { employee_id: 5, employee_code: 'EMP-105', department_id: 1, full_name: 'Hamza Nadeem', email: 'hamza.nadeem@unifiedbiz.local', phone: '+92-300-4101005', designation: 'Warehouse Supervisor', hire_date: '2024-08-01', is_active: 1 },
      { employee_id: 6, employee_code: 'EMP-106', department_id: 1, full_name: 'Usman Ali', email: 'usman.ali@unifiedbiz.local', phone: '+92-300-4101006', designation: 'Inventory Associate', hire_date: '2025-01-12', is_active: 1 },
      { employee_id: 7, employee_code: 'EMP-107', department_id: 2, full_name: 'Hira Javed', email: 'hira.javed@unifiedbiz.local', phone: '+92-300-4101007', designation: 'Account Executive', hire_date: '2025-03-01', is_active: 1 },
      { employee_id: 8, employee_code: 'EMP-108', department_id: 1, full_name: 'Tariq Mehmood', email: 'tariq.mehmood@unifiedbiz.local', phone: '+92-300-4101008', designation: 'Dispatch Coordinator', hire_date: '2025-07-01', is_active: 1 },
    ];

    this.salaryStructures = [
      { structure_id: 1, employee_id: 1, basic_salary: 150000, house_allowance: 35000, transport_allowance: 15000, medical_allowance: 10000, tax_rate: 0.1, effective_from: '2026-01-01' },
      { structure_id: 2, employee_id: 2, basic_salary: 110000, house_allowance: 25000, transport_allowance: 12000, medical_allowance: 8000, tax_rate: 0.08, effective_from: '2026-01-01' },
      { structure_id: 3, employee_id: 3, basic_salary: 95000, house_allowance: 20000, transport_allowance: 10000, medical_allowance: 8000, tax_rate: 0.06, effective_from: '2026-01-01' },
      { structure_id: 4, employee_id: 4, basic_salary: 105000, house_allowance: 22000, transport_allowance: 10000, medical_allowance: 8000, tax_rate: 0.075, effective_from: '2026-01-01' },
      { structure_id: 5, employee_id: 5, basic_salary: 80000, house_allowance: 15000, transport_allowance: 10000, medical_allowance: 5000, tax_rate: 0.05, effective_from: '2026-01-01' },
      { structure_id: 6, employee_id: 6, basic_salary: 55000, house_allowance: 10000, transport_allowance: 7000, medical_allowance: 5000, tax_rate: 0.025, effective_from: '2026-01-01' },
      { structure_id: 7, employee_id: 7, basic_salary: 75000, house_allowance: 15000, transport_allowance: 10000, medical_allowance: 5000, tax_rate: 0.05, effective_from: '2026-01-01' },
      { structure_id: 8, employee_id: 8, basic_salary: 60000, house_allowance: 12000, transport_allowance: 8000, medical_allowance: 5000, tax_rate: 0.03, effective_from: '2026-01-01' },
    ];

    this.employeeLoans = [
      { loan_id: 1, employee_id: 6, loan_date: '2026-09-15', principal_amount: 30000, monthly_installment: 5000, remaining_balance: 20000, status: 'active', reason: 'Medical advance', created_by: 1 },
    ];

    this.bonuses = [
      { bonus_id: 1, employee_id: 2, pay_month: '2026-11', amount: 15000, reason: 'Q4 sales quota achievement', created_by: 1 },
      { bonus_id: 2, employee_id: 7, pay_month: '2026-11', amount: 10000, reason: 'New enterprise account onboarding', created_by: 1 },
    ];

    this.deductions = [
      { deduction_id: 1, employee_id: 5, pay_month: '2026-11', amount: 2500, reason: 'Equipment damage recovery', created_by: 3 },
    ];

    const dates = [
      '2026-11-02','2026-11-03','2026-11-04','2026-11-05','2026-11-06',
      '2026-11-09','2026-11-10','2026-11-11','2026-11-12','2026-11-13',
      '2026-11-16','2026-11-17','2026-11-18','2026-11-19','2026-11-20',
      '2026-11-23','2026-11-24','2026-11-25','2026-11-26','2026-11-27',
    ];
    for (const emp of this.employees) {
      for (const dt of dates) {
        let status: AttendanceRecord['status'] = 'present';
        if (emp.employee_id === 6 && (dt === '2026-11-12' || dt === '2026-11-13')) status = 'absent';
        else if (emp.employee_id === 8 && dt === '2026-11-18') status = 'late';
        else if (emp.employee_id === 3 && dt === '2026-11-20') status = 'leave';
        this.attendance.push({
          attendance_id: this.nextSeq(),
          employee_id: emp.employee_id,
          attendance_date: dt,
          status,
          remarks: '',
          recorded_by: 3,
        });
      }
    }

    this.spReceivePurchase({
      supplier_id: 1,
      purchase_date: '2026-11-03',
      tax_amount: 0,
      paid_amount: 650000,
      notes: 'Initial networking & storage stock',
      lines: [
        { product_id: 1, quantity: 20, unit_cost: 18500 },
        { product_id: 2, quantity: 12, unit_cost: 34000 },
        { product_id: 3, quantity: 18, unit_cost: 14000 },
        { product_id: 4, quantity: 15, unit_cost: 22000 },
      ],
      created_by: 1,
    });

    this.spReceivePurchase({
      supplier_id: 2,
      purchase_date: '2026-11-05',
      tax_amount: 0,
      paid_amount: 900000,
      notes: 'Computing & power backup batch',
      lines: [
        { product_id: 5, quantity: 6, unit_cost: 68000 },
        { product_id: 6, quantity: 8, unit_cost: 145000 },
        { product_id: 7, quantity: 10, unit_cost: 120000 },
        { product_id: 8, quantity: 14, unit_cost: 11500 },
        { product_id: 9, quantity: 10, unit_cost: 19500 },
        { product_id: 10, quantity: 12, unit_cost: 16000 },
      ],
      created_by: 1,
    });

    this.spCreateSalesInvoice({
      customer_id: 1,
      invoice_date: '2026-11-10',
      due_date: '2026-12-10',
      discount_amount: 0,
      tax_rate: 0.05,
      notes: 'HQ network upgrade',
      lines: [
        { product_id: 1, quantity: 6, unit_price: 26500 },
        { product_id: 2, quantity: 4, unit_price: 46000 },
        { product_id: 10, quantity: 5, unit_price: 23500 },
      ],
      created_by: 2,
      initial_paid: 483525,
      payment_method: 'bank_transfer',
    });

    this.spCreateSalesInvoice({
      customer_id: 2,
      invoice_date: '2026-11-15',
      due_date: '2026-12-15',
      discount_amount: 5000,
      tax_rate: 0.05,
      notes: 'POS workstation rollout',
      lines: [
        { product_id: 6, quantity: 4, unit_price: 185000 },
        { product_id: 8, quantity: 10, unit_price: 17500 },
      ],
      created_by: 2,
      initial_paid: 400000,
      payment_method: 'bank_transfer',
    });

    this.spCreateSalesInvoice({
      customer_id: 3,
      invoice_date: '2026-11-22',
      due_date: '2026-12-22',
      discount_amount: 0,
      tax_rate: 0.05,
      notes: 'Clinic backup storage',
      lines: [
        { product_id: 4, quantity: 11, unit_price: 31500 },
        { product_id: 5, quantity: 3, unit_price: 89000 },
      ],
      created_by: 2,
      initial_paid: 0,
      payment_method: 'cash',
    });

    this.spCreateSalesInvoice({
      customer_id: 4,
      invoice_date: '2026-11-28',
      due_date: '2026-12-28',
      discount_amount: 0,
      tax_rate: 0.05,
      notes: 'Mill office ultrabooks & UPS',
      lines: [
        { product_id: 7, quantity: 6, unit_price: 155000 },
        { product_id: 9, quantity: 5, unit_price: 27500 },
      ],
      created_by: 2,
      initial_paid: 500000,
      payment_method: 'cheque',
    });

    // Additional December invoice for "Today / Current Month" dashboard chart activity
    const currDay = today();
    this.spCreateSalesInvoice({
      customer_id: 5,
      invoice_date: currDay,
      due_date: currDay,
      discount_amount: 0,
      tax_rate: 0.05,
      notes: 'Branch Wi-Fi 6 & docking kit',
      lines: [
        { product_id: 3, quantity: 4, unit_price: 21000 },
        { product_id: 8, quantity: 4, unit_price: 17500 },
      ],
      created_by: 2,
      initial_paid: 161700,
      payment_method: 'bank_transfer',
    });

    this.spRecordExpense({
      expense_date: '2026-11-25',
      expense_account_id: 11,
      payment_account_id: 1,
      amount: 95000,
      vendor_name: 'Lahore Commercial Estates',
      description: 'Warehouse & Office Rent — Nov 2026',
      created_by: 4,
    });

    this.spRecordExpense({
      expense_date: '2026-11-27',
      expense_account_id: 12,
      payment_account_id: 1,
      amount: 24500,
      vendor_name: 'Swift Freight Couriers',
      description: 'Intercity hardware dispatch charges',
      created_by: 4,
    });

    this.spGenerateMonthlyPayroll('2026-11', 3);

    // Sample audit log entry matching trigger output
    this.addAudit(
      1,
      'products',
      1,
      'UPDATE',
      { sku: 'NET-RTR-01', sale_price: 26000 },
      { sku: 'NET-RTR-01', sale_price: 26500 },
    );
  }
}

export const mirrorDb = new MirrorDatabase();
