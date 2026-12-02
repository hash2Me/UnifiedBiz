import { Check, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ key: string; label: string }>;
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="tabs-bar" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={`tab-btn ${active === t.key ? 'active' : ''}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Breadcrumb({ items }: { items: Array<{ label: string; to?: string }> }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      {items.map((item, idx) => (
        <span key={item.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {idx > 0 && <ChevronRight size={13} aria-hidden="true" />}
          {item.to ? (
            <Link to={item.to} style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>
              {item.label}
            </Link>
          ) : (
            <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function Stepper({
  steps,
  currentIndex,
}: {
  steps: string[];
  currentIndex: number;
}) {
  return (
    <div className="stepper">
      {steps.map((label, idx) => {
        const done = idx < currentIndex;
        const active = idx === currentIndex;
        return (
          <div key={label} className={`step-item ${active ? 'active' : ''} ${done ? 'done' : ''}`}>
            <span className="step-num">{done ? <Check size={12} /> : idx + 1}</span>
            <span>{label}</span>
          </div>
        );
      })}
    </div>
  );
}
