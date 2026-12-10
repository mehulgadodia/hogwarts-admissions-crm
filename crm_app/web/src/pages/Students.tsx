import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Student } from '../lib/types';
import { initials, relative, shortDate } from '../lib/format';
import { PlusIcon, SearchIcon } from '../components/Icons';
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  Field,
  Loading,
  Modal,
  ProgressBar,
  SelectInput,
  Table,
  Td,
  TextInput,
  Th,
  cx,
  stageTone,
  statusTone,
} from '../components/ui';
import StudentDrawer from '../components/StudentDrawer';

const PROGRAMS = [
  'B.Tech CSE', 'B.Tech ECE', 'B.Tech ME', 'B.Tech CE', 'BBA',
  'MBA', 'BCA', 'MCA', 'B.Com (Hons)', 'BA (Hons) Psychology',
];
const STAGES = [
  'Inquiry', 'Contacted', 'Campus Visit', 'Counseling', 'Applied', 'Docs Submitted',
  'Docs Verified', 'Offered', 'Seat Confirmed', 'Waitlisted', 'Declined', 'Cancelled',
];
const SOURCES = ['Website', 'WhatsApp', 'Shiksha', 'Walk-in', 'Referral', 'College Fair', 'Newspaper', 'Social Media'];
const QUOTAS = ['General', 'OBC-NCL', 'SC', 'ST', 'EWS', 'PwD', 'NRI', 'Management'];
const PAGE_SIZE = 12;

interface Filters {
  search: string;
  program: string;
  stage: string;
  source: string;
  quota: string;
  fee_status: string;
}

const EMPTY_FILTERS: Filters = { search: '', program: '', stage: '', source: '', quota: '', fee_status: '' };

export default function Students() {
  const { can } = useAuth();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [items, setItems] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((current) => ({ ...current, search: searchInput.trim() }));
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .students(filters as unknown as Record<string, string | undefined>)
      .then((payload) => {
        if (!alive) return;
        setItems(payload.items);
        setTotal(payload.total);
        setError(null);
      })
      .catch((err: Error) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [filters, reloadKey]);

  const pageCount = Math.max(Math.ceil(items.length / PAGE_SIZE), 1);
  const visible = useMemo(() => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [items, page]);
  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <TextInput
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name, application ID or city"
              className="pl-9"
              aria-label="Search students"
            />
          </div>
          <div className="w-[150px]">
            <SelectInput
              value={filters.program}
              onChange={(event) => {
                setFilters({ ...filters, program: event.target.value });
                setPage(1);
              }}
              aria-label="Filter by program"
            >
              <option value="">All programs</option>
              {PROGRAMS.map((program) => (
                <option key={program} value={program}>
                  {program}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="w-[150px]">
            <SelectInput
              value={filters.stage}
              onChange={(event) => {
                setFilters({ ...filters, stage: event.target.value });
                setPage(1);
              }}
              aria-label="Filter by stage"
            >
              <option value="">All stages</option>
              {STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="w-[140px]">
            <SelectInput
              value={filters.source}
              onChange={(event) => {
                setFilters({ ...filters, source: event.target.value });
                setPage(1);
              }}
              aria-label="Filter by source"
            >
              <option value="">All sources</option>
              {SOURCES.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="w-[130px]">
            <SelectInput
              value={filters.quota}
              onChange={(event) => {
                setFilters({ ...filters, quota: event.target.value });
                setPage(1);
              }}
              aria-label="Filter by quota"
            >
              <option value="">All quotas</option>
              {QUOTAS.map((quota) => (
                <option key={quota} value={quota}>
                  {quota}
                </option>
              ))}
            </SelectInput>
          </div>
          <div className="w-[130px]">
            <SelectInput
              value={filters.fee_status}
              onChange={(event) => {
                setFilters({ ...filters, fee_status: event.target.value });
                setPage(1);
              }}
              aria-label="Filter by fee status"
            >
              <option value="">Any fee</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Pending">Pending</option>
            </SelectInput>
          </div>
          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              onClick={() => {
                setFilters(EMPTY_FILTERS);
                setSearchInput('');
                setPage(1);
              }}
            >
              Clear ({activeFilterCount})
            </Button>
          )}
          {can('students.create') && (
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <PlusIcon className="h-4 w-4" /> New inquiry
            </Button>
          )}
        </div>
      </div>

      {error && <Banner tone="error">{error}</Banner>}

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-border px-5 py-3">
          <p className="label-mono">
            {loading ? 'loading' : `${items.length} of ${total} records`}
          </p>
          <div className="flex items-center gap-1.5 text-xs text-ink-muted">
            <button
              type="button"
              className="rounded-lg px-2 py-1 hover:bg-white/[0.05] disabled:opacity-40"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
            >
              Prev
            </button>
            <span className="font-mono text-[11px]">
              {page} / {pageCount}
            </span>
            <button
              type="button"
              className="rounded-lg px-2 py-1 hover:bg-white/[0.05] disabled:opacity-40"
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              disabled={page >= pageCount}
            >
              Next
            </button>
          </div>
        </div>

        {loading ? (
          <Loading label="Loading students" />
        ) : visible.length === 0 ? (
          <EmptyState title="No students match these filters" hint="Try clearing a filter or searching a different name." />
        ) : (
          <Table className="min-w-[900px]">
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Program</Th>
                <Th>Stage</Th>
                <Th>Counselor</Th>
                <Th>Fee</Th>
                <Th>Follow-up</Th>
                <Th>Contact</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((student) => (
                <tr
                  key={student.id}
                  className="row-hover cursor-pointer"
                  onClick={() => setSelected(student.id)}
                >
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-900/30 font-mono text-[11px] text-primary-200">
                        {initials(student.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-ink-text">{student.name}</p>
                        <p className="font-mono text-[10px] text-ink-muted">{student.applicationId}</p>
                      </div>
                    </div>
                  </Td>
                  <Td>
                    <p className="text-xs text-ink-text">{student.program}</p>
                    <p className="font-mono text-[10px] text-ink-muted">{student.intakeCycle}</p>
                  </Td>
                  <Td>
                    <Badge tone={stageTone(student.stage)}>{student.stage}</Badge>
                  </Td>
                  <Td className="text-xs text-ink-muted">{student.counselorName}</Td>
                  <Td>
                    <div className="w-28">
                      <div className="mb-1 flex items-center justify-between">
                        <Badge tone={statusTone(student.feeStatus)}>{student.feeStatus}</Badge>
                      </div>
                      <ProgressBar
                        value={student.totalFee ? (student.paidAmount / student.totalFee) * 100 : 0}
                        tone={student.feeStatus === 'Paid' ? 'green' : student.feeStatus === 'Partial' ? 'amber' : 'primary'}
                      />
                    </div>
                  </Td>
                  <Td>
                    <div className="text-xs">
                      {student.overdueFollowUp ? (
                        <span className="text-red-300">{relative(student.nextFollowUpAt)}</span>
                      ) : (
                        <span className="text-ink-muted">{relative(student.nextFollowUpAt)}</span>
                      )}
                      <p className="font-mono text-[10px] text-ink-muted">{shortDate(student.nextFollowUpAt)}</p>
                    </div>
                  </Td>
                  <Td>
                    <p className={cx('text-xs', student.contactMasked ? 'text-ink-muted' : 'text-ink-text')}>
                      {student.phone}
                    </p>
                    <p className="font-mono text-[10px] text-ink-muted">{student.email}</p>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>

      <StudentDrawer
        studentId={selected}
        onClose={() => setSelected(null)}
        onChanged={() => setReloadKey((key) => key + 1)}
      />

      <NewInquiryModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          setReloadKey((key) => key + 1);
        }}
      />
    </div>
  );
}

function NewInquiryModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    program: 'B.Tech CSE',
    intake_cycle: '2026-27',
    lead_source: 'Website',
    quota_category: 'General',
    city: '',
    state: '',
    gender: 'Other',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof typeof form, value: string) => setForm({ ...form, [key]: value });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.createStudent(form);
      onCreated();
      setForm({ ...form, name: '', phone: '', email: '', city: '', state: '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the inquiry');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New inquiry"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit} disabled={busy}>
            {busy ? 'Saving…' : 'Create inquiry'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-3">
        {error && <Banner tone="error">{error}</Banner>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name">
            <TextInput value={form.name} onChange={(e) => update('name', e.target.value)} required minLength={2} />
          </Field>
          <Field label="Phone" hint="Must be unique across the CRM">
            <TextInput
              value={form.phone}
              onChange={(e) => update('phone', e.target.value)}
              placeholder="+91 98765 43210"
              required
            />
          </Field>
          <Field label="Email">
            <TextInput
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              required
            />
          </Field>
          <Field label="Program">
            <SelectInput value={form.program} onChange={(e) => update('program', e.target.value)}>
              {PROGRAMS.map((program) => (
                <option key={program} value={program}>
                  {program}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Lead source">
            <SelectInput value={form.lead_source} onChange={(e) => update('lead_source', e.target.value)}>
              {SOURCES.map((source) => (
                <option key={source} value={source}>
                  {source}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Quota">
            <SelectInput value={form.quota_category} onChange={(e) => update('quota_category', e.target.value)}>
              {QUOTAS.map((quota) => (
                <option key={quota} value={quota}>
                  {quota}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label="City">
            <TextInput value={form.city} onChange={(e) => update('city', e.target.value)} />
          </Field>
          <Field label="State">
            <TextInput value={form.state} onChange={(e) => update('state', e.target.value)} />
          </Field>
        </div>
        <p className="text-[11px] text-ink-muted">
          Creating a record is audited and validated server-side; duplicate phone numbers are rejected.
        </p>
      </form>
    </Modal>
  );
}
