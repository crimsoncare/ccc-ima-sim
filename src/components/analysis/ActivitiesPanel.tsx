/**
 * Activities tab: share of cases that flow through / avoid / start with /
 * end with each activity. Click a row to select the activity in the graph.
 */
import { useMemo, useState } from 'react';
import { BarRow, FieldLabel, Select } from '@/components/ui';
import { phaseOf } from '@/mining/activities';
import { computeActivityStats } from '@/mining/activity-stats';
import type { ActivityMetric } from '@/mining/types';
import { useMiningStore } from '@/store/mining-store';

const METRICS: { value: ActivityMetric; label: string }[] = [
  { value: 'flow_through', label: 'Cases that flow through' },
  { value: 'not_flow_through', label: 'Cases that don’t flow through' },
  { value: 'start_with', label: 'Cases that start with' },
  { value: 'end_with', label: 'Cases that end with' },
];

export function ActivitiesPanel() {
  const model = useMiningStore((s) => s.model);
  const selection = useMiningStore((s) => s.selection);
  const select = useMiningStore((s) => s.select);
  const [metric, setMetric] = useState<ActivityMetric>('flow_through');

  const stats = useMemo(() => (model ? computeActivityStats(model.eventLog, metric) : []), [model, metric]);
  if (!model) return null;

  return (
    <div>
      <FieldLabel>Metric</FieldLabel>
      <Select label="Activity metric" value={metric} options={METRICS} onChange={setMetric} />
      <ul className="mt-4 space-y-1">
        {stats.map((s) => {
          const isSelected = selection?.kind === 'activity' && selection.activity === s.activity;
          return (
            <li key={s.activity}>
              <button
                type="button"
                onClick={() => select(isSelected ? null : { kind: 'activity', activity: s.activity })}
                className={`w-full rounded-md px-2 py-2 text-left transition-colors ${
                  isSelected ? 'bg-blue-50 ring-1 ring-blue-500' : 'hover:bg-slate-50'
                }`}
              >
                <BarRow
                  label={
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: phaseOf(s.activity).color }}
                      />
                      {s.activity}
                    </span>
                  }
                  value={`${s.percentage.toFixed(0)}% · ${s.count.toLocaleString()}`}
                  share={s.percentage / 100}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
