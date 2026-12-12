/**
 * The process graph wired to the mining store, with its phase legend.
 */
import { useMemo } from 'react';
import { ProcessGraph } from '@/components/graph/ProcessGraph';
import { useProcessAnimation } from '@/components/graph/useProcessAnimation';
import { LEGEND_PHASES, phaseOf } from '@/mining/activities';
import { selectGraphView } from '@/mining/graph-view';
import type { Case } from '@/mining/types';
import { useMiningStore } from '@/store/mining-store';

const NO_CASES: Case[] = [];

export function useGraphView() {
  const model = useMiningStore((s) => s.model);
  const activityLevel = useMiningStore((s) => s.activityLevel);
  const connectionLevel = useMiningStore((s) => s.connectionLevel);
  return useMemo(
    () => (model ? selectGraphView(model.dfg, model.happyPath, activityLevel, connectionLevel) : null),
    [model, activityLevel, connectionLevel],
  );
}

export function ExplorerGraph() {
  const view = useGraphView();
  const kpi = useMiningStore((s) => s.kpi);
  const aggregation = useMiningStore((s) => s.aggregation);
  const timeUnit = useMiningStore((s) => s.timeUnit);
  const selection = useMiningStore((s) => s.selection);
  const select = useMiningStore((s) => s.select);
  const highlightPath = useMiningStore((s) => s.highlightPath);
  const cases = useMiningStore((s) => s.model?.eventLog.cases) ?? NO_CASES;
  const animation = useProcessAnimation(cases);

  const phases = useMemo(() => {
    const present = new Set(view?.nodes.map((n) => phaseOf(n.activity).id));
    return LEGEND_PHASES.filter((p) => present.has(p.id));
  }, [view]);

  if (!view) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        Simulating clinic sessions…
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <ProcessGraph
        nodes={view.nodes}
        edges={view.edges}
        kpi={kpi}
        aggregation={aggregation}
        timeUnit={timeUnit}
        selection={selection}
        onSelect={select}
        topInset={48}
        bottomInset={44}
        highlightPath={highlightPath}
        overlay={animation.overlay}
      />
      {animation.controls}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-4 gap-y-1 rounded-md bg-white/85 px-2.5 py-1.5 text-xs text-slate-600">
        {phases.map((p) => (
          <span key={p.id} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
            {p.label}
          </span>
        ))}
        <span className="text-slate-500">Line width = number of cases</span>
      </div>
    </div>
  );
}
