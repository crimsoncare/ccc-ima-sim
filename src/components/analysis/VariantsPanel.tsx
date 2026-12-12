/**
 * Variants tab: every distinct end-to-end path, most common first.
 * Tick variants and filter the whole explorer down to them.
 */
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui';
import { phaseOf } from '@/mining/activities';
import { useMiningStore } from '@/store/mining-store';

const PAGE = 8;

export function VariantsPanel() {
  const model = useMiningStore((s) => s.model);
  const addFilter = useMiningStore((s) => s.addFilter);
  const setHighlightPath = useMiningStore((s) => s.setHighlightPath);
  // Never leave a path highlighted after this tab goes away.
  useEffect(() => () => setHighlightPath(null), [setHighlightPath]);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [visible, setVisible] = useState(PAGE);

  if (!model) return null;
  const { variants, eventLog } = model;
  if (variants.length === 0) return <p className="text-sm text-slate-500">No cases match the current filters.</p>;

  const picked = variants.filter((v) => checked.has(v.id));
  const pickedCases = picked.reduce((s, v) => s + v.frequency, 0);
  const maxFrequency = variants[0].frequency;

  const toggle = (id: string) => {
    const next = new Set(checked);
    if (!next.delete(id)) next.add(id);
    setChecked(next);
  };

  const applyFilter = () => {
    addFilter({
      kind: 'variants',
      variantKeys: picked.map((v) => v.activities.join(' > ')),
      label: picked.length === 1 ? `Variant ${picked[0].id}` : `${picked.length} variants`,
    });
    setChecked(new Set());
  };

  return (
    <div>
      <p className="text-sm text-slate-600">
        {variants.length.toLocaleString()} {variants.length === 1 ? 'variant' : 'variants'} across{' '}
        {eventLog.cases.length.toLocaleString()} cases. A variant is one exact sequence of activities. Hover one to trace it in the graph.
      </p>

      <div className="sticky top-0 z-10 -mx-4 mt-3 flex items-center justify-between gap-2 border-y border-slate-200 bg-white px-4 py-2">
        <span className="text-xs text-slate-600">
          {picked.length === 0
            ? 'Tick variants to filter to them'
            : `${picked.length} selected · ${((pickedCases / eventLog.cases.length) * 100).toFixed(0)}% of cases`}
        </span>
        <Button variant="primary" disabled={picked.length === 0} onClick={applyFilter}>
          Filter
        </Button>
      </div>

      <ul className="mt-3 space-y-2">
        {variants.slice(0, visible).map((v) => (
          <li key={v.id} onMouseEnter={() => setHighlightPath(v.activities)} onMouseLeave={() => setHighlightPath(null)}>
            <label
              className={`block cursor-pointer rounded-lg border p-3 transition-colors ${
                checked.has(v.id) ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={checked.has(v.id)}
                  onChange={() => toggle(v.id)}
                  className="accent-blue-600"
                />
                <span className="text-sm font-semibold text-slate-800">{v.id}</span>
                <span className="ml-auto text-sm tabular-nums text-slate-600">
                  {v.percentage.toFixed(1)}% · {v.frequency.toLocaleString()}
                </span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-blue-600" style={{ width: `${(v.frequency / maxFrequency) * 100}%` }} />
              </div>
              <ol className="mt-2.5 space-y-1">
                {v.activities.map((activity, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs text-slate-700">
                    <span
                      className="inline-block h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: phaseOf(activity).color }}
                    />
                    {activity}
                  </li>
                ))}
              </ol>
            </label>
          </li>
        ))}
      </ul>

      {visible < variants.length && (
        <div className="mt-3 text-center">
          <Button onClick={() => setVisible(visible + PAGE)}>
            Show {Math.min(PAGE, variants.length - visible)} more of {variants.length - visible}
          </Button>
        </div>
      )}
    </div>
  );
}
