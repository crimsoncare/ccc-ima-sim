/**
 * Monte Carlo evidence for one scenario: when the clinic ends and how long
 * each patient, team and attending spends waiting.
 */
import { Histogram } from '@/components/charts/Histogram';
import { IntervalChart } from '@/components/charts/IntervalChart';
import { BarRow } from '@/components/ui';
import { clockTime, duration } from '@/lib/format';
import { PHASES } from '@/mining/activities';
import { histogram } from '@/mining/throughput';
import type { MonteCarloResults } from '@/types/monte-carlo';

const PATIENT = '#257de0';

export function ChartBlock({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2">
        <div className="text-sm font-semibold text-slate-900">{title}</div>
        {note && <div className="text-xs text-slate-500">{note}</div>}
      </figcaption>
      {children}
    </figure>
  );
}

/** Shared x-domain for clinic end-time histograms: 5th–95th percentile, padded. */
export function endTimeDomain(...runs: MonteCarloResults[]): [number, number] {
  const lo = Math.min(...runs.map((r) => r.times.min), ...runs.map((r) => r.params.targetTime));
  const hi = Math.max(...runs.map((r) => r.times.max), ...runs.map((r) => r.params.targetTime));
  return [Math.floor(lo / 5) * 5, Math.ceil(hi / 5) * 5];
}

export function EvidenceCharts({ results }: { results: MonteCarloResults }) {
  const { patients, clinicalTeams, attendings, times, params } = results;
  const series = [{ name: 'Baseline', color: PATIENT }];
  const patientRows = (pick: (p: (typeof patients)[number]) => (typeof patients)[number]['totalTimeInClinic']) =>
    patients.map((p) => ({ label: p.label, stats: [pick(p)] }));

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
      <ChartBlock title="When the clinic ends" note={`One value per session · target ${clockTime(params.targetTime)}`}>
        <Histogram
          bins={histogram(times.samples, 40, endTimeDomain(results))}
          formatX={clockTime}
          unit="sessions"
          markers={[
            { x: params.targetTime, label: 'Target', dashed: true },
            { x: times.pct50, label: `Median ${clockTime(times.pct50)}` },
          ]}
          ariaLabel="Distribution of clinic end time across simulated sessions"
        />
      </ChartBlock>

      <ChartBlock title="Total time in clinic, per patient" note="Check-in to check-out · patients labelled by appointment time">
        <IntervalChart
          rows={patientRows((p) => p.totalTimeInClinic)}
          series={series}
          format={duration}
          zeroBased={false}
          ariaLabel="Total time in clinic per patient"
        />
      </ChartBlock>

      <ChartBlock title="Patient wait for a clinical team">
        <IntervalChart
          rows={patientRows((p) => p.waitingForClinicalTeam)}
          series={[{ name: 'Baseline', color: PHASES.waiting.color }]}
          format={duration}
          ariaLabel="Patient wait for a clinical team"
        />
      </ChartBlock>

      <ChartBlock title="Patient wait for an attending" note="From the end of the team meeting until the attending joins; includes the team’s presentation">
        <IntervalChart
          rows={patientRows((p) => p.waitingForAttending)}
          series={[{ name: 'Baseline', color: PHASES.waiting.color }]}
          format={duration}
          ariaLabel="Patient wait for an attending"
        />
      </ChartBlock>

      <ChartBlock title="Staff idle time per session" note="Teams: waiting for a patient · attendings: waiting for a team">
        <IntervalChart
          rows={[
            ...clinicalTeams.map((t) => ({ label: t.label.replace('CT-', 'Team '), stats: [t.waitingForPatient] })),
            ...attendings.map((a) => ({ label: a.label.replace('-', ' '), stats: [a.waitingForClinicalTeam] })),
          ]}
          series={[{ name: 'Baseline', color: '#64748b' }]}
          format={duration}
          ariaLabel="Idle time per clinical team and attending"
        />
      </ChartBlock>

      <ChartBlock title="Seen by their preferred clinical team" note="Share of sessions, per patient">
        <div className="space-y-2.5">
          {patients.map((p) => (
            <BarRow
              key={p.id}
              label={p.label}
              value={`${p.seenByPreferredClinicalTeam.toFixed(0)}%`}
              share={p.seenByPreferredClinicalTeam / 100}
              color={PHASES.team.color}
            />
          ))}
        </div>
      </ChartBlock>
    </div>
  );
}
