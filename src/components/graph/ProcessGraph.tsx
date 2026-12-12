/**
 * The process graph: a directly-follows graph drawn as SVG.
 *
 * Nodes are activities (dot colour = phase), edges are observed hand-overs
 * (stroke width = frequency). Clicking a node or an edge selects it.
 */
import { useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { isTerminal, phaseOf, PROCESS_END, PROCESS_START } from '@/mining/activities';
import { aggregate, formatTime } from '@/mining/throughput';
import {
  edgeKey,
  type AggregationMethod,
  type DFGEdge,
  type DFGNode,
  type KpiType,
  type TimeUnit,
} from '@/mining/types';
import type { Selection } from '@/store/mining-store';
import { placeLabel, roundedPath, withArrowHead, type Rect } from './geometry';
import { layoutGraph, type GraphLayout } from './layout';
import { usePanZoom } from './usePanZoom';

const NODE_HEIGHT = 46;
const TERMINAL_HEIGHT = 38;
const INK = '#1f2937';
const MUTED = '#64748b';
const EDGE = '#94a3b8';
const ACCENT = '#257de0';
/** Above this many edges, resting labels are limited to the busiest connections. */
const LABEL_ALL_LIMIT = 28;

function nodeSize(activity: string) {
  // ~7.1px per character at 13px/600 plus icon and padding. An overestimate
  // only adds padding; an underestimate would clip, so err wide.
  const text = Math.max(activity.length * 7.4, 64);
  return { width: Math.ceil(text + 58), height: isTerminal(activity) ? TERMINAL_HEIGHT : NODE_HEIGHT };
}

interface ProcessGraphProps {
  nodes: DFGNode[];
  edges: DFGEdge[];
  kpi: KpiType;
  aggregation: AggregationMethod;
  timeUnit: TimeUnit;
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
  /** Pixels at the top / bottom kept clear when fitting (for overlaid controls or a legend). */
  topInset?: number;
  bottomInset?: number;
  /** A path (sequence of activities) to emphasise; everything off it is dimmed. */
  highlightPath?: string[] | null;
  /** Extra content drawn over the graph in layout coordinates (e.g. animated cases). */
  overlay?: (layout: GraphLayout) => ReactNode;
}

export function ProcessGraph({ nodes, edges, kpi, aggregation, timeUnit, selection, onSelect, topInset = 0, bottomInset = 0, highlightPath, overlay }: ProcessGraphProps) {
  const [layout, setLayout] = useState<GraphLayout | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  // The layout depends only on which activities and connections are shown,
  // not on their counts or the selected KPI.
  const structureKey = useMemo(
    () => [nodes.map((n) => n.activity).join('|'), edges.map((e) => edgeKey(e.source, e.target)).join('|')].join('||'),
    [nodes, edges],
  );

  useEffect(() => {
    let cancelled = false;
    layoutGraph(
      nodes.map((n) => ({
        id: n.activity,
        ...nodeSize(n.activity),
        layer: n.activity === PROCESS_START ? 'first' : n.activity === PROCESS_END ? 'last' : undefined,
      })),
      edges.map((e) => ({ id: edgeKey(e.source, e.target), source: e.source, target: e.target })),
    ).then(
      (result) => {
        if (cancelled) return;
        setLayout(result);
        setError(null);
      },
      (e) => !cancelled && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- structureKey captures nodes/edges
  }, [structureKey]);

  const panZoom = usePanZoom(layout?.width ?? 0, layout?.height ?? 0, topInset, bottomInset);
  const { transform } = panZoom;

  const nodeByActivity = useMemo(() => new Map(nodes.map((n) => [n.activity, n])), [nodes]);
  const edgeByKey = useMemo(() => new Map(edges.map((e) => [edgeKey(e.source, e.target), e])), [edges]);
  const maxFrequency = useMemo(() => edges.reduce((m, e) => Math.max(m, e.frequency), 1), [edges]);
  const labelThreshold = useMemo(() => {
    if (edges.length <= LABEL_ALL_LIMIT) return 0;
    const sorted = edges.map((e) => e.frequency).sort((a, b) => b - a);
    return sorted[LABEL_ALL_LIMIT - 1];
  }, [edges]);

  // Edge stroke widths, label texts and collision-free label positions.
  const edgeVisuals = useMemo(() => {
    const visuals = new Map<string, { width: number; label: string | null; rect: Rect | null }>();
    if (!layout) return visuals;
    const obstacles: Rect[] = layout.nodes.map((n) => ({ x: n.x, y: n.y, width: n.width, height: n.height }));
    // Busiest connections claim their label positions first.
    const byFrequency = [...layout.edges].sort(
      (a, b) => (edgeByKey.get(b.id)?.frequency ?? 0) - (edgeByKey.get(a.id)?.frequency ?? 0),
    );
    for (const edge of byFrequency) {
      const data = edgeByKey.get(edge.id);
      if (!data || edge.points.length < 2) continue;
      const width = 1.5 + (data.frequency / maxFrequency) * 5;
      const label =
        kpi === 'frequency'
          ? data.frequency.toLocaleString()
          : isTerminal(edge.source) || isTerminal(edge.target)
            ? null
            : formatTime(aggregate(data.throughputTimes, aggregation), timeUnit);
      let rect: Rect | null = null;
      if (label !== null) {
        rect = placeLabel(edge.points, label.length * 6.4 + 8, 18, width, obstacles);
        if (data.frequency >= labelThreshold) obstacles.push(rect);
      }
      visuals.set(edge.id, { width, label, rect });
    }
    return visuals;
  }, [layout, edgeByKey, maxFrequency, labelThreshold, kpi, aggregation, timeUnit]);

  const highlight = useMemo(() => {
    if (!highlightPath) return null;
    const sequence = [PROCESS_START, ...highlightPath, PROCESS_END];
    const onPath = new Set(sequence);
    for (let i = 0; i + 1 < sequence.length; i++) onPath.add(edgeKey(sequence[i], sequence[i + 1]));
    return onPath;
  }, [highlightPath]);
  const dim = (id: string) => (highlight && !highlight.has(id) ? 0.2 : 1);

  if (error) {
    return <GraphMessage>Could not lay out the graph: {error}</GraphMessage>;
  }
  if (nodes.length === 0) {
    return <GraphMessage>No cases match the current filters.</GraphMessage>;
  }
  if (!layout) {
    return <GraphMessage>Laying out the process…</GraphMessage>;
  }

  const selectedEdgeKey = selection?.kind === 'edge' ? edgeKey(selection.source, selection.target) : null;
  const selectedActivity = selection?.kind === 'activity' ? selection.activity : null;
  const activate = (next: Selection) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (!panZoom.wasDrag()) onSelect(next);
  };
  const onKey = (next: Selection) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(next);
    }
  };

  // Draw emphasised edges last so they sit on top of their neighbours.
  const orderedEdges = [...layout.edges].sort((a, b) => {
    const rank = (id: string) => (id === selectedEdgeKey ? 2 : id === hovered ? 1 : 0);
    return rank(a.id) - rank(b.id);
  });

  return (
    <div className="relative h-full w-full select-none">
      <svg
        ref={panZoom.ref}
        className="h-full w-full touch-none"
        style={{ cursor: panZoom.dragging ? 'grabbing' : 'grab' }}
        role="group"
        aria-label="Process graph"
        onClick={() => !panZoom.wasDrag() && onSelect(null)}
        {...panZoom.handlers}
      >
        <g transform={`translate(${transform.x},${transform.y}) scale(${transform.k})`}>
          {orderedEdges.map((edge) => {
            const data = edgeByKey.get(edge.id);
            const visual = edgeVisuals.get(edge.id);
            if (!data || !visual) return null;
            const { width, label, rect } = visual;
            const isSelected = edge.id === selectedEdgeKey;
            const isHovered = edge.id === hovered;
            const emphasised = isSelected || isHovered;

            const { shaft, head } = withArrowHead(edge.points, 7 + width, 3.5 + width * 0.75);
            const d = roundedPath(shaft);
            const color = emphasised ? ACCENT : EDGE;
            const showLabel = rect !== null && (emphasised || data.frequency >= labelThreshold);
            const selectionTarget: Selection = { kind: 'edge', source: edge.source, target: edge.target };

            return (
              <g
                key={edge.id}
                role="button"
                tabIndex={0}
                aria-label={`${edge.source} to ${edge.target}, ${data.frequency.toLocaleString()} cases`}
                className="cursor-pointer outline-none"
                opacity={dim(edge.id)}
                style={{ transition: 'opacity 150ms' }}
                onMouseEnter={() => setHovered(edge.id)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(edge.id)}
                onBlur={() => setHovered(null)}
                onClick={activate(selectionTarget)}
                onKeyDown={onKey(selectionTarget)}
              >
                {/* Generous invisible hit area */}
                <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(16, width + 10)} />
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={width}
                  strokeLinejoin="round"
                />
                <polygon points={head.map((p) => `${p.x},${p.y}`).join(' ')} fill={color} />
                {showLabel && rect && (
                  <g pointerEvents="none">
                    <rect
                      x={rect.x}
                      y={rect.y}
                      width={rect.width}
                      height={rect.height}
                      rx={4}
                      fill="#f8fafc"
                      fillOpacity={0.9}
                      stroke={emphasised ? ACCENT : 'none'}
                    />
                    <text
                      x={rect.x + rect.width / 2}
                      y={rect.y + rect.height / 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={11}
                      fontWeight={emphasised ? 600 : 500}
                      fill={emphasised ? INK : MUTED}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {layout.nodes.map((node) => {
            const data = nodeByActivity.get(node.id);
            if (!data) return null;
            const terminal = isTerminal(node.id);
            const isSelected = node.id === selectedActivity;
            const isHovered = node.id === hovered;
            const cy = node.height / 2;
            const selectionTarget: Selection = { kind: 'activity', activity: node.id };

            return (
              <g
                key={node.id}
                transform={`translate(${node.x},${node.y})`}
                role="button"
                tabIndex={0}
                aria-label={`${node.id}, ${data.frequency.toLocaleString()} events`}
                className="cursor-pointer outline-none"
                opacity={dim(node.id)}
                style={{ transition: 'opacity 150ms' }}
                onMouseEnter={() => setHovered(node.id)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(node.id)}
                onBlur={() => setHovered(null)}
                onClick={activate(selectionTarget)}
                onKeyDown={onKey(selectionTarget)}
              >
                {isSelected && (
                  <rect
                    x={-4}
                    y={-4}
                    width={node.width + 8}
                    height={node.height + 8}
                    rx={(node.height + 8) / 2}
                    fill="none"
                    stroke={ACCENT}
                    strokeOpacity={0.25}
                    strokeWidth={4}
                  />
                )}
                <rect
                  width={node.width}
                  height={node.height}
                  rx={node.height / 2}
                  fill="#ffffff"
                  stroke={isSelected ? ACCENT : isHovered ? '#64748b' : '#cbd5e1'}
                  strokeWidth={isSelected ? 2 : 1}
                />
                <circle cx={cy} cy={cy} r={terminal ? 10 : 11} fill={phaseOf(node.id).color} />
                {node.id === PROCESS_START && <polygon points={`${cy - 3},${cy - 5} ${cy + 5},${cy} ${cy - 3},${cy + 5}`} fill="#fff" />}
                {node.id === PROCESS_END && <rect x={cy - 4} y={cy - 4} width={8} height={8} rx={1} fill="#fff" />}
                <text
                  x={cy + 18}
                  y={terminal ? cy : cy - 7}
                  dominantBaseline="central"
                  fontSize={13}
                  fontWeight={600}
                  fill={INK}
                >
                  {node.id}
                </text>
                {!terminal && (
                  <text
                    x={cy + 18}
                    y={cy + 10}
                    dominantBaseline="central"
                    fontSize={11}
                    fill={MUTED}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {data.frequency.toLocaleString()}
                  </text>
                )}
              </g>
            );
          })}
          {overlay?.(layout)}
        </g>
      </svg>

      <div className="absolute right-3 top-3 flex flex-col overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm">
        <ZoomButton label="Zoom in" onClick={() => panZoom.zoomBy(1.25)}>+</ZoomButton>
        <ZoomButton label="Zoom out" onClick={() => panZoom.zoomBy(0.8)}>−</ZoomButton>
        <ZoomButton label="Fit to view" onClick={panZoom.fit}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M1 5V1h4M9 1h4v4M13 9v4H9M5 13H1V9" />
          </svg>
        </ZoomButton>
      </div>
    </div>
  );
}

function ZoomButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center border-b border-slate-200 text-base text-slate-600 last:border-b-0 hover:bg-slate-50"
    >
      {children}
    </button>
  );
}

function GraphMessage({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full w-full items-center justify-center px-6 text-center text-sm text-slate-500">{children}</div>;
}
