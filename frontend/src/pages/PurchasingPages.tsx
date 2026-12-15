import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, Plus, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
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

interface Supplier {
  supplier_id: number;
  supplier_name: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  is_active: number;
}

interface ProductOption {
  product_id: number;
  sku: string;
  product_name: string;
  cost_price: number;
  current_stock: number;
  is_active: number;
}

interface PurchaseItem {
  product_id: number;
  sku: string;
  product_name: string;
  quantity: number;
  unit_cost: number;
  line_total: number;
}

interface PurchaseOrder {
  purchase_id: number;
  po_number: string;
  supplier_id: number;
  supplier_name: string;
  purchase_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  status: 'received' | 'partial' | 'paid';
  notes: string;
  items: PurchaseItem[];
}

export function SuppliersPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('purchasing.manage');

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [openForm, setOpenForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    supplier_name: '',
    contact_person: '',
    email: '',
    phone: '',
    address: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSuppliers(await apiFetch<Supplier[]>('/suppliers'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load suppliers.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.supplier_name.trim()) return;
    setSaving(true);
    try {
      await apiFetch('/suppliers', { method: 'POST', body: JSON.stringify(form) });
      showToast('success', 'Supplier added.');
      setOpenForm(false);
      setForm({ supplier_name: '', contact_person: '', email: '', phone: '', address: '' });
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to save supplier.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<Supplier>> = [
    {
      key: 'supplier_name',
      header: 'Supplier',
      sortable: true,
      sortValue: (r) => r.supplier_name,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.supplier_name}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{r.contact_person || '—'}</div>
        </div>
      ),
    },
    { key: 'email', header: 'Email', render: (r) => r.email || '—' },
    { key: 'phone', header: 'Phone', render: (r) => <span className="num">{r.phone || '—'}</span> },
    { key: 'address', header: 'Address', render: (r) => r.address || '—' },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <Badge variant={r.is_active === 1 ? 'success' : 'neutral'}>{r.is_active === 1 ? 'Active' : 'Inactive'}</Badge>,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Suppliers</h1>
          <p className="page-subtitle">Vendor directory for stock procurement and accounts payable</p>
        </div>
        {canManage && (
          <Button onClick={() => setOpenForm(true)}>
            <Plus size={16} /> Add Supplier
          </Button>
        )}
      </div>

      <DataTable
        rows={suppliers}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search suppliers..."
        searchKeys={[(r) => r.supplier_name, (r) => r.contact_person, (r) => r.email]}
        renderCard={(r) => (
          <>
            <div className="entity-card-header">
              <div>
                <div className="entity-card-title">{r.supplier_name}</div>
                <div className="entity-card-subtitle">{r.contact_person || 'No primary contact'}</div>
              </div>
              <Badge variant={r.is_active === 1 ? 'success' : 'neutral'}>
                {r.is_active === 1 ? 'Active' : 'Inactive'}
              </Badge>
            </div>
            <div className="entity-card-metrics">
              <div>
                <div className="entity-card-metric-label">Phone</div>
                <div className="entity-card-metric-value num">{r.phone || '—'}</div>
              </div>
              <div>
                <div className="entity-card-metric-label">Email</div>
                <div className="entity-card-metric-value" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {r.email || '—'}
                </div>
              </div>
            </div>
            {r.address && (
              <div className="entity-card-footer">
                <span>{r.address}</span>
              </div>
            )}
          </>
        )}
      />

      <SlideOver
        open={openForm}
        title="Add Supplier"
        onClose={() => setOpenForm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenForm(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="supplier-form">
              Save Supplier
            </Button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleSave} className="form-stack">
          <Input
            label="Supplier Company Name"
            required
            value={form.supplier_name}
            onChange={(e) => setForm({ ...form, supplier_name: e.target.value })}
            placeholder="Apex Global Distributors"
          />
          <Input
            label="Contact Person"
            value={form.contact_person}
            onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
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
          <Textarea
            label="Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
          />
        </form>
      </SlideOver>
    </div>
  );
}

export function PurchasesPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManage = hasPermission('purchasing.manage');

  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState<PurchaseOrder | null>(null);

  // PO Builder SlideOver
  const [openBuilder, setOpenBuilder] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [taxAmount, setTaxAmount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('0');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Array<{ product_id: number; quantity: number; unit_cost: number }>>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [poList, supList, prodList] = await Promise.all([
        apiFetch<PurchaseOrder[]>('/purchases'),
        apiFetch<Supplier[]>('/suppliers'),
        apiFetch<ProductOption[]>('/products'),
      ]);
      setPurchases(poList);
      setSuppliers(supList);
      setProducts(prodList.filter((p) => p.is_active === 1));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load purchases.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  // Handle ?reorder=<productId> deep-link from Dashboard / Bell notifications
  useEffect(() => {
    const reorderId = searchParams.get('reorder');
    if (reorderId && products.length > 0 && suppliers.length > 0 && canManage) {
      const prod = products.find((p) => p.product_id === Number(reorderId));
      if (prod) {
        setSupplierId(String(suppliers[0].supplier_id));
        setPurchaseDate(new Date().toISOString().slice(0, 10));
        setLines([{ product_id: prod.product_id, quantity: 10, unit_cost: prod.cost_price }]);
        setNotes(`Reorder replenishment for ${prod.sku}`);
        setTaxAmount('0');
        setPaidAmount('0');
        setOpenBuilder(true);
      }
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, products, suppliers, canManage, setSearchParams]);

  const openNewPo = () => {
    setError('');
    setSupplierId(suppliers[0] ? String(suppliers[0].supplier_id) : '');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setTaxAmount('0');
    setPaidAmount('0');
    setNotes('');
    const firstProd = products[0];
    setLines(firstProd ? [{ product_id: firstProd.product_id, quantity: 5, unit_cost: firstProd.cost_price }] : []);
    setOpenBuilder(true);
  };

  const subtotal = lines.reduce((acc, l) => acc + l.quantity * l.unit_cost, 0);
  const total = subtotal + Number(taxAmount || 0);

  const handleCreatePo = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!supplierId || lines.length === 0) {
      setError('Select a supplier and add at least one line item.');
      return;
    }
    if (lines.some((l) => l.quantity <= 0 || l.unit_cost < 0)) {
      setError('All line quantities must be positive and unit costs non-negative.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          supplier_id: Number(supplierId),
          purchase_date: purchaseDate,
          tax_amount: Number(taxAmount || 0),
          paid_amount: Number(paidAmount || 0),
          notes: notes.trim(),
          items: lines,
        }),
      });
      showToast('success', 'Purchase received: stock increased & journal entry posted.');
      setOpenBuilder(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record purchase.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<PurchaseOrder>> = [
    {
      key: 'po_number',
      header: 'PO #',
      sortable: true,
      sortValue: (r) => r.po_number,
      render: (r) => <span className="num" style={{ fontWeight: 600 }}>{r.po_number}</span>,
    },
    {
      key: 'purchase_date',
      header: 'Date',
      sortable: true,
      sortValue: (r) => r.purchase_date,
      render: (r) => formatDate(r.purchase_date),
    },
    {
      key: 'supplier_name',
      header: 'Supplier',
      sortable: true,
      sortValue: (r) => r.supplier_name,
      render: (r) => <span style={{ fontWeight: 500 }}>{r.supplier_name}</span>,
    },
    {
      key: 'total_amount',
      header: 'Total',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.total_amount,
      render: (r) => <span className="num" style={{ fontWeight: 500 }}>{formatCurrency(r.total_amount, currency)}</span>,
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
        const variant = r.status === 'paid' ? 'success' : r.status === 'partial' ? 'warning' : 'info';
        return <Badge variant={variant}>{r.status}</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Details',
      align: 'right',
      render: (r) => (
        <Button variant="ghost" size="sm" onClick={() => setViewing(r)}>
          <Eye size={14} /> View
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Purchase Orders</h1>
          <p className="page-subtitle">Receiving stock calls sp_receive_purchase to update inventory & accounts payable atomically</p>
        </div>
        {canManage && (
          <Button onClick={openNewPo}>
            <Plus size={16} /> Receive Purchase
          </Button>
        )}
      </div>

      <DataTable
        rows={purchases}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search PO number or supplier..."
        searchKeys={[(r) => r.po_number, (r) => r.supplier_name, (r) => r.notes]}
        renderCard={(r) => {
          const variant = r.status === 'paid' ? 'success' : r.status === 'partial' ? 'warning' : 'info';
          return (
            <>
              <div className="entity-card-header">
                <div>
                  <div className="entity-card-title num">{r.po_number}</div>
                  <div className="entity-card-subtitle">{r.supplier_name}</div>
                </div>
                <Badge variant={variant}>{r.status}</Badge>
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
                <span>{formatDate(r.purchase_date)}</span>
                <Button variant="ghost" size="sm" onClick={() => setViewing(r)}>
                  <Eye size={14} /> View
                </Button>
              </div>
            </>
          );
        }}
      />

      {/* Receive Purchase Builder SlideOver */}
      <SlideOver
        open={openBuilder}
        wide
        title="Receive Purchase Order"
        onClose={() => setOpenBuilder(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenBuilder(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="po-form">
              Receive Stock & Post Journal
            </Button>
          </>
        }
      >
        <form id="po-form" onSubmit={handleCreatePo} className="form-stack">
          {error && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--color-danger-bg)', color: 'var(--color-danger)', fontSize: '13px' }}>
              {error}
            </div>
          )}
          <div className="grid-2">
            <Select label="Supplier" required value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Select supplier...</option>
              {suppliers.map((s) => (
                <option key={s.supplier_id} value={String(s.supplier_id)}>
                  {s.supplier_name}
                </option>
              ))}
            </Select>
            <DatePicker label="Purchase Date" required value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
          </div>

          <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
            <div style={{ padding: '10px 14px', background: 'var(--bg-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)' }}>
              <strong style={{ fontSize: '13px' }}>Line Items</strong>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  const p = products[0];
                  if (p) setLines([...lines, { product_id: p.product_id, quantity: 1, unit_cost: p.cost_price }]);
                }}
              >
                <Plus size={14} /> Add Line
              </Button>
            </div>
            <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {lines.map((line, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '8px', alignItems: 'end' }}>
                  <Select
                    label={idx === 0 ? 'Product' : undefined}
                    value={String(line.product_id)}
                    onChange={(e) => {
                      const prod = products.find((p) => p.product_id === Number(e.target.value));
                      const next = [...lines];
                      next[idx] = {
                        ...next[idx],
                        product_id: Number(e.target.value),
                        unit_cost: prod ? prod.cost_price : next[idx].unit_cost,
                      };
                      setLines(next);
                    }}
                  >
                    {products.map((p) => (
                      <option key={p.product_id} value={String(p.product_id)}>
                        {p.sku} · {p.product_name}
                      </option>
                    ))}
                  </Select>
                  <Input
                    label={idx === 0 ? 'Qty' : undefined}
                    type="number"
                    min="1"
                    value={String(line.quantity)}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...next[idx], quantity: Math.max(1, Number(e.target.value)) };
                      setLines(next);
                    }}
                  />
                  <Input
                    label={idx === 0 ? 'Unit Cost' : undefined}
                    type="number"
                    min="0"
                    step="0.01"
                    value={String(line.unit_cost)}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...next[idx], unit_cost: Math.max(0, Number(e.target.value)) };
                      setLines(next);
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={lines.length <= 1}
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    aria-label="Remove line"
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid-2">
            <Input
              label="Tax Amount"
              type="number"
              min="0"
              step="0.01"
              value={taxAmount}
              onChange={(e) => setTaxAmount(e.target.value)}
            />
            <Input
              label="Initial Paid Amount"
              type="number"
              min="0"
              step="0.01"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              helperText="Remaining balance is credited to Accounts Payable"
            />
          </div>

          <Textarea
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Delivery reference or supplier invoice number"
          />

          <div style={{ padding: '12px 16px', background: 'var(--bg-subtle)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Total Purchase Value</span>
            <strong className="num" style={{ fontSize: '18px' }}>{formatCurrency(total, currency)}</strong>
          </div>
        </form>
      </SlideOver>

      {/* PO Detail Modal */}
      <Modal
        open={Boolean(viewing)}
        size="lg"
        title={viewing ? `Purchase Order · ${viewing.po_number}` : ''}
        onClose={() => setViewing(null)}
        footer={
          <Button variant="secondary" onClick={() => setViewing(null)}>
            Close
          </Button>
        }
      >
        {viewing && (
          <div className="form-stack">
            <div className="grid-3" style={{ fontSize: '13px' }}>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Supplier</div>
                <div style={{ fontWeight: 600 }}>{viewing.supplier_name}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Date</div>
                <div style={{ fontWeight: 500 }}>{formatDate(viewing.purchase_date)}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Status</div>
                <Badge variant={viewing.status === 'paid' ? 'success' : 'warning'}>{viewing.status}</Badge>
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th className="align-right">Qty</th>
                    <th className="align-right">Unit Cost</th>
                    <th className="align-right">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {viewing.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="num">{item.sku}</td>
                      <td>{item.product_name}</td>
                      <td className="align-right num">{item.quantity}</td>
                      <td className="align-right num">{formatCurrency(item.unit_cost, currency)}</td>
                      <td className="align-right num">{formatCurrency(item.line_total, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '24px', fontSize: '13.5px', paddingTop: '8px' }}>
              <span>Subtotal: <strong className="num">{formatCurrency(viewing.subtotal, currency)}</strong></span>
              <span>Tax: <strong className="num">{formatCurrency(viewing.tax_amount, currency)}</strong></span>
              <span>Total: <strong className="num">{formatCurrency(viewing.total_amount, currency)}</strong></span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
