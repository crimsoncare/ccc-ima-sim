/**
 * Histogram with optional reference markers. Hovering a bar shows its range
 * and count in the readout line below the plot.
 */
import { useState } from 'react';
import type { HistogramBin } from '@/mining/throughput';

interface Marker {
  x: number;
  label: string;
  /** Dashed line for thresholds, solid for statistics of the data. */
  dashed?: boolean;
}

interface HistogramProps {
  bins: HistogramBin[];
  formatX: (x: number) => string;
  /** Noun for what is being counted, e.g. "sessions". */
  unit: string;
  color?: string;
  markers?: Marker[];
  height?: number;
  /** Fixed y maximum so stacked histograms share a scale. */
  yMax?: number;
  ariaLabel: string;
  /** Drawing width in px the chart is designed for; text stays legible at that size. */
  width?: number;
}

const LABEL_ROW = 13;
const PAD_X = 12;
const PAD_BOTTOM = 24;

export function Histogram({ bins, formatX, unit, color = '#257de0', markers = [], height = 170, yMax, ariaLabel, width: W = 520 }: HistogramProps) {
  const [hover, setHover] = useState<number | null>(null);
  if (bins.length === 0) return <p className="text-sm text-slate-500">No data.</p>;

  const x0 = bins[0].x0;
  const x1 = bins[bins.length - 1].x1;
  const max = yMax ?? Math.max(...bins.map((b) => b.count), 1);
  const total = bins.reduce((s, b) => s + b.count, 0);
  // One row of label space per marker, so neighbouring markers never overprint.
  const PAD = { top: 6 + markers.length * LABEL_ROW, right: PAD_X, bottom: PAD_BOTTOM, left: PAD_X };
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const sx = (x: number) => PAD.left + ((x - x0) / (x1 - x0)) * plotW;
  const sy = (c: number) => PAD.top + plotH - (c / max) * plotH;
  const ticks = (W < 400 ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1]).map((t) => x0 + t * (x1 - x0));
  const active = hover !== null ? bins[hover] : null;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + plotH} y2={PAD.top + plotH} stroke="#cbd5e1" />
        {bins.map((b, i) => {
          const bx = sx(b.x0);
          const bw = Math.max(1, sx(b.x1) - bx - 1);
          return (
            <g key={i} onMouseEnter={() => setHover(i)}>
              <rect x={bx} y={PAD.top} width={bw + 1} height={plotH} fill="transparent" />
              <rect
                x={bx}
                y={sy(b.count)}
                width={bw}
                height={PAD.top + plotH - sy(b.count)}
                fill={color}
                opacity={hover === null || hover === i ? 1 : 0.45}
              />
            </g>
          );
        })}
        {markers.map((m, i) => (
          <g key={m.label} pointerEvents="none">
            <line
              x1={sx(m.x)}
              x2={sx(m.x)}
              y1={(i + 1) * LABEL_ROW + 2}
              y2={PAD.top + plotH}
              stroke="#1f2937"
              strokeWidth={1.25}
              strokeDasharray={m.dashed ? '4 3' : undefined}
            />
            <text
              x={sx(m.x)}
              y={(i + 1) * LABEL_ROW - 2}
              textAnchor={sx(m.x) > W / 2 ? 'start' : 'end'}
              dx={sx(m.x) > W / 2 ? 4 : -4}
              fontSize={11}
              fill="#334155"
            >
              {m.label}
            </text>
          </g>
        ))}
        {ticks.map((t, i) => (
          <text
            key={i}
            x={sx(t)}
            y={height - 6}
            textAnchor={i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'}
            fontSize={11}
            fill="#64748b"
          >
            {formatX(t)}
          </text>
        ))}
      </svg>
      <p className="mt-1 h-4 text-xs tabular-nums text-slate-600" aria-live="polite">
        {active
          ? `${formatX(active.x0)} – ${formatX(active.x1)}: ${active.count.toLocaleString()} ${unit} (${((active.count / total) * 100).toFixed(1)}%)`
          : `${total.toLocaleString()} ${unit}`}
      </p>
    </div>
  );
}
