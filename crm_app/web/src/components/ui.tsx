import { useEffect } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { AlertIcon, CheckIcon, ChevronDownIcon, XIcon } from './Icons';

export const cx = (...values: Array<string | false | null | undefined>): string =>
  values.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ cards */

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('card', className)}>{children}</div>;
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cx('card overflow-hidden', className)}>
      <header className="flex items-start justify-between gap-4 border-b border-ink-border px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-ink-text">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className={cx('px-5 py-4', bodyClassName)}>{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = 'primary',
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'primary' | 'green' | 'amber' | 'red' | 'violet';
  icon?: ReactNode;
}) {
  const tones: Record<string, string> = {
    primary: 'bg-primary-900/30 text-primary-300',
    green: 'bg-emerald-900/30 text-emerald-300',
    amber: 'bg-amber-900/30 text-amber-300',
    red: 'bg-red-900/30 text-red-300',
    violet: 'bg-violet-900/30 text-violet-300',
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <p className="label-mono">{label}</p>
        {icon && <span className={cx('flex h-8 w-8 items-center justify-center rounded-lg', tones[tone])}>{icon}</span>}
      </div>
      <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-ink-text">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

/* ----------------------------------------------------------------- badges */

const BADGE_TONES: Record<string, string> = {
  neutral: 'border-ink-border bg-white/[0.04] text-ink-muted',
  primary: 'border-primary-800 bg-primary-900/30 text-primary-300',
  green: 'border-emerald-800 bg-emerald-900/30 text-emerald-300',
  amber: 'border-amber-800 bg-amber-900/30 text-amber-300',
  red: 'border-red-800 bg-red-900/30 text-red-300',
  violet: 'border-violet-800 bg-violet-900/30 text-violet-300',
};

export type BadgeTone = keyof typeof BADGE_TONES;

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider',
        BADGE_TONES[tone] ?? BADGE_TONES.neutral,
      )}
    >
      {children}
    </span>
  );
}

export const stageTone = (stage: string): BadgeTone => {
  switch (stage) {
    case 'Seat Confirmed':
      return 'green';
    case 'Offered':
    case 'Waitlisted':
      return 'amber';
    case 'Declined':
    case 'Cancelled':
      return 'red';
    case 'Docs Verified':
    case 'Docs Submitted':
      return 'violet';
    case 'Applied':
    case 'Counseling':
    case 'Campus Visit':
      return 'primary';
    default:
      return 'neutral';
  }
};

export const statusTone = (status: string): BadgeTone => {
  switch (status) {
    case 'Verified':
    case 'Paid':
    case 'Resolved':
    case 'Closed':
      return 'green';
    case 'Rejected':
      return 'red';
    case 'Submitted':
    case 'In Progress':
    case 'Partial':
      return 'amber';
    case 'Pending':
    case 'Open':
    case 'Missing':
      return 'neutral';
    default:
      return 'neutral';
  }
};

/* ---------------------------------------------------------------- buttons */

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger';

export function Button({
  variant = 'outline',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const variants: Record<ButtonVariant, string> = {
    primary:
      'bg-primary-600 text-white border-primary-600 hover:bg-primary-500 disabled:bg-primary-900/40 disabled:border-primary-900/40',
    outline:
      'bg-transparent text-ink-text border-ink-border hover:border-primary-700 hover:text-primary-200',
    ghost: 'bg-transparent text-ink-muted border-transparent hover:text-ink-text hover:bg-white/[0.04]',
    danger: 'bg-transparent text-red-300 border-red-900/60 hover:bg-red-950/40',
  };
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors',
        'disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ----------------------------------------------------------------- inputs */

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label-mono mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink-muted/80">{hint}</span>}
    </label>
  );
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx('input', className)} />;
}

export function SelectInput({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...rest} className={cx('input appearance-none pr-9', className)}>
        {children}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
    </div>
  );
}

/* ------------------------------------------------------------------ table */

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cx('w-full min-w-[720px] border-collapse text-sm', className)}>{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      className={cx(
        'border-b border-ink-border px-4 py-2.5 text-left font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted',
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cx('border-b border-ink-border/60 px-4 py-3 align-middle', className)}>{children}</td>;
}

/* ------------------------------------------------------------ states etc */

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'inline-block h-4 w-4 animate-spin rounded-full border-2 border-ink-border border-t-primary-500',
        className,
      )}
    />
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 px-1 py-10 text-sm text-ink-muted">
      <Spinner /> {label}…
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 py-12 text-center">
      <p className="text-sm font-medium text-ink-text">{title}</p>
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

export function Banner({
  tone = 'error',
  children,
  onDismiss,
}: {
  tone?: 'error' | 'success' | 'info';
  children: ReactNode;
  onDismiss?: () => void;
}) {
  const tones = {
    error: 'border-red-900/60 bg-red-950/40 text-red-200',
    success: 'border-emerald-900/60 bg-emerald-950/30 text-emerald-200',
    info: 'border-primary-900/60 bg-primary-950/30 text-primary-200',
  };
  const Icon = tone === 'success' ? CheckIcon : AlertIcon;
  return (
    <div className={cx('flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm', tones[tone])}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="flex-1">{children}</span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="text-current/70 hover:text-current" aria-label="Dismiss">
          <XIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function ProgressBar({ value, tone = 'primary' }: { value: number; tone?: 'primary' | 'green' | 'amber' | 'red' }) {
  const tones = {
    primary: 'bg-primary-500',
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-border">
      <div
        className={cx('h-full rounded-full transition-all', tones[tone])}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

/* -------------------------------------------------------------- overlays */

function useOverlay(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  width?: string;
}) {
  useOverlay(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <aside
        className={cx(
          'relative flex h-full w-full flex-col border-l border-ink-border bg-ink-card shadow-2xl animate-slide-in',
          width,
        )}
        role="dialog"
        aria-modal="true"
      >
        <header className="flex items-start justify-between gap-4 border-b border-ink-border px-6 py-5">
          <div>
            <div className="text-base font-semibold text-ink-text">{title}</div>
            {subtitle && <div className="mt-1 text-xs text-ink-muted">{subtitle}</div>}
          </div>
          <Button variant="ghost" onClick={onClose} aria-label="Close panel" className="px-2 py-1">
            <XIcon className="h-4 w-4" />
          </Button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useOverlay(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div className="relative w-full max-w-lg rounded-2xl border border-ink-border bg-ink-card shadow-2xl animate-slide-up">
        <header className="flex items-center justify-between border-b border-ink-border px-5 py-4">
          <h2 className="text-sm font-semibold text-ink-text">{title}</h2>
          <Button variant="ghost" onClick={onClose} aria-label="Close dialog" className="px-2 py-1">
            <XIcon className="h-4 w-4" />
          </Button>
        </header>
        <div className="px-5 py-4">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-ink-border px-5 py-4">{footer}</footer>}
      </div>
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-ink-border">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cx(
            '-mb-px flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm transition-colors',
            value === tab.id
              ? 'border-primary-500 text-ink-text'
              : 'border-transparent text-ink-muted hover:text-ink-text',
          )}
        >
          {tab.label}
          {typeof tab.count === 'number' && (
            <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
