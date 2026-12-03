import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { AlertCircle } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { email: 'alice@ajaia.dev', name: 'Alice Johnson', role: 'Owner of sample docs' },
  { email: 'bob@ajaia.dev', name: 'Bob Smith', role: 'Editor & viewer shares' },
  { email: 'carol@ajaia.dev', name: 'Carol Williams', role: 'Clean slate account' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string) => {
    setError('');
    setLoading(true);
    try {
      await login(demoEmail, 'password123');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dot-grid flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-[420px]">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-11 w-11 items-center justify-center rounded-[10px] bg-obsidian text-white">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M7 4h7l4 4v12H7V4Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path d="M14 4v4h4" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M10 12h6M10 15.5h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>
          <h1 className="font-display text-[2rem] font-medium tracking-display text-ink">CollabDocs</h1>
          <p className="mt-2 text-sm text-ink-secondary">A quiet place to write and share.</p>
        </div>

        <div className="paper-sheet rounded-2xl p-7">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-[10px] border border-[rgba(185,28,28,0.15)] bg-[#FDF2F2] px-3 py-2.5 text-sm text-[#9B1C1C]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field"
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-[12px] font-medium text-ink-secondary">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field"
                placeholder="••••••••"
                required
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="mt-7 border-t border-hairline pt-6">
            <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted">
              Demo accounts
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(account.email)}
                  className="flex w-full items-center gap-3 rounded-[10px] border border-hairline bg-paper px-3 py-2.5 text-left transition hover:bg-paper-stone disabled:opacity-50"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-obsidian text-[12px] font-medium text-white">
                    {account.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{account.name.split(' ')[0]}</p>
                    <p className="truncate font-mono text-[11px] text-ink-muted">{account.email}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-[12px] text-ink-muted">
          Password for all demos:{' '}
          <code className="rounded bg-paper-stone px-1.5 py-0.5 font-mono text-[11px] text-ink-secondary">
            password123
          </code>
        </p>
      </div>
    </div>
  );
}
