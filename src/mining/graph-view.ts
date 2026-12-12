/**
 * Which part of the directly-follows graph to draw.
 *
 * Mirrors the Celonis process explorer: the view starts on the happy path
 * and two sliders progressively reveal more activities and more connections,
 * most frequent first.
 */
import { isTerminal } from './activities';
import { getHappyPathElements, type HappyPath } from './happy-path';
import { edgeKey, type DFGEdge, type DFGNode, type DirectlyFollowsGraph } from './types';

export interface GraphView {
  nodes: DFGNode[];
  edges: DFGEdge[];
  /** Activities (excluding start/end) shown / available. */
  activityCount: number;
  totalActivities: number;
  /** Connections shown / available between the shown activities' full graph. */
  connectionCount: number;
  totalConnections: number;
  /** Share of all activity events covered by the shown activities (0–1). */
  activityCoverage: number;
  /** Share of all edge traversals covered by the shown connections (0–1). */
  connectionCoverage: number;
}

/**
 * @param activityLevel   0 = happy-path activities only, 1 = every activity.
 * @param connectionLevel 0 = the minimum that keeps every shown activity
 *                        connected, 1 = every connection between shown activities.
 */
export function selectGraphView(
  dfg: DirectlyFollowsGraph,
  happyPath: HappyPath | null,
  activityLevel: number,
  connectionLevel: number,
): GraphView {
  const happy = happyPath
    ? getHappyPathElements(happyPath)
    : { activities: new Set<string>(), edges: new Set<string>() };

  // ── Activities: terminals + happy path, then the rest by frequency ──
  const required = dfg.nodes.filter((n) => isTerminal(n.activity) || happy.activities.has(n.activity));
  const optional = dfg.nodes
    .filter((n) => !isTerminal(n.activity) && !happy.activities.has(n.activity))
    .sort((a, b) => b.frequency - a.frequency);
  const extraNodes = Math.round(clamp01(activityLevel) * optional.length);
  const shown = new Set([...required, ...optional.slice(0, extraNodes)].map((n) => n.activity));
  // Keep the DFG's own (process) order so layouts are stable as the slider moves.
  const nodes = dfg.nodes.filter((n) => shown.has(n.activity));

  // ── Connections among the shown activities ──
  const candidates = dfg.edges.filter((e) => shown.has(e.source) && shown.has(e.target));
  const keep = new Set<string>();
  for (const e of candidates) {
    if (happy.edges.has(edgeKey(e.source, e.target))) keep.add(edgeKey(e.source, e.target));
  }
  // Every shown activity keeps its strongest way in and its strongest way out,
  // so nothing floats disconnected.
  for (const n of nodes) {
    const strongestIn = strongest(candidates.filter((e) => e.target === n.activity && e.source !== e.target));
    const strongestOut = strongest(candidates.filter((e) => e.source === n.activity && e.source !== e.target));
    if (strongestIn) keep.add(edgeKey(strongestIn.source, strongestIn.target));
    if (strongestOut) keep.add(edgeKey(strongestOut.source, strongestOut.target));
  }
  const rest = candidates
    .filter((e) => !keep.has(edgeKey(e.source, e.target)))
    .sort((a, b) => b.frequency - a.frequency);
  const extraEdges = Math.round(clamp01(connectionLevel) * rest.length);
  for (const e of rest.slice(0, extraEdges)) keep.add(edgeKey(e.source, e.target));
  const edges = candidates.filter((e) => keep.has(edgeKey(e.source, e.target)));

  const activityNodes = dfg.nodes.filter((n) => !isTerminal(n.activity));
  const totalEvents = sum(activityNodes.map((n) => n.frequency));
  const shownEvents = sum(nodes.filter((n) => !isTerminal(n.activity)).map((n) => n.frequency));
  const totalTraversals = sum(dfg.edges.map((e) => e.frequency));

  return {
    nodes,
    edges,
    activityCount: nodes.filter((n) => !isTerminal(n.activity)).length,
    totalActivities: activityNodes.length,
    connectionCount: edges.length,
    totalConnections: dfg.edges.length,
    activityCoverage: totalEvents > 0 ? shownEvents / totalEvents : 1,
    connectionCoverage: totalTraversals > 0 ? sum(edges.map((e) => e.frequency)) / totalTraversals : 1,
  };
}

function strongest(edges: DFGEdge[]): DFGEdge | undefined {
  let best: DFGEdge | undefined;
  for (const e of edges) if (!best || e.frequency > best.frequency) best = e;
  return best;
}

function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
