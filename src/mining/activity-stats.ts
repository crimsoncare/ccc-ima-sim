/**
 * Activity coverage: how many cases flow through, avoid, start with or end
 * with each activity.
 */
import { matchesFilter } from './filters';
import type { ActivityMetric, EventLog } from './types';

export interface ActivityStat {
  activity: string;
  count: number;
  totalCases: number;
  percentage: number;
}

/** One stat per activity in the log, sorted by count descending. */
export function computeActivityStats(
  eventLog: EventLog,
  metric: ActivityMetric = 'flow_through',
): ActivityStat[] {
  const totalCases = eventLog.cases.length;
  const activities = new Set<string>();
  for (const c of eventLog.cases) {
    for (const e of c.events) activities.add(e.activity);
  }

  return Array.from(activities, (activity) => {
    const count = eventLog.cases.filter((c) =>
      matchesFilter(c, { kind: 'activity', activity, mode: metric }),
    ).length;
    return {
      activity,
      count,
      totalCases,
      percentage: totalCases > 0 ? (count / totalCases) * 100 : 0,
    };
  }).sort((a, b) => b.count - a.count);
}
