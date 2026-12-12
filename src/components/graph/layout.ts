/**
 * Layered (top-to-bottom) graph layout via ELK.
 *
 * ELK is ~1.4 MB, so it is loaded on first use rather than with the app.
 * Edge routes are returned exactly as ELK computed them: each edge starts
 * and ends on its nodes' borders, which keeps arrows and nodes aligned.
 */
import type { ElkExtendedEdge, ElkNode } from 'elkjs/lib/elk-api';
import type { Point } from './geometry';

export interface LayoutNodeInput {
  id: string;
  width: number;
  height: number;
  /** Pin to the first / last layer (process start and end). */
  layer?: 'first' | 'last';
}

export interface LayoutEdgeInput {
  id: string;
  source: string;
  target: string;
}

export interface LaidOutNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LaidOutEdge extends LayoutEdgeInput {
  points: Point[];
}

export interface GraphLayout {
  nodes: LaidOutNode[];
  edges: LaidOutEdge[];
  width: number;
  height: number;
}

const LAYOUT_OPTIONS = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.edgeRouting': 'ORTHOGONAL',
  // Room between layers and between parallel edges for the edge labels.
  'elk.layered.spacing.nodeNodeBetweenLayers': '54',
  'elk.spacing.nodeNode': '56',
  'elk.spacing.edgeNode': '36',
  'elk.spacing.edgeEdge': '44',
  'elk.layered.spacing.edgeNodeBetweenLayers': '24',
  'elk.layered.spacing.edgeEdgeBetweenLayers': '16',
  'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
  'elk.layered.nodePlacement.favorStraightEdges': 'true',
  // Follow input order where it doesn't cost crossings, so the layout stays
  // recognisable as activities are added or removed.
  'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  'elk.padding': '[top=24,left=24,bottom=24,right=24]',
};

type ElkInstance = { layout: (graph: ElkNode) => Promise<ElkNode> };
let elkPromise: Promise<ElkInstance> | null = null;

function getElk(): Promise<ElkInstance> {
  elkPromise ??= import('elkjs/lib/elk.bundled.js').then((m) => new m.default());
  return elkPromise;
}

export async function layoutGraph(
  nodes: LayoutNodeInput[],
  edges: LayoutEdgeInput[],
): Promise<GraphLayout> {
  if (nodes.length === 0) return { nodes: [], edges: [], width: 0, height: 0 };

  const elk = await getElk();
  const result = await elk.layout({
    id: 'root',
    layoutOptions: LAYOUT_OPTIONS,
    children: nodes.map((n) => ({
      id: n.id,
      width: n.width,
      height: n.height,
      layoutOptions: n.layer
        ? { 'elk.layered.layering.layerConstraint': n.layer === 'first' ? 'FIRST' : 'LAST' }
        : undefined,
    })),
    edges: edges.map((e) => ({ id: e.id, sources: [e.source], targets: [e.target] })),
  });

  const routes = new Map<string, Point[]>();
  for (const edge of (result.edges ?? []) as ElkExtendedEdge[]) {
    routes.set(
      edge.id,
      (edge.sections ?? []).flatMap((s) => [s.startPoint, ...(s.bendPoints ?? []), s.endPoint]),
    );
  }

  return {
    nodes: (result.children ?? []).map((n) => ({
      id: n.id,
      x: n.x ?? 0,
      y: n.y ?? 0,
      width: n.width ?? 0,
      height: n.height ?? 0,
    })),
    edges: edges.map((e) => ({ ...e, points: routes.get(e.id) ?? [] })),
    width: result.width ?? 0,
    height: result.height ?? 0,
  };
}
