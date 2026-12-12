/**
 * What the user clicked in the graph, with the Celonis-style follow-ups:
 * filter the analysis to (or away from) the cases behind that selection.
 */
import { Button } from '@/components/ui';
import { isTerminal, phaseOf } from '@/mining/activities';
import { ACTIVITY_FILTER_LABELS, matchesFilter, type ActivityFilterMode, type CaseFilter } from '@/mining/filters';
import { aggregate, formatTime } from '@/mining/throughput';
import { useMiningStore } from '@/store/mining-store';
import type { ActivityPair } from './ThroughputPanel';

export function SelectionCard({ onShowThroughput }: { onShowThroughput: (pair: ActivityPair) => void }) {
  const model = useMiningStore((s) => s.model);
  const selection = useMiningStore((s) => s.selection);
  const select = useMiningStore((s) => s.select);
  const addFilter = useMiningStore((s) => s.addFilter);
  const timeUnit = useMiningStore((s) => s.timeUnit);

  if (!model || !selection) return null;
  const cases = model.eventLog.cases;
  const count = (filter: CaseFilter) => cases.filter((c) => matchesFilter(c, filter)).length;
  const share = (n: number) => (cases.length > 0 ? `${((n / cases.length) * 100).toFixed(0)}%` : '—');

  let title: React.ReactNode;
  let facts: { label: string; value: string }[];
  let actions: { label: string; filter: CaseFilter; n: number }[];
  let extra: React.ReactNode = null;

  if (selection.kind === 'activity') {
    const { activity } = selection;
    const node = model.dfg.nodes.find((n) => n.activity === activity);
    if (!node) return null;
    if (isTerminal(activity)) {
      title = activity;
      facts = [{ label: 'Cases', value: node.frequency.toLocaleString() }];
      actions = [];
    } else {
      const modes: ActivityFilterMode[] = ['flow_through', 'not_flow_through', 'start_with', 'end_with'];
      actions = modes.map((mode) => {
        const filter: CaseFilter = { kind: 'activity', activity, mode };
        return { label: ACTIVITY_FILTER_LABELS[mode], filter, n: count(filter) };
      });
      title = (
        <span className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: phaseOf(activity).color }} />
          {activity}
        </span>
      );
      facts = [
        { label: 'Events', value: node.frequency.toLocaleString() },
        { label: 'Cases', value: `${actions[0].n.toLocaleString()} (${share(actions[0].n)})` },
        { label: 'Phase', value: phaseOf(activity).label },
      ];
    }
  } else {
    const { source, target } = selection;
    const edge = model.dfg.edges.find((e) => e.source === source && e.target === target);
    if (!edge) return null;
    const outflow = model.dfg.edges.filter((e) => e.source === source).reduce((s, e) => s + e.frequency, 0);
    const terminal = isTerminal(source) || isTerminal(target);
    const withFilter: CaseFilter = { kind: 'edge', source, target, mode: 'with' };
    const withoutFilter: CaseFilter = { kind: 'edge', source, target, mode: 'without' };
    title = `${source} → ${target}`;
    facts = [
      { label: 'Traversals', value: edge.frequency.toLocaleString() },
      { label: `Share of what leaves ${source}`, value: `${((edge.frequency / outflow) * 100).toFixed(0)}%` },
      ...(terminal ? [] : [{ label: 'Median time', value: formatTime(aggregate(edge.throughputTimes, 'median'), timeUnit) }]),
    ];
    actions = terminal
      ? []
      : [
          { label: 'with this connection', filter: withFilter, n: count(withFilter) },
          { label: 'without this connection', filter: withoutFilter, n: count(withoutFilter) },
        ];
    if (!terminal) {
      extra = <Button onClick={() => onShowThroughput({ from: source, to: target })}>See time distribution</Button>;
    }
  }

  return (
    <div className="absolute left-3 top-3 w-80 max-w-[calc(100%-5rem)] rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <button
          type="button"
          aria-label="Clear selection"
          onClick={() => select(null)}
          className="-mr-1 -mt-1 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.75" aria-hidden>
            <path d="M2 2l10 10M12 2L2 12" />
          </svg>
        </button>
      </div>
      <dl className="mt-3 space-y-1.5">
        {facts.map((f) => (
          <div key={f.label} className="flex justify-between gap-3 text-sm">
            <dt className="text-slate-500">{f.label}</dt>
            <dd className="text-right font-medium tabular-nums text-slate-900">{f.value}</dd>
          </div>
        ))}
      </dl>
      {actions.length > 0 && (
        <div className="mt-4 border-t border-slate-200 pt-3">
          <div className="mb-1.5 text-xs font-medium text-slate-500">Filter to cases that…</div>
          <div className="space-y-1">
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                disabled={a.n === 0 || a.n === cases.length}
                title={a.n === cases.length ? 'Every case already matches' : a.n === 0 ? 'No case matches' : undefined}
                onClick={() => addFilter(a.filter)}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent"
              >
                <span>{a.label}</span>
                <span className="tabular-nums text-slate-500">
                  {a.n.toLocaleString()} · {share(a.n)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      {extra && <div className="mt-3">{extra}</div>}
    </div>
  );
}
