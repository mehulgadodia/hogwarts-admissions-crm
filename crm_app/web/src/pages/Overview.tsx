import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { Dashboard } from '../lib/types';
import { compactInr, inr } from '../lib/format';
import {
  ActivityIcon,
  AlertIcon,
  CardIcon,
  CheckIcon,
  ClockIcon,
  UsersIcon,
} from '../components/Icons';
import {
  Badge,
  Banner,
  Button,
  Card,
  Loading,
  ProgressBar,
  SectionCard,
  Stat,
  Table,
  Td,
  Th,
  cx,
  stageTone,
} from '../components/ui';

export default function Overview({ onOpenStudent }: { onOpenStudent: () => void }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .dashboard()
      .then((payload) => alive && setData(payload))
      .catch((err: Error) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <Banner tone="error">{error}</Banner>;
  if (!data) return <Loading label="Loading pipeline" />;

  const { kpis, funnel, seatMatrix, counselorPerformance, sourceRoi } = data;
  const funnelMax = Math.max(...funnel.map((item) => item.count), 1);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge tone={data.scope === 'all' ? 'primary' : 'green'}>
            {data.scope === 'all' ? 'all counselors' : 'your book only'}
          </Badge>
          <span className="text-xs text-ink-muted">2026-27 admissions cycle</span>
        </div>
        <Button variant="outline" onClick={onOpenStudent}>
          Open student records
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Stat label="Total inquiries" value={kpis.totalInquiries} icon={<UsersIcon className="h-4 w-4" />} hint="All leads captured this cycle" />
        <Stat label="Verified applicants" value={kpis.verifiedApplicants} tone="violet" icon={<CheckIcon className="h-4 w-4" />} hint="Documents verified or beyond" />
        <Stat label="Offers issued" value={kpis.offersIssued} tone="primary" icon={<CardIcon className="h-4 w-4" />} hint={`${kpis.seatsConfirmedPercentage}% converted to seats`} />
        <Stat label="Seats confirmed" value={kpis.seatsConfirmed} tone="green" icon={<CheckIcon className="h-4 w-4" />} hint="Deposit paid and seat locked" />
        <Stat label="Overdue follow-ups" value={kpis.overdueFollowUps} tone="red" icon={<AlertIcon className="h-4 w-4" />} hint="Past the next-follow-up date" />
        <Stat label="Pipeline stages" value={funnel.filter((f) => f.count > 0).length} tone="amber" icon={<ActivityIcon className="h-4 w-4" />} hint="Stages with at least one student" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_1fr]">
        <SectionCard title="Admissions funnel" subtitle="Students per stage, this cycle">
          <div className="space-y-3">
            {funnel.map((item) => (
              <div key={item.stage}>
                <div className="mb-1 flex items-baseline justify-between gap-3">
                  <span className="text-xs text-ink-text">{item.stage}</span>
                  <span className="font-mono text-[11px] text-ink-muted">
                    {item.count} · {item.percentage}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-ink-border">
                  <div
                    className={cx(
                      'h-full rounded-full',
                      item.stage === 'Seat Confirmed'
                        ? 'bg-emerald-500'
                        : item.stage === 'Declined' || item.stage === 'Cancelled'
                          ? 'bg-red-500/70'
                          : 'bg-primary-500',
                    )}
                    style={{ width: `${Math.max((item.count / funnelMax) * 100, item.count ? 3 : 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Program seat matrix"
          subtitle="Confirmed against sanctioned seats"
          bodyClassName="p-0"
        >
          <div className="divide-y divide-ink-border">
            {seatMatrix.map((row) => {
              const fill = row.sanctioned ? (row.confirmed / row.sanctioned) * 100 : 0;
              return (
                <div key={row.program} className="px-5 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-xs text-ink-text">{row.program}</span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {row.confirmed}/{row.sanctioned} seats
                    </span>
                  </div>
                  <div className="mt-2">
                    <ProgressBar value={fill} tone={fill > 85 ? 'red' : fill > 60 ? 'amber' : 'green'} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                    <span>offered {row.offered}</span>
                    <span>waitlisted {row.waitlisted}</span>
                    <span>vacancy {row.vacancy}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard title="Counselor performance" subtitle="Assigned, converted and overdue follow-ups">
          <Table className="min-w-[520px]">
            <thead>
              <tr>
                <Th>Counselor</Th>
                <Th className="text-right">Assigned</Th>
                <Th className="text-right">Confirmed</Th>
                <Th className="text-right">Conversion</Th>
                <Th className="text-right">Overdue</Th>
              </tr>
            </thead>
            <tbody>
              {counselorPerformance.map((row) => (
                <tr key={row.counselorId} className="row-hover">
                  <Td className="text-xs text-ink-text">{row.counselorName}</Td>
                  <Td className="text-right font-mono text-xs text-ink-muted">{row.assigned}</Td>
                  <Td className="text-right font-mono text-xs text-ink-text">{row.converted}</Td>
                  <Td className="text-right font-mono text-xs text-emerald-300">{row.conversionRate}%</Td>
                  <Td className="text-right">
                    {row.overdueFollowUps > 0 ? (
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-red-300">
                        <ClockIcon className="h-3 w-3" /> {row.overdueFollowUps}
                      </span>
                    ) : (
                      <span className="font-mono text-xs text-ink-muted">0</span>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </SectionCard>

        <SectionCard title="Lead source ROI" subtitle="Which channel actually converts">
          <Table className="min-w-[520px]">
            <thead>
              <tr>
                <Th>Source</Th>
                <Th className="text-right">Inquiries</Th>
                <Th className="text-right">Offers</Th>
                <Th className="text-right">Confirmed</Th>
                <Th className="text-right">Rate</Th>
              </tr>
            </thead>
            <tbody>
              {sourceRoi.map((row) => (
                <tr key={row.source} className="row-hover">
                  <Td className="text-xs text-ink-text">{row.source}</Td>
                  <Td className="text-right font-mono text-xs text-ink-muted">{row.inquiries}</Td>
                  <Td className="text-right font-mono text-xs text-ink-muted">{row.offers}</Td>
                  <Td className="text-right font-mono text-xs text-ink-text">{row.confirmed}</Td>
                  <Td className="text-right font-mono text-xs text-primary-300">{row.conversionRate}%</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </SectionCard>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="label-mono">Cycle value</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink-text">
            {compactInr(sourceRoi.reduce((sum, row) => sum + row.confirmed * 250000, 0))}
          </p>
          <p className="text-xs text-ink-muted">Indicative, at an average programme fee of {inr(250000)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {funnel
            .filter((item) => item.count > 0)
            .slice(0, 6)
            .map((item) => (
              <Badge key={item.stage} tone={stageTone(item.stage)}>
                {item.stage} {item.count}
              </Badge>
            ))}
        </div>
      </Card>
    </div>
  );
}
