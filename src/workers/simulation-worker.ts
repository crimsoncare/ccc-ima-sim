/**
 * Web Worker entry point: keeps Monte Carlo runs off the main thread.
 */
import type { WorkerRequest, WorkerResponse } from '@/types/monte-carlo';
import { runMonteCarlo } from './monte-carlo';

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const { id, params, numSessions, traceSessions } = e.data;
  let response: WorkerResponse;
  try {
    response = { id, ok: true, results: runMonteCarlo(params, numSessions, traceSessions) };
  } catch (err) {
    response = { id, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
  self.postMessage(response);
};
