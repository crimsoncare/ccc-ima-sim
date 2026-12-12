/**
 * Animated cases on top of the process graph: a dot for every case that is
 * travelling between activities, and a live count on every activity that
 * currently holds cases (which is where queues become visible).
 *
 * Rendered inside the graph's pan/zoom group, in layout coordinates.
 */
import { useMemo } from 'react';
import { isTerminal } from '@/mining/activities';
import { tokenStateAt, type Track } from '@/mining/animation';
import { edgeKey } from '@/mining/types';
import { useAnimationClock } from '@/store/animation-clock';
import { pointAlong, type Point } from './geometry';
import type { GraphLayout } from './layout';

const TOKEN = '#d6246e';
const BADGE = '#1f2937';

/** Ease in and out so tokens leave and arrive gently instead of snapping. */
function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

export function TokenLayer({ layout, tracks }: { layout: GraphLayout; tracks: Track[] }) {
  const time = useAnimationClock((s) => s.time);

  const { routes, centers, nodes } = useMemo(() => {
    const centers = new Map<string, Point>();
    for (const n of layout.nodes) centers.set(n.id, { x: n.x + n.width / 2, y: n.y + n.height / 2 });
    const routes = new Map<string, Point[]>();
    for (const e of layout.edges) if (e.points.length >= 2) routes.set(e.id, e.points);
    return { routes, centers, nodes: new Map(layout.nodes.map((n) => [n.id, n])) };
  }, [layout]);

  const tokens: Point[] = [];
  const occupancy = new Map<string, number>();
  for (const track of tracks) {
    const state = tokenStateAt(track, time);
    if (!state) continue;
    if (state.kind === 'at') {
      occupancy.set(state.activity, (occupancy.get(state.activity) ?? 0) + 1);
      continue;
    }
    const route = routes.get(edgeKey(state.source, state.target));
    if (route) {
      tokens.push(pointAlong(route, ease(state.progress)));
      continue;
    }
    // The connection is hidden by the sliders: cut straight across if both ends are shown.
    const a = centers.get(state.source);
    const b = centers.get(state.target);
    if (a && b) {
      const t = ease(state.progress);
      tokens.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }

  return (
    <g pointerEvents="none" aria-hidden>
      {tokens.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={5} fill={TOKEN} stroke="#ffffff" strokeWidth={1.5} />
      ))}
      {Array.from(occupancy, ([activity, count]) => {
        const node = nodes.get(activity);
        if (!node || isTerminal(activity)) return null;
        const label = String(count);
        const width = Math.max(20, label.length * 7 + 12);
        // Beside the node, where no edge enters or leaves in a top-to-bottom layout.
        return (
          <g key={activity} transform={`translate(${node.x + node.width + 5 + width / 2},${node.y + node.height / 2})`}>
            <rect x={-width / 2} y={-10} width={width} height={20} rx={10} fill={BADGE} stroke="#ffffff" strokeWidth={1.5} />
            <text textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={600} fill="#ffffff" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
}
