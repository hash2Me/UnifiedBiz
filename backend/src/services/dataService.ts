import bcrypt from 'bcryptjs';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { isUsingMySql, pool } from '../config/db.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { mirrorDb } from './mirrorDb.ts';

async function withMySql<T>(userId: number | null, fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    if (userId !== null) {
      await conn.query('SET @app_user_id = ?', [userId]);
    } else {
      await conn.query('SET @app_user_id = NULL');
    }
    return await fn(conn);
  } finally {
    conn.release();
  }
}

export interface FirmEnvironment {
  firmName: string;
  tagline: string;
  industry: string;
  contactEmail: string;
  address: string;
  taxId: string;
  currency: string;
  theme: 'light' | 'dark';
  fiscalYearStart: string;
  enabledModules: {
    sales: boolean;
    inventory: boolean;
    purchasing: boolean;
    people: boolean;
    accounting: boolean;
  };
}

let firmEnvironmentState: FirmEnvironment = {
  firmName: 'UnifiedBiz',
  tagline: 'Unified Business Operations',
  industry: 'General',
  contactEmail: 'admin@unifiedbiz.local',
  address: '',
  taxId: '',
  currency: 'PKR',
  theme: 'light',
  fiscalYearStart: '07',
  enabledModules: {
    sales: true,
    inventory: true,
    purchasing: true,
    people: true,
    accounting: true,
  },
};

export const dataService = {
  // ---------------- AUTH ----------------
  async findUserForLogin(identifier: string) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT u.user_id, u.role_id, r.role_name, u.username, u.email, u.full_name, u.password_hash, u.is_active
           FROM users u
           JOIN roles r ON r.role_id = u.role_id
           WHERE (u.email = ? OR u.username = ?) LIMIT 1`,
          [identifier, identifier],
        );
        if (!rows.length) return null;
        const user = rows[0];
        const [permRows] = await conn.query<RowDataPacket[]>(
          `SELECT p.permission_code
           FROM role_permissions rp
           JOIN permissions p ON p.permission_id = rp.permission_id
           WHERE rp.role_id = ?`,
          [user.role_id],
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
          permissions: permRows.map((r) => String(r.permission_code)),
        };
      });
    }

    const u = mirrorDb.users.find(
      (x) => x.email.toLowerCase() === identifier.toLowerCase() || x.username.toLowerCase() === identifier.toLowerCase(),
    );
    if (!u) return null;
    const role = mirrorDb.roles.find((r) => r.role_id === u.role_id)!;
    const permIds = mirrorDb.rolePermissions.filter((rp) => rp.role_id === u.role_id).map((rp) => rp.permission_id);
    const permissions = mirrorDb.permissions
      .filter((p) => permIds.includes(p.permission_id))
      .map((p) => p.permission_code);

    return {
      userId: u.user_id,
      roleId: u.role_id,
      roleName: role.role_name,
      username: u.username,
      email: u.email,
      fullName: u.full_name,
      passwordHash: u.password_hash,
      isActive: u.is_active === 1,
      permissions,
    };
  },

  // ---------------- DASHBOARD ----------------
  async getDashboard() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [[todayRow]] = await conn.query<RowDataPacket[]>(
          `SELECT COALESCE(SUM(total_amount), 0) AS todaySales
           FROM sales_invoices WHERE invoice_date = CURDATE()`,
        );
        const [[monthRow]] = await conn.query<RowDataPacket[]>(
          `SELECT
             COALESCE(SUM(CASE WHEN DATE_FORMAT(invoice_date,'%Y-%m') = DATE_FORMAT(CURDATE(),'%Y-%m') THEN total_amount ELSE 0 END), 0) AS currentMonthSales,
             COALESCE(SUM(CASE WHEN DATE_FORMAT(invoice_date,'%Y-%m') = DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH),'%Y-%m') THEN total_amount ELSE 0 END), 0) AS prevMonthSales,
             COALESCE(SUM(total_amount - paid_amount), 0) AS receivables
           FROM sales_invoices`,
        );
        const [lowStock] = await conn.query<RowDataPacket[]>(
          `SELECT * FROM vw_low_stock ORDER BY shortage_qty DESC LIMIT 8`,
        );
        const [salesTrend] = await conn.query<RowDataPacket[]>(
          `SELECT DATE_FORMAT(invoice_date, '%Y-%m-%d') AS date, SUM(total_amount) AS revenue
           FROM sales_invoices
           WHERE invoice_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
           GROUP BY DATE_FORMAT(invoice_date, '%Y-%m-%d')
           ORDER BY date ASC`,
        );
        const [topProducts] = await conn.query<RowDataPacket[]>(
          `SELECT p.product_name AS name, SUM(sd.line_total) AS revenue, SUM(sd.quantity) AS units
           FROM sales_details sd
           JOIN products p ON p.product_id = sd.product_id
           GROUP BY p.product_id, p.product_name
           ORDER BY revenue DESC LIMIT 5`,
        );
        const [recentTransactions] = await conn.query<RowDataPacket[]>(
          `SELECT entry_number, entry_date, reference_type, description,
                  (SELECT COALESCE(SUM(debit),0) FROM journal_entry_details jed WHERE jed.journal_entry_id = je.journal_entry_id) AS amount
           FROM journal_entries je
           ORDER BY entry_date DESC, journal_entry_id DESC LIMIT 8`,
        );
        const [[expenseRow]] = await conn.query<RowDataPacket[]>(
          `SELECT COALESCE(SUM(amount), 0) AS totalExpenses FROM expenses`,
        );

        return {
          kpis: {
            todaySales: Number(todayRow.todaySales || 0),
            monthlyRevenue: Number(monthRow.currentMonthSales || 0),
            prevMonthRevenue: Number(monthRow.prevMonthSales || 0),
            receivables: Number(monthRow.receivables || 0),
            lowStockCount: lowStock.length,
            totalExpenses: Number(expenseRow.totalExpenses || 0),
          },
          salesTrend,
          topProducts,
          lowStock,
          recentTransactions,
        };
      });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const currMonth = todayStr.slice(0, 7);
    const prevDate = new Date();
    prevDate.setMonth(prevDate.getMonth() - 1);
    const prevMonth = prevDate.toISOString().slice(0, 7);

    const todaySales = mirrorDb.salesInvoices
      .filter((i) => i.invoice_date === todayStr)
      .reduce((acc, i) => acc + i.total_amount, 0);
    const monthlyRevenue = mirrorDb.salesInvoices
      .filter((i) => i.invoice_date.startsWith(currMonth))
      .reduce((acc, i) => acc + i.total_amount, 0);
    const prevMonthRevenue = mirrorDb.salesInvoices
      .filter((i) => i.invoice_date.startsWith(prevMonth))
      .reduce((acc, i) => acc + i.total_amount, 0);
    const receivables = mirrorDb.salesInvoices.reduce((acc, i) => acc + (i.total_amount - i.paid_amount), 0);
    const totalExpenses = mirrorDb.expenses.reduce((acc, e) => acc + e.amount, 0);

    const lowStock = mirrorDb.products
      .filter((p) => p.is_active === 1)
      .map((p) => {
        const current_stock = mirrorDb.getCurrentStock(p.product_id);
        const cat = mirrorDb.categories.find((c) => c.category_id === p.category_id);
        return {
          product_id: p.product_id,
          sku: p.sku,
          product_name: p.product_name,
          category_name: cat?.category_name || '',
          unit: p.unit,
          cost_price: p.cost_price,
          sale_price: p.sale_price,
          current_stock,
          reorder_level: p.reorder_level,
          shortage_qty: p.reorder_level - current_stock,
        };
      })
      .filter((p) => p.current_stock <= p.reorder_level)
      .sort((a, b) => b.shortage_qty - a.shortage_qty);

    // Build 30-day series
    const trendMap = new Map<string, number>();
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      trendMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const inv of mirrorDb.salesInvoices) {
      if (trendMap.has(inv.invoice_date)) {
        trendMap.set(inv.invoice_date, (trendMap.get(inv.invoice_date) || 0) + inv.total_amount);
      }
    }
    const salesTrend = Array.from(trendMap.entries()).map(([date, revenue]) => ({ date, revenue }));

    const prodTotals = new Map<number, { name: string; revenue: number; units: number }>();
    for (const sd of mirrorDb.salesDetails) {
      const p = mirrorDb.products.find((x) => x.product_id === sd.product_id);
      if (!p) continue;
      const cur = prodTotals.get(p.product_id) || { name: p.product_name, revenue: 0, units: 0 };
      cur.revenue += sd.line_total;
      cur.units += sd.quantity;
      prodTotals.set(p.product_id, cur);
    }
    const topProducts = Array.from(prodTotals.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const recentTransactions = [...mirrorDb.journalEntries]
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.journal_entry_id - a.journal_entry_id)
      .slice(0, 8)
      .map((je) => ({
        entry_number: je.entry_number,
        entry_date: je.entry_date,
        reference_type: je.reference_type,
        description: je.description,
        amount: mirrorDb.journalDetails
          .filter((d) => d.journal_entry_id === je.journal_entry_id)
          .reduce((acc, d) => acc + d.debit, 0),
      }));

    return {
      kpis: {
        todaySales,
        monthlyRevenue,
        prevMonthRevenue,
        receivables,
        lowStockCount: lowStock.length,
        totalExpenses,
      },
      salesTrend,
      topProducts,
      lowStock,
      recentTransactions,
    };
  },

  // ---------------- CATEGORIES & PRODUCTS ----------------
  async listCategories() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM categories ORDER BY category_name');
        return rows;
      });
    }
    return [...mirrorDb.categories].sort((a, b) => a.category_name.localeCompare(b.category_name));
  },

  async createCategory(input: { category_name: string; sub_category?: string; description?: string }) {
    if (!input.category_name?.trim()) throw new AppError('Category name is required.', 400);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query('INSERT INTO categories (category_name, description) VALUES (?, ?)', [
          input.category_name.trim(),
          input.description?.trim() || '',
        ]);
        const id = (res as { insertId: number }).insertId;
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM categories WHERE category_id = ?', [id]);
        return rows[0];
      });
    }
    if (mirrorDb.categories.some((c) => c.category_name.toLowerCase() === input.category_name.trim().toLowerCase())) {
      throw new AppError('Category name already exists.', 409, 'DUPLICATE_ENTRY');
    }
    const rec = {
      category_id: mirrorDb.categories.length + 10,
      category_name: input.category_name.trim(),
      sub_category: input.sub_category?.trim() || '',
      description: input.description?.trim() || '',
      is_active: 1,
    };
    mirrorDb.categories.push(rec);
    return rec;
  },

  async listProducts() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM vw_current_stock ORDER BY product_id DESC');
        return rows;
      });
    }
    return mirrorDb.products
      .map((p) => {
        const current_stock = mirrorDb.getCurrentStock(p.product_id);
        const cat = mirrorDb.categories.find((c) => c.category_id === p.category_id);
        return {
          ...p,
          category_name: cat?.category_name || '',
          sub_category: p.sub_category || cat?.sub_category || '',
          supplier_name: p.supplier_name || '',
          current_stock,
          stock_value: Math.round(current_stock * p.cost_price * 100) / 100,
        };
      })
      .sort((a, b) => b.product_id - a.product_id);
  },

  async createProduct(userId: number, input: {
    category_id: number;
    sub_category?: string;
    supplier_name?: string;
    sku: string;
    product_name: string;
    unit?: string;
    cost_price: number;
    sale_price: number;
    reorder_level: number;
    initial_stock?: number;
  }) {
    if (!input.sku?.trim() || !input.product_name?.trim()) {
      throw new AppError('SKU and product name are required.', 400);
    }
    if (Number(input.cost_price) < 0 || Number(input.sale_price) < 0) {
      throw new AppError('Prices cannot be negative.', 400);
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
            input.unit?.trim() || 'pcs',
            Number(input.cost_price),
            Number(input.sale_price),
            Number(input.reorder_level || 5),
          ],
        );
        const productId = (res as { insertId: number }).insertId;
        if (Number(input.initial_stock) > 0) {
          await conn.query(
            `INSERT INTO stock_movements (product_id, movement_type, quantity_change, unit_cost, reference_type, notes, created_by)
             VALUES (?, 'adjustment', ?, ?, 'opening', 'Opening stock balance', ?)`,
            [productId, Math.floor(Number(input.initial_stock)), Number(input.cost_price), userId],
          );
        }
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM vw_current_stock WHERE product_id = ?', [productId]);
        return rows[0];
      });
    }

    const sku = input.sku.trim().toUpperCase();
    if (mirrorDb.products.some((p) => p.sku === sku)) {
      throw new AppError('A product with that SKU already exists.', 409, 'DUPLICATE_ENTRY');
    }
    const productId = Math.max(0, ...mirrorDb.products.map((p) => p.product_id)) + 1;
    const now = new Date().toISOString().slice(0, 10);
    const prod = {
      product_id: productId,
      category_id: Number(input.category_id),
      sub_category: input.sub_category?.trim() || '',
      supplier_name: input.supplier_name?.trim() || '',
      sku,
      product_name: input.product_name.trim(),
      unit: input.unit?.trim() || 'pcs',
      cost_price: Number(input.cost_price),
      sale_price: Number(input.sale_price),
      reorder_level: Math.max(0, Math.floor(Number(input.reorder_level || 5))),
      is_active: 1,
      created_at: now,
      updated_at: now,
    };
    mirrorDb.products.push(prod);
    if (Number(input.initial_stock) > 0) {
      mirrorDb.insertStockMovement({
        product_id: productId,
        movement_type: 'adjustment',
        quantity_change: Math.floor(Number(input.initial_stock)),
        unit_cost: prod.cost_price,
        reference_type: 'opening',
        reference_id: null,
        notes: 'Opening stock balance',
        created_by: userId,
      });
    }
    return {
      ...prod,
      category_name: mirrorDb.categories.find((c) => c.category_id === prod.category_id)?.category_name || '',
      current_stock: mirrorDb.getCurrentStock(productId),
      stock_value: mirrorDb.getCurrentStock(productId) * prod.cost_price,
    };
  },

  async updateProduct(userId: number, productId: number, input: Partial<{
    category_id: number;
    sub_category: string;
    supplier_name: string;
    product_name: string;
    unit: string;
    cost_price: number;
    sale_price: number;
    reorder_level: number;
    is_active: number;
  }>) {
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
            productId,
          ],
        );
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM vw_current_stock WHERE product_id = ?', [productId]);
        if (!rows.length) throw new AppError('Product not found.', 404, 'NOT_FOUND');
        return rows[0];
      });
    }

    const prod = mirrorDb.products.find((p) => p.product_id === productId);
    if (!prod) throw new AppError('Product not found.', 404, 'NOT_FOUND');
    const oldVal = { sku: prod.sku, product_name: prod.product_name, cost_price: prod.cost_price, sale_price: prod.sale_price, reorder_level: prod.reorder_level, is_active: prod.is_active };
    if (input.category_id !== undefined) prod.category_id = Number(input.category_id);
    if (input.sub_category !== undefined) prod.sub_category = input.sub_category.trim();
    if (input.supplier_name !== undefined) prod.supplier_name = input.supplier_name.trim();
    if (input.product_name !== undefined) prod.product_name = input.product_name.trim();
    if (input.unit !== undefined) prod.unit = input.unit.trim();
    if (input.cost_price !== undefined) prod.cost_price = Number(input.cost_price);
    if (input.sale_price !== undefined) prod.sale_price = Number(input.sale_price);
    if (input.reorder_level !== undefined) prod.reorder_level = Number(input.reorder_level);
    if (input.is_active !== undefined) prod.is_active = Number(input.is_active);
    prod.updated_at = new Date().toISOString().slice(0, 10);
    const newVal = { sku: prod.sku, product_name: prod.product_name, cost_price: prod.cost_price, sale_price: prod.sale_price, reorder_level: prod.reorder_level, is_active: prod.is_active };
    mirrorDb.addAudit(userId, 'products', prod.product_id, 'UPDATE', oldVal, newVal);
    return prod;
  },

  async listStockMovements(productId?: number) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const sql = productId
          ? `SELECT sm.*, p.sku, p.product_name, u.full_name AS created_by_name
             FROM stock_movements sm
             JOIN products p ON p.product_id = sm.product_id
             JOIN users u ON u.user_id = sm.created_by
             WHERE sm.product_id = ?
             ORDER BY sm.movement_id DESC`
          : `SELECT sm.*, p.sku, p.product_name, u.full_name AS created_by_name
             FROM stock_movements sm
             JOIN products p ON p.product_id = sm.product_id
             JOIN users u ON u.user_id = sm.created_by
             ORDER BY sm.movement_id DESC LIMIT 200`;
        const [rows] = await conn.query<RowDataPacket[]>(sql, productId ? [productId] : []);
        return rows;
      });
    }

    return [...mirrorDb.stockMovements]
      .filter((m) => (!productId ? true : m.product_id === productId))
      .sort((a, b) => b.movement_id - a.movement_id)
      .map((m) => ({
        ...m,
        sku: mirrorDb.products.find((p) => p.product_id === m.product_id)?.sku || '',
        product_name: mirrorDb.products.find((p) => p.product_id === m.product_id)?.product_name || '',
        created_by_name: mirrorDb.users.find((u) => u.user_id === m.created_by)?.full_name || 'System',
      }));
  },

  async adjustStock(userId: number, input: {
    product_id: number;
    movement_type: 'adjustment' | 'return';
    quantity_change: number;
    notes: string;
  }) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [[prod]] = await conn.query<RowDataPacket[]>(
          'SELECT cost_price FROM products WHERE product_id = ?',
          [Number(input.product_id)],
        );
        if (!prod) throw new AppError('Product not found.', 404, 'NOT_FOUND');
        await conn.query(
          `INSERT INTO stock_movements (product_id, movement_type, quantity_change, unit_cost, reference_type, notes, created_by)
           VALUES (?, ?, ?, ?, 'manual_adjustment', ?, ?)`,
          [
            Number(input.product_id),
            input.movement_type || 'adjustment',
            Math.trunc(Number(input.quantity_change)),
            Number(prod.cost_price),
            input.notes || 'Manual stock adjustment',
            userId,
          ],
        );
        return { success: true };
      });
    }

    const prod = mirrorDb.products.find((p) => p.product_id === Number(input.product_id));
    if (!prod) throw new AppError('Product not found.', 404, 'NOT_FOUND');
    return mirrorDb.insertStockMovement({
      product_id: prod.product_id,
      movement_type: input.movement_type || 'adjustment',
      quantity_change: Math.trunc(Number(input.quantity_change)),
      unit_cost: prod.cost_price,
      reference_type: 'manual_adjustment',
      reference_id: null,
      notes: input.notes || 'Manual stock adjustment',
      created_by: userId,
    });
  },

  // ---------------- SUPPLIERS & PURCHASING ----------------
  async listSuppliers() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM suppliers ORDER BY supplier_id DESC');
        return rows;
      });
    }
    return [...mirrorDb.suppliers].sort((a, b) => b.supplier_id - a.supplier_id);
  },

  async createSupplier(input: { supplier_name: string; contact_person?: string; email?: string; phone?: string; address?: string }) {
    if (!input.supplier_name?.trim()) throw new AppError('Supplier name is required.', 400);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query(
          `INSERT INTO suppliers (supplier_name, contact_person, email, phone, address) VALUES (?, ?, ?, ?, ?)`,
          [input.supplier_name.trim(), input.contact_person || '', input.email || '', input.phone || '', input.address || ''],
        );
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM suppliers WHERE supplier_id = ?', [(res as { insertId: number }).insertId]);
        return rows[0];
      });
    }
    const sup = {
      supplier_id: Math.max(0, ...mirrorDb.suppliers.map((s) => s.supplier_id)) + 1,
      supplier_name: input.supplier_name.trim(),
      contact_person: input.contact_person || '',
      email: input.email || '',
      phone: input.phone || '',
      address: input.address || '',
      is_active: 1,
    };
    mirrorDb.suppliers.push(sup);
    return sup;
  },

  async listPurchases() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [orders] = await conn.query<RowDataPacket[]>(
          `SELECT po.*, s.supplier_name
           FROM purchase_orders po
           JOIN suppliers s ON s.supplier_id = po.supplier_id
           ORDER BY po.purchase_date DESC, po.purchase_id DESC`,
        );
        const [details] = await conn.query<RowDataPacket[]>(
          `SELECT pd.*, p.sku, p.product_name
           FROM purchase_details pd
           JOIN products p ON p.product_id = pd.product_id`,
        );
        return orders.map((o) => ({
          ...o,
          items: details.filter((d) => d.purchase_id === o.purchase_id),
        }));
      });
    }
    return [...mirrorDb.purchaseOrders]
      .sort((a, b) => b.purchase_date.localeCompare(a.purchase_date) || b.purchase_id - a.purchase_id)
      .map((po) => ({
        ...po,
        supplier_name: mirrorDb.suppliers.find((s) => s.supplier_id === po.supplier_id)?.supplier_name || '',
        items: mirrorDb.purchaseDetails
          .filter((d) => d.purchase_id === po.purchase_id)
          .map((d) => ({
            ...d,
            sku: mirrorDb.products.find((p) => p.product_id === d.product_id)?.sku || '',
            product_name: mirrorDb.products.find((p) => p.product_id === d.product_id)?.product_name || '',
          })),
      }));
  },

  async createPurchase(userId: number, input: {
    supplier_id: number;
    purchase_date: string;
    tax_amount: number;
    paid_amount: number;
    notes: string;
    items: Array<{ product_id: number; quantity: number; unit_cost: number }>;
  }) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query(
          'CALL sp_receive_purchase(?, ?, ?, ?, ?, ?, ?, @out_purchase_id)',
          [
            Number(input.supplier_id),
            input.purchase_date,
            Number(input.tax_amount || 0),
            Number(input.paid_amount || 0),
            input.notes || '',
            JSON.stringify(input.items),
            userId,
          ],
        );
        const [[out]] = await conn.query<RowDataPacket[]>('SELECT @out_purchase_id AS purchase_id');
        return { purchase_id: Number(out.purchase_id) };
      });
    }
    const id = mirrorDb.spReceivePurchase({
      supplier_id: Number(input.supplier_id),
      purchase_date: input.purchase_date,
      tax_amount: Number(input.tax_amount || 0),
      paid_amount: Number(input.paid_amount || 0),
      notes: input.notes || '',
      lines: input.items,
      created_by: userId,
    });
    return { purchase_id: id };
  },

  // ---------------- CUSTOMERS, SALES & PAYMENTS ----------------
  async listCustomers() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM vw_customer_balances ORDER BY customer_id DESC');
        return rows;
      });
    }
    return mirrorDb.customers
      .map((c) => {
        const invs = mirrorDb.salesInvoices.filter((i) => i.customer_id === c.customer_id);
        const total_invoiced = invs.reduce((acc, i) => acc + i.total_amount, 0);
        const total_paid = invs.reduce((acc, i) => acc + i.paid_amount, 0);
        return {
          ...c,
          invoice_count: invs.length,
          total_invoiced,
          total_paid,
          outstanding_balance: total_invoiced - total_paid,
        };
      })
      .sort((a, b) => b.customer_id - a.customer_id);
  },

  async createCustomer(input: { customer_name: string; email?: string; phone?: string; address?: string; credit_limit?: number }) {
    if (!input.customer_name?.trim()) throw new AppError('Customer name is required.', 400);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query(
          'INSERT INTO customers (customer_name, email, phone, address, credit_limit) VALUES (?, ?, ?, ?, ?)',
          [input.customer_name.trim(), input.email || '', input.phone || '', input.address || '', Number(input.credit_limit || 0)],
        );
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM vw_customer_balances WHERE customer_id = ?', [(res as { insertId: number }).insertId]);
        return rows[0];
      });
    }
    const cust = {
      customer_id: Math.max(0, ...mirrorDb.customers.map((c) => c.customer_id)) + 1,
      customer_name: input.customer_name.trim(),
      email: input.email || '',
      phone: input.phone || '',
      address: input.address || '',
      credit_limit: Number(input.credit_limit || 0),
      is_active: 1,
    };
    mirrorDb.customers.push(cust);
    return { ...cust, invoice_count: 0, total_invoiced: 0, total_paid: 0, outstanding_balance: 0 };
  },

  async listSalesInvoices() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [invoices] = await conn.query<RowDataPacket[]>(
          `SELECT si.*, c.customer_name, c.email AS customer_email, c.phone AS customer_phone, c.address AS customer_address
           FROM sales_invoices si
           JOIN customers c ON c.customer_id = si.customer_id
           ORDER BY si.invoice_date DESC, si.invoice_id DESC`,
        );
        const [details] = await conn.query<RowDataPacket[]>(
          `SELECT sd.*, p.sku, p.product_name, p.unit
           FROM sales_details sd
           JOIN products p ON p.product_id = sd.product_id`,
        );
        return (invoices as Array<Record<string, unknown>>).map((inv) => ({
          ...inv,
          invoice_date: String(inv.invoice_date || ''),
          invoice_number: String(inv.invoice_number || ''),
          customer_name: String(inv.customer_name || ''),
          items: details.filter((d) => d.invoice_id === inv.invoice_id),
        }));
      });
    }
    return [...mirrorDb.salesInvoices]
      .sort((a, b) => b.invoice_date.localeCompare(a.invoice_date) || b.invoice_id - a.invoice_id)
      .map((inv) => {
        const cust = mirrorDb.customers.find((c) => c.customer_id === inv.customer_id);
        return {
          ...inv,
          customer_name: cust?.customer_name || '',
          customer_email: cust?.email || '',
          customer_phone: cust?.phone || '',
          customer_address: cust?.address || '',
          items: mirrorDb.salesDetails
            .filter((d) => d.invoice_id === inv.invoice_id)
            .map((d) => {
              const p = mirrorDb.products.find((x) => x.product_id === d.product_id);
              return { ...d, sku: p?.sku || '', product_name: p?.product_name || '', unit: p?.unit || 'pcs' };
            }),
        };
      });
  },

  async createSalesInvoice(userId: number, input: {
    customer_id: number;
    invoice_date: string;
    due_date: string;
    discount_amount: number;
    tax_rate: number;
    notes: string;
    items: Array<{ product_id: number; quantity: number; unit_price: number; discount_percent?: number }>;
    initial_paid: number;
    payment_method: 'cash' | 'bank_transfer' | 'cheque' | 'card';
  }) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query(
          'CALL sp_create_sales_invoice(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @out_invoice_id)',
          [
            Number(input.customer_id),
            input.invoice_date,
            input.due_date || input.invoice_date,
            Number(input.discount_amount || 0),
            Number(input.tax_rate || 0),
            input.notes || '',
            JSON.stringify(input.items),
            userId,
            Number(input.initial_paid || 0),
            input.payment_method || 'cash',
          ],
        );
        const [[out]] = await conn.query<RowDataPacket[]>('SELECT @out_invoice_id AS invoice_id');
        return { invoice_id: Number(out.invoice_id) };
      });
    }
    const id = mirrorDb.spCreateSalesInvoice({
      customer_id: Number(input.customer_id),
      invoice_date: input.invoice_date,
      due_date: input.due_date || input.invoice_date,
      discount_amount: Number(input.discount_amount || 0),
      tax_rate: Number(input.tax_rate || 0),
      notes: input.notes || '',
      lines: input.items,
      created_by: userId,
      initial_paid: Number(input.initial_paid || 0),
      payment_method: input.payment_method || 'cash',
    });
    return { invoice_id: id };
  },

  async listPayments() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT pay.*, si.invoice_number, c.customer_name
           FROM payments pay
           JOIN sales_invoices si ON si.invoice_id = pay.invoice_id
           JOIN customers c ON c.customer_id = pay.customer_id
           ORDER BY pay.payment_date DESC, pay.payment_id DESC`,
        );
        return rows;
      });
    }
    return [...mirrorDb.payments]
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.payment_id - a.payment_id)
      .map((p) => ({
        ...p,
        invoice_number: mirrorDb.salesInvoices.find((i) => i.invoice_id === p.invoice_id)?.invoice_number || '',
        customer_name: mirrorDb.customers.find((c) => c.customer_id === p.customer_id)?.customer_name || '',
      }));
  },

  async recordPayment(userId: number, input: {
    invoice_id: number;
    payment_date: string;
    amount: number;
    payment_method: 'cash' | 'bank_transfer' | 'cheque' | 'card';
    reference_no?: string;
    notes?: string;
  }) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query('CALL sp_record_payment(?, ?, ?, ?, ?, ?, ?, @out_payment_id)', [
          Number(input.invoice_id),
          input.payment_date,
          Number(input.amount),
          input.payment_method || 'bank_transfer',
          input.reference_no || '',
          input.notes || '',
          userId,
        ]);
        const [[out]] = await conn.query<RowDataPacket[]>('SELECT @out_payment_id AS payment_id');
        return { payment_id: Number(out.payment_id) };
      });
    }
    const id = mirrorDb.spRecordPayment({
      invoice_id: Number(input.invoice_id),
      payment_date: input.payment_date,
      amount: Number(input.amount),
      payment_method: input.payment_method || 'bank_transfer',
      reference_no: input.reference_no || '',
      notes: input.notes || '',
      created_by: userId,
    });
    return { payment_id: id };
  },

  // ---------------- HR, ATTENDANCE & LOANS ----------------
  async listDepartments() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM departments ORDER BY department_name');
        return rows;
      });
    }
    return [...mirrorDb.departments].sort((a, b) => a.department_name.localeCompare(b.department_name));
  },

  async createDepartment(input: { department_name: string; description?: string }) {
    if (!input.department_name?.trim()) throw new AppError('Department name is required.', 400);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query('INSERT INTO departments (department_name, description) VALUES (?, ?)', [
          input.department_name.trim(),
          input.description || '',
        ]);
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM departments WHERE department_id = ?', [(res as { insertId: number }).insertId]);
        return rows[0];
      });
    }
    if (mirrorDb.departments.some((d) => d.department_name.toLowerCase() === input.department_name.trim().toLowerCase())) {
      throw new AppError('Department already exists.', 409, 'DUPLICATE_ENTRY');
    }
    const dept = {
      department_id: Math.max(0, ...mirrorDb.departments.map((d) => d.department_id)) + 1,
      department_name: input.department_name.trim(),
      description: input.description || '',
      is_active: 1,
    };
    mirrorDb.departments.push(dept);
    return dept;
  },

  async listEmployees() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT e.*, d.department_name
           FROM employees e
           JOIN departments d ON d.department_id = e.department_id
           ORDER BY e.employee_code`,
        );
        return rows;
      });
    }
    return [...mirrorDb.employees]
      .sort((a, b) => a.employee_code.localeCompare(b.employee_code))
      .map((e) => ({
        ...e,
        department_name: mirrorDb.departments.find((d) => d.department_id === e.department_id)?.department_name || '',
      }));
  },

  async createEmployee(userId: number, input: {
    employee_code: string;
    department_id: number;
    full_name: string;
    email: string;
    phone?: string;
    designation: string;
    hire_date: string;
  }) {
    if (!input.employee_code?.trim() || !input.full_name?.trim() || !input.email?.trim()) {
      throw new AppError('Employee code, full name, and email are required.', 400);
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
            input.phone || '',
            input.designation?.trim() || 'Associate',
            input.hire_date,
          ],
        );
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT e.*, d.department_name FROM employees e JOIN departments d ON d.department_id = e.department_id WHERE e.employee_id = ?`,
          [(res as { insertId: number }).insertId],
        );
        return rows[0];
      });
    }
    const code = input.employee_code.trim().toUpperCase();
    const email = input.email.trim().toLowerCase();
    if (mirrorDb.employees.some((e) => e.employee_code === code || e.email === email)) {
      throw new AppError('Employee code or email already exists.', 409, 'DUPLICATE_ENTRY');
    }
    const emp = {
      employee_id: Math.max(0, ...mirrorDb.employees.map((e) => e.employee_id)) + 1,
      employee_code: code,
      department_id: Number(input.department_id),
      full_name: input.full_name.trim(),
      email,
      phone: input.phone || '',
      designation: input.designation?.trim() || 'Associate',
      hire_date: input.hire_date,
      is_active: 1,
    };
    mirrorDb.employees.push(emp);
    return { ...emp, department_name: mirrorDb.departments.find((d) => d.department_id === emp.department_id)?.department_name || '' };
  },

  async updateEmployee(userId: number, employeeId: number, input: Partial<{
    department_id: number;
    full_name: string;
    designation: string;
    phone: string;
    is_active: number;
  }>) {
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
          [input.department_id ?? null, input.full_name ?? null, input.designation ?? null, input.phone ?? null, input.is_active ?? null, employeeId],
        );
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM employees WHERE employee_id = ?', [employeeId]);
        if (!rows.length) throw new AppError('Employee not found.', 404, 'NOT_FOUND');
        return rows[0];
      });
    }
    const emp = mirrorDb.employees.find((e) => e.employee_id === employeeId);
    if (!emp) throw new AppError('Employee not found.', 404, 'NOT_FOUND');
    const oldVal = { full_name: emp.full_name, department_id: emp.department_id, designation: emp.designation, is_active: emp.is_active };
    if (input.department_id !== undefined) emp.department_id = Number(input.department_id);
    if (input.full_name !== undefined) emp.full_name = input.full_name.trim();
    if (input.designation !== undefined) emp.designation = input.designation.trim();
    if (input.phone !== undefined) emp.phone = input.phone.trim();
    if (input.is_active !== undefined) emp.is_active = Number(input.is_active);
    mirrorDb.addAudit(userId, 'employees', emp.employee_id, 'UPDATE', oldVal, {
      full_name: emp.full_name,
      department_id: emp.department_id,
      designation: emp.designation,
      is_active: emp.is_active,
    });
    return emp;
  },

  async listAttendance(month: string) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT a.*, e.employee_code, e.full_name
           FROM attendance a
           JOIN employees e ON e.employee_id = a.employee_id
           WHERE DATE_FORMAT(a.attendance_date, '%Y-%m') = ?
           ORDER BY a.attendance_date, e.employee_code`,
          [month],
        );
        return rows;
      });
    }
    return mirrorDb.attendance
      .filter((a) => a.attendance_date.startsWith(month))
      .map((a) => {
        const e = mirrorDb.employees.find((x) => x.employee_id === a.employee_id);
        return { ...a, employee_code: e?.employee_code || '', full_name: e?.full_name || '' };
      });
  },

  async upsertAttendance(userId: number, input: {
    employee_id: number;
    attendance_date: string;
    status: 'present' | 'absent' | 'leave' | 'late';
    remarks?: string;
    strictInsert?: boolean;
  }) {
    if (!Number(input.employee_id) || !input.attendance_date || !input.status) {
      throw new AppError('Employee ID, attendance date, and status are required.', 400, 'VALIDATION_ERROR');
    }
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        if (input.strictInsert) {
          await conn.query(
            'INSERT INTO attendance (employee_id, attendance_date, status, remarks, recorded_by) VALUES (?, ?, ?, ?, ?)',
            [Number(input.employee_id), input.attendance_date, input.status, input.remarks || '', userId],
          );
        } else {
          await conn.query(
            `INSERT INTO attendance (employee_id, attendance_date, status, remarks, recorded_by)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE status = VALUES(status), remarks = VALUES(remarks), recorded_by = VALUES(recorded_by)`,
            [Number(input.employee_id), input.attendance_date, input.status, input.remarks || '', userId],
          );
        }
        return { success: true };
      });
    }

    const existing = mirrorDb.attendance.find(
      (a) => a.employee_id === Number(input.employee_id) && a.attendance_date === input.attendance_date,
    );
    if (existing) {
      if (input.strictInsert) {
        throw new AppError('Attendance for this employee and date is already recorded.', 409, 'DUPLICATE_ENTRY');
      }
      existing.status = input.status;
      existing.remarks = input.remarks || '';
      existing.recorded_by = userId;
      return existing;
    }
    const row = {
      attendance_id: mirrorDb.attendance.length + 5000,
      employee_id: Number(input.employee_id),
      attendance_date: input.attendance_date,
      status: input.status,
      remarks: input.remarks || '',
      recorded_by: userId,
    };
    mirrorDb.attendance.push(row);
    return row;
  },

  async listLoans() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT l.*, e.employee_code, e.full_name
           FROM employee_loans l
           JOIN employees e ON e.employee_id = l.employee_id
           ORDER BY l.loan_id DESC`,
        );
        return rows;
      });
    }
    return [...mirrorDb.employeeLoans]
      .sort((a, b) => b.loan_id - a.loan_id)
      .map((l) => {
        const e = mirrorDb.employees.find((x) => x.employee_id === l.employee_id);
        return { ...l, employee_code: e?.employee_code || '', full_name: e?.full_name || '' };
      });
  },

  async createLoan(userId: number, input: {
    employee_id: number;
    loan_date: string;
    principal_amount: number;
    monthly_installment: number;
    reason?: string;
  }) {
    if (Number(input.principal_amount) <= 0 || Number(input.monthly_installment) <= 0) {
      throw new AppError('Loan principal and installment must be positive.', 400);
    }
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [res] = await conn.query(
          `INSERT INTO employee_loans (employee_id, loan_date, principal_amount, monthly_installment, remaining_balance, status, reason, created_by)
           VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
          [Number(input.employee_id), input.loan_date, Number(input.principal_amount), Number(input.monthly_installment), Number(input.principal_amount), input.reason || '', userId],
        );
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM employee_loans WHERE loan_id = ?', [(res as { insertId: number }).insertId]);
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
      status: 'active' as const,
      reason: input.reason || '',
      created_by: userId,
    };
    mirrorDb.employeeLoans.push(loan);
    return loan;
  },

  // ---------------- PAYROLL ----------------
  async listSalaryStructures() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT ss.*, e.employee_code, e.full_name, d.department_name
           FROM salary_structures ss
           JOIN employees e ON e.employee_id = ss.employee_id
           JOIN departments d ON d.department_id = e.department_id
           ORDER BY e.employee_code`,
        );
        return rows;
      });
    }
    return mirrorDb.salaryStructures.map((ss) => {
      const e = mirrorDb.employees.find((x) => x.employee_id === ss.employee_id);
      const d = mirrorDb.departments.find((x) => x.department_id === e?.department_id);
      return {
        ...ss,
        employee_code: e?.employee_code || '',
        full_name: e?.full_name || '',
        department_name: d?.department_name || '',
      };
    });
  },

  async upsertSalaryStructure(userId: number, employeeId: number, input: {
    basic_salary: number;
    house_allowance: number;
    transport_allowance: number;
    medical_allowance: number;
    tax_rate: number;
    effective_from: string;
  }) {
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
            input.effective_from,
          ],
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
      mirrorDb.addAudit(userId, 'salary_structures', existing.structure_id, 'UPDATE', oldVal, { ...existing });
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
      effective_from: input.effective_from,
    };
    mirrorDb.salaryStructures.push(rec);
    return rec;
  },

  async listBonuses(month?: string) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const sql = month
          ? `SELECT b.*, e.employee_code, e.full_name FROM bonuses b JOIN employees e ON e.employee_id = b.employee_id WHERE b.pay_month = ? ORDER BY b.bonus_id DESC`
          : `SELECT b.*, e.employee_code, e.full_name FROM bonuses b JOIN employees e ON e.employee_id = b.employee_id ORDER BY b.bonus_id DESC`;
        const [rows] = await conn.query<RowDataPacket[]>(sql, month ? [month] : []);
        return rows;
      });
    }
    return mirrorDb.bonuses
      .filter((b) => (!month ? true : b.pay_month === month))
      .map((b) => {
        const e = mirrorDb.employees.find((x) => x.employee_id === b.employee_id);
        return { ...b, employee_code: e?.employee_code || '', full_name: e?.full_name || '' };
      });
  },

  async createBonus(userId: number, input: { employee_id: number; pay_month: string; amount: number; reason: string }) {
    if (Number(input.amount) <= 0) throw new AppError('Bonus amount must be positive.', 400);
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [res] = await conn.query(
          'INSERT INTO bonuses (employee_id, pay_month, amount, reason, created_by) VALUES (?, ?, ?, ?, ?)',
          [Number(input.employee_id), input.pay_month, Number(input.amount), input.reason, userId],
        );
        return { bonus_id: (res as { insertId: number }).insertId };
      });
    }
    const rec = {
      bonus_id: mirrorDb.bonuses.length + 10,
      employee_id: Number(input.employee_id),
      pay_month: input.pay_month,
      amount: Number(input.amount),
      reason: input.reason,
      created_by: userId,
    };
    mirrorDb.bonuses.push(rec);
    return rec;
  },

  async listDeductions(month?: string) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const sql = month
          ? `SELECT d.*, e.employee_code, e.full_name FROM deductions d JOIN employees e ON e.employee_id = d.employee_id WHERE d.pay_month = ? ORDER BY d.deduction_id DESC`
          : `SELECT d.*, e.employee_code, e.full_name FROM deductions d JOIN employees e ON e.employee_id = d.employee_id ORDER BY d.deduction_id DESC`;
        const [rows] = await conn.query<RowDataPacket[]>(sql, month ? [month] : []);
        return rows;
      });
    }
    return mirrorDb.deductions
      .filter((d) => (!month ? true : d.pay_month === month))
      .map((d) => {
        const e = mirrorDb.employees.find((x) => x.employee_id === d.employee_id);
        return { ...d, employee_code: e?.employee_code || '', full_name: e?.full_name || '' };
      });
  },

  async createDeduction(userId: number, input: { employee_id: number; pay_month: string; amount: number; reason: string }) {
    if (Number(input.amount) <= 0) throw new AppError('Deduction amount must be positive.', 400);
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [res] = await conn.query(
          'INSERT INTO deductions (employee_id, pay_month, amount, reason, created_by) VALUES (?, ?, ?, ?, ?)',
          [Number(input.employee_id), input.pay_month, Number(input.amount), input.reason, userId],
        );
        return { deduction_id: (res as { insertId: number }).insertId };
      });
    }
    const rec = {
      deduction_id: mirrorDb.deductions.length + 10,
      employee_id: Number(input.employee_id),
      pay_month: input.pay_month,
      amount: Number(input.amount),
      reason: input.reason,
      created_by: userId,
    };
    mirrorDb.deductions.push(rec);
    return rec;
  },

  async listPayroll(month?: string) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const sql = month
          ? `SELECT p.*, e.employee_code, e.full_name, e.designation, d.department_name
             FROM payroll p
             JOIN employees e ON e.employee_id = p.employee_id
             JOIN departments d ON d.department_id = e.department_id
             WHERE p.pay_month = ?
             ORDER BY e.employee_code`
          : `SELECT p.*, e.employee_code, e.full_name, e.designation, d.department_name
             FROM payroll p
             JOIN employees e ON e.employee_id = p.employee_id
             JOIN departments d ON d.department_id = e.department_id
             ORDER BY p.pay_month DESC, e.employee_code`;
        const [rows] = await conn.query<RowDataPacket[]>(sql, month ? [month] : []);
        return rows;
      });
    }
    return mirrorDb.payroll
      .filter((p) => (!month ? true : p.pay_month === month))
      .map((p) => {
        const e = mirrorDb.employees.find((x) => x.employee_id === p.employee_id);
        const d = mirrorDb.departments.find((x) => x.department_id === e?.department_id);
        return {
          ...p,
          employee_code: e?.employee_code || '',
          full_name: e?.full_name || '',
          designation: e?.designation || '',
          department_name: d?.department_name || '',
        };
      });
  },

  async generatePayroll(userId: number, payMonth: string) {
    if (!/^\d{4}-\d{2}$/.test(payMonth)) {
      throw new AppError('Pay month must be formatted as YYYY-MM.', 400);
    }
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query('CALL sp_generate_monthly_payroll(?, ?)', [payMonth, userId]);
        return this.listPayroll(payMonth);
      });
    }
    mirrorDb.spGenerateMonthlyPayroll(payMonth, userId);
    return this.listPayroll(payMonth);
  },

  async transitionPayrollStatus(userId: number, payrollId: number, targetStatus: 'approved' | 'locked') {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        const [[row]] = await conn.query<RowDataPacket[]>('SELECT * FROM payroll WHERE payroll_id = ?', [payrollId]);
        if (!row) throw new AppError('Payroll record not found.', 404, 'NOT_FOUND');
        if (targetStatus === 'approved') {
          await conn.query('UPDATE payroll SET status = ?, approved_by = ? WHERE payroll_id = ?', ['approved', userId, payrollId]);
        } else {
          await conn.query('UPDATE payroll SET status = ?, locked_by = ? WHERE payroll_id = ?', ['locked', userId, payrollId]);
          // Post payroll journal entry & reduce active loan balance on lock
          const gross = Number(row.gross_salary);
          const net = Number(row.net_salary);
          const taxAndDed = Math.round((gross - net) * 100) / 100;
          const lines = [
            { account_code: '5100', debit: gross, credit: 0 },
            { account_code: '1000', debit: 0, credit: net },
          ];
          if (taxAndDed > 0) {
            lines.push({ account_code: '2200', debit: 0, credit: taxAndDed });
          }
          await conn.query('CALL sp_post_journal_entry(CURDATE(), ?, ?, ?, ?, ?, @je_id)', [
            'payroll',
            payrollId,
            `Payroll disbursement ${row.pay_month} (Employee #${row.employee_id})`,
            JSON.stringify(lines),
            userId,
          ]);
        }
        return { success: true };
      });
    }

    const row = mirrorDb.payroll.find((p) => p.payroll_id === payrollId);
    if (!row) throw new AppError('Payroll record not found.', 404, 'NOT_FOUND');
    if (row.status === 'locked') {
      throw new AppError('Locked payroll records cannot be modified.', 400, 'BUSINESS_RULE_VIOLATION');
    }
    const oldVal = { ...row };
    if (targetStatus === 'approved') {
      row.status = 'approved';
      row.approved_by = userId;
    } else {
      row.status = 'locked';
      row.locked_by = userId;
      const taxAndDed = Math.round((row.gross_salary - row.net_salary) * 100) / 100;
      const lines: Array<{ account_code: string; debit: number; credit: number }> = [
        { account_code: '5100', debit: row.gross_salary, credit: 0 },
        { account_code: '1000', debit: 0, credit: row.net_salary },
      ];
      if (taxAndDed > 0) {
        lines.push({ account_code: '2200', debit: 0, credit: taxAndDed });
      }
      mirrorDb.spPostJournalEntry({
        entry_date: new Date().toISOString().slice(0, 10),
        reference_type: 'payroll',
        reference_id: row.payroll_id,
        description: `Payroll disbursement ${row.pay_month} (Employee #${row.employee_id})`,
        lines,
        created_by: userId,
      });
      if (row.loan_deduction > 0) {
        const loan = mirrorDb.employeeLoans.find((l) => l.employee_id === row.employee_id && l.status === 'active');
        if (loan) {
          loan.remaining_balance = Math.max(0, loan.remaining_balance - row.loan_deduction);
          if (loan.remaining_balance === 0) loan.status = 'closed';
        }
      }
    }
    mirrorDb.addAudit(userId, 'payroll', row.payroll_id, 'UPDATE', oldVal, { ...row });
    return row;
  },

  // ---------------- ACCOUNTING & REPORTS ----------------
  async listAccounts() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>('SELECT * FROM vw_trial_balance ORDER BY account_code');
        return rows;
      });
    }
    return mirrorDb.accounts.map((a) => {
      const lines = mirrorDb.journalDetails.filter((d) => d.account_id === a.account_id);
      const total_debit = Math.round(lines.reduce((acc, d) => acc + d.debit, 0) * 100) / 100;
      const total_credit = Math.round(lines.reduce((acc, d) => acc + d.credit, 0) * 100) / 100;
      const isDebitNormal = a.account_type === 'asset' || a.account_type === 'expense';
      const net_balance = Math.round((isDebitNormal ? total_debit - total_credit : total_credit - total_debit) * 100) / 100;
      return { ...a, total_debit, total_credit, net_balance };
    });
  },

  async createAccount(input: {
    account_code: string;
    account_name: string;
    account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
    parent_account_id?: number | null;
  }) {
    if (!input.account_code?.trim() || !input.account_name?.trim()) {
      throw new AppError('Account code and name are required.', 400);
    }
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query(
          'INSERT INTO accounts (account_code, account_name, account_type, parent_account_id) VALUES (?, ?, ?, ?)',
          [input.account_code.trim(), input.account_name.trim(), input.account_type, input.parent_account_id || null],
        );
        return { account_id: (res as { insertId: number }).insertId };
      });
    }
    if (mirrorDb.accounts.some((a) => a.account_code === input.account_code.trim())) {
      throw new AppError('Account code already exists.', 409, 'DUPLICATE_ENTRY');
    }
    const acc = {
      account_id: Math.max(0, ...mirrorDb.accounts.map((a) => a.account_id)) + 1,
      account_code: input.account_code.trim(),
      account_name: input.account_name.trim(),
      account_type: input.account_type,
      parent_account_id: input.parent_account_id ? Number(input.parent_account_id) : null,
      is_active: 1,
    };
    mirrorDb.accounts.push(acc);
    return acc;
  },

  async listExpenses() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT ex.*, ea.account_name AS expense_account_name, pa.account_name AS payment_account_name
           FROM expenses ex
           JOIN accounts ea ON ea.account_id = ex.expense_account_id
           JOIN accounts pa ON pa.account_id = ex.payment_account_id
           ORDER BY ex.expense_date DESC, ex.expense_id DESC`,
        );
        return rows;
      });
    }
    return [...mirrorDb.expenses]
      .sort((a, b) => b.expense_date.localeCompare(a.expense_date) || b.expense_id - a.expense_id)
      .map((ex) => ({
        ...ex,
        expense_account_name: mirrorDb.accounts.find((a) => a.account_id === ex.expense_account_id)?.account_name || '',
        payment_account_name: mirrorDb.accounts.find((a) => a.account_id === ex.payment_account_id)?.account_name || '',
      }));
  },

  async createExpense(userId: number, input: {
    expense_date: string;
    expense_account_id: number;
    payment_account_id: number;
    amount: number;
    vendor_name?: string;
    description: string;
  }) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query('CALL sp_record_expense(?, ?, ?, ?, ?, ?, ?, @out_expense_id)', [
          input.expense_date,
          Number(input.expense_account_id),
          Number(input.payment_account_id),
          Number(input.amount),
          input.vendor_name || '',
          input.description,
          userId,
        ]);
        const [[out]] = await conn.query<RowDataPacket[]>('SELECT @out_expense_id AS expense_id');
        return { expense_id: Number(out.expense_id) };
      });
    }
    const id = mirrorDb.spRecordExpense({
      expense_date: input.expense_date,
      expense_account_id: Number(input.expense_account_id),
      payment_account_id: Number(input.payment_account_id),
      amount: Number(input.amount),
      vendor_name: input.vendor_name || '',
      description: input.description,
      created_by: userId,
    });
    return { expense_id: id };
  },

  async listJournalEntries() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [entries] = await conn.query<RowDataPacket[]>(
          `SELECT je.*, u.full_name AS created_by_name
           FROM journal_entries je
           JOIN users u ON u.user_id = je.created_by
           ORDER BY je.entry_date DESC, je.journal_entry_id DESC`,
        );
        const [lines] = await conn.query<RowDataPacket[]>(
          `SELECT jed.*, a.account_code, a.account_name
           FROM journal_entry_details jed
           JOIN accounts a ON a.account_id = jed.account_id`,
        );
        return entries.map((je) => ({
          ...je,
          lines: lines.filter((l) => l.journal_entry_id === je.journal_entry_id),
        }));
      });
    }
    return [...mirrorDb.journalEntries]
      .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.journal_entry_id - a.journal_entry_id)
      .map((je) => ({
        ...je,
        created_by_name: mirrorDb.users.find((u) => u.user_id === je.created_by)?.full_name || 'System',
        lines: mirrorDb.journalDetails
          .filter((l) => l.journal_entry_id === je.journal_entry_id)
          .map((l) => {
            const acc = mirrorDb.accounts.find((a) => a.account_id === l.account_id);
            return { ...l, account_code: acc?.account_code || '', account_name: acc?.account_name || '' };
          }),
      }));
  },

  async postManualJournalEntry(userId: number, input: {
    entry_date: string;
    description: string;
    lines: Array<{ account_code: string; debit: number; credit: number }>;
  }) {
    if (isUsingMySql()) {
      return withMySql(userId, async (conn) => {
        await conn.query('CALL sp_post_journal_entry(?, ?, NULL, ?, ?, ?, @out_je_id)', [
          input.entry_date,
          'manual',
          input.description,
          JSON.stringify(input.lines),
          userId,
        ]);
        const [[out]] = await conn.query<RowDataPacket[]>('SELECT @out_je_id AS journal_entry_id');
        return { journal_entry_id: Number(out.journal_entry_id) };
      });
    }
    const id = mirrorDb.spPostJournalEntry({
      entry_date: input.entry_date,
      reference_type: 'manual',
      reference_id: null,
      description: input.description,
      lines: input.lines,
      created_by: userId,
    });
    return { journal_entry_id: id };
  },

  async getTrialBalance(fromDate: string, toDate: string) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [resultSets] = await conn.query<RowDataPacket[][]>('CALL sp_trial_balance(?, ?)', [fromDate, toDate]);
        return resultSets[0] || [];
      });
    }
    const filteredIds = new Set(
      mirrorDb.journalEntries
        .filter((je) => je.entry_date >= fromDate && je.entry_date <= toDate)
        .map((je) => je.journal_entry_id),
    );
    return mirrorDb.accounts.map((a) => {
      const lines = mirrorDb.journalDetails.filter(
        (d) => d.account_id === a.account_id && filteredIds.has(d.journal_entry_id),
      );
      const total_debit = Math.round(lines.reduce((acc, d) => acc + d.debit, 0) * 100) / 100;
      const total_credit = Math.round(lines.reduce((acc, d) => acc + d.credit, 0) * 100) / 100;
      const isDebitNormal = a.account_type === 'asset' || a.account_type === 'expense';
      const net_balance = Math.round((isDebitNormal ? total_debit - total_credit : total_credit - total_debit) * 100) / 100;
      return {
        account_id: a.account_id,
        account_code: a.account_code,
        account_name: a.account_name,
        account_type: a.account_type,
        total_debit,
        total_credit,
        net_balance,
      };
    });
  },

  // ---------------- ADMIN: USERS, ROLES, AUDIT & GLOBAL SEARCH ----------------
  async listUsers() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [rows] = await conn.query<RowDataPacket[]>(
          `SELECT u.user_id, u.role_id, r.role_name, u.username, u.email, u.full_name, u.is_active, u.created_at
           FROM users u
           JOIN roles r ON r.role_id = u.role_id
           ORDER BY u.user_id`,
        );
        return rows;
      });
    }
    return mirrorDb.users.map((u) => ({
      user_id: u.user_id,
      role_id: u.role_id,
      role_name: mirrorDb.roles.find((r) => r.role_id === u.role_id)?.role_name || '',
      username: u.username,
      email: u.email,
      full_name: u.full_name,
      is_active: u.is_active,
      created_at: u.created_at,
    }));
  },

  async createUser(input: { role_id: number; username: string; email: string; full_name: string; password: string }) {
    if (!input.username?.trim() || !input.email?.trim() || !input.password || input.password.length < 6) {
      throw new AppError('Username, email, and a password of at least 6 characters are required.', 400);
    }
    const passwordHash = await bcrypt.hash(input.password, 10);
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [res] = await conn.query(
          'INSERT INTO users (role_id, username, email, full_name, password_hash) VALUES (?, ?, ?, ?, ?)',
          [Number(input.role_id), input.username.trim(), input.email.trim().toLowerCase(), input.full_name.trim(), passwordHash],
        );
        return { user_id: (res as { insertId: number }).insertId };
      });
    }
    const email = input.email.trim().toLowerCase();
    const username = input.username.trim();
    if (mirrorDb.users.some((u) => u.email === email || u.username === username)) {
      throw new AppError('Username or email already exists.', 409, 'DUPLICATE_ENTRY');
    }
    const u = {
      user_id: Math.max(0, ...mirrorDb.users.map((x) => x.user_id)) + 1,
      role_id: Number(input.role_id),
      username,
      email,
      full_name: input.full_name.trim(),
      password_hash: passwordHash,
      is_active: 1,
      created_at: new Date().toISOString(),
    };
    mirrorDb.users.push(u);
    return { user_id: u.user_id };
  },

  async updateUser(targetUserId: number, input: { role_id?: number; is_active?: number; full_name?: string }) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        await conn.query(
          `UPDATE users SET role_id = COALESCE(?, role_id), is_active = COALESCE(?, is_active), full_name = COALESCE(?, full_name) WHERE user_id = ?`,
          [input.role_id ?? null, input.is_active ?? null, input.full_name ?? null, targetUserId],
        );
        return { success: true };
      });
    }
    const u = mirrorDb.users.find((x) => x.user_id === targetUserId);
    if (!u) throw new AppError('User not found.', 404, 'NOT_FOUND');
    if (input.role_id !== undefined) u.role_id = Number(input.role_id);
    if (input.is_active !== undefined) u.is_active = Number(input.is_active);
    if (input.full_name !== undefined) u.full_name = input.full_name.trim();
    return { success: true };
  },

  async listRolesAndPermissions() {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        const [roles] = await conn.query<RowDataPacket[]>('SELECT * FROM roles ORDER BY role_id');
        const [permissions] = await conn.query<RowDataPacket[]>('SELECT * FROM permissions ORDER BY permission_id');
        const [mappings] = await conn.query<RowDataPacket[]>('SELECT * FROM role_permissions');
        return { roles, permissions, mappings };
      });
    }
    return {
      roles: mirrorDb.roles,
      permissions: mirrorDb.permissions,
      mappings: mirrorDb.rolePermissions,
    };
  },

  async updateRolePermissions(roleId: number, permissionIds: number[]) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        await conn.beginTransaction();
        try {
          await conn.query('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
          for (const pid of permissionIds) {
            await conn.query('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', [roleId, Number(pid)]);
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

  async listAuditLogs(filters: { table?: string; action?: string; from?: string; to?: string }) {
    if (isUsingMySql()) {
      return withMySql(null, async (conn) => {
        let sql = `SELECT al.*, u.username, u.full_name
                   FROM audit_logs al
                   LEFT JOIN users u ON u.user_id = al.user_id
                   WHERE 1=1`;
        const params: unknown[] = [];
        if (filters.table) {
          sql += ' AND al.table_name = ?';
          params.push(filters.table);
        }
        if (filters.action) {
          sql += ' AND al.action = ?';
          params.push(filters.action);
        }
        if (filters.from) {
          sql += ' AND DATE(al.changed_at) >= ?';
          params.push(filters.from);
        }
        if (filters.to) {
          sql += ' AND DATE(al.changed_at) <= ?';
          params.push(filters.to);
        }
        sql += ' ORDER BY al.audit_id DESC LIMIT 200';
        const [rows] = await conn.query<RowDataPacket[]>(sql, params);
        return rows;
      });
    }

    return mirrorDb.auditLogs
      .filter((al) => {
        if (filters.table && al.table_name !== filters.table) return false;
        if (filters.action && al.action !== filters.action) return false;
        if (filters.from && al.changed_at.slice(0, 10) < filters.from) return false;
        if (filters.to && al.changed_at.slice(0, 10) > filters.to) return false;
        return true;
      })
      .map((al) => {
        const u = mirrorDb.users.find((x) => x.user_id === al.user_id);
        return { ...al, username: u?.username || 'system', full_name: u?.full_name || 'System' };
      });
  },

  async globalSearch(query: string) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const products = (await this.listProducts())
      .filter((p) => String(p.product_name).toLowerCase().includes(q) || String(p.sku).toLowerCase().includes(q))
      .slice(0, 4)
      .map((p) => ({ type: 'Product', label: `${p.sku} · ${p.product_name}`, path: '/inventory/products' }));
    const customers = (await this.listCustomers())
      .filter((c) => String(c.customer_name).toLowerCase().includes(q))
      .slice(0, 4)
      .map((c) => ({ type: 'Customer', label: String(c.customer_name), path: '/sales/customers' }));
    const invoices = (await this.listSalesInvoices())
      .filter((i) => String(i.invoice_number).toLowerCase().includes(q) || String(i.customer_name).toLowerCase().includes(q))
      .slice(0, 4)
      .map((i) => ({ type: 'Invoice', label: `${i.invoice_number} · ${i.customer_name}`, path: '/sales/invoices' }));
    const employees = (await this.listEmployees())
      .filter((e) => String(e.full_name).toLowerCase().includes(q) || String(e.employee_code).toLowerCase().includes(q))
      .slice(0, 4)
      .map((e) => ({ type: 'Employee', label: `${e.employee_code} · ${e.full_name}`, path: '/people/employees' }));
    return [...products, ...invoices, ...customers, ...employees].slice(0, 10);
  },

  getFirmEnvironment(): FirmEnvironment {
    return firmEnvironmentState;
  },

  updateFirmEnvironment(patch: Partial<FirmEnvironment>): FirmEnvironment {
    firmEnvironmentState = {
      ...firmEnvironmentState,
      ...patch,
      firmName: patch.firmName !== undefined ? patch.firmName.trim() || 'UnifiedBiz' : firmEnvironmentState.firmName,
      enabledModules: {
        ...firmEnvironmentState.enabledModules,
        ...(patch.enabledModules || {}),
      },
    };
    return firmEnvironmentState;
  },

  async registerFirm(input: {
    firmName: string;
    industry?: string;
    contactEmail?: string;
    address?: string;
    taxId?: string;
    currency?: string;
    theme?: 'light' | 'dark';
    fiscalYearStart?: string;
    enabledModules?: Partial<FirmEnvironment['enabledModules']>;
    adminFullName: string;
    adminUsername: string;
    adminEmail: string;
    adminPassword: string;
  }) {
    if (!input.firmName?.trim()) {
      throw new AppError('Firm name is required.', 400, 'VALIDATION_ERROR');
    }
    if (!input.adminFullName?.trim() || !input.adminUsername?.trim() || !input.adminEmail?.trim()) {
      throw new AppError('Admin full name, username, and email are required.', 400, 'VALIDATION_ERROR');
    }
    if (!input.adminPassword || input.adminPassword.length < 6) {
      throw new AppError('Password must be at least 6 characters.', 400, 'VALIDATION_ERROR');
    }

    const created = await this.createUser({
      role_id: 1,
      username: input.adminUsername.trim(),
      email: input.adminEmail.trim().toLowerCase(),
      full_name: input.adminFullName.trim(),
      password: input.adminPassword,
    });

    const environment = this.updateFirmEnvironment({
      firmName: input.firmName.trim(),
      industry: input.industry?.trim() || 'General',
      contactEmail: input.contactEmail?.trim() || input.adminEmail.trim().toLowerCase(),
      address: input.address?.trim() || '',
      taxId: input.taxId?.trim() || '',
      currency: input.currency || 'PKR',
      theme: input.theme === 'dark' ? 'dark' : 'light',
      fiscalYearStart: input.fiscalYearStart || '07',
      enabledModules: {
        sales: input.enabledModules?.sales ?? true,
        inventory: input.enabledModules?.inventory ?? true,
        purchasing: input.enabledModules?.purchasing ?? true,
        people: input.enabledModules?.people ?? true,
        accounting: input.enabledModules?.accounting ?? true,
      },
    });

    const authUser = await this.findUserForLogin(input.adminEmail.trim().toLowerCase());
    return { userId: created.user_id, authUser, environment };
  },
};
