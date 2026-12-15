import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactElement } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client.ts';
import {
  Badge,
  Button,
  Card,
  DataTable,
  DatePicker,
  Input,
  Select,
  SlideOver,
  Textarea,
  type Column,
} from '../components/ui/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency, formatDate } from '../utils/format.ts';

interface Account {
  account_id: number;
  account_code: string;
  account_name: string;
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  parent_account_id: number | null;
  total_debit: number;
  total_credit: number;
  net_balance: number;
}

interface Expense {
  expense_id: number;
  expense_date: string;
  expense_account_name: string;
  payment_account_name: string;
  amount: number;
  vendor_name: string;
  description: string;
}

interface JournalLine {
  account_id?: number;
  account_code: string;
  account_name?: string;
  debit: number;
  credit: number;
}

interface JournalEntry {
  journal_entry_id: number;
  entry_number: string;
  entry_date: string;
  reference_type: string;
  description: string;
  created_by_name: string;
  lines: JournalLine[];
}

export function ChartOfAccountsPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('accounting.manage');

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [openForm, setOpenForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    account_code: '',
    account_name: '',
    account_type: 'asset' as Account['account_type'],
    parent_account_id: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await apiFetch<Account[]>('/accounts');
      setAccounts(list);
      const initExp: Record<number, boolean> = {};
      list.forEach((a) => {
        initExp[a.account_id] = true;
      });
      setExpanded(initExp);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load accounts.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const roots = useMemo(() => accounts.filter((a) => !a.parent_account_id), [accounts]);
  const childrenMap = useMemo(() => {
    const map = new Map<number, Account[]>();
    for (const a of accounts) {
      if (a.parent_account_id) {
        const arr = map.get(a.parent_account_id) || [];
        arr.push(a);
        map.set(a.parent_account_id, arr);
      }
    }
    return map;
  }, [accounts]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/accounts', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          parent_account_id: form.parent_account_id ? Number(form.parent_account_id) : null,
        }),
      });
      showToast('success', 'Account added to Chart of Accounts.');
      setOpenForm(false);
      setForm({ account_code: '', account_name: '', account_type: 'asset', parent_account_id: '' });
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSaving(false);
    }
  };

  const renderNode = (acc: Account, depth = 0): ReactElement[] => {
    const kids = childrenMap.get(acc.account_id) || [];
    const isOpen = expanded[acc.account_id] ?? true;
    const typeVariant: Record<Account['account_type'], 'info' | 'warning' | 'neutral' | 'success' | 'danger'> = {
      asset: 'info',
      liability: 'warning',
      equity: 'neutral',
      revenue: 'success',
      expense: 'danger',
    };

    const rowEl = (
      <tr key={acc.account_id}>
        <td>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: `${depth * 24}px` }}>
            {kids.length > 0 ? (
              <button
                type="button"
                onClick={() => setExpanded((e) => ({ ...e, [acc.account_id]: !isOpen }))}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'inline-flex', color: 'var(--text-muted)' }}
                aria-label="Toggle child accounts"
              >
                {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>
            ) : (
              <span style={{ width: '15px', display: 'inline-block' }} />
            )}
            <span className="num" style={{ fontWeight: 600 }}>{acc.account_code}</span>
            <span style={{ fontWeight: depth === 0 ? 600 : 400 }}>{acc.account_name}</span>
          </div>
        </td>
        <td><Badge variant={typeVariant[acc.account_type]}>{acc.account_type}</Badge></td>
        <td className="align-right num">{formatCurrency(acc.total_debit, currency)}</td>
        <td className="align-right num">{formatCurrency(acc.total_credit, currency)}</td>
        <td className="align-right num" style={{ fontWeight: 600 }}>{formatCurrency(acc.net_balance, currency)}</td>
      </tr>
    );

    if (!isOpen) return [rowEl];
    return [rowEl, ...kids.flatMap((k) => renderNode(k, depth + 1))];
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Chart of Accounts</h1>
          <p className="page-subtitle">Hierarchical general ledger tree with live debit/credit balances</p>
        </div>
        {canManage && (
          <Button onClick={() => setOpenForm(true)}>
            <Plus size={16} /> Add Account
          </Button>
        )}
      </div>

      <Card>
        <div className="table-scroll">
          {loading ? (
            <div className="card-body">Loading accounts...</div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account Hierarchy</th>
                  <th>Type</th>
                  <th className="align-right">Total Debit</th>
                  <th className="align-right">Total Credit</th>
                  <th className="align-right">Net Balance</th>
                </tr>
              </thead>
              <tbody>{roots.flatMap((r) => renderNode(r, 0))}</tbody>
            </table>
          )}
        </div>
      </Card>

      <SlideOver
        open={openForm}
        title="Add Ledger Account"
        onClose={() => setOpenForm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenForm(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="acct-form">
              Create Account
            </Button>
          </>
        }
      >
        <form id="acct-form" onSubmit={handleSave} className="form-stack">
          <div className="grid-2">
            <Input
              label="Account Code"
              required
              value={form.account_code}
              onChange={(e) => setForm({ ...form, account_code: e.target.value })}
              placeholder="e.g. 5400"
            />
            <Select
              label="Account Type"
              required
              value={form.account_type}
              onChange={(e) => setForm({ ...form, account_type: e.target.value as Account['account_type'] })}
            >
              <option value="asset">Asset</option>
              <option value="liability">Liability</option>
              <option value="equity">Equity</option>
              <option value="revenue">Revenue</option>
              <option value="expense">Expense</option>
            </Select>
          </div>
          <Input
            label="Account Name"
            required
            value={form.account_name}
            onChange={(e) => setForm({ ...form, account_name: e.target.value })}
            placeholder="e.g. Marketing & Advertising"
          />
          <Select
            label="Parent Account (Optional)"
            value={form.parent_account_id}
            onChange={(e) => setForm({ ...form, parent_account_id: e.target.value })}
          >
            <option value="">Top-Level Account</option>
            {accounts.map((a) => (
              <option key={a.account_id} value={String(a.account_id)}>
                {a.account_code} · {a.account_name}
              </option>
            ))}
          </Select>
        </form>
      </SlideOver>
    </div>
  );
}

export function ExpensesPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('accounting.manage');

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [openForm, setOpenForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    expense_date: new Date().toISOString().slice(0, 10),
    expense_account_id: '',
    payment_account_id: '',
    amount: '',
    vendor_name: '',
    description: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [exp, acc] = await Promise.all([
        apiFetch<Expense[]>('/expenses'),
        apiFetch<Account[]>('/accounts'),
      ]);
      setExpenses(exp);
      setAccounts(acc);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load expenses.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const expenseAccounts = useMemo(() => accounts.filter((a) => a.account_type === 'expense'), [accounts]);
  const paymentAccounts = useMemo(() => accounts.filter((a) => a.account_type === 'asset'), [accounts]);

  const openNew = () => {
    setForm({
      expense_date: new Date().toISOString().slice(0, 10),
      expense_account_id: expenseAccounts[0] ? String(expenseAccounts[0].account_id) : '',
      payment_account_id: paymentAccounts[0] ? String(paymentAccounts[0].account_id) : '',
      amount: '',
      vendor_name: '',
      description: '',
    });
    setOpenForm(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/expenses', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          expense_account_id: Number(form.expense_account_id),
          payment_account_id: Number(form.payment_account_id),
          amount: Number(form.amount),
        }),
      });
      showToast('success', 'Expense recorded and double-entry journal posted.');
      setOpenForm(false);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to record expense.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<Expense>> = [
    { key: 'date', header: 'Date', sortable: true, sortValue: (r) => r.expense_date, render: (r) => formatDate(r.expense_date) },
    { key: 'category', header: 'Expense Account', render: (r) => <Badge variant="danger">{r.expense_account_name}</Badge> },
    { key: 'vendor', header: 'Vendor', render: (r) => r.vendor_name || '—' },
    { key: 'desc', header: 'Description', render: (r) => r.description },
    { key: 'paid_from', header: 'Paid From', render: (r) => r.payment_account_name },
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
          <h1 className="page-title">Operating Expenses</h1>
          <p className="page-subtitle">Calls sp_record_expense to debit Expense and credit Cash/Bank</p>
        </div>
        {canManage && (
          <Button onClick={openNew}>
            <Plus size={16} /> Record Expense
          </Button>
        )}
      </div>

      <DataTable
        rows={expenses}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search vendor or description..."
        searchKeys={[(r) => r.vendor_name, (r) => r.description, (r) => r.expense_account_name]}
        renderCard={(r) => (
          <>
            <div className="entity-card-header">
              <div>
                <div className="entity-card-title">{r.vendor_name || r.expense_account_name}</div>
                <div className="entity-card-subtitle">{r.description}</div>
              </div>
              <Badge variant="danger">{r.expense_account_name}</Badge>
            </div>
            <div className="entity-card-metrics">
              <div>
                <div className="entity-card-metric-label">Amount</div>
                <div className="entity-card-metric-value num">{formatCurrency(r.amount, currency)}</div>
              </div>
              <div>
                <div className="entity-card-metric-label">Paid From</div>
                <div className="entity-card-metric-value">{r.payment_account_name}</div>
              </div>
            </div>
            <div className="entity-card-footer">
              <span>{formatDate(r.expense_date)}</span>
            </div>
          </>
        )}
      />

      <SlideOver
        open={openForm}
        title="Record Operating Expense"
        onClose={() => setOpenForm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenForm(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="exp-form">
              Post Expense
            </Button>
          </>
        }
      >
        <form id="exp-form" onSubmit={handleSave} className="form-stack">
          <div className="grid-2">
            <DatePicker label="Expense Date" required value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} />
            <Input
              label="Amount"
              type="number"
              min="1"
              step="0.01"
              required
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>
          <Select
            label="Expense Account (Debit)"
            required
            value={form.expense_account_id}
            onChange={(e) => setForm({ ...form, expense_account_id: e.target.value })}
          >
            {expenseAccounts.map((a) => (
              <option key={a.account_id} value={String(a.account_id)}>
                {a.account_code} · {a.account_name}
              </option>
            ))}
          </Select>
          <Select
            label="Payment Account (Credit)"
            required
            value={form.payment_account_id}
            onChange={(e) => setForm({ ...form, payment_account_id: e.target.value })}
          >
            {paymentAccounts.map((a) => (
              <option key={a.account_id} value={String(a.account_id)}>
                {a.account_code} · {a.account_name}
              </option>
            ))}
          </Select>
          <Input
            label="Vendor / Payee"
            value={form.vendor_name}
            onChange={(e) => setForm({ ...form, vendor_name: e.target.value })}
          />
          <Textarea
            label="Description"
            required
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </form>
      </SlideOver>
    </div>
  );
}

export function JournalEntriesPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('accounting.manage');

  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [openBuilder, setOpenBuilder] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState<Array<{ account_code: string; debit: number; credit: number }>>([
    { account_code: '1000', debit: 0, credit: 0 },
    { account_code: '3000', debit: 0, credit: 0 },
  ]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [je, acc] = await Promise.all([
        apiFetch<JournalEntry[]>('/journal-entries'),
        apiFetch<Account[]>('/accounts'),
      ]);
      setEntries(je);
      setAccounts(acc);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load journal entries.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const totalDebit = Math.round(lines.reduce((acc, l) => acc + Number(l.debit || 0), 0) * 100) / 100;
  const totalCredit = Math.round(lines.reduce((acc, l) => acc + Number(l.credit || 0), 0) * 100) / 100;
  const isBalanced = totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.005;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isBalanced) {
      setError('Debits must equal Credits and be greater than zero.');
      return;
    }
    if (!description.trim()) {
      setError('Journal description is required.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/journal-entries', {
        method: 'POST',
        body: JSON.stringify({
          entry_date: entryDate,
          description: description.trim(),
          lines,
        }),
      });
      showToast('success', 'Balanced journal entry posted via sp_post_journal_entry.');
      setOpenBuilder(false);
      setDescription('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Journal entry rejected.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Journal Entries</h1>
          <p className="page-subtitle">Double-entry general ledger validated by sp_post_journal_entry & CHECK constraints</p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setError('');
              setEntryDate(new Date().toISOString().slice(0, 10));
              setDescription('');
              setLines([
                { account_code: accounts[0]?.account_code || '1000', debit: 0, credit: 0 },
                { account_code: accounts[1]?.account_code || '3000', debit: 0, credit: 0 },
              ]);
              setOpenBuilder(true);
            }}
          >
            <Plus size={16} /> New Journal Entry
          </Button>
        )}
      </div>

      {loading ? (
        <Card><div className="card-body">Loading journal ledger...</div></Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {entries.map((je) => (
            <Card
              key={je.journal_entry_id}
              title={`${je.entry_number} · ${je.description}`}
              subtitle={`${formatDate(je.entry_date)} · Source: ${je.reference_type} · Posted by ${je.created_by_name}`}
            >
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Account Code</th>
                      <th>Account Name</th>
                      <th className="align-right">Debit</th>
                      <th className="align-right">Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {je.lines.map((l, idx) => (
                      <tr key={idx}>
                        <td className="num" style={{ fontWeight: 600 }}>{l.account_code}</td>
                        <td>{l.account_name}</td>
                        <td className="align-right num">{l.debit > 0 ? formatCurrency(l.debit, currency) : '—'}</td>
                        <td className="align-right num">{l.credit > 0 ? formatCurrency(l.credit, currency) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </div>
      )}

      <SlideOver
        open={openBuilder}
        wide
        title="Post Manual Journal Entry"
        onClose={() => setOpenBuilder(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenBuilder(false)}>
              Cancel
            </Button>
            <Button loading={saving} disabled={!isBalanced} type="submit" form="je-form">
              Post Journal Entry
            </Button>
          </>
        }
      >
        <form id="je-form" onSubmit={handleSubmit} className="form-stack">
          {error && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--color-danger-bg)', color: 'var(--color-danger)', fontSize: '13px' }}>
              {error}
            </div>
          )}

          <div className="grid-2">
            <DatePicker label="Entry Date" required value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
            <Input
              label="Description"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Owner capital injection or accrual adjustment"
            />
          </div>

          <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
            <div style={{ padding: '10px 14px', background: 'var(--bg-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)' }}>
              <strong style={{ fontSize: '13px' }}>Journal Lines (One side &gt; 0 per line)</strong>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setLines([...lines, { account_code: accounts[0]?.account_code || '1000', debit: 0, credit: 0 }])}
              >
                <Plus size={14} /> Add Line
              </Button>
            </div>
            <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {lines.map((line, idx) => (
                <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '8px', alignItems: 'end' }}>
                  <Select
                    label={idx === 0 ? 'Account' : undefined}
                    value={line.account_code}
                    onChange={(e) => {
                      const next = [...lines];
                      next[idx] = { ...next[idx], account_code: e.target.value };
                      setLines(next);
                    }}
                  >
                    {accounts.map((a) => (
                      <option key={a.account_id} value={a.account_code}>
                        {a.account_code} · {a.account_name}
                      </option>
                    ))}
                  </Select>
                  <Input
                    label={idx === 0 ? 'Debit' : undefined}
                    type="number"
                    min="0"
                    step="0.01"
                    value={String(line.debit)}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value));
                      const next = [...lines];
                      next[idx] = { ...next[idx], debit: val, credit: val > 0 ? 0 : next[idx].credit };
                      setLines(next);
                    }}
                  />
                  <Input
                    label={idx === 0 ? 'Credit' : undefined}
                    type="number"
                    min="0"
                    step="0.01"
                    value={String(line.credit)}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value));
                      const next = [...lines];
                      next[idx] = { ...next[idx], credit: val, debit: val > 0 ? 0 : next[idx].debit };
                      setLines(next);
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={lines.length <= 2}
                    onClick={() => setLines(lines.filter((_, i) => i !== idx))}
                    aria-label="Remove journal line"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Live Balanced / Out-of-Balance Indicator */}
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '8px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: isBalanced ? 'var(--color-success-bg)' : 'var(--color-danger-bg)',
              color: isBalanced ? 'var(--color-success)' : 'var(--color-danger)',
              fontWeight: 600,
              fontSize: '13.5px',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              {isBalanced ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              {isBalanced ? 'Balanced — Ready to Post' : 'Out of Balance — Debits must equal Credits'}
            </span>
            <span className="num">
              Dr {formatCurrency(totalDebit, currency)} / Cr {formatCurrency(totalCredit, currency)}
            </span>
          </div>
        </form>
      </SlideOver>
    </div>
  );
}
