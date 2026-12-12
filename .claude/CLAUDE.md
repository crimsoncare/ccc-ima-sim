# CCC-IMA-SIM: clinic flow simulator + process-mining explorer

## What this is
A discrete-event simulator of a student-run clinic session (patients, clinical
teams, attendings), ported from ~1,400 lines of ES5 (kept in `legacy/` for
reference), plus a Celonis-style explorer that mines the simulated visits.

The question the app answers: does adding clinical teams help the clinic run
on time? Every figure and sentence in the UI is computed from simulation runs.

## Commands
```bash
pnpm install
pnpm dev          # dev server
pnpm test         # vitest
pnpm typecheck    # tsc --noEmit (unused locals/params are errors)
pnpm run build    # typecheck + vite build
pnpm preview      # serve dist/ at /ccc-ima-sim/
```

## Stack
Vite 8, TypeScript 6, React 19, TanStack Router (code-based routes, Analysis
and Simulation lazy-loaded), Zustand, Tailwind 4, ELK.js (layout only, loaded
on demand), Vitest. Charts and the process graph are hand-written SVG; there
is no charting or graph-rendering dependency.

## Layout
- `src/core/` — the simulator (ported; behaviour pinned by `golden-sample.test.ts`).
  `params.ts#withClinicalTeams` builds staffing scenarios. **The scheduler reads
  `params.actors.*`, not the `num*` counters** — changing only `numClinicalTeams`
  changes nothing.
- `src/workers/` — `monte-carlo.ts` (pure, tested), `simulation-worker.ts`
  (entry), `client.ts` (promise API, request ids).
- `src/analysis/findings.ts` — scenario summaries, comparison deltas. The
  dashboard prose is generated from these; do not hard-code conclusions.
- `src/mining/` — event logs, DFG, variants, happy path, case filters,
  throughput, `graph-view.ts` (activity/connection sliders),
  `activities.ts` (single source of truth for phases and colours).
  - `event-log.ts` mines the states the simulator really tracks (default).
  - `enriched-event-log.ts` is an **illustrative** decomposition: sub-activity
    names, their share of each phase and optional steps are assumptions. It is
    opt-in in the UI and must always be labelled as illustrative.
- `src/components/graph/` — `layout.ts` (ELK), `geometry.ts` (paths, arrows,
  label placement), `usePanZoom.ts`, `ProcessGraph.tsx` (presentational SVG),
  `TokenLayer.tsx` + `useProcessAnimation.tsx` (process animation; the clock is
  `src/store/animation-clock.ts`, the per-case tracks `src/mining/animation.ts`).
  Travel between activities is a visual device borrowed from the end of each
  stay; cases always arrive exactly when the next activity starts.
- `src/components/charts/` — `Histogram`, `IntervalChart`.
- `src/components/analysis/` — panels of the Analysis workspace.
- `src/routes/` — `index.tsx` (dashboard), `analysis.tsx`, `simulation.tsx`.
- `src/store/` — `simulation-store.ts` (params, single session, baseline and
  alternative Monte Carlo), `mining-store.ts` (traces → model, filters, view).

## Conventions
- Times are minutes after the clinic opens (5 PM); format with `src/lib/format.ts`.
- "Wait for attending" in the simulator spans from the end of the team meeting
  to the start of the attending meeting, so it includes the team's
  presentation to the attending. Say so wherever it is shown.
- Zero-length waits are scheduling artefacts and are not logged as activities.
- Phase colours are a validated categorical set (see `activities.ts`); reuse
  them rather than introducing new hues.

## Not implemented
- Drag-to-select on histograms.
- Persisting state across reloads (everything is recomputed on load).
- Mobile layout for the Analysis workspace (designed for ≥1100px).

## Deployment
GitHub Actions (`.github/workflows/static.yml`): test → build → Pages on push
to `master`/`main`. `vite.config.ts` uses base `/ccc-ima-sim/` (or `/` when
`VERCEL` is set). CI copies `index.html` to `404.html` so deep links reload.

## Git
- Never push without asking. Never amend. Never commit to main.
- Working branch: `claude/process-mining-explorer-BbJim`.
