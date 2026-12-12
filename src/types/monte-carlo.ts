/**
 * Monte Carlo result types shared by the worker and the UI.
 */
import type { Stats } from '@/core/math';
import type { SimulationParams } from '@/core/simulation';
import type { PatientTrace } from '@/mining/types';

export interface MCPatientResult {
  id: string;
  label: string;
  appointmentTime: number;
  caseType: string;
  /** Percentage (0–100) of sessions in which the patient saw their preferred provider. */
  seenByPreferredAttending: number;
  seenByPreferredClinicalTeam: number;
  totalTimeInClinic: Stats;
  waitingForClinicalTeam: Stats;
  waitingForAttending: Stats;
}

export interface MCClinicalTeamResult {
  id: string;
  label: string;
  patientsSeen: Stats;
  waitingForPatient: Stats;
  waitingForAttending: Stats;
}

export interface MCAttendingResult {
  id: string;
  label: string;
  patientsSeen: Stats;
  waitingForClinicalTeam: Stats;
}

export interface MonteCarloResults {
  numSessions: number;
  params: SimulationParams;
  /** Clinic end time, minutes after opening, one sample per session. */
  times: Stats;
  patients: MCPatientResult[];
  clinicalTeams: MCClinicalTeamResult[];
  attendings: MCAttendingResult[];
  /**
   * Patient timelines from the first sessions of this run, with case ids made
   * unique per session. This is the event data the process explorer mines.
   */
  traces: PatientTrace[];
  traceSessions: number;
}

export interface WorkerRequest {
  id: number;
  params: SimulationParams;
  numSessions: number;
  /** How many sessions to keep patient traces for. */
  traceSessions: number;
}

export type WorkerResponse =
  | { id: number; ok: true; results: MonteCarloResults }
  | { id: number; ok: false; error: string };
