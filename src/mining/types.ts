/**
 * Process mining data types.
 */

/** The slice of a simulated patient that event-log extraction needs. */
export interface PatientTrace {
  id: string;
  caseType: string;
  timeline: { stateCode: number; start: number; end: number | null }[];
}

export interface ProcessEvent {
  caseId: string;
  activity: string;
  /** Minutes since clinic open at which the activity started. */
  timestamp: number;
}

export interface Case {
  id: string;
  events: ProcessEvent[];
  /** Activity sequence joined into a key; equal keys mean equal variants. */
  variant: string;
  /** When the last activity finished (minutes after opening). */
  end: number;
}

export interface EventLog {
  cases: Case[];
}

export interface DFGNode {
  activity: string;
  /** Number of events (an activity repeated within a case counts each time). */
  frequency: number;
}

export interface DFGEdge {
  source: string;
  target: string;
  frequency: number;
  /** Start-to-start time between the two activities, one entry per traversal. */
  throughputTimes: number[];
}

export interface DirectlyFollowsGraph {
  nodes: DFGNode[];
  edges: DFGEdge[];
}

export interface Variant {
  id: string;
  activities: string[];
  frequency: number;
  caseIds: string[];
  percentage: number;
}

export type AggregationMethod = 'median' | 'mean' | 'trimmed_mean' | 'max' | 'min';
export type TimeUnit = 'hours' | 'minutes' | 'seconds';
export type ActivityMetric = 'flow_through' | 'not_flow_through' | 'start_with' | 'end_with';
export type KpiType = 'frequency' | 'throughput_time';

export function edgeKey(source: string, target: string): string {
  return `${source}→${target}`;
}
