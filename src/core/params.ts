/**
 * Helpers for deriving simulation scenarios from a base parameter set.
 */
import type { SimulationParams } from './simulation';

/**
 * The same clinic with `count` clinical teams.
 *
 * The scheduler reads the actor lists, not the `num*` counters, so a scenario
 * has to change `actors.clinicalTeams` itself. Teams are added or removed at
 * the end of the list; patients whose preferred team no longer exists fall
 * back to no preference.
 */
export function withClinicalTeams(params: SimulationParams, count: number): SimulationParams {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`Clinical team count must be a positive integer, got ${count}`);
  }
  const existing = params.actors.clinicalTeams;
  const clinicalTeams = Array.from(
    { length: count },
    (_, i) => existing[i] ?? { id: `ClinicalTeam-${i + 1}` },
  );
  const ids = new Set(clinicalTeams.map((t) => t.id));
  return {
    ...params,
    numClinicalTeams: count,
    actors: {
      ...params.actors,
      clinicalTeams,
      patients: params.actors.patients.map((p) =>
        p.preferredClinicalTeam === 'None' || ids.has(p.preferredClinicalTeam)
          ? p
          : { ...p, preferredClinicalTeam: 'None' },
      ),
    },
  };
}
