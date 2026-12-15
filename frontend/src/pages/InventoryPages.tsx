import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Archive, ArrowUpDown, Edit2, FolderPlus, Plus } from 'lucide-react';
import { apiFetch } from '../api/client.ts';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Input,
  Select,
  SlideOver,
  Tabs,
  Textarea,
  type Column,
} from '../components/ui/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency, formatDate } from '../utils/format.ts';

interface Category {
  category_id: number;
  category_name: string;
  sub_category?: string;
  description: string;
  is_active: number;
}

interface Product {
  product_id: number;
  category_id: number;
  category_name: string;
  sub_category?: string;
  supplier_name?: string;
  sku: string;
  product_name: string;
  unit: string;
  cost_price: number;
  sale_price: number;
  reorder_level: number;
  current_stock: number;
  stock_value: number;
  is_active: number;
}

interface StockMovement {
  movement_id: number;
  product_id: number;
  sku: string;
  product_name: string;
  movement_type: 'purchase' | 'sale' | 'return' | 'adjustment';
  quantity_change: number;
  unit_cost: number;
  reference_type: string;
  reference_id: number | null;
  notes: string;
  created_by_name: string;
  created_at: string;
}

export function ProductsPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('inventory.manage');
  const canSeeCost = canManage || hasPermission('accounting.view');

  const [tab, setTab] = useState<'products' | 'categories'>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState('all');
  const [subCatFilter, setSubCatFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');

  // Product SlideOver
  const [openForm, setOpenForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    category_id: '',
    sub_category: '',
    supplier_name: '',
    sku: '',
    product_name: '',
    unit: 'pcs',
    cost_price: '',
    sale_price: '',
    reorder_level: '5',
    initial_stock: '0',
  });
  const [formError, setFormError] = useState('');

  // Category SlideOver
  const [openCatForm, setOpenCatForm] = useState(false);
  const [catForm, setCatForm] = useState({ category_name: '', sub_category: '', description: '' });
  const [savingCat, setSavingCat] = useState(false);

  // Deactivate Confirm
  const [deactivateTarget, setDeactivateTarget] = useState<Product | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prods, cats] = await Promise.all([
        apiFetch<Product[]>('/products'),
        apiFetch<Category[]>('/categories'),
      ]);
      setProducts(prods);
      setCategories(cats);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const subCategories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (catFilter !== 'all' && String(p.category_id) !== catFilter) return;
      if (p.sub_category?.trim()) set.add(p.sub_category.trim());
    });
    return Array.from(set).sort();
  }, [products, catFilter]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (catFilter !== 'all' && String(p.category_id) !== catFilter) return false;
      if (subCatFilter !== 'all' && (p.sub_category || '').trim() !== subCatFilter) return false;
      if (stockFilter === 'low' && !(p.is_active === 1 && p.current_stock <= p.reorder_level)) return false;
      if (stockFilter === 'inactive' && p.is_active === 1) return false;
      if (stockFilter === 'active' && p.is_active !== 1) return false;
      return true;
    });
  }, [products, catFilter, subCatFilter, stockFilter]);

  const openNewProduct = () => {
    setEditing(null);
    setFormError('');
    setForm({
      category_id: categories[0] ? String(categories[0].category_id) : '',
      sub_category: '',
      supplier_name: '',
      sku: '',
      product_name: '',
      unit: 'pcs',
      cost_price: '',
      sale_price: '',
      reorder_level: '5',
      initial_stock: '0',
    });
    setOpenForm(true);
  };

  const openEditProduct = (p: Product) => {
    setEditing(p);
    setFormError('');
    setForm({
      category_id: String(p.category_id),
      sub_category: p.sub_category || '',
      supplier_name: p.supplier_name || '',
      sku: p.sku,
      product_name: p.product_name,
      unit: p.unit,
      cost_price: String(p.cost_price),
      sale_price: String(p.sale_price),
      reorder_level: String(p.reorder_level),
      initial_stock: String(p.current_stock),
    });
    setOpenForm(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.category_id || !form.sku.trim() || !form.product_name.trim()) {
      setFormError('Category, SKU, and product name are required.');
      return;
    }
    if (Number(form.cost_price) < 0 || Number(form.sale_price) < 0) {
      setFormError('Cost and sale prices cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/products/${editing.product_id}`, {
          method: 'PUT',
          body: JSON.stringify({
            category_id: Number(form.category_id),
            sub_category: form.sub_category.trim(),
            supplier_name: form.supplier_name.trim(),
            product_name: form.product_name.trim(),
            unit: form.unit.trim() || 'pcs',
            cost_price: Number(form.cost_price),
            sale_price: Number(form.sale_price),
            reorder_level: Number(form.reorder_level || 0),
          }),
        });
        showToast('success', 'Product updated (audit log recorded).');
      } else {
        await apiFetch('/products', {
          method: 'POST',
          body: JSON.stringify({
            category_id: Number(form.category_id),
            sub_category: form.sub_category.trim(),
            supplier_name: form.supplier_name.trim(),
            sku: form.sku.trim().toUpperCase(),
            product_name: form.product_name.trim(),
            unit: form.unit.trim() || 'pcs',
            cost_price: Number(form.cost_price),
            sale_price: Number(form.sale_price),
            reorder_level: Number(form.reorder_level || 5),
            initial_stock: Number(form.initial_stock || 0),
          }),
        });
        showToast('success', 'Product added to catalog.');
      }
      setOpenForm(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catForm.category_name.trim()) return;
    setSavingCat(true);
    try {
      await apiFetch('/categories', {
        method: 'POST',
        body: JSON.stringify(catForm),
      });
      showToast('success', 'Category created.');
      setCatForm({ category_name: '', sub_category: '', description: '' });
      setOpenCatForm(false);
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to create category.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleToggleActive = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      const nextState = deactivateTarget.is_active === 1 ? 0 : 1;
      await apiFetch(`/products/${deactivateTarget.product_id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: nextState }),
      });
      showToast('success', nextState === 0 ? 'Product deactivated.' : 'Product reactivated.');
      setDeactivateTarget(null);
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update product status.');
    } finally {
      setDeactivating(false);
    }
  };

  const productColumns: Array<Column<Product>> = [
    {
      key: 'sku',
      header: 'SKU',
      sortable: true,
      sortValue: (r) => r.sku,
      render: (r) => <span className="num" style={{ fontWeight: 600 }}>{r.sku}</span>,
    },
    {
      key: 'product_name',
      header: 'Product',
      sortable: true,
      sortValue: (r) => r.product_name,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.product_name}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {r.category_name}
            {r.sub_category ? ` · ${r.sub_category}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'supplier_name',
      header: 'Supplier',
      sortable: true,
      sortValue: (r) => r.supplier_name || '',
      render: (r) => <span>{r.supplier_name || '—'}</span>,
    },
    ...(canSeeCost
      ? [
          {
            key: 'cost_price',
            header: 'Cost Price',
            align: 'right' as const,
            sortable: true,
            sortValue: (r: Product) => r.cost_price,
            render: (r: Product) => <span className="num">{formatCurrency(r.cost_price, currency)}</span>,
          },
        ]
      : []),
    {
      key: 'sale_price',
      header: 'Sale Price',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.sale_price,
      render: (r) => <span className="num" style={{ fontWeight: 500 }}>{formatCurrency(r.sale_price, currency)}</span>,
    },
    {
      key: 'current_stock',
      header: 'On Hand',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.current_stock,
      render: (r) => {
        const low = r.current_stock <= r.reorder_level;
        return (
          <Badge variant={r.current_stock === 0 ? 'danger' : low ? 'warning' : 'success'}>
            <span className="num">{r.current_stock} {r.unit}</span>
          </Badge>
        );
      },
    },
    ...(canSeeCost
      ? [
          {
            key: 'stock_value',
            header: 'Stock Value',
            align: 'right' as const,
            sortable: true,
            sortValue: (r: Product) => r.stock_value,
            render: (r: Product) => <span className="num">{formatCurrency(r.stock_value, currency)}</span>,
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <Badge variant={r.is_active === 1 ? 'success' : 'neutral'}>
          {r.is_active === 1 ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            render: (r: Product) => (
              <div style={{ display: 'inline-flex', gap: '6px' }}>
                <Button variant="ghost" size="sm" onClick={() => openEditProduct(r)} aria-label={`Edit ${r.product_name}`}>
                  <Edit2 size={14} /> Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeactivateTarget(r)}
                  aria-label={r.is_active === 1 ? `Deactivate ${r.product_name}` : `Activate ${r.product_name}`}
                >
                  <Archive size={14} /> {r.is_active === 1 ? 'Deactivate' : 'Restore'}
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  const categoryColumns: Array<Column<Category>> = [
    {
      key: 'category_name',
      header: 'Category Name',
      sortable: true,
      sortValue: (r) => r.category_name,
      render: (r) => <span style={{ fontWeight: 500 }}>{r.category_name}</span>,
    },
    {
      key: 'description',
      header: 'Description',
      render: (r) => <span style={{ color: 'var(--text-secondary)' }}>{r.description || '—'}</span>,
    },
    {
      key: 'count',
      header: 'Products',
      align: 'right',
      render: (r) => (
        <span className="num">{products.filter((p) => p.category_id === r.category_id).length}</span>
      ),
    },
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
          <h1 className="page-title">{canSeeCost ? 'Products & Categories' : 'Product Catalog'}</h1>
          <p className="page-subtitle">
            {canSeeCost
              ? 'Real-time SKU valuation computed from immutable stock movement ledgers'
              : 'Browse products, categories, sub-categories, and suppliers'}
          </p>
        </div>
        {canManage && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => setOpenCatForm(true)}>
              <FolderPlus size={16} /> New Category
            </Button>
            <Button onClick={openNewProduct}>
              <Plus size={16} /> Add Product
            </Button>
          </div>
        )}
      </div>

      {canSeeCost && (
        <Tabs
          tabs={[
            { key: 'products', label: `Products (${products.length})` },
            { key: 'categories', label: `Categories (${categories.length})` },
          ]}
          active={tab}
          onChange={(k) => setTab(k as 'products' | 'categories')}
        />
      )}

      {tab === 'products' || !canSeeCost ? (
        <DataTable
          rows={filteredProducts}
          columns={productColumns}
          loading={loading}
          searchPlaceholder="Search by SKU, product, sub-category, or supplier..."
          searchKeys={[
            (r) => r.sku,
            (r) => r.product_name,
            (r) => r.category_name,
            (r) => r.sub_category || '',
            (r) => r.supplier_name || '',
          ]}
          renderCard={(r) => {
            const isLow = canSeeCost && r.is_active === 1 && r.current_stock <= r.reorder_level;
            const outOfStock = r.current_stock <= 0;
            return (
              <>
                <div className="entity-card-header">
                  <div>
                    <div className="entity-card-title">{r.product_name}</div>
                    <div className="entity-card-subtitle num">
                      {r.sku} · {r.category_name}
                      {r.sub_category ? ` / ${r.sub_category}` : ''}
                    </div>
                  </div>
                  <Badge variant={r.is_active !== 1 ? 'neutral' : isLow || outOfStock ? 'danger' : 'success'}>
                    {r.is_active !== 1
                      ? 'Inactive'
                      : canSeeCost
                        ? isLow
                          ? 'Low Stock'
                          : 'In Stock'
                        : outOfStock
                          ? 'Out of Stock'
                          : 'Available'}
                  </Badge>
                </div>
                <div className="entity-card-metrics">
                  <div>
                    <div className="entity-card-metric-label">Sale Price</div>
                    <div className="entity-card-metric-value num">{formatCurrency(r.sale_price, currency)}</div>
                  </div>
                  <div>
                    <div className="entity-card-metric-label">Supplier</div>
                    <div className="entity-card-metric-value">{r.supplier_name || '—'}</div>
                  </div>
                </div>
                <div className="entity-card-footer">
                  <span className="num">
                    {canSeeCost
                      ? `Stock: ${r.current_stock} ${r.unit} · Value: ${formatCurrency(r.current_stock * r.cost_price, currency)}`
                      : `Available: ${r.current_stock} ${r.unit}`}
                  </span>
                  {canManage && (
                    <div style={{ display: 'inline-flex', gap: '4px' }}>
                      <Button variant="ghost" size="sm" onClick={() => openEditProduct(r)}>
                        <Edit2 size={13} /> Edit
                      </Button>
                      {r.is_active === 1 && (
                        <Button variant="ghost" size="sm" onClick={() => setDeactivateTarget(r)}>
                          Deactivate
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </>
            );
          }}
          filterSlot={
            <>
              <select
                value={catFilter}
                onChange={(e) => {
                  setCatFilter(e.target.value);
                  setSubCatFilter('all');
                }}
                className="field-control"
                style={{ width: 'auto', minHeight: '34px', fontSize: '13px' }}
                aria-label="Filter by category"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={String(c.category_id)}>
                    {c.category_name}
                  </option>
                ))}
              </select>
              {subCategories.length > 0 && (
                <select
                  value={subCatFilter}
                  onChange={(e) => setSubCatFilter(e.target.value)}
                  className="field-control"
                  style={{ width: 'auto', minHeight: '34px', fontSize: '13px' }}
                  aria-label="Filter by sub-category"
                >
                  <option value="all">All Sub-Categories</option>
                  {subCategories.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              )}
              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
                className="field-control"
                style={{ width: 'auto', minHeight: '34px', fontSize: '13px' }}
                aria-label="Filter by stock state"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="low">Low Stock Alert</option>
                <option value="inactive">Inactive</option>
              </select>
            </>
          }
          emptyAction={
            canManage ? <Button onClick={openNewProduct}>Add First Product</Button> : undefined
          }
        />
      ) : (
        <DataTable
          rows={categories}
          columns={categoryColumns}
          loading={loading}
          searchPlaceholder="Search categories..."
          searchKeys={[(r) => r.category_name, (r) => r.description]}
          renderCard={(r) => {
            const count = products.filter((p) => p.category_id === r.category_id).length;
            return (
              <>
                <div className="entity-card-header">
                  <div>
                    <div className="entity-card-title">{r.category_name}</div>
                    <div className="entity-card-subtitle">{r.description || 'No description'}</div>
                  </div>
                  <Badge variant={r.is_active === 1 ? 'success' : 'neutral'}>
                    {r.is_active === 1 ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <div className="entity-card-footer">
                  <span className="num">{count} product{count === 1 ? '' : 's'}</span>
                </div>
              </>
            );
          }}
        />
      )}

      {/* Product Create / Edit SlideOver */}
      <SlideOver
        open={openForm}
        title={editing ? `Edit Product · ${editing.sku}` : 'Add New Product'}
        onClose={() => setOpenForm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenForm(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="product-form">
              {editing ? 'Save Changes' : 'Create Product'}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSaveProduct} className="form-stack">
          {formError && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--color-danger-bg)', color: 'var(--color-danger)', fontSize: '13px' }}>
              {formError}
            </div>
          )}
          <div className="grid-2">
            <Select
              label="Category"
              required
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
            >
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.category_id} value={String(c.category_id)}>
                  {c.category_name}
                </option>
              ))}
            </Select>
            <Input
              label="Sub-Category (Optional)"
              value={form.sub_category}
              onChange={(e) => setForm({ ...form, sub_category: e.target.value })}
              placeholder="e.g. Routers, Laptops"
            />
          </div>

          <Input
            label="Supplier Name (Optional)"
            value={form.supplier_name}
            onChange={(e) => setForm({ ...form, supplier_name: e.target.value })}
            placeholder="e.g. Apex Tech Distributors"
          />

          <div className="grid-2">
            <Input
              label="SKU"
              required
              disabled={Boolean(editing)}
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="e.g. TECH-900"
              helperText={editing ? 'SKU is immutable once created' : 'Unique stock keeping unit'}
            />
            <Input
              label="Unit of Measure"
              required
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              placeholder="pcs / box / kg"
            />
          </div>

          <Input
            label="Product Name"
            required
            value={form.product_name}
            onChange={(e) => setForm({ ...form, product_name: e.target.value })}
            placeholder="Enterprise Laser Printer"
          />

          <div className="grid-2">
            <Input
              label="Cost Price"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.cost_price}
              onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
            />
            <Input
              label="Sale Price"
              type="number"
              min="0"
              step="0.01"
              required
              value={form.sale_price}
              onChange={(e) => setForm({ ...form, sale_price: e.target.value })}
            />
          </div>

          <div className="grid-2">
            <Input
              label="Reorder Level"
              type="number"
              min="0"
              required
              value={form.reorder_level}
              onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
              helperText="Triggers low-stock alerts"
            />
            {!editing && (
              <Input
                label="Opening Stock Qty"
                type="number"
                min="0"
                value={form.initial_stock}
                onChange={(e) => setForm({ ...form, initial_stock: e.target.value })}
                helperText="Creates opening movement"
              />
            )}
          </div>
        </form>
      </SlideOver>

      {/* Category SlideOver */}
      <SlideOver
        open={openCatForm}
        title="New Product Category"
        onClose={() => setOpenCatForm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenCatForm(false)}>
              Cancel
            </Button>
            <Button loading={savingCat} type="submit" form="cat-form">
              Create Category
            </Button>
          </>
        }
      >
        <form id="cat-form" onSubmit={handleSaveCategory} className="form-stack">
          <Input
            label="Category Name"
            required
            value={catForm.category_name}
            onChange={(e) => setCatForm({ ...catForm, category_name: e.target.value })}
            placeholder="e.g. Networking Hardware"
          />
          <Input
            label="Sub-Category (Optional)"
            value={catForm.sub_category}
            onChange={(e) => setCatForm({ ...catForm, sub_category: e.target.value })}
            placeholder="e.g. Routers & Switches"
          />
          <Textarea
            label="Description"
            value={catForm.description}
            onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
            placeholder="Brief description of items in this category"
          />
        </form>
      </SlideOver>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title={deactivateTarget?.is_active === 1 ? 'Deactivate Product' : 'Restore Product'}
        message={
          deactivateTarget?.is_active === 1
            ? `Deactivate "${deactivateTarget?.product_name}"? Historical invoices and stock movements will be preserved.`
            : `Restore "${deactivateTarget?.product_name}" to active catalog?`
        }
        confirmLabel={deactivateTarget?.is_active === 1 ? 'Deactivate' : 'Restore'}
        loading={deactivating}
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={handleToggleActive}
      />
    </div>
  );
}

export function StockPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('inventory.manage');

  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');

  const [openAdjust, setOpenAdjust] = useState(false);
  const [saving, setSaving] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    product_id: '',
    movement_type: 'adjustment' as 'adjustment' | 'return',
    quantity_change: '',
    notes: '',
  });
  const [adjustError, setAdjustError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [m, p] = await Promise.all([
        apiFetch<StockMovement[]>('/stock'),
        apiFetch<Product[]>('/products'),
      ]);
      setMovements(m);
      setProducts(p);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load stock movements.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () => movements.filter((m) => (typeFilter === 'all' ? true : m.movement_type === typeFilter)),
    [movements, typeFilter],
  );

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    setAdjustError('');
    const qty = Number(adjustForm.quantity_change);
    if (!adjustForm.product_id || !qty) {
      setAdjustError('Select a product and enter a non-zero integer quantity change.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/stock/adjust', {
        method: 'POST',
        body: JSON.stringify({
          product_id: Number(adjustForm.product_id),
          movement_type: adjustForm.movement_type,
          quantity_change: Math.trunc(qty),
          notes: adjustForm.notes.trim() || 'Manual adjustment',
        }),
      });
      showToast('success', 'Stock movement recorded.');
      setOpenAdjust(false);
      setAdjustForm({ product_id: '', movement_type: 'adjustment', quantity_change: '', notes: '' });
      await load();
    } catch (err) {
      setAdjustError(err instanceof Error ? err.message : 'Adjustment rejected by database rule.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<StockMovement>> = [
    {
      key: 'created_at',
      header: 'Date',
      sortable: true,
      sortValue: (r) => r.created_at,
      render: (r) => <span style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>{formatDate(r.created_at)}</span>,
    },
    {
      key: 'product',
      header: 'Product',
      sortable: true,
      sortValue: (r) => r.product_name,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.product_name}</div>
          <div className="num" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{r.sku}</div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Movement Type',
      render: (r) => {
        const map: Record<string, 'success' | 'info' | 'warning' | 'neutral'> = {
          purchase: 'success',
          sale: 'info',
          return: 'warning',
          adjustment: 'neutral',
        };
        return <Badge variant={map[r.movement_type] || 'neutral'}>{r.movement_type}</Badge>;
      },
    },
    {
      key: 'qty',
      header: 'Qty Change',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.quantity_change,
      render: (r) => (
        <span
          className="num"
          style={{
            fontWeight: 600,
            color: r.quantity_change > 0 ? 'var(--color-success)' : 'var(--color-danger)',
          }}
        >
          {r.quantity_change > 0 ? `+${r.quantity_change}` : r.quantity_change}
        </span>
      ),
    },
    {
      key: 'unit_cost',
      header: 'Unit Cost',
      align: 'right',
      render: (r) => <span className="num">{formatCurrency(r.unit_cost, currency)}</span>,
    },
    {
      key: 'notes',
      header: 'Reference / Notes',
      render: (r) => (
        <div>
          <div>{r.notes || '—'}</div>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            {r.reference_type} · by {r.created_by_name}
          </div>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Stock Ledger</h1>
          <p className="page-subtitle">Append-only inventory movements guarded by negative-stock database triggers</p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setAdjustError('');
              setAdjustForm({
                product_id: products[0] ? String(products[0].product_id) : '',
                movement_type: 'adjustment',
                quantity_change: '',
                notes: '',
              });
              setOpenAdjust(true);
            }}
          >
            <ArrowUpDown size={16} /> Adjust Stock
          </Button>
        )}
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search by SKU, product, or notes..."
        searchKeys={[(r) => r.sku, (r) => r.product_name, (r) => r.notes]}
        renderCard={(r) => (
          <>
            <div className="entity-card-header">
              <div>
                <div className="entity-card-title">{r.product_name}</div>
                <div className="entity-card-subtitle num">{r.sku}</div>
              </div>
              <Badge variant={r.quantity_change >= 0 ? 'success' : 'warning'}>{r.movement_type}</Badge>
            </div>
            <div className="entity-card-metrics">
              <div>
                <div className="entity-card-metric-label">Qty Change</div>
                <div className="entity-card-metric-value num">
                  {r.quantity_change > 0 ? `+${r.quantity_change}` : r.quantity_change}
                </div>
              </div>
              <div>
                <div className="entity-card-metric-label">Unit Cost</div>
                <div className="entity-card-metric-value num">{formatCurrency(r.unit_cost, currency)}</div>
              </div>
            </div>
            <div className="entity-card-footer">
              <span>{formatDate(r.created_at)}</span>
              <span>{r.notes || '—'}</span>
            </div>
          </>
        )}
        filterSlot={
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="field-control"
            style={{ width: 'auto', minHeight: '34px', fontSize: '13px' }}
          >
            <option value="all">All Movement Types</option>
            <option value="purchase">Purchases</option>
            <option value="sale">Sales</option>
            <option value="return">Returns</option>
            <option value="adjustment">Adjustments</option>
          </select>
        }
      />

      <SlideOver
        open={openAdjust}
        title="Manual Stock Adjustment / Return"
        onClose={() => setOpenAdjust(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenAdjust(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="adjust-form">
              Post Movement
            </Button>
          </>
        }
      >
        <form id="adjust-form" onSubmit={handleAdjust} className="form-stack">
          {adjustError && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--color-danger-bg)', color: 'var(--color-danger)', fontSize: '13px' }}>
              {adjustError}
            </div>
          )}
          <Select
            label="Product"
            required
            value={adjustForm.product_id}
            onChange={(e) => setAdjustForm({ ...adjustForm, product_id: e.target.value })}
          >
            <option value="">Select product...</option>
            {products.map((p) => (
              <option key={p.product_id} value={String(p.product_id)}>
                {p.sku} · {p.product_name} (On hand: {p.current_stock})
              </option>
            ))}
          </Select>

          <Select
            label="Movement Type"
            required
            value={adjustForm.movement_type}
            onChange={(e) => setAdjustForm({ ...adjustForm, movement_type: e.target.value as 'adjustment' | 'return' })}
          >
            <option value="adjustment">Inventory Adjustment (+/-)</option>
            <option value="return">Customer Return (+)</option>
          </Select>

          <Input
            label="Quantity Change"
            type="number"
            required
            value={adjustForm.quantity_change}
            onChange={(e) => setAdjustForm({ ...adjustForm, quantity_change: e.target.value })}
            placeholder="e.g. 5 or -2"
            helperText="Negative adjustments that drop stock below 0 are blocked by the database trigger."
          />

          <Textarea
            label="Reason / Notes"
            required
            value={adjustForm.notes}
            onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
            placeholder="Cycle count reconciliation or damaged units write-off"
          />
        </form>
      </SlideOver>
    </div>
  );
}
