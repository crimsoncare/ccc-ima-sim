import { describe, it, expect } from 'vitest';
import { placeLabel, pointOnLongestSegment, polylineLength, roundedPath, withArrowHead } from '../geometry';
import { layoutGraph, type LaidOutNode } from '../layout';
import type { Point } from '../geometry';
import { extractEnrichedEventLog } from '@/mining/enriched-event-log';
import { extractEventLog } from '@/mining/event-log';
import { selectGraphView } from '@/mining/graph-view';
import { buildProcessModel } from '@/mining/model';
import { PROCESS_END, PROCESS_START } from '@/mining/activities';
import { edgeKey } from '@/mining/types';
import { seededTraces } from '@/mining/__tests__/fixtures';

const onBorder = (p: Point, n: LaidOutNode, eps = 0.5) => {
  const insideX = p.x >= n.x - eps && p.x <= n.x + n.width + eps;
  const insideY = p.y >= n.y - eps && p.y <= n.y + n.height + eps;
  const onVertical = Math.abs(p.x - n.x) <= eps || Math.abs(p.x - (n.x + n.width)) <= eps;
  const onHorizontal = Math.abs(p.y - n.y) <= eps || Math.abs(p.y - (n.y + n.height)) <= eps;
  return (insideX && onHorizontal) || (insideY && onVertical);
};

async function layoutOf(log: ReturnType<typeof extractEventLog>) {
  const model = buildProcessModel(log);
  const view = selectGraphView(model.dfg, model.happyPath, 1, 1);
  return layoutGraph(
    view.nodes.map((n) => ({
      id: n.activity,
      width: 180,
      height: 44,
      layer: n.activity === PROCESS_START ? 'first' : n.activity === PROCESS_END ? 'last' : undefined,
    })),
    view.edges.map((e) => ({ id: edgeKey(e.source, e.target), source: e.source, target: e.target })),
  );
}

describe('graph layout', () => {
  for (const [name, extract] of [
    ['simulation states', extractEventLog],
    ['decomposed', extractEnrichedEventLog],
  ] as const) {
    it(`${name}: every edge starts and ends on its nodes' borders`, async () => {
      const layout = await layoutOf(extract(seededTraces()));
      const byId = new Map(layout.nodes.map((n) => [n.id, n]));
      expect(layout.edges.length).toBeGreaterThan(0);
      for (const e of layout.edges) {
        expect(e.points.length).toBeGreaterThanOrEqual(2);
        expect(onBorder(e.points[0], byId.get(e.source)!), `${e.id} start`).toBe(true);
        expect(onBorder(e.points[e.points.length - 1], byId.get(e.target)!), `${e.id} end`).toBe(true);
      }
    });

    it(`${name}: nodes do not overlap and the process runs top to bottom`, async () => {
      const layout = await layoutOf(extract(seededTraces()));
      for (const a of layout.nodes) {
        for (const b of layout.nodes) {
          if (a.id >= b.id) continue;
          const apart =
            a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, `${a.id} overlaps ${b.id}`).toBe(true);
        }
      }
      const y = (id: string) => layout.nodes.find((n) => n.id === id)!.y;
      for (const n of layout.nodes) {
        if (n.id !== PROCESS_START) expect(n.y).toBeGreaterThan(y(PROCESS_START));
        if (n.id !== PROCESS_END) expect(n.y).toBeLessThan(y(PROCESS_END));
      }
    });
  }

  it('returns an empty layout for an empty graph', async () => {
    expect(await layoutGraph([], [])).toEqual({ nodes: [], edges: [], width: 0, height: 0 });
  });
});

describe('edge geometry', () => {
  const elbow: Point[] = [{ x: 0, y: 0 }, { x: 0, y: 100 }, { x: 40, y: 100 }];

  it('keeps the arrow tip on the original end point', () => {
    const { shaft, head } = withArrowHead(elbow, 10, 4);
    expect(head[0]).toEqual({ x: 40, y: 100 });
    expect(shaft[shaft.length - 1]).toEqual({ x: 30, y: 100 });
    // Base corners straddle the line symmetrically.
    expect(head[1].y + head[2].y).toBeCloseTo(200);
    expect(Math.abs(head[1].y - head[2].y)).toBeCloseTo(8);
  });

  it('never makes the arrowhead longer than the final segment', () => {
    const { shaft } = withArrowHead([{ x: 0, y: 0 }, { x: 0, y: 5 }], 10, 4);
    expect(shaft[1]).toEqual({ x: 0, y: 0 });
  });

  it('starts and ends the rounded path on the first and last points', () => {
    const d = roundedPath(elbow, 12);
    expect(d.startsWith('M 0 0')).toBe(true);
    expect(d.endsWith('L 40 100')).toBe(true);
    expect(d).toContain('Q 0 100');
  });

  it('labels the longest segment', () => {
    expect(pointOnLongestSegment(elbow)).toEqual({ x: 0, y: 50, vertical: true });
    expect(polylineLength(elbow)).toBe(140);
  });

  it('places labels beside the line and away from obstacles', () => {
    const vertical: Point[] = [{ x: 100, y: 0 }, { x: 100, y: 100 }];
    const free = placeLabel(vertical, 40, 18, 4, []);
    expect(free).toEqual({ x: 106, y: 41, width: 40, height: 18 });
    // Something sits to the right at mid-height: the label moves to the left side.
    const blocked = placeLabel(vertical, 40, 18, 4, [{ x: 104, y: 30, width: 60, height: 40 }]);
    expect(blocked.x + blocked.width).toBeLessThanOrEqual(100 - 4);
  });
});
