/**
 * Headline findings computed from Monte Carlo results.
 *
 * Every number and every verdict shown in the dashboard narrative comes from
 * here, so the prose can never drift away from what the simulation produced.
 */
import type { MonteCarloResults } from '@/types/monte-carlo';

export interface ScenarioSummary {
  numSessions: number;
  numClinicalTeams: number;
  numAttendings: number;
  numPatients: number;
  /** Minutes after opening. */
  targetTime: number;
  medianClinicEnd: number;
  p95ClinicEnd: number;
  /** Share of sessions (0–1) that end after the target time. */
  overrunShare: number;
  /** Mean minutes per patient encounter. */
  meanWaitForTeam: number;
  meanWaitForAttending: number;
  meanTimeInClinic: number;
  /** Mean share (0–1) of encounters seen by the preferred clinical team. */
  preferredTeamShare: number;
}

export function summarize(results: MonteCarloResults): ScenarioSummary {
  const { patients, times, params } = results;
  const perPatient = (pick: (p: MonteCarloResults['patients'][number]) => number) =>
    patients.length > 0 ? patients.reduce((s, p) => s + pick(p), 0) / patients.length : 0;

  let overruns = 0;
  for (let i = 0; i < times.samples.length; i++) {
    if (times.samples[i] > params.targetTime) overruns++;
  }

  return {
    numSessions: results.numSessions,
    numClinicalTeams: results.clinicalTeams.length,
    numAttendings: results.attendings.length,
    numPatients: patients.length,
    targetTime: params.targetTime,
    medianClinicEnd: times.pct50,
    p95ClinicEnd: times.pct95,
    overrunShare: times.samples.length > 0 ? overruns / times.samples.length : 0,
    meanWaitForTeam: perPatient((p) => p.waitingForClinicalTeam.mean),
    meanWaitForAttending: perPatient((p) => p.waitingForAttending.mean),
    meanTimeInClinic: perPatient((p) => p.totalTimeInClinic.mean),
    preferredTeamShare: perPatient((p) => p.seenByPreferredClinicalTeam) / 100,
  };
}

export type Bottleneck = 'team' | 'attending' | 'none';

/** Which queue costs patients more time on average. */
export function bottleneckOf(summary: ScenarioSummary): Bottleneck {
  const { meanWaitForTeam: team, meanWaitForAttending: attending } = summary;
  if (Math.max(team, attending) < NEGLIGIBLE_MINUTES) return 'none';
  return attending >= team ? 'attending' : 'team';
}

/** Differences smaller than this (minutes) are treated as "no real change". */
export const NEGLIGIBLE_MINUTES = 2;

export type Direction = 'lower' | 'higher' | 'flat';

export interface Delta {
  base: number;
  alt: number;
  diff: number;
  direction: Direction;
}

export interface Comparison {
  base: ScenarioSummary;
  alt: ScenarioSummary;
  clinicEnd: Delta;
  waitForTeam: Delta;
  waitForAttending: Delta;
  timeInClinic: Delta;
}

function delta(base: number, alt: number): Delta {
  const diff = alt - base;
  return {
    base,
    alt,
    diff,
    direction: Math.abs(diff) < NEGLIGIBLE_MINUTES ? 'flat' : diff < 0 ? 'lower' : 'higher',
  };
}

export function compare(base: MonteCarloResults, alt: MonteCarloResults): Comparison {
  const b = summarize(base);
  const a = summarize(alt);
  return {
    base: b,
    alt: a,
    clinicEnd: delta(b.medianClinicEnd, a.medianClinicEnd),
    waitForTeam: delta(b.meanWaitForTeam, a.meanWaitForTeam),
    waitForAttending: delta(b.meanWaitForAttending, a.meanWaitForAttending),
    timeInClinic: delta(b.meanTimeInClinic, a.meanTimeInClinic),
  };
}

/** Whole minutes with an explicit sign, e.g. "−12 min", "+3 min", "±0 min". */
export function formatDelta(diff: number): string {
  const rounded = Math.round(diff);
  if (rounded === 0) return '±0 min';
  return `${rounded < 0 ? '−' : '+'}${Math.abs(rounded)} min`;
}
