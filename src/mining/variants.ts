/**
 * Process variants: the distinct end-to-end activity sequences in a log.
 */
import type { EventLog, Variant } from './types';

/** Variants sorted by frequency (descending), numbered #1, #2, … in that order. */
export function extractVariants(eventLog: EventLog): Variant[] {
  const byKey = new Map<string, { activities: string[]; caseIds: string[] }>();

  for (const c of eventLog.cases) {
    const existing = byKey.get(c.variant);
    if (existing) {
      existing.caseIds.push(c.id);
    } else {
      byKey.set(c.variant, { activities: c.events.map((e) => e.activity), caseIds: [c.id] });
    }
  }

  const totalCases = eventLog.cases.length;
  return Array.from(byKey.values())
    .sort((a, b) => b.caseIds.length - a.caseIds.length)
    .map((v, i) => ({
      id: `#${i + 1}`,
      activities: v.activities,
      frequency: v.caseIds.length,
      caseIds: v.caseIds,
      percentage: totalCases > 0 ? (v.caseIds.length / totalCases) * 100 : 0,
    }));
}
