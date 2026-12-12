import { describe, it, expect, beforeEach } from 'vitest';
import { setRandomSeed } from '../math';
import { withClinicalTeams } from '../params';
import type { SimulationParams } from '../simulation';
import { compare, summarize, bottleneckOf, formatDelta } from '@/analysis/findings';
import { runMonteCarlo } from '@/workers/monte-carlo';
import exampleParams from '../../../example.json';

const params = exampleParams as SimulationParams;

describe('withClinicalTeams', () => {
  it('changes the actor list the scheduler actually reads', () => {
    const six = withClinicalTeams(params, 6);
    expect(six.numClinicalTeams).toBe(6);
    expect(six.actors.clinicalTeams.map((t) => t.id)).toEqual([
      'ClinicalTeam-1', 'ClinicalTeam-2', 'ClinicalTeam-3', 'ClinicalTeam-4', 'ClinicalTeam-5', 'ClinicalTeam-6',
    ]);
    expect(six.actors.patients).toEqual(params.actors.patients);
  });

  it('does not mutate the base parameters', () => {
    withClinicalTeams(params, 6);
    expect(params.actors.clinicalTeams).toHaveLength(4);
    expect(params.numClinicalTeams).toBe(4);
  });

  it('drops preferences for teams that no longer exist', () => {
    const two = withClinicalTeams(params, 2);
    for (const p of two.actors.patients) {
      expect(['None', 'ClinicalTeam-1', 'ClinicalTeam-2']).toContain(p.preferredClinicalTeam);
    }
  });

  it('rejects nonsense counts', () => {
    expect(() => withClinicalTeams(params, 0)).toThrow();
    expect(() => withClinicalTeams(params, 2.5)).toThrow();
  });
});

describe('Monte Carlo', () => {
  beforeEach(() => setRandomSeed(7));

  it('reports one sample per session for every metric', () => {
    const r = runMonteCarlo(params, 50, 10);
    expect(r.times.samples).toHaveLength(50);
    expect(r.patients).toHaveLength(8);
    expect(r.clinicalTeams).toHaveLength(4);
    expect(r.attendings).toHaveLength(2);
    for (const p of r.patients) {
      expect(p.waitingForAttending.samples).toHaveLength(50);
      expect(p.waitingForClinicalTeam.samples).toHaveLength(50);
      expect(Number.isFinite(p.waitingForAttending.mean)).toBe(true);
      expect(p.seenByPreferredClinicalTeam).toBeGreaterThanOrEqual(0);
      expect(p.seenByPreferredClinicalTeam).toBeLessThanOrEqual(100);
    }
  });

  it('keeps traces for the requested sessions with unique case ids', () => {
    const r = runMonteCarlo(params, 50, 10);
    expect(r.traces).toHaveLength(80);
    expect(new Set(r.traces.map((t) => t.id)).size).toBe(80);
    expect(r.traceSessions).toBe(10);
  });

  it('every team sees every patient exactly once between them', () => {
    const r = runMonteCarlo(params, 50);
    const total = r.clinicalTeams.reduce((s, t) => s + t.patientsSeen.mean, 0);
    expect(total).toBeCloseTo(8);
  });
});

describe('scenario comparison (4 vs 6 clinical teams)', () => {
  it('simulates genuinely different clinics', () => {
    setRandomSeed(11);
    const base = runMonteCarlo(params, 400);
    setRandomSeed(11);
    const alt = runMonteCarlo(withClinicalTeams(params, 6), 400);
    const c = compare(base, alt);

    expect(c.base.numClinicalTeams).toBe(4);
    expect(c.alt.numClinicalTeams).toBe(6);
    // More teams can only help patients reach a team sooner.
    expect(c.waitForTeam.alt).toBeLessThan(c.waitForTeam.base);
    expect(c.waitForTeam.direction).toBe('lower');
    // The two runs are not the same distribution.
    expect(c.alt.meanWaitForAttending).not.toBeCloseTo(c.base.meanWaitForAttending, 3);
  });

  it('summarises a run and names the larger queue', () => {
    setRandomSeed(3);
    const s = summarize(runMonteCarlo(params, 200));
    expect(s.overrunShare).toBeGreaterThanOrEqual(0);
    expect(s.overrunShare).toBeLessThanOrEqual(1);
    expect(s.p95ClinicEnd).toBeGreaterThanOrEqual(s.medianClinicEnd);
    expect(bottleneckOf(s)).toBe(s.meanWaitForAttending >= s.meanWaitForTeam ? 'attending' : 'team');
  });

  it('formats signed deltas', () => {
    expect(formatDelta(-12.4)).toBe('−12 min');
    expect(formatDelta(3.6)).toBe('+4 min');
    expect(formatDelta(0.2)).toBe('±0 min');
  });
});
