/**
 * Dashboard: the staffing question, told with numbers computed from the
 * simulation runs. No figure or conclusion on this page is hard-coded.
 */
import { useMemo } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { bottleneckOf, compare, summarize, formatDelta, type Comparison } from '@/analysis/findings';
import { ProcessGraph } from '@/components/graph/ProcessGraph';
import { useProcessAnimation } from '@/components/graph/useProcessAnimation';
import { ComparisonCharts } from '@/components/simulation/ComparisonCharts';
import { EvidenceCharts } from '@/components/simulation/EvidenceCharts';
import { Timeline } from '@/components/simulation/Timeline';
import { BarRow, Button, Card, SegmentedControl, Spinner } from '@/components/ui';
import { WorkflowChevron } from '@/components/workflow/WorkflowChevron';
import { clockTime, duration, percent } from '@/lib/format';
import { extractEventLog } from '@/mining/event-log';
import { buildProcessModel } from '@/mining/model';
import type { Case } from '@/mining/types';
import { useMiningStore, type Selection } from '@/store/mining-store';
import { TRACE_SESSIONS, useSimulationStore } from '@/store/simulation-store';

const NO_CASES: Case[] = [];

function Section({ id, title, lead, children }: { id: string; title: string; lead: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <p className="mb-5 mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600">{lead}</p>
      {children}
    </section>
  );
}

function Stat({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-0.5 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{value}</div>
      {note && <div className="mt-0.5 text-xs text-slate-500">{note}</div>}
    </div>
  );
}

function Pending({ children }: { children: React.ReactNode }) {
  return (
    <Card className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
      <Spinner /> {children}
    </Card>
  );
}

/** Plain-language reading of the comparison; every clause is driven by the data. */
function verdict(c: Comparison): string[] {
  const { base, alt } = c;
  const lines: string[] = [];

  lines.push(
    c.clinicEnd.direction === 'flat'
      ? `Clinic end time barely moves: the median session ends at ${clockTime(base.medianClinicEnd)} with ${base.numClinicalTeams} teams and ${clockTime(alt.medianClinicEnd)} with ${alt.numClinicalTeams}.`
      : `The median session ends ${Math.abs(Math.round(c.clinicEnd.diff))} minutes ${c.clinicEnd.direction === 'lower' ? 'earlier' : 'later'} (${clockTime(base.medianClinicEnd)} → ${clockTime(alt.medianClinicEnd)}).`,
  );
  lines.push(
    `Sessions running past the ${clockTime(base.targetTime)} target go from ${percent(base.overrunShare)} to ${percent(alt.overrunShare)}.`,
  );
  lines.push(
    c.waitForTeam.direction === 'flat'
      ? `Patients wait about as long for a clinical team (${duration(base.meanWaitForTeam)} → ${duration(alt.meanWaitForTeam)}).`
      : `Patients wait ${c.waitForTeam.direction === 'lower' ? 'less' : 'more'} for a clinical team: ${duration(base.meanWaitForTeam)} → ${duration(alt.meanWaitForTeam)} on average.`,
  );
  lines.push(
    c.waitForAttending.direction === 'flat'
      ? `The wait for an attending does not improve (${duration(base.meanWaitForAttending)} → ${duration(alt.meanWaitForAttending)}): the same ${alt.numAttendings} attendings serve every team.`
      : `The wait for an attending gets ${c.waitForAttending.direction === 'lower' ? 'shorter' : 'longer'}: ${duration(base.meanWaitForAttending)} → ${duration(alt.meanWaitForAttending)} with the same ${alt.numAttendings} attendings.`,
  );
  const queue = bottleneckOf(alt);
  if (queue !== 'none') {
    lines.push(
      `With ${alt.numClinicalTeams} teams the longer queue is the one for ${queue === 'attending' ? 'an attending' : 'a clinical team'} (${duration(Math.max(alt.meanWaitForAttending, alt.meanWaitForTeam))} vs ${duration(Math.min(alt.meanWaitForAttending, alt.meanWaitForTeam))}).`,
    );
  }
  return lines;
}

export function DashboardPage() {
  const params = useSimulationStore((s) => s.params);
  const lastSimulation = useSimulationStore((s) => s.lastSimulation);
  const runSimulation = useSimulationStore((s) => s.runSimulation);
  const baseline = useSimulationStore((s) => s.baseline);
  const alternative = useSimulationStore((s) => s.alternative);
  const altClinicalTeams = useSimulationStore((s) => s.altClinicalTeams);
  const setAltClinicalTeams = useSimulationStore((s) => s.setAltClinicalTeams);
  const status = useSimulationStore((s) => s.status);
  const traces = useMiningStore((s) => s.traces);

  const teams = params.actors.clinicalTeams.length;
  const attendings = params.actors.attendings.length;
  const patients = params.actors.patients.length;

  const summary = useMemo(() => (baseline ? summarize(baseline) : null), [baseline]);
  const comparison = useMemo(() => (baseline && alternative ? compare(baseline, alternative) : null), [baseline, alternative]);
  // The dashboard always shows the real simulated states, whatever the Analysis page is set to.
  const model = useMemo(() => (traces.length > 0 ? buildProcessModel(extractEventLog(traces)) : null), [traces]);

  // Clicking a step or connection here opens it in the Analysis workspace.
  const navigate = useNavigate();
  const openInAnalysis = (selection: Selection | null) => {
    if (!selection) return;
    const mining = useMiningStore.getState();
    // This graph shows the simulated states, so Analysis must be on them too.
    if (mining.detail !== 'states') mining.setDetail('states');
    mining.select(selection);
    void navigate({ to: '/analysis' });
  };

  const animation = useProcessAnimation(model?.eventLog.cases ?? NO_CASES);

  const altOptions = [teams - 1, teams + 1, teams + 2, teams + 4]
    .filter((n) => n >= 1)
    .map((n) => ({ value: String(n), label: `${n} teams` }));

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-6 py-10">
      {/* ── The question ── */}
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Crimson Care Collaborative · Internal Medicine Associates
        </p>
        <h1 className="mt-2 max-w-3xl text-3xl font-semibold leading-tight tracking-tight text-slate-900">
          Would more clinical teams help the clinic run on time?
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
          An evening session has {patients} patients, {teams} student clinical teams and {attendings} attendings. Every
          patient is seen by a team, the team presents to an attending, and the attending then sees the patient with
          the team. This page simulates that session thousands of times to see where time goes, and what changes with
          a different number of teams.
        </p>

        <Card className="mt-6 p-5">
          <div className="mb-3 text-xs font-medium text-slate-500">A typical visit</div>
          <div className="overflow-x-auto">
            <div className="min-w-[640px]">
              <WorkflowChevron />
            </div>
          </div>
        </Card>

        <Card className="mt-4 p-5">
          {summary ? (
            <>
              <div className="grid grid-cols-2 gap-x-8 gap-y-5 md:grid-cols-4">
                <Stat value={clockTime(summary.medianClinicEnd)} label="Median clinic end" note={`Target ${clockTime(params.targetTime)}`} />
                <Stat value={percent(summary.overrunShare)} label="Sessions ending after target" note={`95th percentile ${clockTime(summary.p95ClinicEnd)}`} />
                <Stat value={duration(summary.meanWaitForTeam)} label="Mean wait for a team" note="Per patient" />
                <Stat value={duration(summary.meanWaitForAttending)} label="Mean wait for an attending" note="Incl. team’s presentation" />
              </div>
              <p className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-500">
                From {summary.numSessions.toLocaleString()} simulated sessions with the current parameters. Durations
                are drawn from the distributions on the <Link to="/simulation" className="underline">Simulation</Link> page;
                they are modelling assumptions, not clinic records.
              </p>
            </>
          ) : (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Spinner /> Simulating the current staffing…
            </div>
          )}
        </Card>
      </header>

      {/* ── The process ── */}
      <Section
        id="process"
        title="How patients move through the clinic"
        lead={
          model
            ? `Each of the ${model.eventLog.cases.length.toLocaleString()} visits in ${TRACE_SESSIONS.toLocaleString()} simulated sessions follows one of ${model.variants.length} paths. They differ only in where the patient had to wait. Numbers on the lines are visits taking that step. Play the animation to watch an evening unfold: dots are patients on the move, and the dark badges count who is at each step right now. Click a step to open it in Analysis.`
            : 'Mining the simulated visits…'
        }
      >
        {model ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_20rem]">
            <Card className="relative h-[720px] overflow-hidden bg-slate-50">
              <ProcessGraph
                nodes={model.dfg.nodes}
                edges={model.dfg.edges}
                kpi="frequency"
                aggregation="median"
                timeUnit="minutes"
                selection={null}
                onSelect={openInAnalysis}
                topInset={48}
                overlay={animation.overlay}
              />
              {animation.controls}
            </Card>
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-slate-900">Paths taken</h3>
              <ul className="mt-4 space-y-5">
                {model.variants.slice(0, 5).map((v) => {
                  const waits = v.activities.filter((a) => a.startsWith('Wait'));
                  return (
                    <li key={v.id}>
                      <BarRow
                        label={waits.length === 0 ? 'No waiting' : `${waits.length} ${waits.length === 1 ? 'wait' : 'waits'}`}
                        value={`${v.percentage.toFixed(0)}%`}
                        share={v.percentage / 100}
                      />
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                        {waits.length === 0 ? 'Straight from one step to the next.' : waits.map((w, i) => (i === 0 ? w : w.toLowerCase())).join(', then ') + '.'}
                      </p>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-6 border-t border-slate-200 pt-4">
                <Link to="/analysis" className="text-sm font-medium text-blue-700 hover:underline">
                  Explore variants, filters and timing →
                </Link>
              </div>
            </Card>
          </div>
        ) : (
          <Pending>Simulating sessions…</Pending>
        )}
      </Section>

      {/* ── One session ── */}
      <Section
        id="session"
        title="One session, minute by minute"
        lead="A single simulated evening. Solid bars are meetings; outlined bars are waiting. Hover a row label to highlight who that person worked with."
      >
        <Card className="p-5">
          {lastSimulation && (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-slate-600">
                  This session ended at <strong className="font-semibold text-slate-900">{clockTime(lastSimulation.time)}</strong>
                </span>
                <Button onClick={runSimulation}>Simulate another session</Button>
              </div>
              <div className="overflow-x-auto">
                <Timeline actors={lastSimulation.actors} />
              </div>
            </>
          )}
        </Card>
      </Section>

      {/* ── Evidence ── */}
      <Section
        id="evidence"
        title="Across thousands of sessions"
        lead={
          baseline
            ? `One evening can be lucky or unlucky, so the same session was simulated ${baseline.numSessions.toLocaleString()} times with ${teams} teams. Each row shows the spread across those sessions.`
            : 'Running the Monte Carlo simulation…'
        }
      >
        {baseline ? (
          <Card className="p-6">
            <EvidenceCharts results={baseline} />
          </Card>
        ) : (
          <Pending>Simulating sessions…</Pending>
        )}
      </Section>

      {/* ── Comparison ── */}
      <Section
        id="comparison"
        title={`What changes with ${altClinicalTeams} clinical teams?`}
        lead={`Same patients, same appointment times, same ${attendings} attendings; only the number of clinical teams differs.`}
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <span className="text-sm text-slate-600">Compare {teams} teams with</span>
          <SegmentedControl
            label="Alternative number of clinical teams"
            value={String(altClinicalTeams)}
            options={altOptions}
            onChange={(v) => setAltClinicalTeams(Number(v))}
          />
        </div>
        {comparison && baseline && alternative ? (
          <Card className="p-6">
            <ComparisonCharts comparison={comparison} baseline={baseline} alternative={alternative} />
          </Card>
        ) : status === 'error' ? (
          <Card className="p-6 text-sm text-red-700">The comparison could not be simulated.</Card>
        ) : (
          <Pending>Simulating {altClinicalTeams} clinical teams…</Pending>
        )}
      </Section>

      {/* ── The answer ── */}
      <Section
        id="answer"
        title="So, should the clinic add teams?"
        lead="What the simulation supports, stated with the numbers it produced."
      >
        {comparison ? (
          <Card className="p-6">
            <ul className="space-y-3">
              {verdict(comparison).map((line) => (
                <li key={line} className="flex gap-3 text-sm leading-relaxed text-slate-800">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                  {line}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
              Net effect on a patient’s time in clinic: {formatDelta(comparison.timeInClinic.diff)} on average.
              Differences under 2 minutes are reported as no change. These are properties of the model and its assumed
              duration distributions; they have not been validated against recorded clinic sessions.
            </p>
          </Card>
        ) : (
          <Pending>Waiting for the comparison…</Pending>
        )}
      </Section>
    </div>
  );
}
