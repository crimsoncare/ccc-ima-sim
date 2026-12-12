/**
 * Percentile intervals per category: a thin 5–95% line, a thick 25–75% bar
 * and a median tick. One or two series per row (e.g. baseline vs scenario).
 */
import { useState } from 'react';
import type { Stats } from '@/core/math';

export interface IntervalSeries {
  name: string;
  color: string;
}

export interface IntervalRow {
  label: string;
  /** One Stats per series, in series order. */
  stats: Stats[];
}

interface IntervalChartProps {
  rows: IntervalRow[];
  series: IntervalSeries[];
  format: (v: number) => string;
  ariaLabel: string;
  /** Force the axis to start at zero (durations) or fit the data. */
  zeroBased?: boolean;
}

const W = 520;
const LABEL_W = 96;
const PAD_RIGHT = 34;
const AXIS_H = 22;

export function IntervalChart({ rows, series, format, ariaLabel, zeroBased = true }: IntervalChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  if (rows.length === 0) return <p className="text-sm text-slate-500">No data.</p>;

  const laneH = series.length > 1 ? 11 : 16;
  const rowH = laneH * series.length + 12;
  const height = rows.length * rowH + AXIS_H;

  const all = rows.flatMap((r) => r.stats);
  const lo = zeroBased ? 0 : Math.min(...all.map((s) => s.pct05));
  const hi = Math.max(...all.map((s) => s.pct95), lo + 1);
  const span = niceSpan(lo, hi);
  const sx = (v: number) => LABEL_W + ((v - span.lo) / (span.hi - span.lo)) * (W - LABEL_W - PAD_RIGHT);

  const active = hover !== null ? rows[hover] : null;

  return (
    <div>
      {series.length > 1 && (
        <div className="mb-1 flex gap-4 text-xs text-slate-600">
          {series.map((s) => (
            <span key={s.name} className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        {span.ticks.map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={0} y2={height - AXIS_H} stroke="#e2e8f0" />
            <text x={sx(t)} y={height - 6} textAnchor="middle" fontSize={11} fill="#64748b">
              {format(t)}
            </text>
          </g>
        ))}
        {rows.map((row, i) => {
          const top = i * rowH;
          return (
            <g key={row.label} onMouseEnter={() => setHover(i)}>
              <rect x={0} y={top} width={W} height={rowH} fill={hover === i ? '#f1f5f9' : 'transparent'} />
              <text x={LABEL_W - 10} y={top + rowH / 2} textAnchor="end" dominantBaseline="central" fontSize={11.5} fill="#334155">
                {row.label}
              </text>
              {row.stats.map((s, j) => {
                const cy = top + 6 + j * laneH + laneH / 2;
                const color = series[j].color;
                return (
                  <g key={j}>
                    <line x1={sx(s.pct05)} x2={sx(s.pct95)} y1={cy} y2={cy} stroke={color} strokeWidth={1.5} opacity={0.55} />
                    <rect
                      x={sx(s.pct25)}
                      y={cy - (laneH - 3) / 2}
                      width={Math.max(2, sx(s.pct75) - sx(s.pct25))}
                      height={laneH - 3}
                      rx={2}
                      fill={color}
                    />
                    <line
                      x1={sx(s.pct50)}
                      x2={sx(s.pct50)}
                      y1={cy - laneH / 2 + 0.5}
                      y2={cy + laneH / 2 - 0.5}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      <p className="mt-1 min-h-4 text-xs tabular-nums text-slate-600" aria-live="polite">
        {active
          ? `${active.label}: ` +
            active.stats
              .map(
                (s, j) =>
                  `${series.length > 1 ? `${series[j].name} ` : ''}median ${format(s.pct50)} (middle half ${format(s.pct25)}–${format(s.pct75)})`,
              )
              .join(' · ')
          : 'Bar: middle half of sessions · line: 5th–95th percentile · white tick: median'}
      </p>
    </div>
  );
}

function niceSpan(lo: number, hi: number): { lo: number; hi: number; ticks: number[] } {
  const raw = (hi - lo) / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const start = Math.floor(lo / step) * step;
  const end = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let t = start; t <= end + step / 2; t += step) ticks.push(Math.round(t * 1e6) / 1e6);
  return { lo: start, hi: end, ticks };
}
