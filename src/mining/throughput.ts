/**
 * Throughput-time aggregation and formatting.
 * All durations are in simulation minutes unless converted.
 */
import type { AggregationMethod, TimeUnit } from './types';

export const AGGREGATION_LABELS: Record<AggregationMethod, string> = {
  median: 'Median',
  mean: 'Average',
  trimmed_mean: 'Trimmed mean',
  max: 'Maximum',
  min: 'Minimum',
};

/** Fraction trimmed from each tail by the trimmed mean. */
const TRIM_FRACTION = 0.1;

export function aggregate(values: number[], method: AggregationMethod = 'median'): number {
  if (values.length === 0) return 0;
  switch (method) {
    case 'mean':
      return mean(values);
    case 'median':
      return median(values);
    case 'trimmed_mean': {
      const sorted = [...values].sort((a, b) => a - b);
      const trim = Math.floor(sorted.length * TRIM_FRACTION);
      const kept = sorted.slice(trim, sorted.length - trim);
      return kept.length > 0 ? mean(kept) : median(values);
    }
    case 'max':
      return values.reduce((m, v) => (v > m ? v : m), -Infinity);
    case 'min':
      return values.reduce((m, v) => (v < m ? v : m), Infinity);
  }
}

function mean(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function convertTimeUnit(minutes: number, unit: TimeUnit): number {
  switch (unit) {
    case 'hours':
      return minutes / 60;
    case 'minutes':
      return minutes;
    case 'seconds':
      return minutes * 60;
  }
}

export const TIME_UNIT_LABELS: Record<TimeUnit, string> = { hours: 'h', minutes: 'min', seconds: 's' };

export function formatTime(minutes: number, unit: TimeUnit): string {
  const v = convertTimeUnit(minutes, unit);
  const digits = unit === 'seconds' ? 0 : unit === 'hours' ? 2 : 1;
  return `${v.toFixed(digits)} ${TIME_UNIT_LABELS[unit]}`;
}

export interface HistogramBin {
  /** Inclusive lower edge. */
  x0: number;
  /** Exclusive upper edge (inclusive for the last bin). */
  x1: number;
  count: number;
}

/** Equal-width histogram over [min, max] of `values` (or an explicit domain). */
export function histogram(
  values: ArrayLike<number>,
  numBins = 20,
  domain?: [number, number],
): HistogramBin[] {
  if (values.length === 0 || numBins < 1) return [];

  let lo = Infinity;
  let hi = -Infinity;
  if (domain) {
    [lo, hi] = domain;
  } else {
    for (let i = 0; i < values.length; i++) {
      if (values[i] < lo) lo = values[i];
      if (values[i] > hi) hi = values[i];
    }
  }
  if (hi === lo) hi = lo + 1;
  const width = (hi - lo) / numBins;

  const bins: HistogramBin[] = Array.from({ length: numBins }, (_, i) => ({
    x0: lo + i * width,
    x1: lo + (i + 1) * width,
    count: 0,
  }));
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v < lo || v > hi) continue;
    bins[Math.min(Math.floor((v - lo) / width), numBins - 1)].count++;
  }
  return bins;
}

/**
 * Time from the first occurrence of `from` to the next occurrence of `to`,
 * one value per case that has both in that order. The two activities need not
 * be directly connected.
 */
export function timesBetween(
  cases: { events: { activity: string; timestamp: number }[] }[],
  from: string,
  to: string,
): number[] {
  const times: number[] = [];
  for (const { events } of cases) {
    const start = events.findIndex((e) => e.activity === from);
    if (start === -1) continue;
    const end = events.findIndex((e, i) => i > start && e.activity === to);
    if (end !== -1) times.push(events[end].timestamp - events[start].timestamp);
  }
  return times;
}
