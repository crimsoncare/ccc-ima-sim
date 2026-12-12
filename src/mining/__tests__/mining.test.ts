import { describe, it, expect } from 'vitest';
import { computeActivityStats } from '../activity-stats';
import { PROCESS_END, PROCESS_START, phaseOf } from '../activities';
import { computeDFG } from '../dfg';
import { extractEnrichedEventLog } from '../enriched-event-log';
import { extractEventLog } from '../event-log';
import { applyFilters } from '../filters';
import { selectGraphView } from '../graph-view';
import { computeHappyPath, getHappyPathElements } from '../happy-path';
import { buildProcessModel } from '../model';
import { aggregate, convertTimeUnit, histogram } from '../throughput';
import { edgeKey } from '../types';
import { extractVariants } from '../variants';
import { logOf, seededTraces } from './fixtures';

const WAIT_CODES = [103, 104, 107];

describe('event log from simulation states', () => {
  const log = extractEventLog(seededTraces());

  it('has one case per patient, each bracketed by check-in and check-out', () => {
    expect(log.cases).toHaveLength(8);
    for (const c of log.cases) {
      const acts = c.events.map((e) => e.activity);
      expect(acts[0]).toBe('Check in');
      expect(acts[acts.length - 1]).toBe('Check out');
      expect(acts).toContain('Clinical team meeting');
      expect(acts).toContain('Attending meeting');
    }
  });

  it('has non-decreasing timestamps within every case', () => {
    for (const c of log.cases) {
      for (let i = 1; i < c.events.length; i++) {
        expect(c.events[i].timestamp).toBeGreaterThanOrEqual(c.events[i - 1].timestamp);
      }
    }
  });

  it('omits waits that lasted no time at all', () => {
    const traces = seededTraces();
    for (const [i, c] of log.cases.entries()) {
      const realWaits = traces[i].timeline.filter(
        (t) => WAIT_CODES.includes(t.stateCode) && t.end !== null && t.end - t.start > 0,
      ).length;
      expect(c.events.filter((e) => e.activity.startsWith('Wait')).length).toBe(realWaits);
    }
  });

  it('can drop waiting states entirely', () => {
    const noWaits = extractEventLog(seededTraces(), { includeWaitingStates: false });
    for (const c of noWaits.cases) {
      expect(c.events.map((e) => e.activity)).toEqual([
        'Check in', 'Clinical team meeting', 'Attending meeting', 'Check out',
      ]);
    }
  });

  it('assigns the simulator states to the right phases', () => {
    expect(phaseOf('Check in').id).toBe('intake');
    expect(phaseOf('Wait for attending').id).toBe('waiting');
    expect(phaseOf('Clinical team meeting').id).toBe('team');
    expect(phaseOf('Attending meeting').id).toBe('attending');
  });
});

describe('decomposed (illustrative) event log', () => {
  it('refines the simulated phases without reordering time', () => {
    const traces = seededTraces();
    const base = extractEventLog(traces, { includeWaitingStates: false });
    const rich = extractEnrichedEventLog(traces);
    for (const [i, c] of rich.cases.entries()) {
      expect(c.events.length).toBeGreaterThan(base.cases[i].events.length);
      expect(c.events[0].timestamp).toBe(base.cases[i].events[0].timestamp);
      for (let j = 1; j < c.events.length; j++) {
        expect(c.events[j].timestamp).toBeGreaterThanOrEqual(c.events[j - 1].timestamp);
      }
    }
  });
});

describe('directly-follows graph', () => {
  const dfg = computeDFG(logOf('ABC', 'ABC', 'AC', 'ABBC'));
  const edge = (s: string, t: string) => dfg.edges.find((e) => e.source === s && e.target === t);

  it('counts events per activity and adds start/end terminals', () => {
    const freq = Object.fromEntries(dfg.nodes.map((n) => [n.activity, n.frequency]));
    expect(freq).toEqual({ [PROCESS_START]: 4, A: 4, B: 4, C: 4, [PROCESS_END]: 4 });
  });

  it('counts directly-follows pairs, including self-loops', () => {
    expect(edge('A', 'B')?.frequency).toBe(3);
    expect(edge('A', 'C')?.frequency).toBe(1);
    expect(edge('B', 'B')?.frequency).toBe(1);
    expect(edge('B', 'C')?.frequency).toBe(3);
    expect(edge(PROCESS_START, 'A')?.frequency).toBe(4);
    expect(edge('C', PROCESS_END)?.frequency).toBe(4);
  });

  it('records one start-to-start throughput time per traversal', () => {
    expect(edge('A', 'B')?.throughputTimes).toEqual([1, 1, 1]);
  });

  it('conserves flow: inflow equals outflow equals event count at every activity', () => {
    const real = computeDFG(extractEventLog(seededTraces()));
    for (const n of real.nodes) {
      if (n.activity === PROCESS_START || n.activity === PROCESS_END) continue;
      const inflow = real.edges.filter((e) => e.target === n.activity).reduce((s, e) => s + e.frequency, 0);
      const outflow = real.edges.filter((e) => e.source === n.activity).reduce((s, e) => s + e.frequency, 0);
      expect(inflow).toBe(n.frequency);
      expect(outflow).toBe(n.frequency);
    }
  });

  it('keeps activity names containing arrows intact', () => {
    const odd = computeDFG({
      cases: [{ id: 'x', variant: 'a->b > c', end: 2, events: [
        { caseId: 'x', activity: 'a->b', timestamp: 0 },
        { caseId: 'x', activity: 'c', timestamp: 1 },
      ] }],
    });
    expect(odd.edges.some((e) => e.source === 'a->b' && e.target === 'c')).toBe(true);
  });

  it('is empty for an empty log', () => {
    expect(computeDFG({ cases: [] })).toEqual({ nodes: [], edges: [] });
  });
});

describe('variants and happy path', () => {
  const log = logOf('ABC', 'ABC', 'AC', 'ABBC', 'XBC');
  const variants = extractVariants(log);

  it('groups identical traces, most frequent first', () => {
    expect(variants.map((v) => [v.id, v.activities.join(''), v.frequency])).toEqual([
      ['#1', 'ABC', 2], ['#2', 'AC', 1], ['#3', 'ABBC', 1], ['#4', 'XBC', 1],
    ]);
    expect(variants.reduce((s, v) => s + v.percentage, 0)).toBeCloseTo(100);
  });

  it('picks the most frequent variant between the most common start and end', () => {
    const hp = computeHappyPath(variants)!;
    expect(hp.activities).toEqual(['A', 'B', 'C']);
    expect(hp.frequency).toBe(2);
    expect(hp.percentage).toBeCloseTo(40);
  });

  it('weights start/end activities by cases, not by variants', () => {
    const hp = computeHappyPath(extractVariants(logOf('AZ', 'AZ', 'AZ', 'AZ', 'XZ', 'XYZ', 'XYYZ')))!;
    expect(hp.activities).toEqual(['A', 'Z']);
  });

  it('lists happy-path elements including terminals', () => {
    const { activities, edges } = getHappyPathElements(computeHappyPath(variants)!);
    expect([...activities]).toEqual([PROCESS_START, 'A', 'B', 'C', PROCESS_END]);
    expect(edges.has(edgeKey(PROCESS_START, 'A'))).toBe(true);
    expect(edges.has(edgeKey('C', PROCESS_END))).toBe(true);
    expect(edges.size).toBe(4);
  });

  it('returns null for an empty log', () => {
    expect(computeHappyPath([])).toBeNull();
  });
});

describe('graph view (activity / connection sliders)', () => {
  const model = buildProcessModel(logOf('ABC', 'ABC', 'ABC', 'AC', 'ABDC', 'ABDC', 'AEC'));
  const view = (a: number, c: number) => selectGraphView(model.dfg, model.happyPath, a, c);
  const names = (v: ReturnType<typeof view>) => v.nodes.map((n) => n.activity);

  it('starts on the happy path', () => {
    const v = view(0, 0);
    expect(names(v)).toEqual([PROCESS_START, 'A', 'B', 'C', PROCESS_END]);
    expect(v.edges.map((e) => edgeKey(e.source, e.target)).sort()).toEqual(
      [edgeKey(PROCESS_START, 'A'), edgeKey('A', 'B'), edgeKey('B', 'C'), edgeKey('C', PROCESS_END)].sort(),
    );
    expect(v.activityCount).toBe(3);
    expect(v.totalActivities).toBe(5);
  });

  it('adds activities most-frequent first', () => {
    expect(names(view(0.5, 0))).toContain('D');
    expect(names(view(0.5, 0))).not.toContain('E');
    expect(names(view(1, 0))).toContain('E');
  });

  it('never leaves a shown activity without a way in and a way out', () => {
    for (const a of [0, 0.5, 1]) {
      const v = view(a, 0);
      for (const n of v.nodes) {
        if (n.activity !== PROCESS_START) expect(v.edges.some((e) => e.target === n.activity)).toBe(true);
        if (n.activity !== PROCESS_END) expect(v.edges.some((e) => e.source === n.activity)).toBe(true);
      }
    }
  });

  it('shows the whole graph at full levels and reports coverage', () => {
    const v = view(1, 1);
    expect(v.nodes).toHaveLength(model.dfg.nodes.length);
    expect(v.edges).toHaveLength(model.dfg.edges.length);
    expect(v.activityCoverage).toBe(1);
    expect(v.connectionCoverage).toBe(1);
    expect(view(0, 0).connectionCoverage).toBeLessThan(1);
  });

  it('only ever draws edges between shown activities', () => {
    const v = view(0.5, 1);
    const shown = new Set(names(v));
    for (const e of v.edges) {
      expect(shown.has(e.source) && shown.has(e.target)).toBe(true);
    }
  });
});

describe('case filters', () => {
  const log = logOf('ABC', 'AC', 'XBC', 'ABD');
  const ids = (l: typeof log) => l.cases.map((c) => c.id);

  it('filters by activity', () => {
    expect(ids(applyFilters(log, [{ kind: 'activity', activity: 'B', mode: 'flow_through' }]))).toEqual(['c1', 'c3', 'c4']);
    expect(ids(applyFilters(log, [{ kind: 'activity', activity: 'B', mode: 'not_flow_through' }]))).toEqual(['c2']);
    expect(ids(applyFilters(log, [{ kind: 'activity', activity: 'A', mode: 'start_with' }]))).toEqual(['c1', 'c2', 'c4']);
    expect(ids(applyFilters(log, [{ kind: 'activity', activity: 'C', mode: 'end_with' }]))).toEqual(['c1', 'c2', 'c3']);
  });

  it('filters by connection', () => {
    expect(ids(applyFilters(log, [{ kind: 'edge', source: 'A', target: 'B', mode: 'with' }]))).toEqual(['c1', 'c4']);
    expect(ids(applyFilters(log, [{ kind: 'edge', source: 'A', target: 'B', mode: 'without' }]))).toEqual(['c2', 'c3']);
  });

  it('combines filters with AND', () => {
    expect(ids(applyFilters(log, [
      { kind: 'activity', activity: 'B', mode: 'flow_through' },
      { kind: 'activity', activity: 'C', mode: 'end_with' },
    ]))).toEqual(['c1', 'c3']);
  });

  it('agrees with activity coverage statistics', () => {
    const stats = computeActivityStats(log, 'flow_through');
    expect(stats.find((s) => s.activity === 'B')).toMatchObject({ count: 3, totalCases: 4, percentage: 75 });
    expect(computeActivityStats(log, 'start_with').reduce((s, a) => s + a.count, 0)).toBe(4);
  });
});

describe('throughput aggregation', () => {
  const values = [1, 2, 3, 4, 100, 6, 7, 8, 9, 10];

  it('aggregates by each method', () => {
    expect(aggregate(values, 'median')).toBe(6.5);
    expect(aggregate(values, 'mean')).toBe(15);
    expect(aggregate(values, 'min')).toBe(1);
    expect(aggregate(values, 'max')).toBe(100);
    expect(aggregate(values, 'trimmed_mean')).toBeCloseTo(49 / 8);
    expect(aggregate([], 'median')).toBe(0);
  });

  it('converts units', () => {
    expect(convertTimeUnit(90, 'hours')).toBe(1.5);
    expect(convertTimeUnit(2, 'seconds')).toBe(120);
  });

  it('bins every value exactly once', () => {
    const bins = histogram([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5);
    expect(bins.map((b) => b.count)).toEqual([2, 2, 2, 2, 2]);
    expect(bins[0].x0).toBe(1);
    expect(bins[4].x1).toBe(10);
  });

  it('handles a single distinct value', () => {
    expect(histogram([5, 5, 5], 4).reduce((s, b) => s + b.count, 0)).toBe(3);
  });
});
