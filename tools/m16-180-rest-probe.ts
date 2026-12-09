/** Branch-only diagnostic. No production code is changed or rescored. */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { toCheckpointRecord } from '../src/sim/persistence/CheckpointRecords.ts';
import { Brain, type BrainContext } from '../src/sim/ai/Brain.ts';
import { ActionSystem, type ActionContext } from '../src/sim/systems/ActionSystem.ts';
import type { Person } from '../src/sim/entities/Person.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';
import { SCENARIOS, runScenario, markMatrixRun } from './simcheck.ts';
import { stableJson, checkpointFingerprint } from './checkpoint-fingerprint.ts';
import { scenarioMatrixRecord } from './scenario-matrix.ts';

const [name, mode, output] = process.argv.slice(2).filter(s => s !== '--');
if (!name || !['craft', 'band-1'].includes(name) || !['clean', 'observed'].includes(mode ?? '') || !output)
  throw new Error('Usage: <craft|band-1> <clean|observed> <output>');
const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const canonical = (sim: Simulation) => {
  const cp = toCheckpointRecord(sim);
  return { sha256: createHash('sha256').update(stableJson(cp)).digest('hex'), fingerprint: checkpointFingerprint(cp) };
};
const actor = (p: Person) => ({
  id: p.id, alive: p.alive, x: p.x, y: p.y, action: p.action, order: p.order,
  child: p.isChild, player: p.isPlayer, health: p.health,
  needs: { ...p.needs }, inventory: p.inventory.entries(), carrying: p.carrying,
  targetX: p.targetX, targetY: p.targetY, targetItemId: p.targetItemId,
  targetNodeId: p.targetNodeId, targetTreeId: p.targetTreeId, targetBuildingId: p.targetBuildingId,
  targetPersonId: p.targetPersonId, targetPileId: p.targetPileId, targetAnimalId: p.targetAnimalId,
  timer: p.actionTimer, commitment: structuredClone(p.commitment),
});
const steps: [number, string][] = [];
const decisions: [number, number, string | null, string][] = [];
type ScoreSnapshot = { scores: { id: string; score: number }[]; targets: unknown };
let active: Person | null = null;
let captured: ScoreSnapshot | null = null;
let initial: ReturnType<typeof canonical> | null = null;
let owner: Simulation | undefined;
const opportunities: unknown[] = [];
const stops: unknown[] = [];
const stopCounts: Record<string, number> = {};
let opportunityCount = 0;
const cap = 512;
const origStep = Simulation.prototype.step;
const origScore = Brain.prototype.score;
const origThink = Brain.prototype.think;
type StopInternals = { stop(person: Person, reason: string, ctx: ActionContext, prefix?: string): void };
const ap = ActionSystem.prototype as unknown as StopInternals;
const origStop = ap.stop;
if (typeof origStop !== 'function') throw Error('Missing stop boundary');
Simulation.prototype.step = function (this: Simulation) {
  owner = this;
  if (initial === null) initial = canonical(this);
  origStep.call(this);
  if (mode === 'observed') {
    // Projection: deliberately not a full checkpoint at every tick.
    steps.push([this.time.tick, digest([this.people.map(actor),
      this.buildings.map(b => [b.id, b.store.entries()])])]);
  }
};
if (mode === 'observed') {
  Brain.prototype.score = function (p, ctx, onResearch) {
    const result = origScore.call(this, p, ctx, onResearch);
    if (p === active && !p.isPlayer && !p.isChild && p.order === null &&
        (p.needs.thirst > 45 || p.needs.hunger > 50) &&
        result.scores.some(r => r.id === 'rest' && r.score > 0)) {
      const f = result.found;
      captured = { scores: result.scores.map(r => ({ ...r })), targets: {
        water: f.water ? { x: f.water.x, y: f.water.y } : null,
        foodToEat: f.foodToEat, foodNode: f.foodNode?.id ?? null,
        fruitTree: f.fruitTree?.id ?? null, pickupPile: f.pickupPile?.id ?? null,
        pickupItem: f.pickupItem, larder: f.larderTarget?.id ?? null,
      }};
    }
    return result;
  };
  Brain.prototype.think = function (p: Person, ctx: BrainContext, allowed?: ReadonlySet<string>) {
    if (active !== null) throw Error('Unexpected nested think');
    const before = actor(p), preChoice = ctx.choiceRng.getState(), preScoreRng = ctx.rng.getState();
    active = p; captured = null;
    try {
      const chosen = origThink.call(this, p, ctx, allowed);
      const after = actor(p), postChoice = ctx.choiceRng.getState(), postScoreRng = ctx.rng.getState();
      const index = decisions.length;
      const decision = { before, after, chosen, preChoice, postChoice, preScoreRng, postScoreRng,
        allowed: allowed ? [...allowed] : null };
      decisions.push([ctx.time.tick, p.id, chosen, digest(decision)]);
      if (captured !== null) {
        opportunityCount++;
        if (opportunities.length < cap) opportunities.push({ index, tick: ctx.time.tick, ...decision, raw: captured });
      }
      return chosen;
    } finally { active = null; captured = null; }
  };
  ap.stop = function (p, reason, ctx, prefix) {
    if (p.action !== 'rest') return origStop.call(this, p, reason, ctx, prefix);
    const before = actor(p);
    origStop.call(this, p, reason, ctx, prefix);
    stopCounts[reason] = (stopCounts[reason] ?? 0) + 1;
    if (stops.length < cap) stops.push({ tick: ctx.tick, reason, before, after: actor(p) });
  };
}
try {
  let summary: unknown = null;
  let completed = 0;
  if (name === 'band-1') {
    // Exactly the seed-one route in tools/switches-off-checkpoint.ts.
    telemetry.disable();
    const scenario = SCENARIOS.band!;
    const config = { ...scenario.config, seed: '1' };
    const sim = scenario.create?.(config) ?? new Simulation(config);
    scenario.setup?.(sim);
    if (!sim.player) sim.headlessFocusBand ??= sim.livingPeople()[0]?.bandId ?? null;
    for (let i = 0; i < 3000; i++) sim.step();
    completed = 3000;
  } else {
    markMatrixRun();
    const scenario = SCENARIOS.craft!;
    const report = runScenario(scenario);
    if (report.stepsSimulated !== scenario.steps) throw Error('Incomplete craft');
    completed = report.stepsSimulated;
    summary = { seed: report.seed, matrix: scenarioMatrixRecord(name, report.checks),
      samples: report.samples, telemetry: report.telemetry };
  }
  const sim = owner as Simulation | undefined;
  if (!sim || !initial) throw Error('Missing simulation owner');
  const final = canonical(sim);
  const result = { name, mode, runtime: process.version, initial, final, completed, summary,
    steps, decisions, opportunities, opportunityCount, truncated: opportunityCount > cap, stops, stopCounts };
  writeFileSync(output, JSON.stringify(result) + '\n', 'utf8');
  console.log(JSON.stringify({name, mode, initial, final, completed, opportunityCount, stopCounts}));
} finally {
  Simulation.prototype.step = origStep;
  Brain.prototype.think = origThink;
  Brain.prototype.score = origScore;
  ap.stop = origStop;
  telemetry.disable();
}
