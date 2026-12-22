import { Simulation } from '../src/sim/core/Simulation.ts';
import { assertExecutionOwner } from '../src/sim/runtime/authority.ts';
import { toCheckpointRecord, type CheckpointRecord } from '../src/sim/persistence/CheckpointRecords.ts';

/** QA-only wrapper, separate from gameplay saves, auto fixtures and gates. */
export interface HeadlessReplayCheckpoint {
  readonly kind: 'headless-replay';
  readonly version: 1;
  readonly focusBand: number | null;
  readonly checkpoint: CheckpointRecord;
}

function readFocus(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new TypeError('Expected an explicit headless focus band or null');
  }
  return value;
}

function requireStandalone(sim: Simulation): void {
  if (sim.player !== null) throw new TypeError('A possessed world uses its ordinary checkpoint');
  if (sim.worldFrame !== null || sim.world.waterKind !== undefined) {
    throw new TypeError('Headless replay context accepts standalone classic worlds only');
  }
  assertExecutionOwner(sim);
}

/** For standalone detailed scenes with no possessed actor. */
export function captureHeadlessReplay(sim: Simulation): HeadlessReplayCheckpoint {
  requireStandalone(sim);
  return { kind: 'headless-replay', version: 1, focusBand: readFocus(sim.headlessFocusBand),
    checkpoint: toCheckpointRecord(sim) };
}

/** Restore the canonical checkpoint and then the original runner setting.
 * Do not substitute the first surviving band; it may differ at capture time. */
export function restoreHeadlessReplay(input: unknown): Simulation {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new TypeError('Expected a headless replay checkpoint');
  }
  const header = input as Record<string, unknown>;
  if (header.kind !== 'headless-replay' || header.version !== 1 ||
      Object.keys(header).length !== 4 || !Object.hasOwn(header, 'focusBand') ||
      !Object.hasOwn(header, 'checkpoint')) {
    throw new TypeError('Expected a version 1 headless replay checkpoint');
  }
  const focus = readFocus(header.focusBand);
  const sim = Simulation.fromCheckpointRecord(header.checkpoint);
  requireStandalone(sim);
  sim.headlessFocusBand = focus;
  return sim;
}
