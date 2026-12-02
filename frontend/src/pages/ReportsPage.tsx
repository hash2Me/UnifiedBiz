import { useCallback, useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { apiFetch } from '../api/client.ts';
import { Badge, Button, Card, DatePicker, Tabs } from '../components/ui/index.ts';
import { useTheme } from '../context/ThemeContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { exportToCsv, formatCurrency, formatDate } from '../utils/format.ts';

interface TrialRow {
  account_id: number;
  account_code: string;
  account_name: string;
  account_type: string;
  total_debit: number;
  total_credit: number;
  net_balance: number;
}

interface ProfitLossData {
  from: string;
  to: string;
  revenue: TrialRow[];
  expenses: TrialRow[];
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
}

interface SalesReportRow {
  invoice_number: string;
  invoice_date: string;
  customer_name: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  status: string;
}

interface StockRow {
  sku: string;
  product_name: string;
  category_name: string;
  current_stock: number;
  cost_price: number;
  stock_value: number;
}

interface PayrollReportRow {
  employee_code: string;
  full_name: string;
  department_name: string;
  pay_month: string;
  gross_salary: number;
  net_salary: number;
  status: string;
}

export function ReportsPage() {
  const { currency } = useTheme();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'trial' | 'pnl' | 'sales' | 'stock' | 'payroll'>('trial');
  const [fromDate, setFromDate] = useState('2026-01-01');
  const [toDate, setToDate] = useState('2026-12-31');
  const [payMonth, setPayMonth] = useState('2026-11');
  const [loading, setLoading] = useState(true);

  const [trial, setTrial] = useState<TrialRow[]>([]);
  const [pnl, setPnl] = useState<ProfitLossData | null>(null);
  const [sales, setSales] = useState<SalesReportRow[]>([]);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [payroll, setPayroll] = useState<PayrollReportRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tb, pl, sr, st, pr] = await Promise.all([
        apiFetch<TrialRow[]>(`/reports/trial-balance?from=${fromDate}&to=${toDate}`),
        apiFetch<ProfitLossData>(`/reports/profit-loss?from=${fromDate}&to=${toDate}`),
        apiFetch<SalesReportRow[]>(`/reports/sales?from=${fromDate}&to=${toDate}`),
        apiFetch<StockRow[]>('/reports/stock'),
        apiFetch<PayrollReportRow[]>(`/reports/payroll?month=${payMonth}`),
      ]);
      setTrial(tb);
      setPnl(pl);
      setSales(sr);
      setStock(st);
      setPayroll(pr);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load financial reports.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, payMonth, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = () => {
    if (tab === 'trial') {
      exportToCsv(
        `trial-balance-${fromDate}-to-${toDate}.csv`,
        ['Code', 'Account', 'Type', 'Total Debit', 'Total Credit', 'Net Balance'],
        trial.map((r) => [r.account_code, r.account_name, r.account_type, r.total_debit, r.total_credit, r.net_balance]),
      );
    } else if (tab === 'pnl' && pnl) {
      exportToCsv(
        `profit-loss-${fromDate}-to-${toDate}.csv`,
        ['Section', 'Code', 'Account', 'Amount'],
        [
          ...pnl.revenue.map((r) => ['Revenue', r.account_code, r.account_name, r.net_balance]),
          ...pnl.expenses.map((e) => ['Expense', e.account_code, e.account_name, e.net_balance]),
          ['Summary', '', 'Net Profit', pnl.netProfit],
        ],
      );
    } else if (tab === 'sales') {
      exportToCsv(
        `sales-report-${fromDate}-to-${toDate}.csv`,
        ['Invoice #', 'Date', 'Customer', 'Subtotal', 'Tax', 'Total', 'Paid', 'Status'],
        sales.map((s) => [s.invoice_number, s.invoice_date, s.customer_name, s.subtotal, s.tax_amount, s.total_amount, s.paid_amount, s.status]),
      );
    } else if (tab === 'stock') {
      exportToCsv(
        'stock-valuation.csv',
        ['SKU', 'Product', 'Category', 'On Hand', 'Unit Cost', 'Valuation'],
        stock.map((s) => [s.sku, s.product_name, s.category_name, s.current_stock, s.cost_price, s.stock_value]),
      );
    } else {
      exportToCsv(
        `payroll-summary-${payMonth}.csv`,
        ['Code', 'Employee', 'Department', 'Month', 'Gross', 'Net', 'Status'],
        payroll.map((p) => [p.employee_code, p.full_name, p.department_name, p.pay_month, p.gross_salary, p.net_salary, p.status]),
      );
    }
    showToast('success', 'CSV report downloaded.');
  };

  const sumDebit = trial.reduce((acc, r) => acc + Number(r.total_debit), 0);
  const sumCredit = trial.reduce((acc, r) => acc + Number(r.total_credit), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Financial & Operational Reports</h1>
          <p className="page-subtitle">Powered by sp_trial_balance, vw_current_stock, and vw_payroll_summary</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={handleExport}>
            <Download size={15} /> Export CSV
          </Button>
          <Button onClick={() => window.print()}>
            <Printer size={15} /> Print / PDF
          </Button>
        </div>
      </div>

      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <Tabs
          tabs={[
            { key: 'trial', label: 'Trial Balance' },
            { key: 'pnl', label: 'Profit & Loss' },
            { key: 'sales', label: 'Sales Report' },
            { key: 'stock', label: 'Stock Valuation' },
            { key: 'payroll', label: 'Payroll Summary' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as typeof tab)}
        />

        {tab === 'payroll' ? (
          <input
            type="month"
            value={payMonth}
            onChange={(e) => setPayMonth(e.target.value)}
            className="field-control"
            style={{ width: 'auto', minHeight: '36px' }}
          />
        ) : (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <DatePicker value={fromDate} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" />
            <span style={{ color: 'var(--text-muted)' }}>to</span>
            <DatePicker value={toDate} onChange={(e) => setToDate(e.target.value)} aria-label="To date" />
          </div>
        )}
      </div>

      <Card className="print-sheet">
        {loading ? (
          <div className="card-body">Loading report data...</div>
        ) : tab === 'trial' ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Account Name</th>
                  <th>Type</th>
                  <th className="align-right">Debit</th>
                  <th className="align-right">Credit</th>
                  <th className="align-right">Net Balance</th>
                </tr>
              </thead>
              <tbody>
                {trial.map((r) => (
                  <tr key={r.account_id}>
                    <td className="num" style={{ fontWeight: 600 }}>{r.account_code}</td>
                    <td>{r.account_name}</td>
                    <td><Badge variant="neutral">{r.account_type}</Badge></td>
                    <td className="align-right num">{formatCurrency(r.total_debit, currency)}</td>
                    <td className="align-right num">{formatCurrency(r.total_credit, currency)}</td>
                    <td className="align-right num" style={{ fontWeight: 600 }}>{formatCurrency(r.net_balance, currency)}</td>
                  </tr>
                ))}
                <tr style={{ background: 'var(--bg-subtle)', fontWeight: 700 }}>
                  <td colSpan={3}>Total Trial Balance</td>
                  <td className="align-right num">{formatCurrency(sumDebit, currency)}</td>
                  <td className="align-right num">{formatCurrency(sumCredit, currency)}</td>
                  <td className="align-right">
                    <Badge variant={Math.abs(sumDebit - sumCredit) < 0.01 ? 'success' : 'danger'}>
                      {Math.abs(sumDebit - sumCredit) < 0.01 ? 'BALANCED' : 'UNBALANCED'}
                    </Badge>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : tab === 'pnl' && pnl ? (
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: '15px' }}>Revenue</h3>
              <table className="data-table">
                <tbody>
                  {pnl.revenue.map((r) => (
                    <tr key={r.account_id}>
                      <td className="num" style={{ width: '90px' }}>{r.account_code}</td>
                      <td>{r.account_name}</td>
                      <td className="align-right num">{formatCurrency(r.net_balance, currency)}</td>
                    </tr>
                  ))}
                  <tr style={{ fontWeight: 600, background: 'var(--bg-subtle)' }}>
                    <td colSpan={2}>Total Revenue</td>
                    <td className="align-right num">{formatCurrency(pnl.totalRevenue, currency)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: '15px' }}>Expenses</h3>
              <table className="data-table">
                <tbody>
                  {pnl.expenses.map((e) => (
                    <tr key={e.account_id}>
                      <td className="num" style={{ width: '90px' }}>{e.account_code}</td>
                      <td>{e.account_name}</td>
                      <td className="align-right num">{formatCurrency(e.net_balance, currency)}</td>
                    </tr>
                  ))}
                  <tr style={{ fontWeight: 600, background: 'var(--bg-subtle)' }}>
                    <td colSpan={2}>Total Expenses</td>
                    <td className="align-right num">{formatCurrency(pnl.totalExpenses, currency)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div style={{ padding: '14px 18px', borderRadius: '8px', background: 'var(--bg-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '16px' }}>Net Profit / (Loss)</strong>
              <strong className="num" style={{ fontSize: '20px', color: pnl.netProfit >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                {formatCurrency(pnl.netProfit, currency)}
              </strong>
            </div>
          </div>
        ) : tab === 'sales' ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th className="align-right">Total</th>
                  <th className="align-right">Paid</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s.invoice_number}>
                    <td className="num" style={{ fontWeight: 600 }}>{s.invoice_number}</td>
                    <td>{formatDate(s.invoice_date)}</td>
                    <td>{s.customer_name}</td>
                    <td className="align-right num">{formatCurrency(s.total_amount, currency)}</td>
                    <td className="align-right num">{formatCurrency(s.paid_amount, currency)}</td>
                    <td><Badge variant={s.status === 'paid' ? 'success' : 'warning'}>{s.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'stock' ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="align-right">On Hand</th>
                  <th className="align-right">Cost Price</th>
                  <th className="align-right">Stock Value</th>
                </tr>
              </thead>
              <tbody>
                {stock.map((s) => (
                  <tr key={s.sku}>
                    <td className="num" style={{ fontWeight: 600 }}>{s.sku}</td>
                    <td>{s.product_name}</td>
                    <td>{s.category_name}</td>
                    <td className="align-right num">{s.current_stock}</td>
                    <td className="align-right num">{formatCurrency(s.cost_price, currency)}</td>
                    <td className="align-right num" style={{ fontWeight: 600 }}>{formatCurrency(s.stock_value, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Month</th>
                  <th className="align-right">Gross</th>
                  <th className="align-right">Net Pay</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {payroll.map((p, idx) => (
                  <tr key={idx}>
                    <td className="num">{p.employee_code}</td>
                    <td>{p.full_name}</td>
                    <td>{p.department_name}</td>
                    <td className="num">{p.pay_month}</td>
                    <td className="align-right num">{formatCurrency(p.gross_salary, currency)}</td>
                    <td className="align-right num" style={{ fontWeight: 600 }}>{formatCurrency(p.net_salary, currency)}</td>
                    <td><Badge variant={p.status === 'locked' ? 'info' : 'success'}>{p.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
