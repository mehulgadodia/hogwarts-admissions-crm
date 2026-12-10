import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { AuditEntry } from '../lib/types';
import { dateTime } from '../lib/format';
import { Badge, Banner, EmptyState, Loading, Stat, Table, Tabs, Td, Th } from '../components/ui';

type FilterId = 'all' | 'allow' | 'deny';

export default function Audit() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<FilterId>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .audit(filter === 'all' ? undefined : filter)
      .then((payload) => {
        setItems(payload.items);
        setCounts(payload.counts);
        setTotal(payload.total);
        setError(null);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [filter]);

  return (
    <div className="space-y-5 animate-fade-in">
      {error && <Banner tone="error">{error}</Banner>}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Entries" value={total} hint="Append-only, newest first" />
        <Stat label="Allowed" value={counts.allow ?? 0} tone="green" hint="Successful reads and writes" />
        <Stat label="Denied" value={counts.deny ?? 0} tone="red" hint="Blocked by role, CSRF or scope" />
      </div>

      <div className="card p-2">
        <Tabs<FilterId>
          value={filter}
          onChange={setFilter}
          tabs={[
            { id: 'all', label: 'Everything' },
            { id: 'deny', label: 'Denials only' },
            { id: 'allow', label: 'Allowed only' },
          ]}
        />
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-border px-5 py-3">
          <p className="label-mono">{loading ? 'loading' : `${items.length} rows`}</p>
          <p className="text-[11px] text-ink-muted">PII is scrubbed from the detail column before storage</p>
        </div>

        {loading ? (
          <Loading label="Loading audit trail" />
        ) : items.length === 0 ? (
          <EmptyState title="No entries for this filter" />
        ) : (
          <Table className="min-w-[900px]">
            <thead>
              <tr>
                <Th>Time</Th>
                <Th>Actor</Th>
                <Th>Action</Th>
                <Th>Target</Th>
                <Th>Decision</Th>
                <Th>Detail</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((entry) => (
                <tr key={entry.id} className="row-hover">
                  <Td className="whitespace-nowrap font-mono text-[11px] text-ink-muted">{dateTime(entry.ts)}</Td>
                  <Td className="text-xs text-ink-text">
                    {entry.actor_role ? (
                      <span>
                        <span className="font-mono text-[10px] text-ink-muted">{entry.actor_role}</span>
                        <br />
                        {entry.actor_id}
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] text-ink-muted">system</span>
                    )}
                  </Td>
                  <Td className="font-mono text-[11px] text-primary-200">{entry.action}</Td>
                  <Td className="font-mono text-[11px] text-ink-muted">{entry.target}</Td>
                  <Td>
                    <Badge tone={entry.decision === 'allow' ? 'green' : 'red'}>{entry.decision}</Badge>
                  </Td>
                  <Td className="text-[11px] text-ink-muted">{entry.detail || '—'}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}
