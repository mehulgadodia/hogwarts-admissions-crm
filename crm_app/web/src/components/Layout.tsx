import { useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth';
import { initials } from '../lib/format';
import {
  ActivityIcon,
  CardIcon,
  FileIcon,
  GridIcon,
  LockIcon,
  LogoutIcon,
  MenuIcon,
  ShieldIcon,
  TicketIcon,
  UsersIcon,
  XIcon,
} from './Icons';
import { Badge, Button, cx } from './ui';

export type RouteId =
  | 'overview'
  | 'students'
  | 'documents'
  | 'fees'
  | 'support'
  | 'audit'
  | 'security';

export const NAV: {
  id: RouteId;
  label: string;
  title: string;
  subtitle: string;
  capability: string;
  icon: (props: { className?: string }) => JSX.Element;
}[] = [
  {
    id: 'overview',
    label: 'Overview',
    title: 'Admissions overview',
    subtitle: 'Pipeline health, seat matrix and counselor performance',
    capability: 'metrics.read',
    icon: GridIcon,
  },
  {
    id: 'students',
    label: 'Students',
    title: 'Student records',
    subtitle: 'Every applicant in the 2026-27 cycle',
    capability: 'students.read',
    icon: UsersIcon,
  },
  {
    id: 'documents',
    label: 'Documents',
    title: 'Document verification',
    subtitle: 'Verification queue with rejection reasons',
    capability: 'students.read',
    icon: FileIcon,
  },
  {
    id: 'fees',
    label: 'Fees',
    title: 'Fee collection',
    subtitle: 'Billed, collected and overdue by applicant',
    capability: 'fees.read',
    icon: CardIcon,
  },
  {
    id: 'support',
    label: 'Support',
    title: 'Support tickets',
    subtitle: 'Hostel, ID card, receipts and certificates',
    capability: 'tickets.read',
    icon: TicketIcon,
  },
  {
    id: 'audit',
    label: 'Audit trail',
    title: 'Audit trail',
    subtitle: 'Every allow and deny decision, newest first',
    capability: 'audit.read',
    icon: ActivityIcon,
  },
  {
    id: 'security',
    label: 'Security',
    title: 'Security posture',
    subtitle: 'What is enforced server-side, and live evidence for it',
    capability: 'students.read',
    icon: LockIcon,
  },
];

const ROLE_TONE: Record<string, 'primary' | 'violet' | 'green'> = {
  dean: 'primary',
  verifier: 'violet',
  counselor: 'green',
};

export function Layout({
  route,
  onNavigate,
  children,
}: {
  route: RouteId;
  onNavigate: (route: RouteId) => void;
  children: ReactNode;
}) {
  const { user, logout, can } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const active = NAV.find((item) => item.id === route) ?? NAV[0];

  const navItems = NAV.filter((item) => can(item.capability));

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center gap-2.5 px-2 pt-1">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-900/40 text-primary-300">
          <ShieldIcon className="h-5 w-5" />
        </span>
        <div>
          <p className="font-mono text-sm font-semibold tracking-tight text-ink-text">hogwarts.crm</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">admissions console</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === route;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={cx(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                isActive
                  ? 'bg-primary-900/30 text-primary-100 ring-1 ring-inset ring-primary-800'
                  : 'text-ink-muted hover:bg-white/[0.04] hover:text-ink-text',
              )}
            >
              <Icon className={cx('h-4 w-4', isActive ? 'text-primary-300' : 'text-ink-muted')} />
              <span className="flex-1 text-left">{item.label}</span>
              {isActive && <span className="h-1.5 w-1.5 rounded-full bg-primary-400" />}
            </button>
          );
        })}
      </nav>

      <div className="rounded-xl border border-ink-border bg-ink-raised/60 p-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] font-mono text-xs text-ink-text">
            {user ? initials(user.name) : '—'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-ink-text">{user?.name}</p>
            <p className="truncate font-mono text-[10px] text-ink-muted">{user?.roleLabel}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-ink-muted transition-colors hover:bg-white/[0.04] hover:text-ink-text"
        >
          <LogoutIcon className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ink-bg">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-ink-border bg-ink-card/60 lg:block">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/70" onClick={() => setMobileOpen(false)} aria-hidden />
          <aside className="relative h-full w-72 border-r border-ink-border bg-ink-card animate-slide-in">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-ink-muted hover:text-ink-text"
              aria-label="Close navigation"
            >
              <XIcon className="h-4 w-4" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-ink-border bg-ink-bg/85 backdrop-blur">
          <div className="flex items-center gap-4 px-5 py-4 lg:px-8">
            <Button
              variant="ghost"
              className="px-2 py-1 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <MenuIcon className="h-4 w-4" />
            </Button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-semibold text-ink-text">{active.title}</h1>
              <p className="truncate text-xs text-ink-muted">{active.subtitle}</p>
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              <Badge tone={ROLE_TONE[user?.role ?? 'counselor'] ?? 'neutral'}>{user?.roleLabel}</Badge>
              <span className="flex items-center gap-1.5 rounded-full border border-ink-border px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> session secured
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-5 py-6 lg:px-8">{children}</main>

        <footer className="border-t border-ink-border px-5 py-4 text-[11px] text-ink-muted lg:px-8">
          Hogwarts Admissions CRM · role-based access, masked PII, append-only audit · synthetic demo data
        </footer>
      </div>
    </div>
  );
}
