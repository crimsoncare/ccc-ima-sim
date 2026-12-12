/**
 * Process animation for a graph: returns the transport controls and the
 * overlay to hand to <ProcessGraph overlay={…}>.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { clockTime } from '@/lib/format';
import { buildTracks, timeRange } from '@/mining/animation';
import type { Case } from '@/mining/types';
import { useAnimationClock } from '@/store/animation-clock';
import type { GraphLayout } from './layout';
import { TokenLayer } from './TokenLayer';

/** Animating every case at once is unreadable and slow; these are the choices offered. */
const CASE_LIMITS = [
  { value: 8, label: '1 session' },
  { value: 200, label: '25 sessions' },
  { value: 1000, label: '125 sessions' },
];
const SPEEDS = [0.5, 1, 2, 4];

export function useProcessAnimation(cases: Case[]): {
  controls: ReactNode;
  overlay: ((layout: GraphLayout) => ReactNode) | undefined;
} {
  const [limit, setLimit] = useState(200);
  const active = useAnimationClock((s) => s.active);
  const tracks = useMemo(() => (active ? buildTracks(cases.slice(0, limit)) : []), [active, cases, limit]);
  // Whole minutes, so the scrubber's steps land on round times.
  const range = useMemo<[number, number]>(() => {
    const [lo, hi] = timeRange(buildTracks(cases.slice(0, limit)));
    return [Math.floor(lo), Math.ceil(hi)];
  }, [cases, limit]);

  // Follow the data: filters or a different sample change what can be played.
  useEffect(() => {
    if (active) useAnimationClock.getState().setRange(range);
  }, [active, range]);

  // Leaving the page ends the animation.
  useEffect(() => () => useAnimationClock.getState().close(), []);

  const overlay = useCallback((layout: GraphLayout) => <TokenLayer layout={layout} tracks={tracks} />, [tracks]);

  return {
    controls: (
      <AnimationControls
        range={range}
        caseCount={Math.min(limit, cases.length)}
        limit={limit}
        onLimitChange={setLimit}
        disabled={cases.length === 0}
      />
    ),
    overlay: active ? overlay : undefined,
  };
}

function AnimationControls({
  range,
  caseCount,
  limit,
  onLimitChange,
  disabled,
}: {
  range: [number, number];
  caseCount: number;
  limit: number;
  onLimitChange: (limit: number) => void;
  disabled: boolean;
}) {
  const { active, playing, speed, time, open, close, toggle, seek, setSpeed } = useAnimationClock();

  // Drive the clock from the display's frame rate while playing.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      // Cap the step so a background tab doesn't jump ahead on return.
      useAnimationClock.getState().tick(Math.min(0.1, (now - last) / 1000));
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  // Space toggles playback unless the user is typing or on a control.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.key !== ' ' || (target && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(target.tagName))) return;
      if (target?.getAttribute('role') === 'button') return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, toggle]);

  const shell = 'absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-slate-200 bg-white shadow-md';

  if (!active) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => open(range)}
        className={`${shell} flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50`}
      >
        <PlayIcon /> Play animation
      </button>
    );
  }

  return (
    <div className={`${shell} flex max-w-[calc(100%-7rem)] items-center gap-3 py-1.5 pl-1.5 pr-2`} role="group" aria-label="Animation controls">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pause' : 'Play'}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-700"
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      <span className="w-[4.5rem] shrink-0 text-sm font-semibold tabular-nums text-slate-900">{clockTime(time)}</span>
      <input
        type="range"
        aria-label="Time of evening"
        min={range[0]}
        max={range[1]}
        step={0.25}
        value={time}
        onChange={(e) => seek(Number(e.target.value))}
        className="w-40 min-w-16 shrink accent-slate-900 lg:w-64"
      />
      <select
        aria-label="Playback speed"
        value={speed}
        onChange={(e) => setSpeed(Number(e.target.value))}
        className="shrink-0 rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-800"
      >
        {SPEEDS.map((s) => (
          <option key={s} value={s}>
            {s}×
          </option>
        ))}
      </select>
      <select
        aria-label="Sessions to animate"
        value={limit}
        onChange={(e) => onLimitChange(Number(e.target.value))}
        title={`${caseCount.toLocaleString()} visits overlaid on one evening`}
        className="shrink-0 rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-800"
      >
        {CASE_LIMITS.map((l) => (
          <option key={l.value} value={l.value}>
            {l.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={close}
        aria-label="Close animation"
        className="shrink-0 rounded-full p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.75" aria-hidden>
          <path d="M2 2l8 8M10 2l-8 8" />
        </svg>
      </button>
    </div>
  );
}

function PlayIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
      <path d="M3 1.5v9l7.5-4.5z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
      <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" />
    </svg>
  );
}
