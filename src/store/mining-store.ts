/**
 * Process-explorer state: the mined model plus everything the user can
 * change about how it is viewed.
 */
import { create } from 'zustand';
import { extractEnrichedEventLog } from '@/mining/enriched-event-log';
import { extractEventLog } from '@/mining/event-log';
import { applyFilters, type CaseFilter } from '@/mining/filters';
import { buildProcessModel, type ProcessModel } from '@/mining/model';
import type { AggregationMethod, EventLog, KpiType, PatientTrace, TimeUnit } from '@/mining/types';

/** 'states' mines what the simulator tracks; 'decomposed' is the illustrative refinement. */
export type ModelDetail = 'states' | 'decomposed';

export type Selection =
  | { kind: 'activity'; activity: string }
  | { kind: 'edge'; source: string; target: string };

interface MiningState {
  traces: PatientTrace[];
  detail: ModelDetail;
  filters: CaseFilter[];
  /** All cases at the current detail level, before filters. */
  fullLog: EventLog | null;
  /** Model of the cases that pass the filters. */
  model: ProcessModel | null;

  /** 0–1 slider positions; see `selectGraphView`. */
  activityLevel: number;
  connectionLevel: number;
  kpi: KpiType;
  aggregation: AggregationMethod;
  timeUnit: TimeUnit;
  selection: Selection | null;
  /** Activity sequence to emphasise in the graph (e.g. a hovered variant). */
  highlightPath: string[] | null;

  setTraces: (traces: PatientTrace[]) => void;
  setDetail: (detail: ModelDetail) => void;
  addFilter: (filter: CaseFilter) => void;
  removeFilter: (index: number) => void;
  clearFilters: () => void;
  setActivityLevel: (level: number) => void;
  setConnectionLevel: (level: number) => void;
  setKpi: (kpi: KpiType) => void;
  setAggregation: (method: AggregationMethod) => void;
  setTimeUnit: (unit: TimeUnit) => void;
  select: (selection: Selection | null) => void;
  setHighlightPath: (path: string[] | null) => void;
}

function derive(traces: PatientTrace[], detail: ModelDetail, filters: CaseFilter[]) {
  if (traces.length === 0) return { fullLog: null, model: null };
  const fullLog = detail === 'states' ? extractEventLog(traces) : extractEnrichedEventLog(traces);
  return { fullLog, model: buildProcessModel(applyFilters(fullLog, filters)) };
}

export const useMiningStore = create<MiningState>((set, get) => ({
  traces: [],
  detail: 'states',
  filters: [],
  fullLog: null,
  model: null,
  activityLevel: 1,
  connectionLevel: 1,
  kpi: 'frequency',
  aggregation: 'median',
  timeUnit: 'minutes',
  selection: null,
  highlightPath: null,

  setTraces: (traces) =>
    set({ traces, filters: [], selection: null, ...derive(traces, get().detail, []) }),

  // Activities differ between detail levels, so filters and selection cannot carry over.
  // The decomposed graph is large; open it on its happy path like Celonis does.
  setDetail: (detail) =>
    set({
      detail,
      filters: [],
      selection: null,
      activityLevel: detail === 'states' ? 1 : 0,
      connectionLevel: detail === 'states' ? 1 : 0,
      ...derive(get().traces, detail, []),
    }),

  addFilter: (filter) => {
    const filters = [...get().filters, filter];
    set({ filters, selection: null, ...derive(get().traces, get().detail, filters) });
  },
  removeFilter: (index) => {
    const filters = get().filters.filter((_, i) => i !== index);
    set({ filters, selection: null, ...derive(get().traces, get().detail, filters) });
  },
  clearFilters: () => set({ filters: [], selection: null, ...derive(get().traces, get().detail, []) }),

  setActivityLevel: (activityLevel) => set({ activityLevel }),
  setConnectionLevel: (connectionLevel) => set({ connectionLevel }),
  setKpi: (kpi) => set({ kpi }),
  setAggregation: (aggregation) => set({ aggregation }),
  setTimeUnit: (timeUnit) => set({ timeUnit }),
  select: (selection) => set({ selection }),
  setHighlightPath: (highlightPath) => set({ highlightPath }),
}));
