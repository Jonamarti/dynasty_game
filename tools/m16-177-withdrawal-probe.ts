/**
 * Branch-only diagnostic for #177: exact historical source, read-only hooks.
 * Run one scenario per process. Clean arm captures only the final owner.
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { toCheckpointRecord } from '../src/sim/persistence/CheckpointRecords.ts';
import { ActionSystem, type ActionContext } from '../src/sim/systems/ActionSystem.ts';
import { Brain, lastScores, lastDrives, type BrainContext } from '../src/sim/ai/Brain.ts';
import type { Person } from '../src/sim/entities/Person.ts';
import { isHerd, type Building } from '../src/sim/entities/Building.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';
import { SCENARIOS, runScenario, markMatrixRun } from './simcheck.ts';
import { stableJson } from './checkpoint-fingerprint.ts';
import { scenarioMatrixRecord } from './scenario-matrix.ts';

const args = process.argv.slice(2).filter(s => s !== '--');
const [name, mode, output] = args;
if (args.length !== 3 || !name || !Object.hasOwn(SCENARIOS, name) ||
    !output || (mode !== 'clean' && mode !== 'observed')) {
  throw new Error('Usage: vite-node tools/m16-177-withdrawal-probe.ts -- <scenario> <clean|observed> <output>');
}
const scenario = SCENARIOS[name]!;
if (scenario.world || scenario.create || scenario.setup) {
  throw new Error('This probe covers fresh detailed scenarios without extra fixture setup');
}
const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
const actor = (p: Person) => ({
  id: p.id, alive: p.alive, x: p.x, y: p.y, action: p.action, order: p.order,
  targetBuildingId: p.targetBuildingId, targetItemId: p.targetItemId,
  actionTimer: p.actionTimer, needs: { ...p.needs }, health: p.health,
  inventory: p.inventory.entries(), carrying: p.carrying, capacity: p.carryCapacity,
});
const shelf = (b: Building) => ({
  id: b.id, type: b.def.id, owner: b.ownerBandId, complete: b.complete, ruined: b.ruined,
  contents: b.store.entries(),
});
const counts = () => ({
  noFood: telemetry.get('abandoned_no_food'),
  handsFull: telemetry.get('abandoned_hands_full'),
  withdrawn: telemetry.get('withdrawn'),
});
const beforeEvent = (p: Person, b: Building, tick: number) => ({
  tick, actor: actor(p), shelf: shelf(b), counters: counts(),
});
type EventState = ReturnType<typeof beforeEvent>;
const opportunities: { before: EventState; after: EventState }[] = [];
const MAX_EVENTS = 128;
const AFTER_FIRST = 960;
let trackedId: number | null = null;
const followup = (p: Person) => ({
  ...actor(p), bandId: p.bandId, targetNodeId: p.targetNodeId, targetTreeId: p.targetTreeId,
  targetPersonId: p.targetPersonId, targetPileId: p.targetPileId, targetAnimalId: p.targetAnimalId,
  targetX: p.targetX, targetY: p.targetY, targetRecipe: p.targetRecipe,
  commitment: structuredClone(p.commitment), eatenToday: [...p.eatenToday],
  conditions: structuredClone(p.conditions), causeOfDeath: p.causeOfDeath,
});
type ActorState = ReturnType<typeof followup>;
const followupTicks: { tick: number; day: number; actor: ActorState | null }[] = [];
const decisions: { tick: number; before: ActorState; chosen: string | null;
  after: ActorState; scores: unknown; drives: unknown }[] = [];
const executions: { tick: number; executorId: number; action: string;
  before: ActorState; after: ActorState; portions: [string, number][] }[] = [];
function inWindow(tick: number): boolean {
  return firstTick !== null && trackedId !== null && tick >= firstTick && tick <= firstTick + AFTER_FIRST;
}
function dietDelta(before: ActorState, after: ActorState): [string, number][] {
  const prior = new Map(before.eatenToday);
  return after.eatenToday.map(([id,n]): [string,number] => [id, n - (prior.get(id) ?? 0)])
    .filter(([,n]) => n > 0);
}
let opportunityCount = 0;
let firstTick: number | null = null;
const projections: { tick: number; digest: string }[] = [];
let finalSim: Simulation | undefined;

// TypeScript private methods are normal prototype methods in these pinned
// versions. Do not substitute their implementation. Only wrap the real
// arrival return and the full action to observe the before/after transaction.
type TakeInternals = {
  doTake(p: Person, c: ActionContext): void;
  reachBuilding(p: Person, c: ActionContext, ...rest: unknown[]): Building | null;
};
const proto = ActionSystem.prototype as unknown as TakeInternals;
const originalTake = proto.doTake;
const originalReach = proto.reachBuilding;
const originalStep = Simulation.prototype.step;
const originalThink = Brain.prototype.think;
const originalExecute = ActionSystem.prototype.execute;
if (typeof originalTake !== 'function' || typeof originalReach !== 'function') {
  throw new Error('Pinned executor no longer has the expected methods');
}

Simulation.prototype.step = function (this: Simulation): void {
  originalStep.call(this);
  finalSim = this;
  if (mode === 'observed' && (firstTick === null || this.time.tick <= firstTick + AFTER_FIRST)) {
    // Deliberately a projection, not a full state fingerprint per tick.
    // Includes actual people, action/target, needs, stock and positions.
    const state = [
      this.people.map(p => actor(p)),
      this.buildings.map(b => shelf(b)),
    ];
    projections.push({ tick: this.time.tick, digest: sha256(JSON.stringify(state)) });
    if (inWindow(this.time.tick)) {
      const p = this.peopleById.get(trackedId!);
      followupTicks.push({ tick: this.time.tick, day: this.time.day, actor: p ? followup(p) : null });
    }
  }
};
if (mode === 'observed') {
  // Read the table produced by the real decision; never call score again.
  Brain.prototype.think = function (person: Person, ctx: BrainContext, allowed?: ReadonlySet<string>) {
    if (person.id !== trackedId || !inWindow(ctx.time.tick)) return originalThink.call(this, person, ctx, allowed);
    const before = followup(person);
    const chosen = originalThink.call(this, person, ctx, allowed);
    decisions.push({ tick: ctx.time.tick, before, chosen, after: followup(person),
      scores: structuredClone(lastScores.get(person.id) ?? []),
      drives: structuredClone(lastDrives.get(person.id) ?? null) });
    return chosen;
  };
  // Capture real action transactions, including another actor directly
  // feeding the tracked person. Ledger deltas are within one execute call,
  // not differences across midnight; no extra meal or decision is invoked.
  ActionSystem.prototype.execute = function (person: Person, ctx: ActionContext) {
    if (!inWindow(ctx.tick)) return originalExecute.call(this, person, ctx);
    const watched = ctx.peopleById.get(trackedId!);
    if (!watched) return originalExecute.call(this, person, ctx);
    const before = followup(watched), action = person.action;
    originalExecute.call(this, person, ctx);
    const after = followup(watched);
    const portions = dietDelta(before, after);
    if (person.id === trackedId || portions.length > 0) {
      executions.push({ tick: ctx.tick, executorId: person.id, action, before, after, portions });
    }
  };
  proto.doTake = function (this: TakeInternals, p: Person, c: ActionContext): void {
    let captured: { before: EventState; building: Building } | null = null;
    this.reachBuilding = function (person, ctx, ...rest) {
      const building = originalReach.call(this, person, ctx, ...rest);
      if (person === p && building && p.order === null && p.targetItemId === null &&
          !isHerd(building.def) && building.store.total > 0 &&
          building.store.bestFood() === null) {
        opportunityCount++;
        if (firstTick === null) {
          firstTick = ctx.tick;
          trackedId = p.id;
        }
        if (opportunities.length < MAX_EVENTS) {
          captured = { before: beforeEvent(p, building, ctx.tick), building };
        }
      }
      return building;
    };
    try {
      originalTake.call(this, p, c);
      // TS control-flow does not see assignments inside the arrival wrapper.
      const event = captured as { before: EventState; building: Building } | null;
      if (event) opportunities.push({ before: event.before, after: beforeEvent(p, event.building, c.tick) });
    } finally {
      // reachBuilding originally comes from the prototype; remove the
      // temporary instance property rather than leave an altered object graph.
      delete (this as Partial<TakeInternals>).reachBuilding;
    }
  };
}
try {
  markMatrixRun();
  const report = runScenario(scenario);
  const sim = finalSim as Simulation | undefined;
  if (!sim || report.stepsSimulated !== scenario.steps) throw new Error('Incomplete scenario');
  const checkpoint = toCheckpointRecord(sim);
  const result = {
    scenario: name, seed: report.seed, steps: report.stepsSimulated,
    runtime: process.version, mode, checkpoint: sha256(stableJson(checkpoint)),
    matrix: scenarioMatrixRecord(name, report.checks),
    samples: report.samples, telemetry: report.telemetry,
    opportunityCount, truncated: opportunityCount > opportunities.length,
    opportunities, projections, firstTick, trackedId,
    followupTicks, decisions, executions, followupWindow: AFTER_FIRST,
  };
  writeFileSync(output, JSON.stringify(result) + '\n', 'utf8');
  console.log(JSON.stringify({ scenario: name, mode, checkpoint: result.checkpoint,
    steps: result.steps, opportunities: opportunityCount, firstTick, final: report.samples.at(-1) }));
} finally {
  Simulation.prototype.step = originalStep;
  proto.doTake = originalTake;
  Brain.prototype.think = originalThink;
  ActionSystem.prototype.execute = originalExecute;
  telemetry.disable();
}
