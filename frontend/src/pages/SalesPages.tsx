import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Eye, Plus, Printer, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client.ts';
import {
  Badge,
  Button,
  DataTable,
  DatePicker,
  Input,
  Modal,
  Select,
  SlideOver,
  Textarea,
  type Column,
} from '../components/ui/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency, formatDate } from '../utils/format.ts';

interface Customer {
  customer_id: number;
  customer_name: string;
  email: string;
  phone: string;
  address: string;
  credit_limit: number;
  invoice_count: number;
  total_invoiced: number;
  total_paid: number;
  outstanding_balance: number;
}

interface ProductOption {
  product_id: number;
  sku: string;
  product_name: string;
  unit: string;
  sale_price: number;
  current_stock: number;
  is_active: number;
}

interface InvoiceLine {
  product_id: number;
  sku?: string;
  product_name?: string;
  unit?: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  line_total?: number;
}

interface SalesInvoice {
  invoice_id: number;
  invoice_number: string;
  customer_id: number;
  customer_name: string;
  customer_email?: string;
  customer_phone?: string;
  customer_address?: string;
  invoice_date: string;
  due_date: string;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  status: 'unpaid' | 'partial' | 'paid' | 'cancelled';
  notes: string;
  items: InvoiceLine[];
}

interface Payment {
  payment_id: number;
  invoice_id: number;
  invoice_number: string;
  customer_name: string;
  payment_date: string;
  amount: number;
  payment_method: 'cash' | 'bank_transfer' | 'cheque' | 'card';
  reference_no: string;
  notes: string;
}

export function CustomersPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('sales.manage');

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [openForm, setOpenForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    customer_name: '',
    email: '',
    phone: '',
    address: '',
    credit_limit: '500000',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCustomers(await apiFetch<Customer[]>('/customers'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load customers.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.customer_name.trim()) return;
    setSaving(true);
    try {
      await apiFetch('/customers', {
        method: 'POST',
        body: JSON.stringify({ ...form, credit_limit: Number(form.credit_limit || 0) }),
      });
      showToast('success', 'Customer added.');
      setOpenForm(false);
      setForm({ customer_name: '', email: '', phone: '', address: '', credit_limit: '500000' });
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to create customer.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<Customer>> = [
    {
      key: 'customer_name',
      header: 'Customer',
      sortable: true,
      sortValue: (r) => r.customer_name,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.customer_name}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{r.email || r.phone || '—'}</div>
        </div>
      ),
    },
    {
      key: 'invoices',
      header: 'Invoices',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.invoice_count,
      render: (r) => <span className="num">{r.invoice_count}</span>,
    },
    {
      key: 'total_invoiced',
      header: 'Total Billed',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.total_invoiced,
      render: (r) => <span className="num">{formatCurrency(r.total_invoiced, currency)}</span>,
    },
    {
      key: 'total_paid',
      header: 'Total Paid',
      align: 'right',
      render: (r) => <span className="num">{formatCurrency(r.total_paid, currency)}</span>,
    },
    {
      key: 'outstanding_balance',
      header: 'Receivable Balance',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.outstanding_balance,
      render: (r) => (
        <Badge variant={r.outstanding_balance > 0 ? 'warning' : 'success'}>
          <span className="num">{formatCurrency(r.outstanding_balance, currency)}</span>
        </Badge>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-subtitle">Receivable balances computed live from vw_customer_balances</p>
        </div>
        {canManage && (
          <Button onClick={() => setOpenForm(true)}>
            <Plus size={16} /> Add Customer
          </Button>
        )}
      </div>

      <DataTable
        rows={customers}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search customers..."
        searchKeys={[(r) => r.customer_name, (r) => r.email, (r) => r.phone]}
        renderCard={(r) => (
          <>
            <div className="entity-card-header">
              <div>
                <div className="entity-card-title">{r.customer_name}</div>
                <div className="entity-card-subtitle">{r.email || r.phone || 'No contact info'}</div>
              </div>
              <Badge variant={r.outstanding_balance > 0 ? 'warning' : 'success'}>
                {r.outstanding_balance > 0 ? 'Due' : 'Settled'}
              </Badge>
            </div>
            <div className="entity-card-metrics">
              <div>
                <div className="entity-card-metric-label">Total Billed</div>
                <div className="entity-card-metric-value num">{formatCurrency(r.total_invoiced, currency)}</div>
              </div>
              <div>
                <div className="entity-card-metric-label">Receivable</div>
                <div className="entity-card-metric-value num">{formatCurrency(r.outstanding_balance, currency)}</div>
              </div>
            </div>
            <div className="entity-card-footer">
              <span>{r.invoice_count} invoice{r.invoice_count === 1 ? '' : 's'}</span>
              <span className="num">Paid: {formatCurrency(r.total_paid, currency)}</span>
            </div>
          </>
        )}
      />

      <SlideOver
        open={openForm}
        title="New Customer"
        onClose={() => setOpenForm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenForm(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="customer-form">
              Create Customer
            </Button>
          </>
        }
      >
        <form id="customer-form" onSubmit={handleSave} className="form-stack">
          <Input
            label="Customer Name"
            required
            value={form.customer_name}
            onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
            placeholder="Crescent Retail Holdings"
          />
          <div className="grid-2">
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              label="Phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <Input
            label="Credit Limit"
            type="number"
            min="0"
            value={form.credit_limit}
            onChange={(e) => setForm({ ...form, credit_limit: e.target.value })}
          />
          <Textarea
            label="Billing Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </form>
      </SlideOver>
    </div>
  );
}

export function SalesInvoicesPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('sales.manage');

  const [invoices, setInvoices] = useState<SalesInvoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');

  // Printable Invoice Preview Modal
  const [printInvoice, setPrintInvoice] = useState<SalesInvoice | null>(null);

  // Invoice Builder SlideOver
  const [openBuilder, setOpenBuilder] = useState(false);
  const [saving, setSaving] = useState(false);
  const [builderError, setBuilderError] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [discountAmount, setDiscountAmount] = useState('0');
  const [taxRate, setTaxRate] = useState('17');
  const [initialPaid, setInitialPaid] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank_transfer' | 'cheque' | 'card'>('bank_transfer');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<InvoiceLine[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [invList, custList, prodList] = await Promise.all([
        apiFetch<SalesInvoice[]>('/sales'),
        apiFetch<Customer[]>('/customers'),
        apiFetch<ProductOption[]>('/products'),
      ]);
      setInvoices(invList);
      setCustomers(custList);
      setProducts(prodList.filter((p) => p.is_active === 1));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load sales invoices.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredInvoices = useMemo(
    () => invoices.filter((i) => (statusFilter === 'all' ? true : i.status === statusFilter)),
    [invoices, statusFilter],
  );

  const matchingCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return q ? customers.filter((c) => c.customer_name.toLowerCase().includes(q)) : customers;
  }, [customers, customerSearch]);

  const matchingProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 6);
    return products.filter(
      (p) => p.sku.toLowerCase().includes(q) || p.product_name.toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  const openNewBuilder = () => {
    setBuilderError('');
    setCustomerSearch('');
    setProductSearch('');
    setCustomerId(customers[0] ? String(customers[0].customer_id) : '');
    const today = new Date().toISOString().slice(0, 10);
    setInvoiceDate(today);
    setDueDate(today);
    setDiscountAmount('0');
    setTaxRate('17');
    setInitialPaid('0');
    setPaymentMethod('bank_transfer');
    setNotes('');
    setLines([]);
    setOpenBuilder(true);
  };

  const addProductLine = (p: ProductOption) => {
    const existingIdx = lines.findIndex((l) => l.product_id === p.product_id);
    if (existingIdx >= 0) {
      const next = [...lines];
      next[existingIdx] = { ...next[existingIdx], quantity: next[existingIdx].quantity + 1 };
      setLines(next);
    } else {
      setLines([
        ...lines,
        {
          product_id: p.product_id,
          sku: p.sku,
          product_name: p.product_name,
          unit: p.unit,
          quantity: 1,
          unit_price: p.sale_price,
          discount_percent: 0,
        },
      ]);
    }
    setProductSearch('');
  };

  const lineSubtotal = lines.reduce((acc, l) => {
    const net = l.quantity * l.unit_price * (1 - (l.discount_percent || 0) / 100);
    return acc + net;
  }, 0);
  const taxableBase = Math.max(0, lineSubtotal - Number(discountAmount || 0));
  const taxAmt = Math.round(taxableBase * (Number(taxRate || 0) / 100) * 100) / 100;
  const grandTotal = Math.round((taxableBase + taxAmt) * 100) / 100;

  const submitInvoice = async (andPrint: boolean) => {
    setBuilderError('');
    if (!customerId || lines.length === 0) {
      setBuilderError('Select a customer and add at least one product line.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ invoice_id: number }>('/sales', {
        method: 'POST',
        body: JSON.stringify({
          customer_id: Number(customerId),
          invoice_date: invoiceDate,
          due_date: dueDate,
          discount_amount: Number(discountAmount || 0),
          tax_rate: Number(taxRate || 0),
          notes: notes.trim(),
          initial_paid: Number(initialPaid || 0),
          payment_method: paymentMethod,
          items: lines.map((l) => ({
            product_id: l.product_id,
            quantity: Number(l.quantity),
            unit_price: Number(l.unit_price),
            discount_percent: Number(l.discount_percent || 0),
          })),
        }),
      });
      showToast('success', 'Invoice created: stock locked & double-entry journal posted.');
      setOpenBuilder(false);
      const updated = await apiFetch<SalesInvoice[]>('/sales');
      setInvoices(updated);
      setProducts((await apiFetch<ProductOption[]>('/products')).filter((p) => p.is_active === 1));
      if (andPrint) {
        const created = updated.find((i) => i.invoice_id === res.invoice_id);
        if (created) setPrintInvoice(created);
      }
    } catch (err) {
      setBuilderError(err instanceof Error ? err.message : 'Unable to save invoice.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<SalesInvoice>> = [
    {
      key: 'invoice_number',
      header: 'Invoice #',
      sortable: true,
      sortValue: (r) => r.invoice_number,
      render: (r) => <span className="num" style={{ fontWeight: 600 }}>{r.invoice_number}</span>,
    },
    {
      key: 'invoice_date',
      header: 'Date',
      sortable: true,
      sortValue: (r) => r.invoice_date,
      render: (r) => <span style={{ whiteSpace: 'nowrap' }}>{formatDate(r.invoice_date)}</span>,
    },
    {
      key: 'customer_name',
      header: 'Customer',
      sortable: true,
      sortValue: (r) => r.customer_name,
      render: (r) => <span style={{ fontWeight: 500 }}>{r.customer_name}</span>,
    },
    {
      key: 'total_amount',
      header: 'Total',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.total_amount,
      render: (r) => <span className="num" style={{ fontWeight: 600 }}>{formatCurrency(r.total_amount, currency)}</span>,
    },
    {
      key: 'paid_amount',
      header: 'Paid',
      align: 'right',
      render: (r) => <span className="num">{formatCurrency(r.paid_amount, currency)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => {
        const v: Record<string, 'success' | 'warning' | 'danger' | 'neutral'> = {
          paid: 'success',
          partial: 'warning',
          unpaid: 'danger',
          cancelled: 'neutral',
        };
        return <Badge variant={v[r.status] || 'neutral'}>{r.status}</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Invoice',
      align: 'right',
      render: (r) => (
        <Button variant="ghost" size="sm" onClick={() => setPrintInvoice(r)}>
          <Eye size={14} /> View / Print
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Sales Invoices</h1>
          <p className="page-subtitle">Transactional invoice creation with SELECT ... FOR UPDATE stock verification</p>
        </div>
        {canManage && (
          <Button onClick={openNewBuilder}>
            <Plus size={16} /> New Invoice
          </Button>
        )}
      </div>

      <div className="no-print">
        <DataTable
          rows={filteredInvoices}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search invoice number or customer..."
          searchKeys={[(r) => r.invoice_number, (r) => r.customer_name]}
          renderCard={(r) => {
            const v: Record<string, 'success' | 'warning' | 'danger' | 'neutral'> = {
              paid: 'success',
              partial: 'warning',
              unpaid: 'danger',
              cancelled: 'neutral',
            };
            return (
              <>
                <div className="entity-card-header">
                  <div>
                    <div className="entity-card-title num">{r.invoice_number}</div>
                    <div className="entity-card-subtitle">{r.customer_name}</div>
                  </div>
                  <Badge variant={v[r.status] || 'neutral'}>{r.status}</Badge>
                </div>
                <div className="entity-card-metrics">
                  <div>
                    <div className="entity-card-metric-label">Total</div>
                    <div className="entity-card-metric-value num">{formatCurrency(r.total_amount, currency)}</div>
                  </div>
                  <div>
                    <div className="entity-card-metric-label">Paid</div>
                    <div className="entity-card-metric-value num">{formatCurrency(r.paid_amount, currency)}</div>
                  </div>
                </div>
                <div className="entity-card-footer">
                  <span>{formatDate(r.invoice_date)}</span>
                  <Button variant="ghost" size="sm" onClick={() => setPrintInvoice(r)}>
                    <Eye size={14} /> View / Print
                  </Button>
                </div>
              </>
            );
          }}
          filterSlot={
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="field-control"
              style={{ width: 'auto', minHeight: '34px', fontSize: '13px' }}
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="unpaid">Unpaid</option>
            </select>
          }
        />
      </div>

      {/* Sales Invoice Builder SlideOver */}
      <SlideOver
        open={openBuilder}
        wide
        title="Sales Invoice Builder"
        onClose={() => setOpenBuilder(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenBuilder(false)}>
              Cancel
            </Button>
            <Button variant="secondary" loading={saving} onClick={() => submitInvoice(false)}>
              Save Invoice
            </Button>
            <Button loading={saving} onClick={() => submitInvoice(true)}>
              <Printer size={15} /> Save & Print
            </Button>
          </>
        }
      >
        <div className="form-stack">
          {builderError && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--color-danger-bg)', color: 'var(--color-danger)', fontSize: '13px' }}>
              {builderError}
            </div>
          )}

          {/* Customer Searchable Picker */}
          <div className="grid-2">
            <Input
              label="Filter Customer"
              placeholder="Type customer name..."
              value={customerSearch}
              onChange={(e) => {
                setCustomerSearch(e.target.value);
                const first = customers.find((c) => c.customer_name.toLowerCase().includes(e.target.value.toLowerCase()));
                if (first) setCustomerId(String(first.customer_id));
              }}
            />
            <Select label="Customer" required value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Select customer...</option>
              {matchingCustomers.map((c) => (
                <option key={c.customer_id} value={String(c.customer_id)}>
                  {c.customer_name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid-2">
            <DatePicker label="Invoice Date" required value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
            <DatePicker label="Due Date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>

          {/* Product Quick Add Search */}
          <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px', background: 'var(--bg-subtle)' }}>
            <Input
              label="Add Product to Invoice"
              placeholder="Search SKU or product name and click to add..."
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
              {matchingProducts.map((p) => (
                <button
                  key={p.product_id}
                  type="button"
                  onClick={() => addProductLine(p)}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '12px' }}
                >
                  + {p.sku} · {p.product_name} ({p.current_stock} left)
                </button>
              ))}
            </div>
          </div>

          {/* Line Items */}
          {lines.length > 0 && (
            <div className="table-scroll" style={{ border: '1px solid var(--border-color)', borderRadius: '8px' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th style={{ width: '90px' }}>Qty</th>
                    <th style={{ width: '120px' }}>Unit Price</th>
                    <th style={{ width: '90px' }}>Disc %</th>
                    <th className="align-right">Line Total</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, idx) => {
                    const prod = products.find((p) => p.product_id === line.product_id);
                    const available = prod?.current_stock ?? 0;
                    const overStock = line.quantity > available;
                    const netLine = line.quantity * line.unit_price * (1 - line.discount_percent / 100);
                    return (
                      <tr key={line.product_id}>
                        <td>
                          <div style={{ fontWeight: 500 }}>{line.product_name}</div>
                          <div className="num" style={{ fontSize: '11.5px', color: overStock ? 'var(--color-danger)' : 'var(--text-muted)' }}>
                            {overStock ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <AlertTriangle size={12} /> Only {available} in stock!
                              </span>
                            ) : (
                              `${line.sku} · ${available} available`
                            )}
                          </div>
                        </td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            className="field-control num"
                            style={{ minHeight: '32px', padding: '4px 8px' }}
                            value={line.quantity}
                            onChange={(e) => {
                              const next = [...lines];
                              next[idx] = { ...next[idx], quantity: Math.max(1, Number(e.target.value)) };
                              setLines(next);
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="field-control num"
                            style={{ minHeight: '32px', padding: '4px 8px' }}
                            value={line.unit_price}
                            onChange={(e) => {
                              const next = [...lines];
                              next[idx] = { ...next[idx], unit_price: Math.max(0, Number(e.target.value)) };
                              setLines(next);
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            className="field-control num"
                            style={{ minHeight: '32px', padding: '4px 8px' }}
                            value={line.discount_percent}
                            onChange={(e) => {
                              const next = [...lines];
                              next[idx] = { ...next[idx], discount_percent: Math.min(100, Math.max(0, Number(e.target.value))) };
                              setLines(next);
                            }}
                          />
                        </td>
                        <td className="align-right num" style={{ fontWeight: 500 }}>
                          {formatCurrency(netLine, currency)}
                        </td>
                        <td>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                            aria-label="Remove line"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid-3">
            <Input
              label="Invoice Discount"
              type="number"
              min="0"
              step="0.01"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(e.target.value)}
            />
            <Input
              label="Tax Rate (%)"
              type="number"
              min="0"
              step="0.1"
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
            />
            <Input
              label="Initial Payment"
              type="number"
              min="0"
              step="0.01"
              value={initialPaid}
              onChange={(e) => setInitialPaid(e.target.value)}
            />
          </div>

          <div className="grid-2">
            <Select
              label="Payment Method (if paid)"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'bank_transfer' | 'cheque' | 'card')}
            >
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="cheque">Cheque</option>
            </Select>
            <Input
              label="Notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional delivery or payment terms"
            />
          </div>

          <div style={{ padding: '14px 16px', background: 'var(--bg-subtle)', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span>Subtotal</span>
              <span className="num">{formatCurrency(lineSubtotal, currency)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span>Tax ({taxRate}%)</span>
              <span className="num">{formatCurrency(taxAmt, currency)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', fontWeight: 600, paddingTop: '6px', borderTop: '1px solid var(--border-color)' }}>
              <span>Grand Total</span>
              <span className="num">{formatCurrency(grandTotal, currency)}</span>
            </div>
          </div>
        </div>
      </SlideOver>

      {/* Clean Printable Invoice Modal */}
      <Modal
        open={Boolean(printInvoice)}
        size="lg"
        title={printInvoice ? `Invoice ${printInvoice.invoice_number}` : ''}
        onClose={() => setPrintInvoice(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPrintInvoice(null)}>
              Close
            </Button>
            <Button onClick={() => window.print()}>
              <Printer size={15} /> Print Invoice
            </Button>
          </>
        }
      >
        {printInvoice && (
          <div className="print-sheet" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid var(--border-color)', paddingBottom: '14px' }}>
              <div>
                <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-primary)' }}>UnifiedBiz Enterprise</div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  Integrated Business & Accounting System · Tax Invoice
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="num" style={{ fontSize: '17px', fontWeight: 700 }}>{printInvoice.invoice_number}</div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                  Issued: {formatDate(printInvoice.invoice_date)} · Due: {formatDate(printInvoice.due_date)}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <div>
                <div style={{ fontWeight: 600, marginBottom: '2px' }}>Bill To</div>
                <div style={{ fontWeight: 500 }}>{printInvoice.customer_name}</div>
                {printInvoice.customer_address && <div style={{ color: 'var(--text-muted)' }}>{printInvoice.customer_address}</div>}
                {printInvoice.customer_phone && <div style={{ color: 'var(--text-muted)' }}>{printInvoice.customer_phone}</div>}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 600, marginBottom: '4px' }}>Payment Status</div>
                <Badge variant={printInvoice.status === 'paid' ? 'success' : printInvoice.status === 'partial' ? 'warning' : 'danger'}>
                  {printInvoice.status.toUpperCase()}
                </Badge>
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Description</th>
                    <th className="align-right">Qty</th>
                    <th className="align-right">Unit Price</th>
                    <th className="align-right">Disc %</th>
                    <th className="align-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {printInvoice.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="num">{item.sku}</td>
                      <td>{item.product_name}</td>
                      <td className="align-right num">{item.quantity}</td>
                      <td className="align-right num">{formatCurrency(item.unit_price, currency)}</td>
                      <td className="align-right num">{item.discount_percent}%</td>
                      <td className="align-right num">{formatCurrency(item.line_total ?? item.quantity * item.unit_price, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <div style={{ width: '260px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal</span>
                  <span className="num">{formatCurrency(printInvoice.subtotal, currency)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Discount</span>
                  <span className="num">{formatCurrency(printInvoice.discount_amount, currency)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Tax</span>
                  <span className="num">{formatCurrency(printInvoice.tax_amount, currency)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '15px', borderTop: '1px solid var(--border-color)', paddingTop: '6px' }}>
                  <span>Total</span>
                  <span className="num">{formatCurrency(printInvoice.total_amount, currency)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--color-success)' }}>
                  <span>Paid</span>
                  <span className="num">{formatCurrency(printInvoice.paid_amount, currency)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                  <span>Balance Due</span>
                  <span className="num">{formatCurrency(printInvoice.total_amount - printInvoice.paid_amount, currency)}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '24px', borderTop: '1px dashed var(--border-color)', fontSize: '12px', color: 'var(--text-muted)' }}>
              <div>Prepared By: _______________________</div>
              <div>Authorized Signature: _______________________</div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function PaymentsPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('sales.manage');

  const [payments, setPayments] = useState<Payment[]>([]);
  const [openInvoices, setOpenInvoices] = useState<SalesInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [openForm, setOpenForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    invoice_id: '',
    payment_date: new Date().toISOString().slice(0, 10),
    amount: '',
    payment_method: 'bank_transfer' as 'cash' | 'bank_transfer' | 'cheque' | 'card',
    reference_no: '',
    notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [payList, invList] = await Promise.all([
        apiFetch<Payment[]>('/payments'),
        apiFetch<SalesInvoice[]>('/sales'),
      ]);
      setPayments(payList);
      setOpenInvoices(invList.filter((i) => i.status === 'unpaid' || i.status === 'partial'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load payments.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openModal = () => {
    setError('');
    const first = openInvoices[0];
    setForm({
      invoice_id: first ? String(first.invoice_id) : '',
      payment_date: new Date().toISOString().slice(0, 10),
      amount: first ? String(Math.round((first.total_amount - first.paid_amount) * 100) / 100) : '',
      payment_method: 'bank_transfer',
      reference_no: '',
      notes: '',
    });
    setOpenForm(true);
  };

  const handleRecord = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.invoice_id || Number(form.amount) <= 0) {
      setError('Select an invoice and enter a positive payment amount.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({
          invoice_id: Number(form.invoice_id),
          payment_date: form.payment_date,
          amount: Number(form.amount),
          payment_method: form.payment_method,
          reference_no: form.reference_no.trim(),
          notes: form.notes.trim(),
        }),
      });
      showToast('success', 'Payment recorded and receivable journal entry posted.');
      setOpenForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<Payment>> = [
    {
      key: 'payment_date',
      header: 'Date',
      sortable: true,
      sortValue: (r) => r.payment_date,
      render: (r) => formatDate(r.payment_date),
    },
    {
      key: 'invoice_number',
      header: 'Invoice #',
      render: (r) => <span className="num" style={{ fontWeight: 600 }}>{r.invoice_number}</span>,
    },
    {
      key: 'customer_name',
      header: 'Customer',
      sortable: true,
      sortValue: (r) => r.customer_name,
      render: (r) => r.customer_name,
    },
    {
      key: 'method',
      header: 'Method',
      render: (r) => <Badge variant="info">{r.payment_method.replace('_', ' ')}</Badge>,
    },
    { key: 'ref', header: 'Reference', render: (r) => <span className="num">{r.reference_no || '—'}</span> },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.amount,
      render: (r) => <span className="num" style={{ fontWeight: 600 }}>{formatCurrency(r.amount, currency)}</span>,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Customer Payments</h1>
          <p className="page-subtitle">Calls sp_record_payment to settle invoices and credit Accounts Receivable</p>
        </div>
        {canManage && (
          <Button onClick={openModal} disabled={openInvoices.length === 0}>
            <Plus size={16} /> Record Payment
          </Button>
        )}
      </div>

      <DataTable
        rows={payments}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search invoice, customer, or reference..."
        searchKeys={[(r) => r.invoice_number, (r) => r.customer_name, (r) => r.reference_no]}
        renderCard={(r) => (
          <>
            <div className="entity-card-header">
              <div>
                <div className="entity-card-title">{r.customer_name}</div>
                <div className="entity-card-subtitle num">Invoice {r.invoice_number}</div>
              </div>
              <Badge variant="info">{r.payment_method.replace('_', ' ')}</Badge>
            </div>
            <div className="entity-card-metrics">
              <div>
                <div className="entity-card-metric-label">Amount</div>
                <div className="entity-card-metric-value num">{formatCurrency(r.amount, currency)}</div>
              </div>
              <div>
                <div className="entity-card-metric-label">Reference</div>
                <div className="entity-card-metric-value num">{r.reference_no || '—'}</div>
              </div>
            </div>
            <div className="entity-card-footer">
              <span>{formatDate(r.payment_date)}</span>
            </div>
          </>
        )}
      />

      <SlideOver
        open={openForm}
        title="Record Customer Payment"
        onClose={() => setOpenForm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenForm(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="payment-form">
              Post Payment
            </Button>
          </>
        }
      >
        <form id="payment-form" onSubmit={handleRecord} className="form-stack">
          {error && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--color-danger-bg)', color: 'var(--color-danger)', fontSize: '13px' }}>
              {error}
            </div>
          )}
          <Select
            label="Open Invoice"
            required
            value={form.invoice_id}
            onChange={(e) => {
              const inv = openInvoices.find((i) => i.invoice_id === Number(e.target.value));
              setForm({
                ...form,
                invoice_id: e.target.value,
                amount: inv ? String(Math.round((inv.total_amount - inv.paid_amount) * 100) / 100) : '',
              });
            }}
          >
            <option value="">Select invoice...</option>
            {openInvoices.map((i) => (
              <option key={i.invoice_id} value={String(i.invoice_id)}>
                {i.invoice_number} · {i.customer_name} (Due: {formatCurrency(i.total_amount - i.paid_amount, currency)})
              </option>
            ))}
          </Select>

          <div className="grid-2">
            <DatePicker label="Payment Date" required value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} />
            <Input
              label="Amount"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>

          <div className="grid-2">
            <Select
              label="Payment Method"
              value={form.payment_method}
              onChange={(e) => setForm({ ...form, payment_method: e.target.value as 'cash' | 'bank_transfer' | 'cheque' | 'card' })}
            >
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="cheque">Cheque</option>
              <option value="card">Card</option>
            </Select>
            <Input
              label="Reference #"
              value={form.reference_no}
              onChange={(e) => setForm({ ...form, reference_no: e.target.value })}
              placeholder="TXN-99410"
            />
          </div>

          <Textarea
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </form>
      </SlideOver>
    </div>
  );
}
