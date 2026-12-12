/**
 * The process model derived from an event log: everything the explorer
 * views need, computed in one place so they always describe the same cases.
 */
import { computeDFG } from './dfg';
import { computeHappyPath, type HappyPath } from './happy-path';
import { extractVariants } from './variants';
import type { DirectlyFollowsGraph, EventLog, Variant } from './types';

export interface ProcessModel {
  eventLog: EventLog;
  dfg: DirectlyFollowsGraph;
  variants: Variant[];
  happyPath: HappyPath | null;
}

export function buildProcessModel(eventLog: EventLog): ProcessModel {
  const variants = extractVariants(eventLog);
  return {
    eventLog,
    dfg: computeDFG(eventLog),
    variants,
    happyPath: computeHappyPath(variants),
  };
}
