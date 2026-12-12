/**
 * Monte Carlo driver: runs many clinic sessions and aggregates per-actor
 * statistics. Pure (no worker globals) so it can be unit-tested directly.
 */
import { StateCodes } from '@/core/actor';
import { getStats } from '@/core/math';
import { Scheduler } from '@/core/scheduler';
import { Simulation, type SimulationParams } from '@/core/simulation';
import type { PatientTrace } from '@/mining/types';
import type { MonteCarloResults } from '@/types/monte-carlo';

const S = StateCodes;

export function runMonteCarlo(
  params: SimulationParams,
  numSessions: number,
  traceSessions = 0,
): MonteCarloResults {
  const sim = new Simulation();
  const scheduler = new Scheduler();

  const times = new Float64Array(numSessions);
  const traces: PatientTrace[] = [];
  // samples[actorIndex][metric] = one value per session
  let samples: Record<string, Float64Array>[] = [];
  let preferred: { team: number; attending: number }[] = [];

  for (let i = 0; i < numSessions; i++) {
    sim.run(params, scheduler);
    times[i] = sim.time;

    if (i === 0) {
      samples = sim.actors.map(() => ({}));
      preferred = sim.actors.map(() => ({ team: 0, attending: 0 }));
    }

    sim.actors.forEach((actor, j) => {
      const record = (metric: string, value: number) => {
        (samples[j][metric] ??= new Float64Array(numSessions))[i] = value;
      };
      // A state the actor never entered this session is zero minutes, not missing.
      const inState = (...codes: number[]) =>
        codes.reduce((total, code) => total + (actor.timeInState[code] ?? 0), 0);

      if (actor.type === 'Patient') {
        record('totalTimeInClinic', actor.totalTimeInClinic ?? 0);
        record(
          'waitingForClinicalTeam',
          inState(S.PATIENT_WAITING_FOR_PREFERRED_CLINICAL_TEAM, S.PATIENT_WAITING_FOR_ANY_CLINICAL_TEAM),
        );
        record('waitingForAttending', inState(S.PATIENT_WAITING_FOR_ATTENDING));
        if (actor.seenByPreferredClinicalTeam) preferred[j].team++;
        if (actor.seenByPreferredAttending) preferred[j].attending++;
        if (i < traceSessions) {
          traces.push({
            id: `${actor.id}@${i + 1}`,
            caseType: actor.caseType ?? 'uc',
            timeline: actor.timeline.map((t) => ({ ...t })),
          });
        }
      } else if (actor.type === 'ClinicalTeam') {
        record('patientsSeen', actor.patientsSeen?.length ?? 0);
        record('waitingForPatient', inState(S.CLINICAL_TEAM_WAITING_FOR_PATIENT));
        record(
          'waitingForAttending',
          inState(S.CLINICAL_TEAM_WAITING_FOR_PREFERRED_ATTENDING, S.CLINICAL_TEAM_WAITING_FOR_ANY_ATTENDING),
        );
      } else {
        record('patientsSeen', actor.patientsSeen?.length ?? 0);
        record('waitingForClinicalTeam', inState(S.ATTENDING_WAITING_FOR_CLINICAL_TEAM));
      }
    });
  }

  const results: MonteCarloResults = {
    numSessions,
    params,
    times: getStats(times),
    patients: [],
    clinicalTeams: [],
    attendings: [],
    traces,
    traceSessions: Math.min(traceSessions, numSessions),
  };

  sim.actors.forEach((actor, j) => {
    const stats = (metric: string) => getStats(samples[j][metric] ?? new Float64Array(numSessions));
    if (actor.type === 'Patient') {
      results.patients.push({
        id: actor.id,
        label: `PT${actor.id.split('-')[1] ?? actor.id} · ${Simulation.formatTime(actor.appointmentTime ?? 0)}`,
        appointmentTime: actor.appointmentTime ?? 0,
        caseType: actor.caseType ?? 'uc',
        seenByPreferredClinicalTeam: (preferred[j].team / numSessions) * 100,
        seenByPreferredAttending: (preferred[j].attending / numSessions) * 100,
        totalTimeInClinic: stats('totalTimeInClinic'),
        waitingForClinicalTeam: stats('waitingForClinicalTeam'),
        waitingForAttending: stats('waitingForAttending'),
      });
    } else if (actor.type === 'ClinicalTeam') {
      results.clinicalTeams.push({
        id: actor.id,
        label: actor.id.replace('ClinicalTeam', 'CT'),
        patientsSeen: stats('patientsSeen'),
        waitingForPatient: stats('waitingForPatient'),
        waitingForAttending: stats('waitingForAttending'),
      });
    } else {
      results.attendings.push({
        id: actor.id,
        label: actor.id,
        patientsSeen: stats('patientsSeen'),
        waitingForClinicalTeam: stats('waitingForClinicalTeam'),
      });
    }
  });

  results.patients.sort((a, b) => a.appointmentTime - b.appointmentTime);
  return results;
}
