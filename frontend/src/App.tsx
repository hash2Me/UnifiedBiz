import { useEffect, useState } from 'react';

export default function App() {
  const [health, setHealth] = useState<{ status: string; database?: { message: string } } | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ status: 'error' }));
  }, []);

  return (
    <div style={{ padding: '40px', maxWidth: '720px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '24px', fontWeight: 600, margin: 0 }}>UnifiedBiz</h1>
      <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
        Phase 1 workspace skeleton initialized.
      </p>
      <div
        style={{
          marginTop: '20px',
          padding: '16px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-md)',
        }}
      >
        <strong>API Health:</strong> {health ? health.status : 'checking...'}
        {health?.database?.message && (
          <div style={{ marginTop: '6px', color: 'var(--text-muted)', fontSize: '13px' }}>
            {health.database.message}
          </div>
        )}
      </div>
    </div>
  );
}
