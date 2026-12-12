/**
 * Directly-Follows Graph computation from an event log.
 */
import { PROCESS_START, PROCESS_END } from './activities';
import { edgeKey, type DirectlyFollowsGraph, type DFGEdge, type EventLog } from './types';

export { PROCESS_START, PROCESS_END };

export function computeDFG(eventLog: EventLog): DirectlyFollowsGraph {
  const nodeFrequencies = new Map<string, number>();
  const edges = new Map<string, DFGEdge>();

  const addEdge = (source: string, target: string, throughputTime: number) => {
    const key = edgeKey(source, target);
    const edge = edges.get(key);
    if (edge) {
      edge.frequency++;
      edge.throughputTimes.push(throughputTime);
    } else {
      edges.set(key, { source, target, frequency: 1, throughputTimes: [throughputTime] });
    }
  };

  let caseCount = 0;
  for (const { events } of eventLog.cases) {
    if (events.length === 0) continue;
    caseCount++;

    addEdge(PROCESS_START, events[0].activity, 0);
    for (let i = 0; i < events.length; i++) {
      const { activity, timestamp } = events[i];
      nodeFrequencies.set(activity, (nodeFrequencies.get(activity) ?? 0) + 1);
      if (i + 1 < events.length) {
        addEdge(activity, events[i + 1].activity, events[i + 1].timestamp - timestamp);
      }
    }
    addEdge(events[events.length - 1].activity, PROCESS_END, 0);
  }

  if (caseCount === 0) return { nodes: [], edges: [] };

  return {
    nodes: [
      { activity: PROCESS_START, frequency: caseCount },
      ...Array.from(nodeFrequencies, ([activity, frequency]) => ({ activity, frequency })),
      { activity: PROCESS_END, frequency: caseCount },
    ],
    edges: Array.from(edges.values()),
  };
}
