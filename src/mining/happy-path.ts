/**
 * Happy path: the most frequent variant that connects the most frequent
 * start activity to the most frequent end activity (Celonis' definition).
 */
import { PROCESS_START, PROCESS_END } from './activities';
import { edgeKey, type Variant } from './types';

export interface HappyPath {
  activities: string[];
  frequency: number;
  percentage: number;
}

/** `variants` must be sorted by frequency descending (as `extractVariants` returns). */
export function computeHappyPath(variants: Variant[]): HappyPath | null {
  const nonEmpty = variants.filter((v) => v.activities.length > 0);
  if (nonEmpty.length === 0) return null;

  const startCounts = new Map<string, number>();
  const endCounts = new Map<string, number>();
  for (const v of nonEmpty) {
    const first = v.activities[0];
    const last = v.activities[v.activities.length - 1];
    startCounts.set(first, (startCounts.get(first) ?? 0) + v.frequency);
    endCounts.set(last, (endCounts.get(last) ?? 0) + v.frequency);
  }
  const start = argMax(startCounts);
  const end = argMax(endCounts);

  const best =
    nonEmpty.find(
      (v) => v.activities[0] === start && v.activities[v.activities.length - 1] === end,
    ) ?? nonEmpty[0];

  return { activities: best.activities, frequency: best.frequency, percentage: best.percentage };
}

function argMax(counts: Map<string, number>): string | null {
  let best: string | null = null;
  let bestCount = -1;
  for (const [key, count] of counts) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return best;
}

/** Activities and edge keys on the happy path, including the start/end terminals. */
export function getHappyPathElements(happyPath: HappyPath): {
  activities: Set<string>;
  edges: Set<string>;
} {
  const sequence = [PROCESS_START, ...happyPath.activities, PROCESS_END];
  const edges = new Set<string>();
  for (let i = 0; i < sequence.length - 1; i++) {
    edges.add(edgeKey(sequence[i], sequence[i + 1]));
  }
  return { activities: new Set(sequence), edges };
}
