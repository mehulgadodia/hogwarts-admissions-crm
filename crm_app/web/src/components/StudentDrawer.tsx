import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { StudentBundle } from '../lib/types';
import { dateTime, inr, shortDate } from '../lib/format';
import { AlertIcon, CheckIcon, ClockIcon } from './Icons';
import {
  Badge,
  Banner,
  Button,
  Drawer,
  EmptyState,
  Field,
  Loading,
  Modal,
  ProgressBar,
  SelectInput,
  Table,
  Tabs,
  Td,
  TextInput,
  Th,
  stageTone,
  statusTone,
} from './ui';

const STAGES = [
  'Inquiry', 'Contacted', 'Campus Visit', 'Counseling', 'Applied', 'Docs Submitted',
  'Docs Verified', 'Offered', 'Seat Confirmed', 'Waitlisted', 'Declined', 'Cancelled',
];
const INTERACTION_TYPES = ['Call', 'WhatsApp', 'Email', 'Campus Visit', 'Counseling Session', 'Note'];
const TICKET_TYPES = ['Hostel', 'ID Card', 'Fee Receipt', 'Bonafide Certificate', 'Scholarship', 'Transport', 'Other'];

type TabId = 'timeline' | 'documents' | 'fees' | 'support';

export default function StudentDrawer({
  studentId,
  onClose,
  onChanged,
}: {
  studentId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { can } = useAuth();
  const [bundle, setBundle] = useState<StudentBundle | null>(null);
  const [tab, setTab] = useState<TabId>('timeline');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async (id: string) => {
    setError(null);
    try {
      const data = await api.student(id);
      setBundle(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this student');
    }
  }, []);

  useEffect(() => {
    if (!studentId) {
      setBundle(null);
      return;
    }
    setBundle(null);
    setTab('timeline');
    setNotice(null);
    void load(studentId);
  }, [studentId, load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setNotice(message);
      if (studentId) await load(studentId);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const student = bundle?.student;

  return (
    <>
      <Drawer
        open={Boolean(studentId)}
        onClose={onClose}
        width="max-w-3xl"
        title={
          student ? (
            <span className="flex items-center gap-2">
              {student.name}
              <Badge tone={stageTone(student.stage)}>{student.stage}</Badge>
            </span>
          ) : (
            'Student'
          )
        }
        subtitle={student ? `${student.applicationId} · ${student.program} · ${student.intakeCycle}` : undefined}
      >
        {error && <Banner tone="error">{error}</Banner>}
        {!bundle && !error && <Loading label="Loading 360 view" />}

        {bundle && student && (
          <div className="space-y-5">
            {notice && (
              <Banner tone="success" onDismiss={() => setNotice(null)}>
                {notice}
              </Banner>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-ink-border bg-ink-raised/40 p-3.5">
                <p className="label-mono">Contact</p>
                <p className="mt-1.5 text-sm text-ink-text">{student.phone}</p>
                <p className="font-mono text-[11px] text-ink-muted">{student.email}</p>
                {student.contactMasked && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-300">
                    <AlertIcon className="h-3 w-3" /> masked for your role
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-ink-border bg-ink-raised/40 p-3.5">
                <p className="label-mono">Fee position</p>
                <p className="mt-1.5 font-mono text-sm text-ink-text">
                  {inr(student.paidAmount)} <span className="text-ink-muted">of {inr(student.totalFee)}</span>
                </p>
                <div className="mt-2">
                  <ProgressBar
                    value={student.totalFee ? (student.paidAmount / student.totalFee) * 100 : 0}
                    tone={student.feeStatus === 'Paid' ? 'green' : student.feeStatus === 'Partial' ? 'amber' : 'primary'}
                  />
                </div>
                <Badge tone={statusTone(student.feeStatus)}>{student.feeStatus}</Badge>
              </div>
            </div>

            <div className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
              {[
                ['Counselor', student.counselorName],
                ['Lead source', student.leadSource],
                ['Quota', student.quotaCategory],
                ['City', `${student.city || '—'}, ${student.state || '—'}`],
                ['Created', shortDate(student.createdAt)],
                ['Last contact', shortDate(student.lastContactAt)],
                ['Next follow-up', shortDate(student.nextFollowUpAt)],
                ['Seat deposit', student.seatDepositPaid ? `Paid · ${inr(student.seatDeposit)}` : 'Not paid'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-3 border-b border-ink-border/60 py-1.5">
                  <span className="text-ink-muted">{label}</span>
                  <span className="text-right text-ink-text">{value}</span>
                </div>
              ))}
            </div>

            {can('students.write') && (
              <div className="flex flex-wrap items-end gap-3 rounded-xl border border-ink-border bg-ink-raised/40 p-3.5">
                <div className="w-[220px]">
                  <Field label="Move stage">
                    <SelectInput
                      value={student.stage}
                      disabled={busy}
                      onChange={(event) =>
                        act(() => api.updateStage(student.id, event.target.value), `Stage set to ${event.target.value}`)
                      }
                    >
                      {STAGES.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                </div>
                <p className="flex-1 text-[11px] text-ink-muted">
                  Stage changes are written to the audit trail with the previous value.
                </p>
              </div>
            )}

            <Tabs<TabId>
              value={tab}
              onChange={setTab}
              tabs={[
                { id: 'timeline', label: 'Timeline', count: bundle.interactions.length },
                { id: 'documents', label: 'Documents', count: bundle.documents.length },
                { id: 'fees', label: 'Fees', count: bundle.fees.length },
                { id: 'support', label: 'Support', count: bundle.tickets.length },
              ]}
            />

            {tab === 'timeline' && (
              <TimelineTab
                bundle={bundle}
                canWrite={can('students.write')}
                busy={busy}
                onAdd={(type, notes) => act(() => api.addInteraction(student.id, type, notes), 'Interaction logged')}
              />
            )}

            {tab === 'documents' && (
              <DocumentsTab
                bundle={bundle}
                canVerify={can('documents.verify')}
                busy={busy}
                onVerify={(id) => act(() => api.updateDocument(id, 'Verified'), 'Document verified')}
                onReject={(id) => {
                  setRejectTarget(id);
                  setRejectReason('');
                }}
              />
            )}

            {tab === 'fees' && (
              <FeesTab
                bundle={bundle}
                canWrite={can('fees.write')}
                busy={busy}
                onPaid={(id) => act(() => api.updateFee(id, 'Paid'), 'Payment marked as paid')}
              />
            )}

            {tab === 'support' && (
              <SupportTab
                bundle={bundle}
                canWrite={can('tickets.write')}
                busy={busy}
                onCreate={(type, title, description) =>
                  act(
                    () => api.createTicket({ student_id: student.id, type, title, description }),
                    'Ticket opened',
                  )
                }
                onStatus={(id, status) => act(() => api.updateTicket(id, status), `Ticket set to ${status}`)}
              />
            )}
          </div>
        )}
      </Drawer>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject document"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={busy || rejectReason.trim().length < 3}
              onClick={() => {
                if (!rejectTarget) return;
                void act(
                  () => api.updateDocument(rejectTarget, 'Rejected', rejectReason.trim()),
                  'Document rejected',
                ).then(() => setRejectTarget(null));
              }}
            >
              Reject document
            </Button>
          </>
        }
      >
        <Field label="Reason" hint="Stored on the record and shown to the counselor">
          <TextInput value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} />
        </Field>
      </Modal>
    </>
  );
}

function TimelineTab({
  bundle,
  canWrite,
  busy,
  onAdd,
}: {
  bundle: StudentBundle;
  canWrite: boolean;
  busy: boolean;
  onAdd: (type: string, notes: string) => void;
}) {
  const [type, setType] = useState('Call');
  const [notes, setNotes] = useState('');

  return (
    <div className="space-y-4">
      {canWrite && (
        <div className="rounded-xl border border-ink-border bg-ink-raised/40 p-3.5">
          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <Field label="Type">
              <SelectInput value={type} onChange={(event) => setType(event.target.value)}>
                {INTERACTION_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Notes">
              <TextInput
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="What was discussed?"
              />
            </Field>
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              variant="primary"
              disabled={busy || notes.trim().length < 2}
              onClick={() => {
                onAdd(type, notes.trim());
                setNotes('');
              }}
            >
              <CheckIcon className="h-4 w-4" /> Log interaction
            </Button>
          </div>
        </div>
      )}

      {bundle.interactions.length === 0 ? (
        <EmptyState title="No interactions yet" hint="Log the first call to start the timeline." />
      ) : (
        <ol className="space-y-3">
          {bundle.interactions.map((entry) => (
            <li key={entry.id} className="relative border-l border-ink-border pl-4">
              <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary-500" />
              <div className="flex items-center gap-2">
                <Badge tone="primary">{entry.type}</Badge>
                <span className="font-mono text-[10px] text-ink-muted">{dateTime(entry.occurred_at)}</span>
              </div>
              <p className="mt-1 text-xs text-ink-text">{entry.notes}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function DocumentsTab({
  bundle,
  canVerify,
  busy,
  onVerify,
  onReject,
}: {
  bundle: StudentBundle;
  canVerify: boolean;
  busy: boolean;
  onVerify: (id: string) => void;
  onReject: (id: string) => void;
}) {
  if (bundle.documents.length === 0) return <EmptyState title="No documents on file" />;
  return (
    <div className="space-y-2">
      {bundle.documents.map((doc) => (
        <div
          key={doc.id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-border bg-ink-raised/30 px-3.5 py-2.5"
        >
          <div>
            <p className="text-xs text-ink-text">{doc.type}</p>
            <p className="font-mono text-[10px] text-ink-muted">
              {doc.verified_at
                ? `verified ${shortDate(doc.verified_at)}`
                : doc.submitted_at
                  ? `submitted ${shortDate(doc.submitted_at)}`
                  : 'not submitted'}
            </p>
            {doc.rejection_reason && (
              <p className="mt-1 text-[11px] text-red-300">Rejected: {doc.rejection_reason}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={statusTone(doc.status)}>{doc.status}</Badge>
            {canVerify && doc.status !== 'Verified' && (
              <>
                <Button variant="outline" className="px-2 py-1 text-xs" disabled={busy} onClick={() => onVerify(doc.id)}>
                  <CheckIcon className="h-3.5 w-3.5" /> Verify
                </Button>
                <Button variant="danger" className="px-2 py-1 text-xs" disabled={busy} onClick={() => onReject(doc.id)}>
                  Reject
                </Button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function FeesTab({
  bundle,
  canWrite,
  busy,
  onPaid,
}: {
  bundle: StudentBundle;
  canWrite: boolean;
  busy: boolean;
  onPaid: (id: string) => void;
}) {
  if (bundle.fees.length === 0) return <EmptyState title="No fee schedule yet" />;
  return (
    <Table className="min-w-[520px]">
      <thead>
        <tr>
          <Th>Head</Th>
          <Th className="text-right">Amount</Th>
          <Th>Due</Th>
          <Th>Status</Th>
          {canWrite && <Th />}
        </tr>
      </thead>
      <tbody>
        {bundle.fees.map((fee) => (
          <tr key={fee.id} className="row-hover">
            <Td className="text-xs text-ink-text">{fee.type}</Td>
            <Td className="text-right font-mono text-xs text-ink-text">{inr(fee.amount)}</Td>
            <Td className="font-mono text-[11px] text-ink-muted">{shortDate(fee.due_date)}</Td>
            <Td>
              <Badge tone={statusTone(fee.status)}>{fee.status}</Badge>
            </Td>
            {canWrite && (
              <Td className="text-right">
                {fee.status !== 'Paid' && (
                  <Button variant="outline" className="px-2 py-1 text-xs" disabled={busy} onClick={() => onPaid(fee.id)}>
                    Mark paid
                  </Button>
                )}
              </Td>
            )}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function SupportTab({
  bundle,
  canWrite,
  busy,
  onCreate,
  onStatus,
}: {
  bundle: StudentBundle;
  canWrite: boolean;
  busy: boolean;
  onCreate: (type: string, title: string, description: string) => void;
  onStatus: (id: string, status: string) => void;
}) {
  const [type, setType] = useState('Hostel');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  return (
    <div className="space-y-4">
      {canWrite && (
        <div className="rounded-xl border border-ink-border bg-ink-raised/40 p-3.5">
          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <Field label="Category">
              <SelectInput value={type} onChange={(event) => setType(event.target.value)}>
                {TICKET_TYPES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Title">
              <TextInput value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Short summary" />
            </Field>
          </div>
          <div className="mt-3">
            <Field label="Description">
              <TextInput
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What does the student need?"
              />
            </Field>
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              variant="primary"
              disabled={busy || title.trim().length < 3 || description.trim().length < 3}
              onClick={() => {
                onCreate(type, title.trim(), description.trim());
                setTitle('');
                setDescription('');
              }}
            >
              Open ticket
            </Button>
          </div>
        </div>
      )}

      {bundle.tickets.length === 0 ? (
        <EmptyState title="No support tickets" hint="Hostel, ID card and certificate requests appear here." />
      ) : (
        <div className="space-y-2">
          {bundle.tickets.map((ticket) => (
            <div key={ticket.id} className="rounded-xl border border-ink-border bg-ink-raised/30 px-3.5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-ink-text">{ticket.title}</p>
                  <p className="font-mono text-[10px] text-ink-muted">
                    {ticket.type} · opened {shortDate(ticket.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={statusTone(ticket.status)}>{ticket.status}</Badge>
                  {canWrite && ticket.status !== 'Closed' && (
                    <SelectInput
                      className="w-[130px] px-2 py-1 text-xs"
                      value={ticket.status}
                      disabled={busy}
                      onChange={(event) => onStatus(ticket.id, event.target.value)}
                    >
                      {['Open', 'In Progress', 'Resolved', 'Closed'].map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </SelectInput>
                  )}
                </div>
              </div>
              <p className="mt-2 text-[11px] text-ink-muted">{ticket.description}</p>
              {ticket.resolution && <p className="mt-1 text-[11px] text-emerald-300">{ticket.resolution}</p>}
            </div>
          ))}
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-ink-muted">
        <ClockIcon className="h-3 w-3" /> Ticket changes are audited with the acting role.
      </p>
    </div>
  );
}
