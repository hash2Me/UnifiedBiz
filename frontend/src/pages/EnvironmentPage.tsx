import { useState, type FormEvent } from 'react';
import { Building2, Save, Settings2 } from 'lucide-react';
import { apiFetch } from '../api/client.ts';
import { Button, Card, Input, Select } from '../components/ui/index.ts';
import { useTheme, type FirmEnvironment } from '../context/ThemeContext.tsx';
import { useToast } from '../context/ToastContext.tsx';

const INDUSTRIES = [
  'Retail & Distribution',
  'Manufacturing',
  'Professional Services',
  'Technology & Software',
  'Healthcare',
  'General',
];

const CURRENCIES = ['PKR', 'USD', 'EUR', 'GBP', 'AED'];

const MONTHS = [
  { value: '01', label: 'January' },
  { value: '04', label: 'April' },
  { value: '07', label: 'July' },
  { value: '10', label: 'October' },
];

export function EnvironmentPage() {
  const { environment, applyEnvironment } = useTheme();
  const toast = useToast();

  const [form, setForm] = useState<FirmEnvironment>(environment);
  const [saving, setSaving] = useState(false);

  const toggleModule = (key: keyof FirmEnvironment['enabledModules']) => {
    setForm((prev) => ({
      ...prev,
      enabledModules: {
        ...prev.enabledModules,
        [key]: !prev.enabledModules[key],
      },
    }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.firmName.trim()) {
      toast.error('Firm name is required.');
      return;
    }
    setSaving(true);
    try {
      const updated = await apiFetch<FirmEnvironment>('/environment', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      applyEnvironment(updated);
      toast.success('App environment updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save environment settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">App Environment</h1>
          <p className="page-subtitle">
            Customize your firm&apos;s workspace identity, regional defaults, theme, and active modules
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <Card>
          <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
              <Building2 size={17} /> Firm Identity
            </div>
            <div className="grid-2">
              <Input
                label="Firm Name *"
                value={form.firmName}
                onChange={(e) => setForm({ ...form, firmName: e.target.value })}
                required
              />
              <Input
                label="Workspace Tagline"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              />
            </div>
            <div className="grid-3">
              <Select
                label="Industry"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
              >
                {INDUSTRIES.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </Select>
              <Input
                label="Contact Email"
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              />
              <Input
                label="Tax / Registration ID"
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
              />
            </div>
            <Input
              label="Business Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
        </Card>

        <Card>
          <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
              <Settings2 size={17} /> Regional, Theme &amp; Active Modules
            </div>
            <div className="grid-3">
              <Select
                label="Default Currency"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
              <Select
                label="Default Theme"
                value={form.theme}
                onChange={(e) => setForm({ ...form, theme: e.target.value as 'light' | 'dark' })}
              >
                <option value="light">Light Mode</option>
                <option value="dark">Dark Mode</option>
              </Select>
              <Select
                label="Fiscal Year Starts"
                value={form.fiscalYearStart}
                onChange={(e) => setForm({ ...form, fiscalYearStart: e.target.value })}
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <div
                style={{
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  marginBottom: '8px',
                }}
              >
                Enabled Modules (controls sidebar &amp; workspace navigation)
              </div>
              <div className="grid-3">
                {(
                  [
                    { key: 'sales', label: 'Sales & Commerce' },
                    { key: 'inventory', label: 'Inventory & Stock' },
                    { key: 'purchasing', label: 'Purchasing & Suppliers' },
                    { key: 'people', label: 'HR & Payroll' },
                    { key: 'accounting', label: 'Accounting & Finance' },
                  ] as const
                ).map((mod) => (
                  <label
                    key={mod.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-page)',
                      fontSize: '13.5px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={form.enabledModules[mod.key]}
                      onChange={() => toggleModule(mod.key)}
                    />
                    <span>{mod.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '8px' }}>
              <Button type="submit" loading={saving}>
                <Save size={15} /> Save Environment Settings
              </Button>
            </div>
          </div>
        </Card>
      </form>
    </div>
  );
}
