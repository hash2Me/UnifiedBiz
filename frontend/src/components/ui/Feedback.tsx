import type { ReactNode } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';

export function Badge({
  variant = 'neutral',
  children,
}: {
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  children: ReactNode;
}) {
  return <span className={`badge badge-${variant}`}>{children}</span>;
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || action) && (
        <div className="card-header">
          <div>
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function KpiCard({
  label,
  value,
  trend,
  trendDirection,
  icon,
}: {
  label: string;
  value: string;
  trend?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  icon?: ReactNode;
}) {
  return (
    <div className="card kpi-card">
      <div className="kpi-top">
        <span>{label}</span>
        {icon}
      </div>
      <div className="kpi-value num">{value}</div>
      {trend && (
        <div className={`kpi-trend ${trendDirection || ''}`}>
          {trendDirection === 'up' && <TrendingUp size={14} aria-hidden="true" />}
          {trendDirection === 'down' && <TrendingDown size={14} aria-hidden="true" />}
          <span>{trend}</span>
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <div style={{ fontWeight: 600, fontSize: '15px' }}>{title}</div>
      <div style={{ color: 'var(--text-muted)', maxWidth: '360px', fontSize: '13.5px' }}>{description}</div>
      {action && <div style={{ marginTop: '6px' }}>{action}</div>}
    </div>
  );
}

export function Skeleton({ width = '100%', height = '16px' }: { width?: string; height?: string }) {
  return <div className="skeleton" style={{ width, height }} aria-hidden="true" />;
}

export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span title={text} style={{ display: 'inline-flex', alignItems: 'center' }}>
      {children}
    </span>
  );
}
