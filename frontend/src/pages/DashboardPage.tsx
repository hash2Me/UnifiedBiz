import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, DollarSign, FileText, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../api/client.ts';
import { Badge, Button, Card, KpiCard, Skeleton } from '../components/ui/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { formatCurrency, formatDate } from '../utils/format.ts';

interface DashboardData {
  kpis: {
    todaySales: number;
    monthlyRevenue: number;
    prevMonthRevenue: number;
    receivables: number;
    lowStockCount: number;
    totalExpenses: number;
  };
  salesTrend: Array<{ date: string; revenue: number }>;
  topProducts: Array<{ name: string; revenue: number; units: number }>;
  lowStock: Array<{
    product_id: number;
    sku: string;
    product_name: string;
    current_stock: number;
    reorder_level: number;
  }>;
  recentTransactions: Array<{
    entry_number: string;
    entry_date: string;
    reference_type: string;
    description: string;
    amount: number;
  }>;
}

export function DashboardPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<DashboardData>('/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="form-stack">
        <div className="kpi-grid">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} height="110px" />
          ))}
        </div>
        <Skeleton height="320px" />
      </div>
    );
  }

  if (error || !data) {
    return <Card title="Dashboard Error"><div className="card-body">{error}</div></Card>;
  }

  const { kpis } = data;
  const revDiffPct =
    kpis.prevMonthRevenue > 0
      ? Math.round(((kpis.monthlyRevenue - kpis.prevMonthRevenue) / kpis.prevMonthRevenue) * 100)
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Executive Overview</h1>
          <p className="page-subtitle">Real-time sales, receivables, stock health, and general ledger activity</p>
        </div>
        {hasPermission('sales.manage') && (
          <Button onClick={() => navigate('/sales/invoices')}>New Invoice</Button>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="kpi-grid">
        <KpiCard
          label="Today's Sales"
          value={formatCurrency(kpis.todaySales, currency)}
          trend="Invoiced today"
          trendDirection="up"
          icon={<DollarSign size={18} />}
        />
        <KpiCard
          label="Monthly Revenue"
          value={formatCurrency(kpis.monthlyRevenue, currency)}
          trend={
            kpis.prevMonthRevenue > 0
              ? `${revDiffPct >= 0 ? '+' : ''}${revDiffPct}% vs last month`
              : 'Current billing period'
          }
          trendDirection={revDiffPct >= 0 ? 'up' : 'down'}
          icon={<TrendingUp size={18} />}
        />
        <KpiCard
          label="Accounts Receivable"
          value={formatCurrency(kpis.receivables, currency)}
          trend={`Expenses: ${formatCurrency(kpis.totalExpenses, currency)}`}
          trendDirection="neutral"
          icon={<FileText size={18} />}
        />
        <KpiCard
          label="Low-Stock Items"
          value={String(kpis.lowStockCount)}
          trend={kpis.lowStockCount > 0 ? 'Action needed' : 'All SKUs healthy'}
          trendDirection={kpis.lowStockCount > 0 ? 'down' : 'up'}
          icon={<AlertTriangle size={18} />}
        />
      </div>

      {/* Charts Row */}
      <div className="grid-2">
        <Card title="Sales Revenue (Last 30 Days)" subtitle="Daily invoiced totals">
          <div className="card-body" style={{ height: '290px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.salesTrend}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                  tickFormatter={(v) => String(v).slice(5)}
                />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} width={70} />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v), currency)}
                  contentStyle={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                  }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#0F766E" strokeWidth={2} fill="url(#revGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Top 5 Products by Revenue" subtitle="Cumulative invoiced sales">
          <div className="card-body" style={{ height: '290px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.topProducts} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                  tickFormatter={(v) => (String(v).length > 18 ? `${String(v).slice(0, 17)}…` : String(v))}
                />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v), currency)}
                  contentStyle={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                  }}
                />
                <Bar dataKey="revenue" fill="#0F766E" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Row: Low Stock + Recent Transactions */}
      <div className="grid-2">
        <Card
          title="Low Stock Alerts"
          subtitle="Products at or below reorder threshold"
          action={
            hasPermission('inventory.view') && (
              <Button variant="ghost" size="sm" onClick={() => navigate('/inventory/products')}>
                All Products <ArrowRight size={14} />
              </Button>
            )
          }
        >
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="align-right">On Hand</th>
                  <th className="align-right">Reorder</th>
                  <th className="align-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.lowStock.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px' }}>
                      All inventory items are adequately stocked.
                    </td>
                  </tr>
                ) : (
                  data.lowStock.map((item) => (
                    <tr key={item.product_id}>
                      <td>
                        <div style={{ fontWeight: 500 }}>{item.product_name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.sku}</div>
                      </td>
                      <td className="align-right">
                        <Badge variant={item.current_stock === 0 ? 'danger' : 'warning'}>
                          <span className="num">{item.current_stock}</span>
                        </Badge>
                      </td>
                      <td className="align-right num">{item.reorder_level}</td>
                      <td className="align-right">
                        {hasPermission('purchasing.manage') && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => navigate(`/purchasing/orders?reorder=${item.product_id}`)}
                          >
                            Reorder
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          title="Recent Transactions"
          subtitle="Latest general ledger entries"
          action={
            hasPermission('accounting.view') && (
              <Button variant="ghost" size="sm" onClick={() => navigate('/accounting/journals')}>
                Journal <ArrowRight size={14} />
              </Button>
            )
          }
        >
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Entry</th>
                  <th>Date</th>
                  <th>Description</th>
                  <th className="align-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.recentTransactions.map((tx) => (
                  <tr key={tx.entry_number}>
                    <td className="num" style={{ fontSize: '12.5px', fontWeight: 500 }}>{tx.entry_number}</td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>{formatDate(tx.entry_date)}</td>
                    <td>{tx.description}</td>
                    <td className="align-right num" style={{ fontWeight: 500 }}>
                      {formatCurrency(tx.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
