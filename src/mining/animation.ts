/**
 * Process animation: where each case is at a given moment.
 *
 * A case sits at an activity from the moment it starts until shortly before
 * the next one starts, then travels along the connecting edge so that it
 * arrives exactly when the next activity begins. Travel time is a visual
 * device (the log has no "in transit" time), so it is borrowed from the end
 * of the stay and capped, never added to the case's real duration.
 */
import { PROCESS_END, PROCESS_START } from './activities';
import type { Case } from './types';

/** Share of a stay spent visibly travelling to the next activity. */
const TRAVEL_SHARE = 0.35;
/** Longest travel, in simulation minutes. */
const MAX_TRAVEL = 4;
/** Travel from the start terminal and to the end terminal. */
const TERMINAL_TRAVEL = 2.5;

export interface Move {
  source: string;
  target: string;
  depart: number;
  arrive: number;
}

export interface Stay {
  activity: string;
  from: number;
  to: number;
}

export interface Track {
  caseId: string;
  /** First and last moment the case is on screen. */
  start: number;
  end: number;
  moves: Move[];
  stays: Stay[];
}

export type TokenState =
  | { kind: 'moving'; source: string; target: string; progress: number }
  | { kind: 'at'; activity: string };

export function buildTrack(c: Case): Track | null {
  const { events } = c;
  if (events.length === 0) return null;
  const moves: Move[] = [];
  const stays: Stay[] = [];

  const first = events[0].timestamp;
  moves.push({ source: PROCESS_START, target: events[0].activity, depart: first - TERMINAL_TRAVEL, arrive: first });

  for (let i = 0; i < events.length; i++) {
    const arrivedAt = events[i].timestamp;
    const isLast = i === events.length - 1;
    const nextStart = isLast ? Math.max(c.end, arrivedAt) : events[i + 1].timestamp;
    // The last activity runs to its real end; the trip to "Process End" comes after it.
    const travel = isLast ? 0 : Math.min(MAX_TRAVEL, (nextStart - arrivedAt) * TRAVEL_SHARE);
    const depart = nextStart - travel;
    stays.push({ activity: events[i].activity, from: arrivedAt, to: depart });
    moves.push(
      isLast
        ? { source: events[i].activity, target: PROCESS_END, depart, arrive: depart + TERMINAL_TRAVEL }
        : { source: events[i].activity, target: events[i + 1].activity, depart, arrive: nextStart },
    );
  }

  return { caseId: c.id, start: moves[0].depart, end: moves[moves.length - 1].arrive, moves, stays };
}

export function buildTracks(cases: Case[]): Track[] {
  return cases.map(buildTrack).filter((t): t is Track => t !== null);
}

/** Where the case is at `time`, or null before it appears / after it leaves. */
export function tokenStateAt(track: Track, time: number): TokenState | null {
  if (time < track.start || time > track.end) return null;
  for (const move of track.moves) {
    if (time >= move.depart && time < move.arrive) {
      return {
        kind: 'moving',
        source: move.source,
        target: move.target,
        progress: (time - move.depart) / (move.arrive - move.depart),
      };
    }
  }
  for (const stay of track.stays) {
    if (time >= stay.from && time <= stay.to) return { kind: 'at', activity: stay.activity };
  }
  return null;
}

/** Earliest appearance and latest disappearance across all tracks. */
export function timeRange(tracks: Track[]): [number, number] {
  if (tracks.length === 0) return [0, 0];
  let lo = Infinity;
  let hi = -Infinity;
  for (const t of tracks) {
    if (t.start < lo) lo = t.start;
    if (t.end > hi) hi = t.end;
  }
  return [lo, hi];
}
