/**
 * Process phases and the activity → phase mapping.
 *
 * This is the single source of truth for which phase an activity belongs to
 * and what colour it wears. Both event-log extractors register their
 * activities here, so the graph, the variant list and the legend can never
 * disagree.
 *
 * The five hues are the validated categorical order (orange, blue, aqua,
 * violet, magenta); intake is a neutral because it brackets the process
 * rather than being a stage to compare.
 */
export type PhaseId = 'intake' | 'waiting' | 'team' | 'handoff' | 'attending' | 'optional' | 'terminal';

export interface Phase {
  id: PhaseId;
  label: string;
  color: string;
}

export const PHASES: Record<PhaseId, Phase> = {
  intake: { id: 'intake', label: 'Check-in / check-out', color: '#7a8794' },
  waiting: { id: 'waiting', label: 'Waiting', color: '#f47230' },
  team: { id: 'team', label: 'Clinical team', color: '#257de0' },
  handoff: { id: 'handoff', label: 'Team–attending handoff', color: '#00b894' },
  attending: { id: 'attending', label: 'Attending', color: '#6a4ce2' },
  optional: { id: 'optional', label: 'Optional step', color: '#ee7fac' },
  terminal: { id: 'terminal', label: 'Start / end', color: '#1f2937' },
};

/** Phases shown in legends, in process order. */
export const LEGEND_PHASES: Phase[] = [
  PHASES.intake, PHASES.waiting, PHASES.team, PHASES.handoff, PHASES.attending, PHASES.optional,
];

export const PROCESS_START = 'Process Start';
export const PROCESS_END = 'Process End';

const ACTIVITY_PHASE: Record<string, PhaseId> = {
  [PROCESS_START]: 'terminal',
  [PROCESS_END]: 'terminal',

  // Simulation states (the five-step model plus its waits)
  'Check in': 'intake',
  'Wait for preferred team': 'waiting',
  'Wait for any team': 'waiting',
  'Clinical team meeting': 'team',
  'Wait for attending': 'waiting',
  'Attending meeting': 'attending',
  'Check out': 'intake',

  // Decomposed (illustrative) activities
  'Registration': 'intake',
  'Vitals & Triage': 'intake',
  'Waiting Room': 'waiting',
  'Queue Reassignment': 'waiting',
  'History Taking': 'team',
  'Physical Examination': 'team',
  'Clinical Assessment': 'team',
  'Care Planning': 'team',
  'Chart Review': 'team',
  'Medication Reconciliation': 'team',
  'Progress Assessment': 'team',
  'Chief Complaint': 'team',
  'Focused Examination': 'team',
  'Treatment Plan': 'team',
  'Lab Order': 'optional',
  'Medication Adjustment': 'optional',
  'Imaging Order': 'optional',
  'CT-Attending Handoff': 'handoff',
  'Case Discussion': 'handoff',
  'Case Presentation': 'attending',
  'Attending Examination': 'attending',
  'Collaborative Planning': 'attending',
  'Case Update': 'attending',
  'Joint Assessment': 'attending',
  'Follow-up Plan': 'attending',
  'Quick Review': 'attending',
  'Focused Treatment': 'attending',
  'Additional Workup': 'optional',
  'Re-examination': 'optional',
  'Specialist Referral': 'optional',
  'Discharge Instructions': 'intake',
  'Social Work Consult': 'optional',
  'Follow-up Scheduling': 'intake',
};

export function phaseOf(activity: string): Phase {
  return PHASES[ACTIVITY_PHASE[activity] ?? 'optional'];
}

export function isTerminal(activity: string): boolean {
  return activity === PROCESS_START || activity === PROCESS_END;
}
