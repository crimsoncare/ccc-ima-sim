/**
 * Playback clock for the process animation. Kept in its own store so that a
 * tick re-renders only the token layer and the transport bar, not the graph.
 */
import { create } from 'zustand';

/** Simulation minutes that pass per real second at 1× speed. */
export const MINUTES_PER_SECOND = 6;

interface AnimationClock {
  active: boolean;
  playing: boolean;
  speed: number;
  /** Current simulation time, minutes after opening. */
  time: number;
  range: [number, number];

  /** Show the animation and start playing from the beginning of `range`. */
  open: (range: [number, number]) => void;
  close: () => void;
  /** Change the playable range (e.g. after a filter), keeping the position if it still fits. */
  setRange: (range: [number, number]) => void;
  toggle: () => void;
  seek: (time: number) => void;
  setSpeed: (speed: number) => void;
  /** Advance by `seconds` of real time; stops at the end of the range. */
  tick: (seconds: number) => void;
}

export const useAnimationClock = create<AnimationClock>((set, get) => ({
  active: false,
  playing: false,
  speed: 1,
  time: 0,
  range: [0, 0],

  open: (range) => set({ active: true, playing: true, range, time: range[0] }),
  close: () => set({ active: false, playing: false }),
  setRange: (range) => set({ range, time: Math.max(range[0], Math.min(range[1], get().time)) }),
  toggle: () => {
    const { playing, time, range } = get();
    // Pressing play at the end starts over.
    set(!playing && time >= range[1] ? { playing: true, time: range[0] } : { playing: !playing });
  },
  seek: (time) => set({ time }),
  setSpeed: (speed) => set({ speed }),
  tick: (seconds) => {
    const { playing, time, speed, range } = get();
    if (!playing) return;
    const next = time + seconds * speed * MINUTES_PER_SECOND;
    set(next >= range[1] ? { time: range[1], playing: false } : { time: next });
  },
}));
