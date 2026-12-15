import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Settings2, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client.ts';
import { Button, Card, Input, Select } from '../components/ui/index.ts';
import { useAuth, type SessionUser } from '../context/AuthContext.tsx';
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

export function RegisterFirmPage() {
  const { setSession } = useAuth();
  const { applyEnvironment } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [firmName, setFirmName] = useState('');
  const [industry, setIndustry] = useState('Retail & Distribution');
  const [contactEmail, setContactEmail] = useState('');
  const [taxId, setTaxId] = useState('');
  const [address, setAddress] = useState('');

  const [currency, setCurrency] = useState('PKR');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [fiscalYearStart, setFiscalYearStart] = useState('07');
  const [enabledModules, setEnabledModules] = useState({
    sales: true,
    inventory: true,
    purchasing: true,
    people: true,
    accounting: true,
  });

  const [adminFullName, setAdminFullName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const toggleModule = (key: keyof typeof enabledModules) => {
    setEnabledModules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleNext = () => {
    setError('');
    if (step === 1) {
      if (!firmName.trim()) {
        setError('Please enter your firm name.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!adminFullName.trim() || !adminUsername.trim() || !adminEmail.trim() || adminPassword.length < 6) {
      setError('Admin name, username, email, and a password of at least 6 characters are required.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiFetch<{ token: string; user: SessionUser; environment: FirmEnvironment }>(
        '/auth/register-firm',
        {
          method: 'POST',
          body: JSON.stringify({
            firmName: firmName.trim(),
            industry,
            contactEmail: contactEmail.trim() || adminEmail.trim(),
            taxId: taxId.trim(),
            address: address.trim(),
            currency,
            theme,
            fiscalYearStart,
            enabledModules,
            adminFullName: adminFullName.trim(),
            adminUsername: adminUsername.trim(),
            adminEmail: adminEmail.trim(),
            adminPassword,
          }),
        },
      );

      setSession(data.token, data.user);
      applyEnvironment(data.environment);
      toast.success(`Welcome to UnifiedBiz, ${data.environment.firmName}!`);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register firm.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg-page)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
      }}
    >
      <div style={{ width: '100%', maxWidth: '640px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              color: 'var(--text-secondary)',
              textDecoration: 'none',
              fontSize: '13.5px',
              fontWeight: 500,
            }}
          >
            <ArrowLeft size={15} /> Back to Home
          </Link>
          <Link
            to="/login"
            style={{
              color: 'var(--color-primary)',
              textDecoration: 'none',
              fontSize: '13.5px',
              fontWeight: 600,
            }}
          >
            Already registered? Sign In
          </Link>
        </div>

        <Card>
          <div style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-primary)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Building2 size={18} />
              </div>
              <div>
                <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Register Your Firm
                </h1>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                  Set up your organization profile, customize your app environment, and create your admin account.
                </p>
              </div>
            </div>

            {/* Step Indicator */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '8px',
                margin: '20px 0',
                padding: '10px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-subtle)',
              }}
            >
              {[
                { num: 1, label: 'Firm Profile', icon: Building2 },
                { num: 2, label: 'Environment', icon: Settings2 },
                { num: 3, label: 'Admin Account', icon: ShieldCheck },
              ].map((s) => {
                const Icon = s.icon;
                const active = step === s.num;
                const done = step > s.num;
                return (
                  <div
                    key={s.num}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: active ? 'var(--bg-surface)' : 'transparent',
                      color: active || done ? 'var(--color-primary)' : 'var(--text-muted)',
                      fontSize: '12.5px',
                      fontWeight: active ? 600 : 500,
                      boxShadow: active ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    {done ? <CheckCircle2 size={14} /> : <Icon size={14} />}
                    <span>
                      {s.num}. {s.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {error && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-danger-bg)',
                  color: 'var(--color-danger)',
                  fontSize: '13px',
                }}
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="form-stack">
              {step === 1 && (
                <>
                  <Input
                    label="Firm / Organization Name"
                    placeholder="e.g. Acme Traders Ltd."
                    value={firmName}
                    onChange={(e) => setFirmName(e.target.value)}
                    required
                  />
                  <div className="grid-2">
                    <Select label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)}>
                      {INDUSTRIES.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </Select>
                    <Input
                      label="Firm Contact Email"
                      type="email"
                      placeholder="contact@firm.com"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                    />
                  </div>
                  <div className="grid-2">
                    <Input
                      label="Tax / Registration ID"
                      placeholder="Optional"
                      value={taxId}
                      onChange={(e) => setTaxId(e.target.value)}
                    />
                    <Input
                      label="Business Address"
                      placeholder="City, Country"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="grid-3">
                    <Select label="Default Currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                    <Select
                      label="Default Theme"
                      value={theme}
                      onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
                    >
                      <option value="light">Light Mode</option>
                      <option value="dark">Dark Mode</option>
                    </Select>
                    <Select
                      label="Fiscal Year Starts"
                      value={fiscalYearStart}
                      onChange={(e) => setFiscalYearStart(e.target.value)}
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
                      Enabled Modules for Your Workspace
                    </div>
                    <div className="grid-2">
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
                            checked={enabledModules[mod.key]}
                            onChange={() => toggleModule(mod.key)}
                          />
                          <span>{mod.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="grid-2">
                    <Input
                      label="Admin Full Name"
                      placeholder="e.g. Ayesha Khan"
                      value={adminFullName}
                      onChange={(e) => setAdminFullName(e.target.value)}
                      required
                    />
                    <Input
                      label="Username"
                      placeholder="e.g. ayesha.admin"
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid-2">
                    <Input
                      label="Admin Email"
                      type="email"
                      placeholder="ayesha@firm.com"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      required
                    />
                    <Input
                      label="Password (min 6 chars)"
                      type="password"
                      placeholder="••••••••"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--border-color)',
                }}
              >
                {step > 1 ? (
                  <Button type="button" variant="secondary" onClick={() => setStep((s) => (s - 1) as 1 | 2)}>
                    <ArrowLeft size={15} /> Previous
                  </Button>
                ) : (
                  <div />
                )}

                {step < 3 ? (
                  <Button key="next-btn" type="button" onClick={handleNext}>
                    Continue <ArrowRight size={15} />
                  </Button>
                ) : (
                  <Button key="submit-btn" type="submit" loading={submitting}>
                    Complete Registration <CheckCircle2 size={15} />
                  </Button>
                )}
              </div>
            </form>
          </div>
        </Card>
      </div>
    </div>
  );
}
