/** #170 bounded laboratory command. Tick boundaries are observations, not
 * causal attribution of intake, recovery, work or interrupts (OBS-1b). */
import type { Simulation } from '../sim/core/Simulation.ts';
import type { Person } from '../sim/entities/Person.ts';
import { attachDecisionTrace, captureDecisionState, type DecisionObservation, type DecisionState } from '../sim/ai/DecisionTrace.ts';

export const MAX_TRACE_TICKS = 60;
export interface NpcTraceFrame {
  tick: number; before: DecisionState; after: DecisionState | null;
  decisions: DecisionObservation[]; droppedDecisions: number;
}
export interface NpcTraceResult {
  schemaVersion: 1; id: number; startTick: number; endTick: number; steps: number;
  status: 'limit' | 'dead' | 'actor_unavailable'; frames: NpcTraceFrame[];
}
export function traceNpc(sim: Simulation, person: Person, ticks: number): NpcTraceResult {
  if (!Number.isSafeInteger(ticks) || ticks < 1 || ticks > MAX_TRACE_TICKS ||
      sim.peopleById.get(person.id) !== person || !person.alive || !sim.people.includes(person)) {
    throw new RangeError('Invalid trace actor or tick limit');
  }
  const startTick = sim.time.tick, frames: NpcTraceFrame[] = [];
  let status: NpcTraceResult['status'] = 'limit';
  const subscription = attachDecisionTrace(person);
  try {
    for (let i = 0; i < ticks; i++) {
      const before = captureDecisionState(person);
      sim.step();
      const retained = sim.peopleById.get(person.id) === person;
      const after = retained ? captureDecisionState(person) : null;
      frames.push({ tick: sim.time.tick, before, after, ...subscription.recorder.drain() });
      if (!person.alive) { status = 'dead'; break; }
      if (!retained || !sim.people.includes(person)) { status = 'actor_unavailable'; break; }
    }
  } finally { subscription.detach(); }
  return { schemaVersion: 1, id: person.id, startTick, endTick: sim.time.tick,
    steps: frames.length, status, frames };
}
