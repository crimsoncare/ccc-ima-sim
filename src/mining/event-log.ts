/**
 * Event log built directly from the simulator's patient states.
 *
 * Every activity here is a state the simulation actually tracks, so every
 * count and duration is a simulation output.
 */
import { StateCodes } from '@/core/actor';
import type { Case, EventLog, PatientTrace, ProcessEvent } from './types';

const ACTIVITY_NAMES: Record<number, string> = {
  [StateCodes.PATIENT_CHECKING_IN]: 'Check in',
  [StateCodes.PATIENT_WAITING_FOR_PREFERRED_CLINICAL_TEAM]: 'Wait for preferred team',
  [StateCodes.PATIENT_WAITING_FOR_ANY_CLINICAL_TEAM]: 'Wait for any team',
  [StateCodes.PATIENT_CLINICAL_TEAM_MEETING]: 'Clinical team meeting',
  [StateCodes.PATIENT_WAITING_FOR_ATTENDING]: 'Wait for attending',
  [StateCodes.PATIENT_ATTENDING_MEETING]: 'Attending meeting',
  [StateCodes.PATIENT_CHECKING_OUT]: 'Check out',
};

const WAITING_STATES = new Set<number>([
  StateCodes.PATIENT_WAITING_FOR_PREFERRED_CLINICAL_TEAM,
  StateCodes.PATIENT_WAITING_FOR_ANY_CLINICAL_TEAM,
  StateCodes.PATIENT_WAITING_FOR_ATTENDING,
]);

/** Waits shorter than this (minutes) are scheduling artefacts, not waits. */
export const MIN_WAIT = 1e-6;

export interface EventLogOptions {
  includeWaitingStates?: boolean;
}

export function extractEventLog(
  patients: PatientTrace[],
  { includeWaitingStates = true }: EventLogOptions = {},
): EventLog {
  const cases: Case[] = patients.map((patient) => {
    const events: ProcessEvent[] = [];
    for (const state of patient.timeline) {
      const activity = ACTIVITY_NAMES[state.stateCode];
      if (!activity || state.end === null) continue;
      if (!includeWaitingStates && WAITING_STATES.has(state.stateCode)) continue;
      // A zero-length wait means the patient never actually waited.
      if (WAITING_STATES.has(state.stateCode) && state.end - state.start < MIN_WAIT) continue;
      events.push({ caseId: patient.id, activity, timestamp: state.start });
    }
    return toCase(patient.id, events, lastEnd(patient));
  });
  return { cases };
}

export function toCase(id: string, events: ProcessEvent[], end: number): Case {
  return { id, events, variant: events.map((e) => e.activity).join(' > '), end };
}

/** When the patient's last recorded state finished. */
export function lastEnd(patient: PatientTrace): number {
  return patient.timeline.reduce((latest, t) => Math.max(latest, t.end ?? t.start), 0);
}

/** Pick the patients out of a finished simulation. */
export function patientTraces(
  actors: { type: string; id: string; caseType?: string; timeline: PatientTrace['timeline'] }[],
): PatientTrace[] {
  return actors
    .filter((a) => a.type === 'Patient')
    .map((a) => ({ id: a.id, caseType: a.caseType ?? 'uc', timeline: a.timeline }));
}
