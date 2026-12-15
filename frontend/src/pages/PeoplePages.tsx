import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Edit2, Lock, Plus, Printer, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../api/client.ts';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  DatePicker,
  Input,
  Modal,
  Select,
  SlideOver,
  Stepper,
  Tabs,
  Textarea,
  type Column,
} from '../components/ui/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatCurrency, formatDate } from '../utils/format.ts';

interface Department {
  department_id: number;
  department_name: string;
  description: string;
  is_active: number;
}

interface Employee {
  employee_id: number;
  employee_code: string;
  department_id: number;
  department_name: string;
  full_name: string;
  email: string;
  phone: string;
  designation: string;
  hire_date: string;
  is_active: number;
}

interface Loan {
  loan_id: number;
  employee_id: number;
  employee_code: string;
  full_name: string;
  loan_date: string;
  principal_amount: number;
  monthly_installment: number;
  remaining_balance: number;
  status: 'active' | 'closed';
  reason: string;
}

interface AttendanceRecord {
  attendance_id: number;
  employee_id: number;
  attendance_date: string;
  status: 'present' | 'absent' | 'leave' | 'late';
}

interface SalaryStructure {
  structure_id: number;
  employee_id: number;
  employee_code: string;
  full_name: string;
  department_name: string;
  basic_salary: number;
  house_allowance: number;
  transport_allowance: number;
  medical_allowance: number;
  tax_rate: number;
  effective_from: string;
}

interface PayrollRow {
  payroll_id: number;
  employee_id: number;
  employee_code: string;
  full_name: string;
  designation: string;
  department_name: string;
  pay_month: string;
  basic_salary: number;
  allowances: number;
  bonuses_total: number;
  gross_salary: number;
  absence_deduction: number;
  deductions_total: number;
  loan_deduction: number;
  tax_deduction: number;
  net_salary: number;
  status: 'draft' | 'approved' | 'locked';
}

export function DepartmentsPage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('hr.manage');

  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [openForm, setOpenForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ department_name: '', description: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [d, e] = await Promise.all([
        apiFetch<Department[]>('/departments'),
        apiFetch<Employee[]>('/employees'),
      ]);
      setDepartments(d);
      setEmployees(e);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load departments.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.department_name.trim()) return;
    setSaving(true);
    try {
      await apiFetch('/departments', { method: 'POST', body: JSON.stringify(form) });
      showToast('success', 'Department created.');
      setOpenForm(false);
      setForm({ department_name: '', description: '' });
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to create department.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<Department>> = [
    {
      key: 'department_name',
      header: 'Department',
      sortable: true,
      sortValue: (r) => r.department_name,
      render: (r) => <span style={{ fontWeight: 500 }}>{r.department_name}</span>,
    },
    { key: 'description', header: 'Description', render: (r) => r.description || '—' },
    {
      key: 'headcount',
      header: 'Employees',
      align: 'right',
      render: (r) => (
        <span className="num">{employees.filter((e) => e.department_id === r.department_id && e.is_active === 1).length}</span>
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
          <h1 className="page-title">Departments</h1>
          <p className="page-subtitle">Organizational structure and department headcount</p>
        </div>
        {canManage && (
          <Button onClick={() => setOpenForm(true)}>
            <Plus size={16} /> Add Department
          </Button>
        )}
      </div>

      <DataTable
        rows={departments}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search departments..."
        searchKeys={[(r) => r.department_name, (r) => r.description]}
        renderCard={(r) => {
          const headcount = employees.filter((e) => e.department_id === r.department_id && e.is_active === 1).length;
          return (
            <>
              <div className="entity-card-header">
                <div>
                  <div className="entity-card-title">{r.department_name}</div>
                  <div className="entity-card-subtitle">{r.description || 'No description'}</div>
                </div>
                <Badge variant={r.is_active === 1 ? 'success' : 'neutral'}>
                  {r.is_active === 1 ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div className="entity-card-footer">
                <span className="num">{headcount} active employee{headcount === 1 ? '' : 's'}</span>
              </div>
            </>
          );
        }}
      />

      <SlideOver
        open={openForm}
        title="New Department"
        onClose={() => setOpenForm(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenForm(false)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="dept-form">
              Create Department
            </Button>
          </>
        }
      >
        <form id="dept-form" onSubmit={handleSave} className="form-stack">
          <Input
            label="Department Name"
            required
            value={form.department_name}
            onChange={(e) => setForm({ ...form, department_name: e.target.value })}
          />
          <Textarea
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </form>
      </SlideOver>
    </div>
  );
}

export function EmployeesPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('hr.manage');

  const [tab, setTab] = useState<'directory' | 'loans'>('directory');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);

  const [openEmp, setOpenEmp] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [savingEmp, setSavingEmp] = useState(false);
  const [empForm, setEmpForm] = useState({
    employee_code: '',
    department_id: '',
    full_name: '',
    email: '',
    phone: '',
    designation: '',
    hire_date: new Date().toISOString().slice(0, 10),
  });

  const [openLoan, setOpenLoan] = useState(false);
  const [savingLoan, setSavingLoan] = useState(false);
  const [loanForm, setLoanForm] = useState({
    employee_id: '',
    loan_date: new Date().toISOString().slice(0, 10),
    principal_amount: '',
    monthly_installment: '',
    reason: '',
  });

  const [deactivateTarget, setDeactivateTarget] = useState<Employee | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [e, d, l] = await Promise.all([
        apiFetch<Employee[]>('/employees'),
        apiFetch<Department[]>('/departments'),
        apiFetch<Loan[]>('/loans'),
      ]);
      setEmployees(e);
      setDepartments(d);
      setLoans(l);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load employees.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openNewEmployee = () => {
    setEditing(null);
    setEmpForm({
      employee_code: `EMP-${100 + employees.length + 1}`,
      department_id: departments[0] ? String(departments[0].department_id) : '',
      full_name: '',
      email: '',
      phone: '',
      designation: '',
      hire_date: new Date().toISOString().slice(0, 10),
    });
    setOpenEmp(true);
  };

  const openEditEmployee = (e: Employee) => {
    setEditing(e);
    setEmpForm({
      employee_code: e.employee_code,
      department_id: String(e.department_id),
      full_name: e.full_name,
      email: e.email,
      phone: e.phone,
      designation: e.designation,
      hire_date: e.hire_date,
    });
    setOpenEmp(true);
  };

  const handleSaveEmployee = async (e: FormEvent) => {
    e.preventDefault();
    setSavingEmp(true);
    try {
      if (editing) {
        await apiFetch(`/employees/${editing.employee_id}`, {
          method: 'PUT',
          body: JSON.stringify({
            department_id: Number(empForm.department_id),
            full_name: empForm.full_name,
            designation: empForm.designation,
            phone: empForm.phone,
          }),
        });
        showToast('success', 'Employee updated.');
      } else {
        await apiFetch('/employees', {
          method: 'POST',
          body: JSON.stringify({
            ...empForm,
            department_id: Number(empForm.department_id),
          }),
        });
        showToast('success', 'Employee added.');
      }
      setOpenEmp(false);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to save employee.');
    } finally {
      setSavingEmp(false);
    }
  };

  const handleSaveLoan = async (e: FormEvent) => {
    e.preventDefault();
    setSavingLoan(true);
    try {
      await apiFetch('/loans', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: Number(loanForm.employee_id),
          loan_date: loanForm.loan_date,
          principal_amount: Number(loanForm.principal_amount),
          monthly_installment: Number(loanForm.monthly_installment),
          reason: loanForm.reason,
        }),
      });
      showToast('success', 'Employee loan created (auto-deducted during monthly payroll).');
      setOpenLoan(false);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to create loan.');
    } finally {
      setSavingLoan(false);
    }
  };

  const empColumns: Array<Column<Employee>> = [
    {
      key: 'code',
      header: 'Code',
      sortable: true,
      sortValue: (r) => r.employee_code,
      render: (r) => <span className="num" style={{ fontWeight: 600 }}>{r.employee_code}</span>,
    },
    {
      key: 'full_name',
      header: 'Employee',
      sortable: true,
      sortValue: (r) => r.full_name,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.full_name}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{r.email}</div>
        </div>
      ),
    },
    { key: 'department', header: 'Department', render: (r) => r.department_name },
    { key: 'designation', header: 'Designation', render: (r) => r.designation },
    { key: 'hire_date', header: 'Hire Date', render: (r) => formatDate(r.hire_date) },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <Badge variant={r.is_active === 1 ? 'success' : 'neutral'}>{r.is_active === 1 ? 'Active' : 'Inactive'}</Badge>,
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            render: (r: Employee) => (
              <div style={{ display: 'inline-flex', gap: '6px' }}>
                <Button variant="ghost" size="sm" onClick={() => openEditEmployee(r)}>
                  <Edit2 size={14} /> Edit
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setDeactivateTarget(r)}>
                  {r.is_active === 1 ? 'Deactivate' : 'Restore'}
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  const loanColumns: Array<Column<Loan>> = [
    {
      key: 'employee',
      header: 'Employee',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.full_name}</div>
          <div className="num" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{r.employee_code}</div>
        </div>
      ),
    },
    { key: 'date', header: 'Issued', render: (r) => formatDate(r.loan_date) },
    {
      key: 'principal',
      header: 'Principal',
      align: 'right',
      render: (r) => <span className="num">{formatCurrency(r.principal_amount, currency)}</span>,
    },
    {
      key: 'installment',
      header: 'Monthly Ded.',
      align: 'right',
      render: (r) => <span className="num">{formatCurrency(r.monthly_installment, currency)}</span>,
    },
    {
      key: 'remaining',
      header: 'Remaining',
      align: 'right',
      render: (r) => <span className="num" style={{ fontWeight: 600 }}>{formatCurrency(r.remaining_balance, currency)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <Badge variant={r.status === 'active' ? 'warning' : 'success'}>{r.status}</Badge>,
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employees & Loans</h1>
          <p className="page-subtitle">Staff directory and salary-linked advance loan tracking</p>
        </div>
        {canManage && (
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              variant="secondary"
              onClick={() => {
                setLoanForm({
                  employee_id: employees[0] ? String(employees[0].employee_id) : '',
                  loan_date: new Date().toISOString().slice(0, 10),
                  principal_amount: '',
                  monthly_installment: '',
                  reason: '',
                });
                setOpenLoan(true);
              }}
            >
              <Plus size={16} /> Issue Loan
            </Button>
            <Button onClick={openNewEmployee}>
              <Plus size={16} /> Add Employee
            </Button>
          </div>
        )}
      </div>

      <Tabs
        tabs={[
          { key: 'directory', label: `Staff Directory (${employees.length})` },
          { key: 'loans', label: `Employee Loans (${loans.length})` },
        ]}
        active={tab}
        onChange={(k) => setTab(k as 'directory' | 'loans')}
      />

      {tab === 'directory' ? (
        <DataTable
          rows={employees}
          columns={empColumns}
          loading={loading}
          searchPlaceholder="Search employee code, name, or department..."
          searchKeys={[(r) => r.employee_code, (r) => r.full_name, (r) => r.department_name, (r) => r.designation]}
          renderCard={(r) => (
            <>
              <div className="entity-card-header">
                <div>
                  <div className="entity-card-title">{r.full_name}</div>
                  <div className="entity-card-subtitle num">{r.employee_code} · {r.designation}</div>
                </div>
                <Badge variant={r.is_active === 1 ? 'success' : 'neutral'}>
                  {r.is_active === 1 ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div className="entity-card-metrics">
                <div>
                  <div className="entity-card-metric-label">Department</div>
                  <div className="entity-card-metric-value">{r.department_name}</div>
                </div>
                <div>
                  <div className="entity-card-metric-label">Hired</div>
                  <div className="entity-card-metric-value">{formatDate(r.hire_date)}</div>
                </div>
              </div>
              {canManage && (
                <div className="entity-card-footer">
                  <Button variant="ghost" size="sm" onClick={() => openEditEmployee(r)}>
                    <Edit2 size={14} /> Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeactivateTarget(r)}>
                    {r.is_active === 1 ? 'Deactivate' : 'Restore'}
                  </Button>
                </div>
              )}
            </>
          )}
        />
      ) : (
        <DataTable
          rows={loans}
          columns={loanColumns}
          loading={loading}
          searchPlaceholder="Search loans by employee..."
          searchKeys={[(r) => r.employee_code, (r) => r.full_name, (r) => r.reason]}
          renderCard={(r) => (
            <>
              <div className="entity-card-header">
                <div>
                  <div className="entity-card-title">{r.full_name}</div>
                  <div className="entity-card-subtitle num">{r.employee_code}</div>
                </div>
                <Badge variant={r.status === 'active' ? 'warning' : 'success'}>{r.status}</Badge>
              </div>
              <div className="entity-card-metrics">
                <div>
                  <div className="entity-card-metric-label">Principal</div>
                  <div className="entity-card-metric-value num">{formatCurrency(r.principal_amount, currency)}</div>
                </div>
                <div>
                  <div className="entity-card-metric-label">Remaining</div>
                  <div className="entity-card-metric-value num">{formatCurrency(r.remaining_balance, currency)}</div>
                </div>
              </div>
              <div className="entity-card-footer">
                <span>Issued {formatDate(r.loan_date)}</span>
                <span className="num">Monthly: {formatCurrency(r.monthly_installment, currency)}</span>
              </div>
            </>
          )}
        />
      )}

      <SlideOver
        open={openEmp}
        title={editing ? `Edit Employee · ${editing.employee_code}` : 'New Employee'}
        onClose={() => setOpenEmp(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenEmp(false)}>
              Cancel
            </Button>
            <Button loading={savingEmp} type="submit" form="emp-form">
              {editing ? 'Save Changes' : 'Create Employee'}
            </Button>
          </>
        }
      >
        <form id="emp-form" onSubmit={handleSaveEmployee} className="form-stack">
          <div className="grid-2">
            <Input
              label="Employee Code"
              required
              disabled={Boolean(editing)}
              value={empForm.employee_code}
              onChange={(e) => setEmpForm({ ...empForm, employee_code: e.target.value })}
            />
            <Select
              label="Department"
              required
              value={empForm.department_id}
              onChange={(e) => setEmpForm({ ...empForm, department_id: e.target.value })}
            >
              {departments.map((d) => (
                <option key={d.department_id} value={String(d.department_id)}>
                  {d.department_name}
                </option>
              ))}
            </Select>
          </div>
          <Input
            label="Full Name"
            required
            value={empForm.full_name}
            onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })}
          />
          <div className="grid-2">
            <Input
              label="Email"
              type="email"
              required
              disabled={Boolean(editing)}
              value={empForm.email}
              onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
            />
            <Input
              label="Phone"
              value={empForm.phone}
              onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
            />
          </div>
          <div className="grid-2">
            <Input
              label="Designation"
              required
              value={empForm.designation}
              onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
            />
            {!editing && (
              <DatePicker
                label="Hire Date"
                required
                value={empForm.hire_date}
                onChange={(e) => setEmpForm({ ...empForm, hire_date: e.target.value })}
              />
            )}
          </div>
        </form>
      </SlideOver>

      <SlideOver
        open={openLoan}
        title="Issue Employee Advance / Loan"
        onClose={() => setOpenLoan(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenLoan(false)}>
              Cancel
            </Button>
            <Button loading={savingLoan} type="submit" form="loan-form">
              Create Loan
            </Button>
          </>
        }
      >
        <form id="loan-form" onSubmit={handleSaveLoan} className="form-stack">
          <Select
            label="Employee"
            required
            value={loanForm.employee_id}
            onChange={(e) => setLoanForm({ ...loanForm, employee_id: e.target.value })}
          >
            {employees.filter((e) => e.is_active === 1).map((e) => (
              <option key={e.employee_id} value={String(e.employee_id)}>
                {e.employee_code} · {e.full_name}
              </option>
            ))}
          </Select>
          <DatePicker
            label="Loan Date"
            required
            value={loanForm.loan_date}
            onChange={(e) => setLoanForm({ ...loanForm, loan_date: e.target.value })}
          />
          <div className="grid-2">
            <Input
              label="Principal Amount"
              type="number"
              min="1"
              required
              value={loanForm.principal_amount}
              onChange={(e) => setLoanForm({ ...loanForm, principal_amount: e.target.value })}
            />
            <Input
              label="Monthly Installment"
              type="number"
              min="1"
              required
              value={loanForm.monthly_installment}
              onChange={(e) => setLoanForm({ ...loanForm, monthly_installment: e.target.value })}
            />
          </div>
          <Textarea
            label="Reason"
            value={loanForm.reason}
            onChange={(e) => setLoanForm({ ...loanForm, reason: e.target.value })}
          />
        </form>
      </SlideOver>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title={deactivateTarget?.is_active === 1 ? 'Deactivate Employee' : 'Restore Employee'}
        message={`Change active status for ${deactivateTarget?.full_name}?`}
        confirmLabel={deactivateTarget?.is_active === 1 ? 'Deactivate' : 'Restore'}
        onCancel={() => setDeactivateTarget(null)}
        onConfirm={async () => {
          if (!deactivateTarget) return;
          await apiFetch(`/employees/${deactivateTarget.employee_id}`, {
            method: 'PUT',
            body: JSON.stringify({ is_active: deactivateTarget.is_active === 1 ? 0 : 1 }),
          });
          showToast('success', 'Employee status updated.');
          setDeactivateTarget(null);
          await load();
        }}
      />
    </div>
  );
}

const ATT_CYCLE: Array<'present' | 'absent' | 'leave' | 'late'> = ['present', 'absent', 'leave', 'late'];
const ATT_SHORT: Record<string, string> = { present: 'P', absent: 'A', leave: 'L', late: 'Lt' };

export function AttendancePage() {
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('hr.manage');

  const [month, setMonth] = useState('2026-11');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [emps, att] = await Promise.all([
        apiFetch<Employee[]>('/employees'),
        apiFetch<AttendanceRecord[]>(`/attendance?month=${month}`),
      ]);
      setEmployees(emps.filter((e) => e.is_active === 1));
      setRecords(att);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [month, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const daysInMonth = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const total = new Date(y, m, 0).getDate();
    return Array.from({ length: total }, (_, i) => i + 1);
  }, [month]);

  const recordMap = useMemo(() => {
    const map = new Map<string, 'present' | 'absent' | 'leave' | 'late'>();
    for (const r of records) {
      map.set(`${r.employee_id}-${r.attendance_date}`, r.status);
    }
    return map;
  }, [records]);

  const cycleCell = async (empId: number, day: number) => {
    if (!canManage) return;
    const dateStr = `${month}-${String(day).padStart(2, '0')}`;
    const current = recordMap.get(`${empId}-${dateStr}`);
    const next = current ? ATT_CYCLE[(ATT_CYCLE.indexOf(current) + 1) % ATT_CYCLE.length] : 'present';
    try {
      await apiFetch('/attendance', {
        method: 'POST',
        body: JSON.stringify({ employee_id: empId, attendance_date: dateStr, status: next }),
      });
      setRecords((prev) => {
        const filtered = prev.filter((r) => !(r.employee_id === empId && r.attendance_date === dateStr));
        return [...filtered, { attendance_id: Date.now(), employee_id: empId, attendance_date: dateStr, status: next }];
      });
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update attendance.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Monthly Attendance Grid</h1>
          <p className="page-subtitle">Click any cell to cycle status (P = Present, A = Absent, L = Leave, Lt = Late). Unique (employee, date) enforced.</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="field-control"
            style={{ width: 'auto', minHeight: '36px' }}
            aria-label="Attendance Month"
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '12.5px' }}>
        <span className="badge badge-success">P · Present</span>
        <span className="badge badge-danger">A · Absent (deducted in payroll)</span>
        <span className="badge badge-info">L · Paid Leave</span>
        <span className="badge badge-warning">Lt · Late</span>
      </div>

      <Card>
        <div className="table-scroll">
          {loading ? (
            <div className="card-body">Loading attendance grid...</div>
          ) : (
            <table className="att-grid-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', minWidth: '170px', position: 'sticky', left: 0, background: 'var(--bg-subtle)' }}>
                    Employee
                  </th>
                  {daysInMonth.map((d) => (
                    <th key={d} className="num" style={{ minWidth: '34px' }}>{d}</th>
                  ))}
                  <th style={{ minWidth: '120px', background: 'var(--bg-subtle)' }}>Summary (P/A/L/Lt)</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => {
                  const counts = { present: 0, absent: 0, leave: 0, late: 0 };
                  return (
                    <tr key={emp.employee_id}>
                      <td style={{ textAlign: 'left', position: 'sticky', left: 0, background: 'var(--bg-surface)', fontWeight: 500 }}>
                        <div>{emp.full_name}</div>
                        <div className="num" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{emp.employee_code}</div>
                      </td>
                      {daysInMonth.map((d) => {
                        const dateStr = `${month}-${String(d).padStart(2, '0')}`;
                        const status = recordMap.get(`${emp.employee_id}-${dateStr}`);
                        if (status) counts[status] += 1;
                        return (
                          <td key={d}>
                            <button
                              type="button"
                              disabled={!canManage}
                              onClick={() => cycleCell(emp.employee_id, d)}
                              className={`att-cell-btn ${status ? `att-${status}` : ''}`}
                              style={!status ? { background: 'transparent', color: 'var(--text-muted)' } : undefined}
                              title={`${emp.full_name} · ${dateStr}: ${status || 'Unmarked'}`}
                            >
                              {status ? ATT_SHORT[status] : '·'}
                            </button>
                          </td>
                        );
                      })}
                      <td className="num" style={{ fontWeight: 600, fontSize: '11.5px', background: 'var(--bg-subtle)' }}>
                        {counts.present} / {counts.absent} / {counts.leave} / {counts.late}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}

export function SalaryStructuresPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('payroll.manage');

  const [rows, setRows] = useState<SalaryStructure[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<SalaryStructure | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    basic_salary: '',
    house_allowance: '',
    transport_allowance: '',
    medical_allowance: '',
    tax_rate: '',
    effective_from: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await apiFetch<SalaryStructure[]>('/salary-structures'));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load salary structures.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await apiFetch(`/salary-structures/${editing.employee_id}`, {
        method: 'PUT',
        body: JSON.stringify({
          basic_salary: Number(form.basic_salary),
          house_allowance: Number(form.house_allowance),
          transport_allowance: Number(form.transport_allowance),
          medical_allowance: Number(form.medical_allowance),
          tax_rate: Number(form.tax_rate),
          effective_from: form.effective_from,
        }),
      });
      showToast('success', 'Salary structure updated (logged to audit_logs).');
      setEditing(null);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update salary structure.');
    } finally {
      setSaving(false);
    }
  };

  const columns: Array<Column<SalaryStructure>> = [
    {
      key: 'emp',
      header: 'Employee',
      sortable: true,
      sortValue: (r) => r.full_name,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.full_name}</div>
          <div className="num" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{r.employee_code} · {r.department_name}</div>
        </div>
      ),
    },
    { key: 'basic', header: 'Basic', align: 'right', render: (r) => <span className="num">{formatCurrency(r.basic_salary, currency)}</span> },
    {
      key: 'allowances',
      header: 'Allowances',
      align: 'right',
      render: (r) => (
        <span className="num">{formatCurrency(r.house_allowance + r.transport_allowance + r.medical_allowance, currency)}</span>
      ),
    },
    {
      key: 'gross',
      header: 'Base Gross',
      align: 'right',
      render: (r) => (
        <span className="num" style={{ fontWeight: 600 }}>
          {formatCurrency(r.basic_salary + r.house_allowance + r.transport_allowance + r.medical_allowance, currency)}
        </span>
      ),
    },
    { key: 'tax', header: 'Tax %', align: 'right', render: (r) => <span className="num">{r.tax_rate}%</span> },
    ...(canManage
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right' as const,
            render: (r: SalaryStructure) => (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditing(r);
                  setForm({
                    basic_salary: String(r.basic_salary),
                    house_allowance: String(r.house_allowance),
                    transport_allowance: String(r.transport_allowance),
                    medical_allowance: String(r.medical_allowance),
                    tax_rate: String(r.tax_rate),
                    effective_from: r.effective_from,
                  });
                }}
              >
                <Edit2 size={14} /> Edit
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Salary Structures</h1>
          <p className="page-subtitle">Audited compensation baselines feeding sp_generate_monthly_payroll</p>
        </div>
      </div>

      <DataTable
        rows={rows}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search employee..."
        searchKeys={[(r) => r.employee_code, (r) => r.full_name, (r) => r.department_name]}
        renderCard={(r) => {
          const allowances = r.house_allowance + r.transport_allowance + r.medical_allowance;
          const gross = r.basic_salary + allowances;
          return (
            <>
              <div className="entity-card-header">
                <div>
                  <div className="entity-card-title">{r.full_name}</div>
                  <div className="entity-card-subtitle num">{r.employee_code} · {r.department_name}</div>
                </div>
                <Badge variant="info">{r.tax_rate}% Tax</Badge>
              </div>
              <div className="entity-card-metrics">
                <div>
                  <div className="entity-card-metric-label">Basic</div>
                  <div className="entity-card-metric-value num">{formatCurrency(r.basic_salary, currency)}</div>
                </div>
                <div>
                  <div className="entity-card-metric-label">Base Gross</div>
                  <div className="entity-card-metric-value num">{formatCurrency(gross, currency)}</div>
                </div>
              </div>
              {canManage && (
                <div className="entity-card-footer">
                  <span className="num">Allowances: {formatCurrency(allowances, currency)}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(r);
                      setForm({
                        basic_salary: String(r.basic_salary),
                        house_allowance: String(r.house_allowance),
                        transport_allowance: String(r.transport_allowance),
                        medical_allowance: String(r.medical_allowance),
                        tax_rate: String(r.tax_rate),
                        effective_from: r.effective_from,
                      });
                    }}
                  >
                    <Edit2 size={13} /> Edit
                  </Button>
                </div>
              )}
            </>
          );
        }}
      />

      <SlideOver
        open={Boolean(editing)}
        title={editing ? `Edit Salary · ${editing.full_name}` : ''}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button loading={saving} type="submit" form="sal-form">
              Save Compensation
            </Button>
          </>
        }
      >
        <form id="sal-form" onSubmit={handleSave} className="form-stack">
          <Input
            label="Basic Salary"
            type="number"
            min="0"
            required
            value={form.basic_salary}
            onChange={(e) => setForm({ ...form, basic_salary: e.target.value })}
          />
          <div className="grid-3">
            <Input
              label="House Allow."
              type="number"
              min="0"
              value={form.house_allowance}
              onChange={(e) => setForm({ ...form, house_allowance: e.target.value })}
            />
            <Input
              label="Transport"
              type="number"
              min="0"
              value={form.transport_allowance}
              onChange={(e) => setForm({ ...form, transport_allowance: e.target.value })}
            />
            <Input
              label="Medical"
              type="number"
              min="0"
              value={form.medical_allowance}
              onChange={(e) => setForm({ ...form, medical_allowance: e.target.value })}
            />
          </div>
          <div className="grid-2">
            <Input
              label="Tax Rate (%)"
              type="number"
              min="0"
              max="50"
              step="0.1"
              value={form.tax_rate}
              onChange={(e) => setForm({ ...form, tax_rate: e.target.value })}
            />
            <DatePicker
              label="Effective From"
              value={form.effective_from}
              onChange={(e) => setForm({ ...form, effective_from: e.target.value })}
            />
          </div>
        </form>
      </SlideOver>
    </div>
  );
}

export function PayrollPage() {
  const { currency } = useTheme();
  const { hasPermission } = useAuth();
  const { showToast } = useToast();
  const canManage = hasPermission('payroll.manage');

  const [month, setMonth] = useState('2026-11');
  const [rows, setRows] = useState<PayrollRow[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [payslip, setPayslip] = useState<PayrollRow | null>(null);

  // Quick Bonus / Deduction SlideOver
  const [openAdj, setOpenAdj] = useState<'bonus' | 'deduction' | null>(null);
  const [adjForm, setAdjForm] = useState({ employee_id: '', amount: '', reason: '' });
  const [savingAdj, setSavingAdj] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pay, emps] = await Promise.all([
        apiFetch<PayrollRow[]>(`/payroll?month=${month}`),
        apiFetch<Employee[]>('/employees'),
      ]);
      setRows(pay);
      setEmployees(emps.filter((e) => e.is_active === 1));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load payroll.');
    } finally {
      setLoading(false);
    }
  }, [month, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const stepIndex = useMemo(() => {
    if (rows.length === 0) return 0;
    if (rows.every((r) => r.status === 'locked')) return 3;
    if (rows.every((r) => r.status === 'approved' || r.status === 'locked')) return 2;
    return 1;
  }, [rows]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await apiFetch('/payroll/generate', {
        method: 'POST',
        body: JSON.stringify({ pay_month: month }),
      });
      showToast('success', `Payroll generated for ${month}.`);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to generate payroll.');
    } finally {
      setGenerating(false);
    }
  };

  const transitionRow = async (id: number, action: 'approve' | 'lock') => {
    try {
      await apiFetch(`/payroll/${id}/${action}`, { method: 'POST' });
      showToast('success', action === 'approve' ? 'Payroll approved.' : 'Payroll locked & journal posted.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : `Unable to ${action} payroll.`);
    }
  };

  const bulkTransition = async (action: 'approve' | 'lock') => {
    const targets = rows.filter((r) => (action === 'approve' ? r.status === 'draft' : r.status === 'approved'));
    if (targets.length === 0) return;
    try {
      for (const t of targets) {
        await apiFetch(`/payroll/${t.payroll_id}/${action}`, { method: 'POST' });
      }
      showToast('success', `${targets.length} payroll records ${action === 'approve' ? 'approved' : 'locked'}.`);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Bulk action failed.');
    }
  };

  const handleSaveAdj = async (e: FormEvent) => {
    e.preventDefault();
    if (!openAdj) return;
    setSavingAdj(true);
    try {
      await apiFetch(openAdj === 'bonus' ? '/bonuses' : '/deductions', {
        method: 'POST',
        body: JSON.stringify({
          employee_id: Number(adjForm.employee_id),
          pay_month: month,
          amount: Number(adjForm.amount),
          reason: adjForm.reason.trim(),
        }),
      });
      showToast('success', `${openAdj === 'bonus' ? 'Bonus' : 'Deduction'} recorded for ${month}. Re-run Generate to recalculate draft payroll.`);
      setOpenAdj(null);
      setAdjForm({ employee_id: '', amount: '', reason: '' });
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to save adjustment.');
    } finally {
      setSavingAdj(false);
    }
  };

  const totalNet = rows.reduce((acc, r) => acc + Number(r.net_salary), 0);

  const columns: Array<Column<PayrollRow>> = [
    {
      key: 'emp',
      header: 'Employee',
      sortable: true,
      sortValue: (r) => r.full_name,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.full_name}</div>
          <div className="num" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {r.employee_code} · {r.department_name}
          </div>
        </div>
      ),
    },
    { key: 'basic', header: 'Basic', align: 'right', render: (r) => <span className="num">{formatCurrency(r.basic_salary, currency)}</span> },
    { key: 'allow', header: 'Allow.', align: 'right', render: (r) => <span className="num">{formatCurrency(r.allowances, currency)}</span> },
    { key: 'bonus', header: 'Bonuses', align: 'right', render: (r) => <span className="num">{formatCurrency(r.bonuses_total, currency)}</span> },
    {
      key: 'ded',
      header: 'Abs / Ded / Loan',
      align: 'right',
      render: (r) => (
        <span className="num" style={{ color: 'var(--color-danger)' }}>
          -{formatCurrency(r.absence_deduction + r.deductions_total + r.loan_deduction + r.tax_deduction, currency)}
        </span>
      ),
    },
    {
      key: 'net',
      header: 'Net Pay',
      align: 'right',
      sortable: true,
      sortValue: (r) => r.net_salary,
      render: (r) => <span className="num" style={{ fontWeight: 700 }}>{formatCurrency(r.net_salary, currency)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => {
        const v = r.status === 'locked' ? 'info' : r.status === 'approved' ? 'success' : 'warning';
        return <Badge variant={v}>{r.status}</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <div style={{ display: 'inline-flex', gap: '4px' }}>
          {canManage && r.status === 'draft' && (
            <Button variant="secondary" size="sm" onClick={() => transitionRow(r.payroll_id, 'approve')}>
              <Check size={13} /> Approve
            </Button>
          )}
          {canManage && r.status === 'approved' && (
            <Button variant="secondary" size="sm" onClick={() => transitionRow(r.payroll_id, 'lock')}>
              <Lock size={13} /> Lock
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setPayslip(r)}>
            <Printer size={13} /> Payslip
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Payroll Run</h1>
          <p className="page-subtitle">Stored procedure sp_generate_monthly_payroll computes gross, absences, loans, and taxes</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="field-control"
            style={{ width: 'auto', minHeight: '36px' }}
          />
          {canManage && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setAdjForm({ employee_id: employees[0] ? String(employees[0].employee_id) : '', amount: '', reason: '' });
                  setOpenAdj('bonus');
                }}
              >
                + Bonus
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setAdjForm({ employee_id: employees[0] ? String(employees[0].employee_id) : '', amount: '', reason: '' });
                  setOpenAdj('deduction');
                }}
              >
                + Deduction
              </Button>
              <Button loading={generating} onClick={handleGenerate}>
                Generate Payroll
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 4-Step Payroll Workflow Stepper */}
      <div className="card no-print" style={{ padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <Stepper steps={['Select Month', 'Review Calculations', 'Approve', 'Lock & Post']} currentIndex={stepIndex} />
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Total Net: <strong className="num" style={{ color: 'var(--text-primary)' }}>{formatCurrency(totalNet, currency)}</strong>
          </span>
          {canManage && rows.some((r) => r.status === 'draft') && (
            <Button variant="secondary" size="sm" onClick={() => bulkTransition('approve')}>
              <ShieldCheck size={14} /> Approve All Drafts
            </Button>
          )}
          {canManage && rows.some((r) => r.status === 'approved') && (
            <Button size="sm" onClick={() => bulkTransition('lock')}>
              <Lock size={14} /> Lock Approved
            </Button>
          )}
        </div>
      </div>

      <div className="no-print">
        <DataTable
          rows={rows}
          columns={columns}
          loading={loading}
          searchPlaceholder="Search employee in payroll..."
          searchKeys={[(r) => r.employee_code, (r) => r.full_name, (r) => r.department_name]}
          renderCard={(r) => {
            const v = r.status === 'locked' ? 'info' : r.status === 'approved' ? 'success' : 'warning';
            return (
              <>
                <div className="entity-card-header">
                  <div>
                    <div className="entity-card-title">{r.full_name}</div>
                    <div className="entity-card-subtitle num">{r.employee_code} · {r.department_name}</div>
                  </div>
                  <Badge variant={v}>{r.status}</Badge>
                </div>
                <div className="entity-card-metrics">
                  <div>
                    <div className="entity-card-metric-label">Net Pay</div>
                    <div className="entity-card-metric-value num">{formatCurrency(r.net_salary, currency)}</div>
                  </div>
                  <div>
                    <div className="entity-card-metric-label">Bonuses</div>
                    <div className="entity-card-metric-value num">{formatCurrency(r.bonuses_total, currency)}</div>
                  </div>
                </div>
                <div className="entity-card-footer">
                  <div style={{ display: 'inline-flex', gap: '4px' }}>
                    {canManage && r.status === 'draft' && (
                      <Button variant="secondary" size="sm" onClick={() => transitionRow(r.payroll_id, 'approve')}>
                        <Check size={13} /> Approve
                      </Button>
                    )}
                    {canManage && r.status === 'approved' && (
                      <Button variant="secondary" size="sm" onClick={() => transitionRow(r.payroll_id, 'lock')}>
                        <Lock size={13} /> Lock
                      </Button>
                    )}
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setPayslip(r)}>
                    <Printer size={13} /> Payslip
                  </Button>
                </div>
              </>
            );
          }}
        />
      </div>

      {/* Bonus / Deduction SlideOver */}
      <SlideOver
        open={Boolean(openAdj)}
        title={openAdj === 'bonus' ? `Add Bonus (${month})` : `Add Deduction (${month})`}
        onClose={() => setOpenAdj(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenAdj(null)}>
              Cancel
            </Button>
            <Button loading={savingAdj} type="submit" form="adj-form">
              Save
            </Button>
          </>
        }
      >
        <form id="adj-form" onSubmit={handleSaveAdj} className="form-stack">
          <Select
            label="Employee"
            required
            value={adjForm.employee_id}
            onChange={(e) => setAdjForm({ ...adjForm, employee_id: e.target.value })}
          >
            {employees.map((e) => (
              <option key={e.employee_id} value={String(e.employee_id)}>
                {e.employee_code} · {e.full_name}
              </option>
            ))}
          </Select>
          <Input
            label="Amount"
            type="number"
            min="1"
            required
            value={adjForm.amount}
            onChange={(e) => setAdjForm({ ...adjForm, amount: e.target.value })}
          />
          <Textarea
            label="Reason"
            required
            value={adjForm.reason}
            onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
          />
        </form>
      </SlideOver>

      {/* Printable Payslip Modal */}
      <Modal
        open={Boolean(payslip)}
        size="lg"
        title={payslip ? `Payslip · ${payslip.pay_month}` : ''}
        onClose={() => setPayslip(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayslip(null)}>
              Close
            </Button>
            <Button onClick={() => window.print()}>
              <Printer size={15} /> Print Payslip
            </Button>
          </>
        }
      >
        {payslip && (
          <div className="print-sheet" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid var(--border-color)', paddingBottom: '12px' }}>
              <div>
                <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--color-primary)' }}>UnifiedBiz Enterprise</div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Employee Compensation Statement</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="num" style={{ fontWeight: 700 }}>Pay Period: {payslip.pay_month}</div>
                <Badge variant={payslip.status === 'locked' ? 'info' : 'success'}>{payslip.status.toUpperCase()}</Badge>
              </div>
            </div>

            <div className="grid-3" style={{ fontSize: '13px' }}>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Employee</div>
                <div style={{ fontWeight: 600 }}>{payslip.full_name}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Employee Code</div>
                <div className="num">{payslip.employee_code}</div>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)' }}>Department / Role</div>
                <div>{payslip.department_name} · {payslip.designation}</div>
              </div>
            </div>

            <div className="grid-2" style={{ gap: '16px' }}>
              <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px' }}>
                <div style={{ fontWeight: 600, marginBottom: '10px' }}>Earnings</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Basic Salary</span>
                    <span className="num">{formatCurrency(payslip.basic_salary, currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Allowances (House/Trans/Med)</span>
                    <span className="num">{formatCurrency(payslip.allowances, currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Bonuses</span>
                    <span className="num">{formatCurrency(payslip.bonuses_total, currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, borderTop: '1px solid var(--border-color)', paddingTop: '6px' }}>
                    <span>Gross Earnings</span>
                    <span className="num">{formatCurrency(payslip.gross_salary, currency)}</span>
                  </div>
                </div>
              </div>

              <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px' }}>
                <div style={{ fontWeight: 600, marginBottom: '10px' }}>Deductions</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Absence Deduction</span>
                    <span className="num">{formatCurrency(payslip.absence_deduction, currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Other Deductions</span>
                    <span className="num">{formatCurrency(payslip.deductions_total, currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Loan Installment</span>
                    <span className="num">{formatCurrency(payslip.loan_deduction, currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Income Tax</span>
                    <span className="num">{formatCurrency(payslip.tax_deduction, currency)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ padding: '14px 16px', background: 'var(--bg-subtle)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: '15px' }}>Net Salary Payable</span>
              <strong className="num" style={{ fontSize: '20px', color: 'var(--color-primary)' }}>
                {formatCurrency(payslip.net_salary, currency)}
              </strong>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
