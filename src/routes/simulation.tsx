/**
 * Simulation: edit the model's parameters and inspect single sessions.
 */
import { useState } from 'react';
import { JSONModal, ParameterModal } from '@/components/simulation/ParameterModal';
import { Timeline } from '@/components/simulation/Timeline';
import { Button, Card } from '@/components/ui';
import { clockTime } from '@/lib/format';
import { useSimulationStore } from '@/store/simulation-store';

export function SimulationPage() {
  const params = useSimulationStore((s) => s.params);
  const setParams = useSimulationStore((s) => s.setParams);
  const runSimulation = useSimulationStore((s) => s.runSimulation);
  const lastSimulation = useSimulationStore((s) => s.lastSimulation);
  const error = useSimulationStore((s) => s.error);
  const [modal, setModal] = useState<'params' | 'json' | null>(null);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-6 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Simulation</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            {params.actors.patients.length} patients, {params.actors.clinicalTeams.length} clinical teams and{' '}
            {params.actors.attendings.length} attendings; target end {clockTime(params.targetTime)}. Changing the
            parameters re-runs the analysis on every page.
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setModal('params')}>Edit parameters</Button>
          <Button onClick={() => setModal('json')}>Import / export JSON</Button>
          <Button variant="primary" onClick={runSimulation}>
            Simulate another session
          </Button>
        </div>
      </header>

      {error && <Card className="border-red-200 bg-red-50 p-4 text-sm text-red-800">Simulation failed: {error}</Card>}

      {lastSimulation && (
        <Card className="p-5">
          <p className="mb-4 text-sm text-slate-600">
            This session ended at <strong className="font-semibold text-slate-900">{clockTime(lastSimulation.time)}</strong>.
            Hover a row label to highlight who that person worked with.
          </p>
          <div className="overflow-x-auto">
            <Timeline actors={lastSimulation.actors} />
          </div>
        </Card>
      )}

      {modal === 'params' && <ParameterModal params={params} onSave={setParams} onClose={() => setModal(null)} />}
      {modal === 'json' && <JSONModal params={params} onImport={setParams} onClose={() => setModal(null)} />}
    </div>
  );
}
