/**
 * Promise-based client for the simulation worker. Each request carries an id
 * so concurrent runs can never receive each other's results.
 */
import type { SimulationParams } from '@/core/simulation';
import type { MonteCarloResults, WorkerRequest, WorkerResponse } from '@/types/monte-carlo';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (r: MonteCarloResults) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./simulation-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const request = pending.get(e.data.id);
      if (!request) return;
      pending.delete(e.data.id);
      if (e.data.ok) request.resolve(e.data.results);
      else request.reject(new Error(e.data.error));
    };
    worker.onerror = (e) => {
      for (const request of pending.values()) request.reject(new Error(e.message || 'Simulation worker failed'));
      pending.clear();
    };
  }
  return worker;
}

export function runMonteCarloInWorker(
  params: SimulationParams,
  numSessions: number,
  traceSessions = 0,
): Promise<MonteCarloResults> {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    const request: WorkerRequest = { id, params, numSessions, traceSessions };
    getWorker().postMessage(request);
  });
}
