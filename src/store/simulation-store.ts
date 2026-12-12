/**
 * Simulation state: parameters, one illustrative session, and the Monte
 * Carlo runs (baseline and the alternative staffing scenario).
 */
import { create } from 'zustand';
import type { Actor } from '@/core/actor';
import { withClinicalTeams } from '@/core/params';
import { Scheduler } from '@/core/scheduler';
import { Simulation, type SimulationParams } from '@/core/simulation';
import type { MonteCarloResults } from '@/types/monte-carlo';
import { runMonteCarloInWorker } from '@/workers/client';
import { useMiningStore } from './mining-store';
import exampleParams from '../../example.json';

/** Clinic sessions simulated per scenario. */
export const MC_SESSIONS = 10_000;
/** Sessions whose patient timelines are kept for process mining. */
export const TRACE_SESSIONS = 1_000;

export interface SimulationResult {
  actors: Actor[];
  time: number;
}

export type RunStatus = 'idle' | 'running' | 'done' | 'error';

interface SimulationState {
  params: SimulationParams;
  /** Clinical-team count of the alternative scenario. */
  altClinicalTeams: number;

  lastSimulation: SimulationResult | null;
  baseline: MonteCarloResults | null;
  alternative: MonteCarloResults | null;
  status: RunStatus;
  error: string | null;

  setParams: (params: SimulationParams) => void;
  setAltClinicalTeams: (count: number) => void;
  /** Simulate one session synchronously (it takes well under a millisecond). */
  runSimulation: () => void;
  /** Run baseline and alternative Monte Carlo in the worker. */
  runAnalysis: () => Promise<void>;
}

/** Identifies the latest analysis so results of superseded runs are dropped. */
let analysisToken = 0;

export const useSimulationStore = create<SimulationState>((set, get) => ({
  params: exampleParams as SimulationParams,
  altClinicalTeams: 6,
  lastSimulation: null,
  baseline: null,
  alternative: null,
  status: 'idle',
  error: null,

  setParams: (params) => {
    set({ params });
    get().runSimulation();
    void get().runAnalysis();
  },

  setAltClinicalTeams: (altClinicalTeams) => {
    set({ altClinicalTeams });
    void get().runAnalysis();
  },

  runSimulation: () => {
    try {
      const sim = new Simulation();
      sim.run(get().params, new Scheduler());
      set({ lastSimulation: { actors: sim.actors, time: sim.time }, error: null });
    } catch (e) {
      set({ error: errorMessage(e) });
    }
  },

  runAnalysis: async () => {
    const token = ++analysisToken;
    const { params, altClinicalTeams } = get();
    set({ status: 'running', error: null, baseline: null, alternative: null });
    try {
      const baseline = await runMonteCarloInWorker(params, MC_SESSIONS, TRACE_SESSIONS);
      if (token !== analysisToken) return;
      set({ baseline });
      useMiningStore.getState().setTraces(baseline.traces);

      const alternative = await runMonteCarloInWorker(
        withClinicalTeams(params, altClinicalTeams),
        MC_SESSIONS,
      );
      if (token !== analysisToken) return;
      set({ alternative, status: 'done' });
    } catch (e) {
      if (token !== analysisToken) return;
      set({ status: 'error', error: errorMessage(e) });
    }
  },
}));

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

/** Start the first simulation and analysis if nothing has run yet. */
export function ensureAnalysis(): void {
  const { lastSimulation, status, runSimulation, runAnalysis } = useSimulationStore.getState();
  if (!lastSimulation) runSimulation();
  if (status === 'idle') void runAnalysis();
}
