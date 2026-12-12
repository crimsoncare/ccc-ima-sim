import { describe, it, expect } from 'vitest';
import { PROCESS_END, PROCESS_START } from '../activities';
import { buildTrack, buildTracks, timeRange, tokenStateAt } from '../animation';
import { extractEventLog } from '../event-log';
import { toCase } from '../event-log';
import { seededTraces } from './fixtures';

// A at t=10, B at t=30, case ends at t=40.
const simple = toCase(
  'c1',
  [
    { caseId: 'c1', activity: 'A', timestamp: 10 },
    { caseId: 'c1', activity: 'B', timestamp: 30 },
  ],
  40,
);

describe('process animation tracks', () => {
  const track = buildTrack(simple)!;

  it('arrives at each activity exactly when it starts', () => {
    expect(track.moves.map((m) => [m.source, m.target, m.arrive])).toEqual([
      [PROCESS_START, 'A', 10],
      ['A', 'B', 30],
      ['B', PROCESS_END, 42.5],
    ]);
  });

  it('borrows capped travel time from the end of a stay', () => {
    // 20-minute stay at A: 35% would be 7 min, capped at 4.
    expect(track.stays[0]).toEqual({ activity: 'A', from: 10, to: 26 });
    // The last activity is shown for its full real duration.
    expect(track.stays[1]).toEqual({ activity: 'B', from: 30, to: 40 });
  });

  it('reports where the case is over time', () => {
    expect(tokenStateAt(track, 5)).toBeNull();
    expect(tokenStateAt(track, 8.75)).toEqual({ kind: 'moving', source: PROCESS_START, target: 'A', progress: 0.5 });
    expect(tokenStateAt(track, 15)).toEqual({ kind: 'at', activity: 'A' });
    expect(tokenStateAt(track, 28)).toEqual({ kind: 'moving', source: 'A', target: 'B', progress: 0.5 });
    expect(tokenStateAt(track, 35)).toEqual({ kind: 'at', activity: 'B' });
    expect(tokenStateAt(track, 41.25)).toMatchObject({ kind: 'moving', target: PROCESS_END, progress: 0.5 });
    expect(tokenStateAt(track, 43)).toBeNull();
  });

  it('is always somewhere between appearing and leaving', () => {
    const tracks = buildTracks(extractEventLog(seededTraces()).cases);
    expect(tracks).toHaveLength(8);
    const [lo, hi] = timeRange(tracks);
    for (const t of tracks) {
      for (let time = t.start; time < t.end; time += 0.37) {
        expect(tokenStateAt(t, time), `${t.caseId} at ${time}`).not.toBeNull();
      }
      expect(t.start).toBeGreaterThanOrEqual(lo);
      expect(t.end).toBeLessThanOrEqual(hi);
    }
  });

  it('conserves cases: at any moment each visible case is in exactly one place', () => {
    const tracks = buildTracks(extractEventLog(seededTraces()).cases);
    for (let time = 0; time < 200; time += 7.3) {
      const visible = tracks.filter((t) => time >= t.start && time <= t.end).length;
      const placed = tracks.filter((t) => tokenStateAt(t, time) !== null).length;
      expect(placed).toBe(visible);
    }
  });

  it('skips empty cases', () => {
    expect(buildTrack(toCase('empty', [], 0))).toBeNull();
    expect(timeRange([])).toEqual([0, 0]);
  });
});
