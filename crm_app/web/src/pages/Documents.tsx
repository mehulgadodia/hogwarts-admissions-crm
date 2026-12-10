import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { DocumentRecord } from '../lib/types';
import { shortDate } from '../lib/format';
import { CheckIcon } from '../components/Icons';
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  Field,
  Loading,
  Modal,
  Table,
  Tabs,
  Td,
  TextInput,
  Th,
  statusTone,
} from '../components/ui';

type FilterId = 'all' | 'Submitted' | 'Pending' | 'Verified' | 'Rejected';

export default function Documents() {
  const [items, setItems] = useState<DocumentRecord[]>([]);
  const [canVerify, setCanVerify] = useState(false);
  const [filter, setFilter] = useState<FilterId>('Submitted');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<DocumentRecord | null>(null);
  const [reason, setReason] = useState('');

  const load = (status: FilterId) => {
    setLoading(true);
    api
      .documents(status === 'all' ? undefined : status)
      .then((payload) => {
        setItems(payload.items);
        setCanVerify(payload.canVerify);
        setError(null);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(filter);
  }, [filter]);

  const verify = async (doc: DocumentRecord) => {
    setBusy(true);
    try {
      await api.updateDocument(doc.id, 'Verified');
      setNotice(`${doc.type} verified`);
      load(filter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify');
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!rejectTarget) return;
    setBusy(true);
    try {
      await api.updateDocument(rejectTarget.id, 'Rejected', reason.trim());
      setNotice(`${rejectTarget.type} rejected`);
      setRejectTarget(null);
      load(filter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reject');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {error && <Banner tone="error" onDismiss={() => setError(null)}>{error}</Banner>}
      {notice && (
        <Banner tone="success" onDismiss={() => setNotice(null)}>
          {notice}
        </Banner>
      )}

      <div className="card p-2">
        <Tabs<FilterId>
          value={filter}
          onChange={setFilter}
          tabs={[
            { id: 'Submitted', label: 'Awaiting verification' },
            { id: 'Pending', label: 'Not submitted' },
            { id: 'Verified', label: 'Verified' },
            { id: 'Rejected', label: 'Rejected' },
            { id: 'all', label: 'All' },
          ]}
        />
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-border px-5 py-3">
          <p className="label-mono">{loading ? 'loading' : `${items.length} documents`}</p>
          {!canVerify && <Badge>read only for your role</Badge>}
        </div>

        {loading ? (
          <Loading label="Loading documents" />
        ) : items.length === 0 ? (
          <EmptyState title="Nothing in this queue" hint="Try another status tab." />
        ) : (
          <Table className="min-w-[820px]">
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Document</Th>
                <Th>Status</Th>
                <Th>Submitted</Th>
                <Th>Verified</Th>
                {canVerify && <Th />}
              </tr>
            </thead>
            <tbody>
              {items.slice(0, 60).map((doc) => (
                <tr key={doc.id} className="row-hover">
                  <Td>
                    <p className="text-xs text-ink-text">{doc.student_name}</p>
                    <p className="font-mono text-[10px] text-ink-muted">
                      {doc.application_id} · {doc.program}
                    </p>
                  </Td>
                  <Td className="text-xs text-ink-muted">{doc.type}</Td>
                  <Td>
                    <Badge tone={statusTone(doc.status)}>{doc.status}</Badge>
                    {doc.rejection_reason && (
                      <p className="mt-1 text-[10px] text-red-300">{doc.rejection_reason}</p>
                    )}
                  </Td>
                  <Td className="font-mono text-[11px] text-ink-muted">{shortDate(doc.submitted_at)}</Td>
                  <Td className="font-mono text-[11px] text-ink-muted">{shortDate(doc.verified_at)}</Td>
                  {canVerify && (
                    <Td className="text-right">
                      {doc.status !== 'Verified' && (
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="outline"
                            className="px-2 py-1 text-xs"
                            disabled={busy}
                            onClick={() => void verify(doc)}
                          >
                            <CheckIcon className="h-3.5 w-3.5" /> Verify
                          </Button>
                          <Button
                            variant="danger"
                            className="px-2 py-1 text-xs"
                            disabled={busy}
                            onClick={() => {
                              setRejectTarget(doc);
                              setReason('');
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.type ?? 'document'}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={busy || reason.trim().length < 3} onClick={() => void reject()}>
              Reject
            </Button>
          </>
        }
      >
        <Field label="Reason" hint="Required, and stored on the student record">
          <TextInput value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </Modal>
    </div>
  );
}
