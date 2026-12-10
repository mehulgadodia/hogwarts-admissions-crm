import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { FeeOverview } from '../lib/types';
import { compactInr, inr, shortDate } from '../lib/format';
import { AlertIcon, CardIcon, CheckIcon, ClockIcon } from '../components/Icons';
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  Loading,
  SectionCard,
  Stat,
  Table,
  Td,
  Th,
  statusTone,
} from '../components/ui';

export default function Fees() {
  const [data, setData] = useState<FeeOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api
      .fees()
      .then((payload) => {
        setData(payload);
        setError(null);
      })
      .catch((err: Error) => setError(err.message));
  };

  useEffect(load, []);

  const markPaid = async (id: string) => {
    setBusy(true);
    try {
      await api.updateFee(id, 'Paid');
      setNotice('Payment marked as paid');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the payment');
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) return <Banner tone="error">{error}</Banner>;
  if (!data) return <Loading label="Loading fee ledger" />;

  const { summary, overdue, pending, canWrite } = data;

  return (
    <div className="space-y-6 animate-fade-in">
      {error && <Banner tone="error" onDismiss={() => setError(null)}>{error}</Banner>}
      {notice && (
        <Banner tone="success" onDismiss={() => setNotice(null)}>
          {notice}
        </Banner>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Billed" value={compactInr(summary.billed)} hint="Applicants with a fee on record" icon={<CardIcon className="h-4 w-4" />} />
        <Stat label="Collected" value={compactInr(summary.collected)} tone="green" hint={`${summary.collectionRate}% of billed`} icon={<CheckIcon className="h-4 w-4" />} />
        <Stat label="Outstanding" value={compactInr(summary.outstanding)} tone="amber" hint="Balance across all applicants" icon={<ClockIcon className="h-4 w-4" />} />
        <Stat label="Overdue heads" value={summary.overdueCount} tone="red" hint="Past due date and unpaid" icon={<AlertIcon className="h-4 w-4" />} />
      </div>

      <SectionCard
        title="Overdue"
        subtitle="Past the due date and still unpaid"
        bodyClassName="p-0"
        action={canWrite ? <Badge tone="primary">write access</Badge> : <Badge>read only</Badge>}
      >
        {overdue.length === 0 ? (
          <EmptyState title="Nothing overdue" hint="Every due head is either paid or still in the future." />
        ) : (
          <Table className="min-w-[760px]">
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Head</Th>
                <Th className="text-right">Amount</Th>
                <Th>Due</Th>
                <Th>Status</Th>
                {canWrite && <Th />}
              </tr>
            </thead>
            <tbody>
              {overdue.map((row) => (
                <tr key={row.id} className="row-hover">
                  <Td>
                    <p className="text-xs text-ink-text">{row.student_name}</p>
                    <p className="font-mono text-[10px] text-ink-muted">{row.application_id}</p>
                  </Td>
                  <Td className="text-xs text-ink-muted">{row.type}</Td>
                  <Td className="text-right font-mono text-xs text-ink-text">{inr(row.amount)}</Td>
                  <Td className="font-mono text-[11px] text-red-300">{shortDate(row.due_date)}</Td>
                  <Td>
                    <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                  </Td>
                  {canWrite && (
                    <Td className="text-right">
                      <Button
                        variant="outline"
                        className="px-2 py-1 text-xs"
                        disabled={busy}
                        onClick={() => void markPaid(row.id)}
                      >
                        Mark paid
                      </Button>
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </SectionCard>

      <SectionCard title="Upcoming and pending heads" subtitle="Next 200 open items" bodyClassName="p-0">
        <Table className="min-w-[760px]">
          <thead>
            <tr>
              <Th>Student</Th>
              <Th>Head</Th>
              <Th className="text-right">Amount</Th>
              <Th>Due</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {pending.slice(0, 40).map((row) => (
              <tr key={row.id} className="row-hover">
                <Td>
                  <p className="text-xs text-ink-text">{row.student_name}</p>
                  <p className="font-mono text-[10px] text-ink-muted">{row.application_id}</p>
                </Td>
                <Td className="text-xs text-ink-muted">{row.type}</Td>
                <Td className="text-right font-mono text-xs text-ink-text">{inr(row.amount)}</Td>
                <Td className="font-mono text-[11px] text-ink-muted">{shortDate(row.due_date)}</Td>
                <Td>
                  <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </SectionCard>
    </div>
  );
}
