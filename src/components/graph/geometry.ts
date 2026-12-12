/**
 * Pure geometry helpers for drawing graph edges.
 */
export interface Point {
  x: number;
  y: number;
}

/** SVG path through `points` with corners rounded to at most `radius`. */
export function roundedPath(points: Point[], radius = 12): string {
  if (points.length < 2) return '';
  let d = `M ${fmt(points[0].x)} ${fmt(points[0].y)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const lenIn = Math.hypot(prev.x - curr.x, prev.y - curr.y);
    const lenOut = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(radius, lenIn / 2, lenOut / 2);
    if (r < 1) {
      d += ` L ${fmt(curr.x)} ${fmt(curr.y)}`;
      continue;
    }
    const a = towards(curr, prev, r / lenIn);
    const b = towards(curr, next, r / lenOut);
    d += ` L ${fmt(a.x)} ${fmt(a.y)} Q ${fmt(curr.x)} ${fmt(curr.y)} ${fmt(b.x)} ${fmt(b.y)}`;
  }
  const last = points[points.length - 1];
  return `${d} L ${fmt(last.x)} ${fmt(last.y)}`;
}

function towards(from: Point, to: Point, t: number): Point {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

function fmt(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Total length of a polyline. */
export function polylineLength(points: Point[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

export interface SegmentPoint extends Point {
  /** Whether the segment the point lies on runs vertically. */
  vertical: boolean;
}

/** The point a fraction `t` (0–1) along the longest straight segment. */
export function pointOnLongestSegment(points: Point[], t = 0.5): SegmentPoint {
  let best = 0;
  let bestLen = -1;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (len > bestLen) {
      bestLen = len;
      best = i;
    }
  }
  const a = points[best - 1];
  const b = points[best];
  return { ...towards(a, b, t), vertical: Math.abs(b.y - a.y) >= Math.abs(b.x - a.x) };
}

export interface Arrow {
  /** Polyline shortened so the stroke stops at the arrowhead's base. */
  shaft: Point[];
  /** Triangle whose tip is the original end point. */
  head: [Point, Point, Point];
}

/**
 * Split a polyline into a shaft and an arrowhead that points along the final
 * segment. The tip stays exactly on the original end point, so an edge that
 * ends on a node border still touches it.
 */
export function withArrowHead(points: Point[], length: number, halfWidth: number): Arrow {
  const tip = points[points.length - 1];
  const before = points[points.length - 2];
  const segLen = Math.hypot(tip.x - before.x, tip.y - before.y) || 1;
  const ux = (tip.x - before.x) / segLen;
  const uy = (tip.y - before.y) / segLen;
  const len = Math.min(length, segLen);
  const base = { x: tip.x - ux * len, y: tip.y - uy * len };
  return {
    shaft: [...points.slice(0, -1), base],
    head: [
      tip,
      { x: base.x - uy * halfWidth, y: base.y + ux * halfWidth },
      { x: base.x + uy * halfWidth, y: base.y - ux * halfWidth },
    ],
  };
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function intersects(a: Rect, b: Rect, margin = 2): boolean {
  return (
    a.x < b.x + b.width + margin &&
    b.x < a.x + a.width + margin &&
    a.y < b.y + b.height + margin &&
    b.y < a.y + a.height + margin
  );
}

/**
 * Where to put an edge's label: beside its longest straight run, on whichever
 * side and position does not collide with a node or an already-placed label.
 * Falls back to the first candidate if every position collides.
 */
export function placeLabel(
  points: Point[],
  labelWidth: number,
  labelHeight: number,
  strokeWidth: number,
  obstacles: Rect[],
): Rect {
  const gap = strokeWidth / 2 + 4;
  let fallback: Rect | null = null;
  for (const t of [0.5, 0.35, 0.65, 0.2, 0.8]) {
    const at = pointOnLongestSegment(points, t);
    const candidates: Rect[] = at.vertical
      ? [
          { x: at.x + gap, y: at.y - labelHeight / 2, width: labelWidth, height: labelHeight },
          { x: at.x - gap - labelWidth, y: at.y - labelHeight / 2, width: labelWidth, height: labelHeight },
        ]
      : [
          { x: at.x - labelWidth / 2, y: at.y - gap - labelHeight, width: labelWidth, height: labelHeight },
          { x: at.x - labelWidth / 2, y: at.y + gap, width: labelWidth, height: labelHeight },
        ];
    for (const rect of candidates) {
      fallback ??= rect;
      if (!obstacles.some((o) => intersects(rect, o))) return rect;
    }
  }
  return fallback!;
}

/** The point a fraction `t` (0–1) of the way along a polyline, by length. */
export function pointAlong(points: Point[], t: number): Point {
  if (points.length === 0) return { x: 0, y: 0 };
  const target = Math.max(0, Math.min(1, t)) * polylineLength(points);
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (walked + len >= target && len > 0) return towards(points[i - 1], points[i], (target - walked) / len);
    walked += len;
  }
  return points[points.length - 1];
}
