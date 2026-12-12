/**
 * Case filters: the selections a user makes by clicking an activity or a
 * connection in the process explorer ("cases flowing through …").
 */
import type { Case, EventLog } from './types';

export type ActivityFilterMode = 'flow_through' | 'not_flow_through' | 'start_with' | 'end_with';
export type EdgeFilterMode = 'with' | 'without';

export type CaseFilter =
  | { kind: 'activity'; activity: string; mode: ActivityFilterMode }
  | { kind: 'edge'; source: string; target: string; mode: EdgeFilterMode }
  | { kind: 'variants'; variantKeys: string[]; label: string };

export const ACTIVITY_FILTER_LABELS: Record<ActivityFilterMode, string> = {
  flow_through: 'flow through',
  not_flow_through: "don't flow through",
  start_with: 'start with',
  end_with: 'end with',
};

export function matchesFilter(c: Case, filter: CaseFilter): boolean {
  const events = c.events;
  switch (filter.kind) {
    case 'activity': {
      switch (filter.mode) {
        case 'flow_through':
          return events.some((e) => e.activity === filter.activity);
        case 'not_flow_through':
          return !events.some((e) => e.activity === filter.activity);
        case 'start_with':
          return events.length > 0 && events[0].activity === filter.activity;
        case 'end_with':
          return events.length > 0 && events[events.length - 1].activity === filter.activity;
      }
      break;
    }
    case 'edge': {
      let found = false;
      for (let i = 0; i + 1 < events.length; i++) {
        if (events[i].activity === filter.source && events[i + 1].activity === filter.target) {
          found = true;
          break;
        }
      }
      return filter.mode === 'with' ? found : !found;
    }
    case 'variants':
      return filter.variantKeys.includes(c.variant);
  }
  return true;
}

/** Cases matching every filter (filters combine with AND). */
export function applyFilters(eventLog: EventLog, filters: CaseFilter[]): EventLog {
  if (filters.length === 0) return eventLog;
  return { cases: eventLog.cases.filter((c) => filters.every((f) => matchesFilter(c, f))) };
}

export function describeFilter(filter: CaseFilter): string {
  switch (filter.kind) {
    case 'activity':
      return `Cases that ${ACTIVITY_FILTER_LABELS[filter.mode]} “${filter.activity}”`;
    case 'edge':
      return `Cases ${filter.mode} ${filter.source} → ${filter.target}`;
    case 'variants':
      return filter.label;
  }
}
