/**
 * Throughput tab: distribution of the time between any two activities.
 */
import { useMemo } from 'react';
import { Histogram } from '@/components/charts/Histogram';
import { FieldLabel, Select } from '@/components/ui';
import { isTerminal } from '@/mining/activities';
import { AGGREGATION_LABELS, aggregate, formatTime, histogram, timesBetween } from '@/mining/throughput';
import type { AggregationMethod, TimeUnit } from '@/mining/types';
import { useMiningStore } from '@/store/mining-store';

export interface ActivityPair {
  from: string;
  to: string;
}

export function ThroughputPanel({ pair, onPairChange }: { pair: ActivityPair | null; onPairChange: (p: ActivityPair) => void }) {
  const model = useMiningStore((s) => s.model);
  const aggregation = useMiningStore((s) => s.aggregation);
  const setAggregation = useMiningStore((s) => s.setAggregation);
  const timeUnit = useMiningStore((s) => s.timeUnit);
  const setTimeUnit = useMiningStore((s) => s.setTimeUnit);

  const activities = useMemo(
    () => (model?.dfg.nodes ?? []).map((n) => n.activity).filter((a) => !isTerminal(a)),
    [model],
  );
  // Default to the whole visit: first to last activity of the happy path.
  const happy = model?.happyPath?.activities ?? [];
  const from = pair && activities.includes(pair.from) ? pair.from : (happy[0] ?? activities[0]);
  const to = pair && activities.includes(pair.to) ? pair.to : (happy[happy.length - 1] ?? activities[activities.length - 1]);

  const times = useMemo(
    () => (model && from && to ? timesBetween(model.eventLog.cases, from, to) : []),
    [model, from, to],
  );

  if (!model || activities.length === 0) return <p className="text-sm text-slate-500">No cases match the current filters.</p>;

  const options = activities.map((a) => ({ value: a, label: a }));
  const value = aggregate(times, aggregation);

  return (
    <div className="space-y-4">
      <div>
        <FieldLabel>From the start of</FieldLabel>
        <Select label="Start activity" value={from} options={options} onChange={(v) => onPairChange({ from: v, to })} />
      </div>
      <div>
        <FieldLabel>To the start of</FieldLabel>
        <Select label="End activity" value={to} options={options} onChange={(v) => onPairChange({ from, to: v })} />
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Select<AggregationMethod>
          label="Aggregation"
          value={aggregation}
          onChange={setAggregation}
          options={Object.entries(AGGREGATION_LABELS).map(([v, label]) => ({ value: v as AggregationMethod, label }))}
        />
        <Select<TimeUnit>
          label="Time unit"
          value={timeUnit}
          onChange={setTimeUnit}
          options={[
            { value: 'minutes', label: 'min' },
            { value: 'hours', label: 'h' },
            { value: 'seconds', label: 's' },
          ]}
        />
      </div>

      {times.length === 0 ? (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          No case goes from “{from}” to “{to}” in that order.
        </p>
      ) : (
        <div className="border-t border-slate-200 pt-4">
          <div className="text-xs text-slate-500">{AGGREGATION_LABELS[aggregation]}</div>
          <div className="text-3xl font-semibold tabular-nums text-slate-900">{formatTime(value, timeUnit)}</div>
          <div className="mb-3 text-xs text-slate-500">
            {times.length.toLocaleString()} of {model.eventLog.cases.length.toLocaleString()} cases
          </div>
          <Histogram
            bins={histogram(times, 24)}
            formatX={(x) => formatTime(x, timeUnit)}
            unit="cases"
            width={320}
            height={150}
            markers={[{ x: value, label: AGGREGATION_LABELS[aggregation] }]}
            ariaLabel={`Distribution of time from ${from} to ${to}`}
          />
        </div>
      )}
    </div>
  );
}
