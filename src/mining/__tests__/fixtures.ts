import { setRandomSeed } from '@/core/math';
import { Scheduler } from '@/core/scheduler';
import { Simulation, type SimulationParams } from '@/core/simulation';
import { toCase, patientTraces } from '../event-log';
import type { EventLog, PatientTrace } from '../types';
import exampleParams from '../../../example.json';

export const params = exampleParams as SimulationParams;

/** One deterministic clinic session (seed 42, example parameters). */
export function seededTraces(seed = 42): PatientTrace[] {
  setRandomSeed(seed);
  const sim = new Simulation();
  sim.run(params, new Scheduler());
  return patientTraces(sim.actors);
}

/** Hand-written log: each string is a case, letters are activities one minute apart, each lasting a minute. */
export function logOf(...sequences: string[]): EventLog {
  return {
    cases: sequences.map((seq, i) =>
      toCase(
        `c${i + 1}`,
        seq.split('').map((activity, t) => ({ caseId: `c${i + 1}`, activity, timestamp: t })),
        seq.length,
      ),
    ),
  };
}
