/**
 * Analysis: one process-mining workspace. The graph stays in the centre;
 * the side panel switches between explorer controls, variants, throughput
 * times and activity coverage, all describing the same (filtered) cases.
 */
import { useState } from 'react';
import { ActivitiesPanel } from '@/components/analysis/ActivitiesPanel';
import { ExplorerGraph } from '@/components/analysis/ExplorerGraph';
import { ExplorerPanel } from '@/components/analysis/ExplorerPanel';
import { SelectionCard } from '@/components/analysis/SelectionCard';
import { ThroughputPanel, type ActivityPair } from '@/components/analysis/ThroughputPanel';
import { VariantsPanel } from '@/components/analysis/VariantsPanel';
import { SegmentedControl } from '@/components/ui';
import { describeFilter } from '@/mining/filters';
import { useMiningStore, type ModelDetail } from '@/store/mining-store';
import { TRACE_SESSIONS } from '@/store/simulation-store';

type Tab = 'explore' | 'variants' | 'throughput' | 'activities';
const TABS: { id: Tab; label: string }[] = [
  { id: 'explore', label: 'Explore' },
  { id: 'variants', label: 'Variants' },
  { id: 'throughput', label: 'Throughput' },
  { id: 'activities', label: 'Activities' },
];

export function AnalysisPage() {
  const model = useMiningStore((s) => s.model);
  const fullLog = useMiningStore((s) => s.fullLog);
  const detail = useMiningStore((s) => s.detail);
  const setDetail = useMiningStore((s) => s.setDetail);
  const filters = useMiningStore((s) => s.filters);
  const removeFilter = useMiningStore((s) => s.removeFilter);
  const clearFilters = useMiningStore((s) => s.clearFilters);

  const [tab, setTab] = useState<Tab>('explore');
  const [pair, setPair] = useState<ActivityPair | null>(null);

  const shown = model?.eventLog.cases.length ?? 0;
  const total = fullLog?.cases.length ?? 0;

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-200 bg-white px-5 py-3">
        <div>
          <h1 className="text-base font-semibold text-slate-900">Process explorer</h1>
          <p className="text-xs text-slate-500">
            {total === 0
              ? 'Simulating…'
              : `${shown.toLocaleString()}${shown !== total ? ` of ${total.toLocaleString()}` : ''} patient visits from ${TRACE_SESSIONS.toLocaleString()} simulated sessions`}
          </p>
        </div>
        <SegmentedControl<ModelDetail>
          label="Model detail"
          value={detail}
          onChange={setDetail}
          options={[
            { value: 'states', label: 'Simulated states' },
            { value: 'decomposed', label: 'Decomposed (illustrative)' },
          ]}
        />
        {filters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {filters.map((f, i) => (
              <span key={i} className="flex items-center gap-1 rounded-full bg-blue-50 py-1 pl-3 pr-1 text-xs text-blue-900 ring-1 ring-blue-200">
                {describeFilter(f)}
                <button
                  type="button"
                  aria-label={`Remove filter: ${describeFilter(f)}`}
                  onClick={() => removeFilter(i)}
                  className="rounded-full p-1 hover:bg-blue-100"
                >
                  <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                    <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
                  </svg>
                </button>
              </span>
            ))}
            {filters.length > 1 && (
              <button type="button" onClick={clearFilters} className="text-xs text-slate-600 underline hover:text-slate-900">
                Clear all
              </button>
            )}
          </div>
        )}
      </header>

      {detail === 'decomposed' && (
        <p className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs leading-relaxed text-amber-900">
          <strong>Illustrative view.</strong> The simulator models six patient states. This view splits each simulated
          phase into named sub-steps by case type and adds optional steps (labs, imaging, referrals) at assumed rates.
          Phase timing and case mix come from the simulation; the sub-steps and their frequencies are assumptions, not
          findings.
        </p>
      )}

      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1 bg-slate-50">
          <ExplorerGraph />
          <SelectionCard
            onShowThroughput={(p) => {
              setPair(p);
              setTab('throughput');
            }}
          />
        </div>

        <aside className="flex w-[22rem] shrink-0 flex-col border-l border-slate-200 bg-white">
          <div role="tablist" aria-label="Analysis panels" className="flex border-b border-slate-200 px-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`-mb-px border-b-2 px-3 py-2.5 text-sm transition-colors ${
                  tab === t.id
                    ? 'border-blue-600 font-medium text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto p-4">
            {tab === 'explore' && <ExplorerPanel />}
            {tab === 'variants' && <VariantsPanel />}
            {tab === 'throughput' && <ThroughputPanel pair={pair} onPairChange={setPair} />}
            {tab === 'activities' && <ActivitiesPanel />}
          </div>
        </aside>
      </div>
    </div>
  );
}
