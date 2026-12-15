import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, Plus } from 'lucide-react';
import { apiFetch } from '../api/client.ts';
import {
  Badge,
  Button,
  Card,
  DataTable,
  DatePicker,
  Input,
  Modal,
  Select,
  SlideOver,
  Tabs,
  type Column,
} from '../components/ui/index.ts';
import { useToast } from '../context/ToastContext.tsx';
import { formatDate } from '../utils/format.ts';

interface UserRow {
  user_id: number;
  role_id: number;
  role_name: string;
  username: string;
  email: string;
  full_name: string;
  is_active: number;
}

interface Role {
  role_id: number;
  role_name: string;
  description: string;
}

interface Permission {
  permission_id: number;
  permission_code: string;
  description: string;
}

interface RoleMapping {
  role_id: number;
  permission_id: number;
}

interface AuditLog {
  audit_id: number;
  user_id: number | null;
  username: string;
  full_name: string;
  table_name: string;
  record_id: number;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  old_value: unknown;
  new_value: unknown;
  changed_at: string;
}

export function UsersRolesPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [mappings, setMappings] = useState<RoleMapping[]>([]);
  const [loading, setLoading] = useState(true);

  const [openUser, setOpenUser] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [userForm, setUserForm] = useState({
    role_id: '',
    username: '',
    email: '',
    full_name: '',
    password: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [uList, rData] = await Promise.all([
        apiFetch<UserRow[]>('/users'),
        apiFetch<{ roles: Role[]; permissions: Permission[]; mappings: RoleMapping[] }>('/roles'),
      ]);
      setUsers(uList);
      setRoles(rData.roles);
      setPermissions(rData.permissions);
      setMappings(rData.mappings);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify({ ...userForm, role_id: Number(userForm.role_id) }),
      });
      showToast('success', 'User account created.');
      setOpenUser(false);
      setUserForm({ role_id: '', username: '', email: '', full_name: '', password: '' });
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to create user.');
    } finally {
      setSavingUser(false);
    }
  };

  const toggleUserStatus = async (u: UserRow) => {
    try {
      await apiFetch(`/users/${u.user_id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: u.is_active === 1 ? 0 : 1 }),
      });
      showToast('success', 'User status updated.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const togglePermission = async (roleId: number, permId: number) => {
    const current = mappings.filter((m) => m.role_id === roleId).map((m) => m.permission_id);
    const next = current.includes(permId) ? current.filter((id) => id !== permId) : [...current, permId];
    try {
      await apiFetch(`/roles/${roleId}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissionIds: next }),
      });
      setMappings((prev) => [
        ...prev.filter((m) => m.role_id !== roleId),
        ...next.map((permission_id) => ({ role_id: roleId, permission_id })),
      ]);
      showToast('success', 'Role permissions updated.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update role permissions.');
    }
  };

  const userColumns: Array<Column<UserRow>> = [
    {
      key: 'full_name',
      header: 'User',
      sortable: true,
      sortValue: (r) => r.full_name,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.full_name}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>@{r.username} · {r.email}</div>
        </div>
      ),
    },
    { key: 'role', header: 'Role', render: (r) => <Badge variant="info">{r.role_name}</Badge> },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <Badge variant={r.is_active === 1 ? 'success' : 'neutral'}>{r.is_active === 1 ? 'Active' : 'Disabled'}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) => (
        <Button variant="ghost" size="sm" onClick={() => toggleUserStatus(r)}>
          {r.is_active === 1 ? 'Disable' : 'Enable'}
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Users & Role-Based Access Control</h1>
          <p className="page-subtitle">Manage system accounts and granular RBAC permission assignments</p>
        </div>
        <Button
          onClick={() => {
            setUserForm({
              role_id: roles[0] ? String(roles[0].role_id) : '',
              username: '',
              email: '',
              full_name: '',
              password: '',
            });
            setOpenUser(true);
          }}
        >
          <Plus size={16} /> Add User
        </Button>
      </div>

      <Tabs
        tabs={[
          { key: 'users', label: `Users (${users.length})` },
          { key: 'roles', label: 'Role Permissions Matrix' },
        ]}
        active={tab}
        onChange={(k) => setTab(k as 'users' | 'roles')}
      />

      {tab === 'users' ? (
        <DataTable
          rows={users}
          columns={userColumns}
          loading={loading}
          searchPlaceholder="Search users..."
          searchKeys={[(r) => r.full_name, (r) => r.email, (r) => r.role_name]}
          renderCard={(r) => (
            <>
              <div className="entity-card-header">
                <div>
                  <div className="entity-card-title">{r.full_name}</div>
                  <div className="entity-card-subtitle">{r.email}</div>
                </div>
                <Badge variant={r.is_active === 1 ? 'success' : 'neutral'}>
                  {r.is_active === 1 ? 'Active' : 'Disabled'}
                </Badge>
              </div>
              <div className="entity-card-footer">
                <Badge variant="info">{r.role_name}</Badge>
                <Button variant="ghost" size="sm" onClick={() => toggleUserStatus(r)}>
                  {r.is_active === 1 ? 'Disable' : 'Enable'}
                </Button>
              </div>
            </>
          )}
        />
      ) : (
        <Card>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Permission</th>
                  {roles.map((r) => (
                    <th key={r.role_id} style={{ textAlign: 'center' }}>{r.role_name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {permissions.map((p) => (
                  <tr key={p.permission_id}>
                    <td>
                      <div className="num" style={{ fontWeight: 600, fontSize: '12.5px' }}>{p.permission_code}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{p.description}</div>
                    </td>
                    {roles.map((r) => {
                      const checked = mappings.some((m) => m.role_id === r.role_id && m.permission_id === p.permission_id);
                      return (
                        <td key={r.role_id} style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePermission(r.role_id, p.permission_id)}
                            aria-label={`${r.role_name} ${p.permission_code}`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <SlideOver
        open={openUser}
        title="Create System User"
        onClose={() => setOpenUser(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpenUser(false)}>
              Cancel
            </Button>
            <Button loading={savingUser} type="submit" form="user-form">
              Create User
            </Button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleCreateUser} className="form-stack">
          <Input
            label="Full Name"
            required
            value={userForm.full_name}
            onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
          />
          <div className="grid-2">
            <Input
              label="Username"
              required
              value={userForm.username}
              onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
            />
            <Select
              label="Role"
              required
              value={userForm.role_id}
              onChange={(e) => setUserForm({ ...userForm, role_id: e.target.value })}
            >
              {roles.map((r) => (
                <option key={r.role_id} value={String(r.role_id)}>
                  {r.role_name}
                </option>
              ))}
            </Select>
          </div>
          <Input
            label="Email"
            type="email"
            required
            value={userForm.email}
            onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
          />
          <Input
            label="Password"
            type="password"
            required
            minLength={6}
            value={userForm.password}
            onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
            helperText="Stored using bcrypt password hashing (cost 10)"
          />
        </form>
      </SlideOver>
    </div>
  );
}

export function AuditLogPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [tableFilter, setTableFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (tableFilter) qs.set('table', tableFilter);
      if (actionFilter) qs.set('action', actionFilter);
      if (fromDate) qs.set('from', fromDate);
      setLogs(await apiFetch<AuditLog[]>(`/audit-logs?${qs.toString()}`));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [tableFilter, actionFilter, fromDate, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const columns: Array<Column<AuditLog>> = [
    {
      key: 'changed_at',
      header: 'Timestamp',
      sortable: true,
      sortValue: (r) => r.changed_at,
      render: (r) => <span style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>{formatDate(r.changed_at)}</span>,
    },
    { key: 'user', header: 'Actor', render: (r) => r.full_name || r.username || 'System' },
    { key: 'table', header: 'Table', render: (r) => <span className="num" style={{ fontWeight: 600 }}>{r.table_name}</span> },
    { key: 'rec', header: 'Record ID', align: 'right', render: (r) => <span className="num">#{r.record_id}</span> },
    {
      key: 'action',
      header: 'Action',
      render: (r) => {
        const v = r.action === 'DELETE' ? 'danger' : r.action === 'UPDATE' ? 'warning' : 'success';
        return <Badge variant={v}>{r.action}</Badge>;
      },
    },
    {
      key: 'diff',
      header: 'Before / After',
      align: 'right',
      render: (r) => (
        <Button variant="ghost" size="sm" onClick={() => setSelected(r)}>
          <Eye size={14} /> Inspect Diff
        </Button>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Database Audit Log</h1>
          <p className="page-subtitle">Automatic AFTER UPDATE/DELETE trigger trail capturing before & after JSON snapshots</p>
        </div>
      </div>

      <DataTable
        rows={logs}
        columns={columns}
        loading={loading}
        searchPlaceholder="Search actor or table..."
        searchKeys={[(r) => r.full_name, (r) => r.table_name, (r) => String(r.record_id)]}
        renderCard={(r) => {
          const v = r.action === 'DELETE' ? 'danger' : r.action === 'UPDATE' ? 'warning' : 'success';
          return (
            <>
              <div className="entity-card-header">
                <div>
                  <div className="entity-card-title num">
                    {r.table_name} #{r.record_id}
                  </div>
                  <div className="entity-card-subtitle">
                    {r.full_name || r.username || 'System'}
                  </div>
                </div>
                <Badge variant={v}>{r.action}</Badge>
              </div>
              <div className="entity-card-footer">
                <span>{formatDate(r.changed_at)}</span>
                <Button variant="ghost" size="sm" onClick={() => setSelected(r)}>
                  <Eye size={14} /> Inspect Diff
                </Button>
              </div>
            </>
          );
        }}
        filterSlot={
          <>
            <select
              value={tableFilter}
              onChange={(e) => setTableFilter(e.target.value)}
              className="field-control"
              style={{ width: 'auto', minHeight: '34px', fontSize: '13px' }}
            >
              <option value="">All Tables</option>
              <option value="products">products</option>
              <option value="employees">employees</option>
              <option value="salary_structures">salary_structures</option>
              <option value="accounts">accounts</option>
              <option value="payroll">payroll</option>
            </select>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="field-control"
              style={{ width: 'auto', minHeight: '34px', fontSize: '13px' }}
            >
              <option value="">All Actions</option>
              <option value="UPDATE">UPDATE</option>
              <option value="DELETE">DELETE</option>
              <option value="INSERT">INSERT</option>
            </select>
            <DatePicker
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="Filter from date"
            />
          </>
        }
      />

      <Modal
        open={Boolean(selected)}
        size="lg"
        title={selected ? `Audit Diff · ${selected.table_name} #${selected.record_id}` : ''}
        onClose={() => setSelected(null)}
        footer={<Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>}
      >
        {selected && (
          <div className="grid-2">
            <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
              <div style={{ padding: '8px 12px', background: 'var(--color-danger-bg)', color: 'var(--color-danger)', fontWeight: 600, fontSize: '12.5px' }}>
                Before (old_value)
              </div>
              <pre style={{ margin: 0, padding: '12px', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                {JSON.stringify(selected.old_value, null, 2) || 'null'}
              </pre>
            </div>
            <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
              <div style={{ padding: '8px 12px', background: 'var(--color-success-bg)', color: 'var(--color-success)', fontWeight: 600, fontSize: '12.5px' }}>
                After (new_value)
              </div>
              <pre style={{ margin: 0, padding: '12px', fontSize: '12px', overflowX: 'auto', fontFamily: 'var(--font-mono)' }}>
                {JSON.stringify(selected.new_value, null, 2) || 'null'}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
