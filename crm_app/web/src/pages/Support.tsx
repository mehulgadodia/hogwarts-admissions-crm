import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { SupportTicket } from '../lib/types';
import { dateTime } from '../lib/format';
import { Badge, Banner, EmptyState, Loading, SelectInput, Table, Td, Th, statusTone } from '../components/ui';

export default function Support() {
  const [items, setItems] = useState<SupportTicket[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    api
      .tickets()
      .then((payload) => {
        setItems(payload.items);
        setCanWrite(payload.canWrite);
        setError(null);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const update = async (ticket: SupportTicket, status: string) => {
    setBusyId(ticket.id);
    try {
      await api.updateTicket(ticket.id, status);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the ticket');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {error && <Banner tone="error" onDismiss={() => setError(null)}>{error}</Banner>}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Open', value: items.filter((t) => t.status === 'Open').length, tone: 'text-red-300' },
          { label: 'In progress', value: items.filter((t) => t.status === 'In Progress').length, tone: 'text-amber-300' },
          { label: 'Resolved', value: items.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length, tone: 'text-emerald-300' },
        ].map((card) => (
          <div key={card.label} className="card p-5">
            <p className="label-mono">{card.label}</p>
            <p className={`mt-2 font-mono text-3xl font-semibold ${card.tone}`}>{card.value}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-border px-5 py-3">
          <p className="label-mono">{loading ? 'loading' : `${items.length} tickets`}</p>
          {!canWrite && <Badge>read only for your role</Badge>}
        </div>

        {loading ? (
          <Loading label="Loading tickets" />
        ) : items.length === 0 ? (
          <EmptyState title="No support tickets" hint="Requests raised from a student record show up here." />
        ) : (
          <Table className="min-w-[860px]">
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Ticket</Th>
                <Th>Category</Th>
                <Th>Opened</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((ticket) => (
                <tr key={ticket.id} className="row-hover">
                  <Td>
                    <p className="text-xs text-ink-text">{ticket.student_name}</p>
                    <p className="font-mono text-[10px] text-ink-muted">{ticket.application_id}</p>
                  </Td>
                  <Td>
                    <p className="text-xs text-ink-text">{ticket.title}</p>
                    <p className="text-[10px] text-ink-muted">{ticket.description}</p>
                  </Td>
                  <Td>
                    <Badge tone="neutral">{ticket.type}</Badge>
                  </Td>
                  <Td className="font-mono text-[11px] text-ink-muted">{dateTime(ticket.created_at)}</Td>
                  <Td>
                    {canWrite ? (
                      <SelectInput
                        className="w-[140px] px-2 py-1 text-xs"
                        value={ticket.status}
                        disabled={busyId === ticket.id}
                        onChange={(event) => void update(ticket, event.target.value)}
                      >
                        {['Open', 'In Progress', 'Resolved', 'Closed'].map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </SelectInput>
                    ) : (
                      <Badge tone={statusTone(ticket.status)}>{ticket.status}</Badge>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}
