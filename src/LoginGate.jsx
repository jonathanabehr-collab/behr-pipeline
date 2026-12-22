import { useEffect, useState } from 'react';

// Shows the team password screen until the server confirms a valid session.
export default function LoginGate({ title, children }) {
  const [status, setStatus] = useState('checking');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/login', { cache: 'no-store' })
      .then((r) => setStatus(r.ok ? 'in' : 'out'))
      .catch(() => setStatus('out'));
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (r.ok) return setStatus('in');
      setError(r.status === 401 ? 'Incorrect password. Try again.' : 'Sign-in is not working right now.');
    } catch {
      setError('Could not reach the server.');
    }
    setBusy(false);
  }

  if (status === 'in') return children;

  const box = { width: '100%', boxSizing: 'border-box', padding: 12, borderRadius: 8, fontSize: 15, fontFamily: 'inherit' };
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', color: '#0f172a', fontFamily: 'system-ui, sans-serif', padding: 20 }}>
      {status === 'checking' ? 'Loading...' : (
        <form onSubmit={submit} style={{ background: 'white', borderRadius: 12, padding: 36, width: '100%', maxWidth: 360, boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
          <h1 style={{ fontSize: 21, margin: 0 }}>{title}</h1>
          <p style={{ fontSize: 14, color: '#64748b', margin: '4px 0 20px' }}>Contractor Insurance Pros</p>
          <input type="password" aria-label="Team password" placeholder="Enter team password" autoFocus value={password}
            onChange={(e) => setPassword(e.target.value)} style={{ ...box, border: '1px solid #cbd5e1' }} />
          {error && <p role="alert" style={{ color: '#dc2626', fontSize: 13, margin: '8px 0 0' }}>{error}</p>}
          <button type="submit" disabled={busy || !password}
            style={{ ...box, marginTop: 12, border: 'none', background: '#1e40af', color: 'white', fontWeight: 600, opacity: busy || !password ? 0.6 : 1 }}>
            {busy ? 'Checking...' : 'Sign In'}
          </button>
        </form>
      )}
    </div>
  );
}
