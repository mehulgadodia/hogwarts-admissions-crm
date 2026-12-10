import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../lib/auth';
import { ShieldIcon } from '../components/Icons';
import { Banner, Button, Field, TextInput } from '../components/ui';

const DEMO_ACCOUNTS = [
  { role: 'Dean / Management', email: 'dean@hogwarts.edu', password: 'Dean@2026', note: 'Full access, unmasked PII, audit trail' },
  { role: 'Verification Officer', email: 'verifier@hogwarts.edu', password: 'Verify@2026', note: 'Documents only, masked contact' },
  { role: 'Admissions Counselor', email: 'priya@hogwarts.edu', password: 'Counsel@2026', note: 'Own students only' },
];

export default function Login() {
  const { login, error } = useAuth();
  const [email, setEmail] = useState('dean@hogwarts.edu');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch {
      /* surfaced through auth error */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-ink-border bg-ink-card/40 p-12 lg:flex grid-backdrop">
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-900/40 text-primary-300">
              <ShieldIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="font-mono text-sm font-semibold text-ink-text">hogwarts.crm</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">admissions console</p>
            </div>
          </div>

          <h1 className="mt-16 max-w-xl text-4xl font-semibold leading-tight text-white">
            An admissions CRM where the
            <span className="text-primary-400"> server </span>
            holds the rules, not the browser.
          </h1>
          <p className="mt-4 max-w-lg text-sm leading-relaxed text-ink-muted">
            Roles are enforced on every endpoint, phone numbers and emails are masked unless your role allows
            them, and each read, write and denial lands in an append-only audit trail.
          </p>

          <ul className="mt-10 grid max-w-lg gap-3 text-sm">
            {[
              'Deny by default: no capability, no access',
              'READ is not WRITE: verification cannot touch fees',
              'HttpOnly session cookie, CSRF token on every write',
              'PII masked per role, scrubbed from audit detail',
            ].map((line) => (
              <li key={line} className="flex items-start gap-3 text-ink-muted">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-400" />
                {line}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">
          synthetic data · demo build · no real student records
        </p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-900/40 text-primary-300">
              <ShieldIcon className="h-5 w-5" />
            </span>
            <h1 className="mt-4 text-2xl font-semibold text-white">Hogwarts Admissions CRM</h1>
          </div>

          <div className="card p-6">
            <h2 className="text-lg font-semibold text-ink-text">Sign in</h2>
            <p className="mt-1 text-xs text-ink-muted">Use one of the demo accounts below.</p>

            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <Field label="Work email">
                <TextInput
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="username"
                  required
                />
              </Field>
              <Field label="Password">
                <TextInput
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  required
                  minLength={8}
                />
              </Field>

              {error && <Banner tone="error">{error}</Banner>}

              <Button type="submit" variant="primary" className="w-full py-2.5" disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </Button>
            </form>
          </div>

          <div className="mt-6 space-y-2">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => {
                  setEmail(account.email);
                  setPassword(account.password);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-ink-border bg-ink-card/60 px-3.5 py-2.5 text-left transition-colors hover:border-primary-800"
              >
                <div>
                  <p className="text-xs font-medium text-ink-text">{account.role}</p>
                  <p className="font-mono text-[11px] text-ink-muted">{account.email}</p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">use</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
