/**
 * Baseline vs alternative staffing, on shared scales.
 */
import { Histogram } from '@/components/charts/Histogram';
import { IntervalChart } from '@/components/charts/IntervalChart';
import type { Comparison, Delta } from '@/analysis/findings';
import { formatDelta } from '@/analysis/findings';
import { clockTime, duration, percent } from '@/lib/format';
import { histogram } from '@/mining/throughput';
import type { MonteCarloResults } from '@/types/monte-carlo';
import { ChartBlock, endTimeDomain } from './EvidenceCharts';

const BASE_COLOR = '#64748b';
const ALT_COLOR = '#257de0';

function DeltaTile({ label, delta, format }: { label: string; delta: Delta; format: (v: number) => string }) {
  // For every metric here, lower is better.
  const tone =
    delta.direction === 'flat' ? 'text-slate-600' : delta.direction === 'lower' ? 'text-emerald-700' : 'text-red-700';
  const word = delta.direction === 'flat' ? 'no real change' : delta.direction === 'lower' ? 'better' : 'worse';
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{format(delta.alt)}</div>
      <div className="text-xs tabular-nums text-slate-500">was {format(delta.base)}</div>
      <div className={`mt-1 text-xs font-medium tabular-nums ${tone}`}>
        {formatDelta(delta.diff)} · {word}
      </div>
    </div>
  );
}

export function ComparisonCharts({
  comparison,
  baseline,
  alternative,
}: {
  comparison: Comparison;
  baseline: MonteCarloResults;
  alternative: MonteCarloResults;
}) {
  const baseName = `${comparison.base.numClinicalTeams} teams`;
  const altName = `${comparison.alt.numClinicalTeams} teams`;
  const series = [
    { name: baseName, color: BASE_COLOR },
    { name: altName, color: ALT_COLOR },
  ];

  const domain = endTimeDomain(baseline, alternative);
  const baseBins = histogram(baseline.times.samples, 40, domain);
  const altBins = histogram(alternative.times.samples, 40, domain);
  const yMax = Math.max(...baseBins.map((b) => b.count), ...altBins.map((b) => b.count));
  const target = baseline.params.targetTime;

  const rows = (
    pick: (p: MonteCarloResults['patients'][number]) => MonteCarloResults['patients'][number]['totalTimeInClinic'],
  ) => baseline.patients.map((p, i) => ({ label: p.label, stats: [pick(p), pick(alternative.patients[i])] }));

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <DeltaTile label="Median clinic end" delta={comparison.clinicEnd} format={clockTime} />
        <DeltaTile label="Mean wait for a team" delta={comparison.waitForTeam} format={duration} />
        <DeltaTile label="Mean wait for an attending" delta={comparison.waitForAttending} format={duration} />
        <DeltaTile label="Mean time in clinic" delta={comparison.timeInClinic} format={duration} />
      </div>

      <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
        {[
          { name: baseName, bins: baseBins, run: baseline, color: BASE_COLOR, over: comparison.base.overrunShare },
          { name: altName, bins: altBins, run: alternative, color: ALT_COLOR, over: comparison.alt.overrunShare },
        ].map((s) => (
          <ChartBlock
            key={s.name}
            title={`When the clinic ends · ${s.name}`}
            note={`${percent(s.over)} of sessions end after target · same axes for both`}
          >
            <Histogram
              bins={s.bins}
              yMax={yMax}
              height={170}
              color={s.color}
              formatX={clockTime}
              unit="sessions"
              markers={[
                { x: target, label: 'Target', dashed: true },
                { x: s.run.times.pct50, label: `Median ${clockTime(s.run.times.pct50)}` },
              ]}
              ariaLabel={`Clinic end time with ${s.name}`}
            />
          </ChartBlock>
        ))}
        <ChartBlock title="Patient wait for a clinical team">
          <IntervalChart
            rows={rows((p) => p.waitingForClinicalTeam)}
            series={series}
            format={duration}
            ariaLabel="Wait for a clinical team by staffing level"
          />
        </ChartBlock>
        <ChartBlock title="Patient wait for an attending" note="Includes the team’s presentation to the attending">
          <IntervalChart
            rows={rows((p) => p.waitingForAttending)}
            series={series}
            format={duration}
            ariaLabel="Wait for an attending by staffing level"
          />
        </ChartBlock>
      </div>
    </div>
  );
}
