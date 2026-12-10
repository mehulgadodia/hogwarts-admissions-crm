import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { SecurityStatus } from '../lib/types';
import { useAuth } from '../lib/auth';
import { Badge, Banner, Loading, SectionCard, cx } from '../components/ui';
import { CheckIcon, LockIcon, ShieldIcon } from '../components/Icons';

export default function Security() {
  const { user } = useAuth();
  const [data, setData] = useState<SecurityStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .security()
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <Banner tone="error">{error}</Banner>;
  if (!data) return <Loading label="Loading security posture" />;

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="card relative overflow-hidden p-6 grid-backdrop">
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="label-mono">enforced server-side</p>
            <h2 className="mt-1 text-xl font-semibold text-ink-text">
              {data.checks.length} controls, checked on every request
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-ink-muted">
              The browser never decides access. Each request carries a session cookie; the server resolves the
              role, checks the capability, masks what the role may not see and appends the decision to the audit
              trail.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-ink-border bg-ink-card/80 px-3 py-2">
            <ShieldIcon className="h-4 w-4 text-primary-300" />
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">your role</p>
              <p className="text-xs text-ink-text">{user?.roleLabel}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.checks.map((check) => (
          <article key={check.id} className="card p-5 transition-colors hover:border-primary-800">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-900/30">
                <span className="font-mono text-sm font-semibold text-primary-300">{check.id}</span>
              </span>
              <h3 className="text-sm font-semibold text-ink-text">{check.title}</h3>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">{check.detail}</p>
            <div className="mt-3 flex items-center gap-1.5">
              <CheckIcon className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">{check.status}</span>
            </div>
          </article>
        ))}
      </div>

      <SectionCard title="Role capability matrix" subtitle="Deny by default: anything not listed is refused">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="border-b border-ink-border px-4 py-2.5 text-left font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                  Capability
                </th>
                {data.roles.map((role) => (
                  <th
                    key={role.role}
                    className="border-b border-ink-border px-4 py-2.5 text-left font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted"
                  >
                    {role.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from(new Set(data.roles.flatMap((role) => role.capabilities)))
                .sort()
                .map((capability) => (
                  <tr key={capability} className="row-hover">
                    <td className="border-b border-ink-border/60 px-4 py-2 font-mono text-[11px] text-ink-text">
                      {capability}
                    </td>
                    {data.roles.map((role) => {
                      const allowed = role.capabilities.includes(capability);
                      return (
                        <td key={role.role} className="border-b border-ink-border/60 px-4 py-2">
                          <span
                            className={cx(
                              'inline-flex h-5 w-5 items-center justify-center rounded-md',
                              allowed ? 'bg-emerald-900/30 text-emerald-300' : 'bg-white/[0.03] text-ink-muted/50',
                            )}
                          >
                            {allowed ? <CheckIcon className="h-3 w-3" /> : '·'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Content-Security-Policy"
        subtitle="Served on every response; scripts may only load from this origin"
        action={<Badge tone="primary">live header</Badge>}
      >
        <pre className="overflow-x-auto rounded-xl border border-ink-border bg-ink-bg p-4 font-mono text-[11px] leading-relaxed text-ink-muted">
          {data.csp}
        </pre>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
          <LockIcon className="h-3 w-3" /> Plus nosniff, frame-ancestors none, no-referrer and no-store on every
          response.
        </p>
      </SectionCard>
    </div>
  );
}
