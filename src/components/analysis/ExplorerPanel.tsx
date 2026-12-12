/**
 * Explore tab: how much of the graph to show and which KPI to label it with.
 */
import { FieldLabel, Select } from '@/components/ui';
import { percent } from '@/lib/format';
import { AGGREGATION_LABELS } from '@/mining/throughput';
import type { AggregationMethod, KpiType, TimeUnit } from '@/mining/types';
import { useMiningStore } from '@/store/mining-store';
import { useGraphView } from './ExplorerGraph';

function LevelSlider({
  label,
  hint,
  value,
  onChange,
  shown,
  total,
  coverage,
  coverageNoun,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (v: number) => void;
  shown: number;
  total: number;
  coverage: number;
  coverageNoun: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label className="text-sm font-medium text-slate-800" htmlFor={`slider-${label}`}>
          {label}
        </label>
        <span className="text-sm tabular-nums text-slate-600">
          {shown} of {total}
        </span>
      </div>
      <input
        id={`slider-${label}`}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-blue-600"
      />
      <div className="flex justify-between text-xs text-slate-500">
        <span>{hint}</span>
        <span>All</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Covers {percent(coverage)} of {coverageNoun}
      </p>
    </div>
  );
}

export function ExplorerPanel() {
  const view = useGraphView();
  const s = useMiningStore();
  if (!view) return null;

  return (
    <div className="space-y-6">
      <LevelSlider
        label="Activities"
        hint="Happy path"
        value={s.activityLevel}
        onChange={s.setActivityLevel}
        shown={view.activityCount}
        total={view.totalActivities}
        coverage={view.activityCoverage}
        coverageNoun="events"
      />
      <LevelSlider
        label="Connections"
        hint="Main flow"
        value={s.connectionLevel}
        onChange={s.setConnectionLevel}
        shown={view.connectionCount}
        total={view.totalConnections}
        coverage={view.connectionCoverage}
        coverageNoun="hand-overs"
      />

      <div className="border-t border-slate-200 pt-5">
        <FieldLabel>Label connections with</FieldLabel>
        <Select<KpiType>
          label="Connection KPI"
          value={s.kpi}
          onChange={s.setKpi}
          options={[
            { value: 'frequency', label: 'Case frequency' },
            { value: 'throughput_time', label: 'Throughput time' },
          ]}
        />
        {s.kpi === 'throughput_time' && (
          <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
            <Select<AggregationMethod>
              label="Aggregation"
              value={s.aggregation}
              onChange={s.setAggregation}
              options={Object.entries(AGGREGATION_LABELS).map(([value, label]) => ({
                value: value as AggregationMethod,
                label,
              }))}
            />
            <Select<TimeUnit>
              label="Time unit"
              value={s.timeUnit}
              onChange={s.setTimeUnit}
              options={[
                { value: 'minutes', label: 'min' },
                { value: 'hours', label: 'h' },
                { value: 'seconds', label: 's' },
              ]}
            />
          </div>
        )}
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          {s.kpi === 'frequency'
            ? 'How many cases went directly from one activity to the next.'
            : 'Time from the start of one activity to the start of the next, so it includes the first activity’s own duration.'}
        </p>
      </div>
    </div>
  );
}
