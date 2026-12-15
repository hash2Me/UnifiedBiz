import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Input } from '../components/ui/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@unifiedbiz.local', pass: 'Admin@123' },
  { role: 'Sales & Inv', email: 'sales@unifiedbiz.local', pass: 'Sales@123' },
  { role: 'HR & Payroll', email: 'hr@unifiedbiz.local', pass: 'Hr@123' },
  { role: 'Accountant', email: 'accounts@unifiedbiz.local', pass: 'Account@123' },
  { role: 'Viewer', email: 'viewer@unifiedbiz.local', pass: 'Viewer@123' },
];

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('admin@unifiedbiz.local');
  const [password, setPassword] = useState('Admin@123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      toast.success('Signed in to UnifiedBiz');
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-split">
      {/* Left Hero Panel */}
      <div className="login-hero">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.16)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '16px',
            }}
          >
            UB
          </span>
          <span style={{ fontSize: '20px', fontWeight: 700, letterSpacing: '-0.01em' }}>UnifiedBiz</span>
        </div>

        <div style={{ position: 'relative', zIndex: 2, maxWidth: '460px' }}>
          <h1 style={{ fontSize: '34px', fontWeight: 700, lineHeight: 1.2, margin: 0 }}>
            Integrated Business Management &amp; Double-Entry Accounting
          </h1>
          <p style={{ marginTop: '14px', fontSize: '15px', lineHeight: 1.6, color: 'rgba(255,255,255,0.84)' }}>
            Inventory control, sales invoicing, procurement, attendance, payroll, and general ledger
            enforced at the relational database layer with stored procedures, triggers, and full audit trails.
          </p>

          {/* Subtle geometric ledger SVG illustration */}
          <svg
            viewBox="0 0 380 130"
            style={{ marginTop: '28px', width: '100%', maxWidth: '380px', opacity: 0.9 }}
            aria-hidden="true"
          >
            <rect x="0" y="10" width="380" height="110" rx="12" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" />
            <rect x="20" y="28" width="90" height="10" rx="4" fill="rgba(255,255,255,0.55)" />
            <rect x="20" y="50" width="160" height="8" rx="4" fill="rgba(255,255,255,0.28)" />
            <rect x="20" y="68" width="130" height="8" rx="4" fill="rgba(255,255,255,0.28)" />
            <rect x="20" y="86" width="145" height="8" rx="4" fill="rgba(255,255,255,0.28)" />
            <path d="M235 92 L265 62 L292 74 L330 34 L356 44" fill="none" stroke="#5EEAD4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="330" cy="34" r="4" fill="#FFFFFF" />
          </svg>
        </div>

        <div style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.7)' }}>
          MySQL 8.0 InnoDB · ACID Transactions · Role-Based Access Control
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="login-form-pane">
        <div className="card login-card">
          <div style={{ marginBottom: '24px' }}>
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 600 }}>Sign in to your workspace</h2>
            <p style={{ margin: '6px 0 0', fontSize: '13.5px', color: 'var(--text-muted)' }}>
              Enter your credentials to access your role-permitted modules.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="form-stack">
            <Input
              label="Email or Username"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@unifiedbiz.local"
            />

            <div className="field-group">
              <label htmlFor="login-password" className="field-label">
                Password<span className="field-required">*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field-control"
                  style={{ paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                style={{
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

            <Button type="submit" loading={loading} style={{ width: '100%', marginTop: '4px' }}>
              <Lock size={15} /> Sign In
            </Button>
          </form>

          <div style={{ marginTop: '14px', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary)' }}>
            New firm?{' '}
            <Link to="/register" style={{ color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'none' }}>
              Register your workspace &rarr;
            </Link>
          </div>

          <div style={{ marginTop: '22px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '8px' }}>
              Quick Fill Seeded Role Accounts (change passwords in production):
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    setError('');
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  {acc.role}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
