/** Read-only M16 #58/#67 diagnostic. Run only on a temporary experimental branch.
 * Compare exact source revisions, preserving the regular CI and references.
 */
import { writeFileSync } from 'node:fs';
import { Brain, type BrainContext } from '../src/sim/ai/Brain.ts';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { canTake } from '../src/sim/core/Carry.ts';
import { knowsPoisonous } from '../src/sim/core/Macros.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';
import { isHerd, type Building } from '../src/sim/entities/Building.ts';
import { ITEMS } from '../src/sim/entities/Item.ts';
import type { Person } from '../src/sim/entities/Person.ts';
import { toCheckpointRecord } from '../src/sim/persistence/CheckpointRecords.ts';
import { availableDraftHeads } from '../src/sim/systems/Draft.ts';
import { checkpointFingerprint } from './checkpoint-fingerprint.ts';
import { SCENARIOS } from './simcheck.ts';

const mode = process.env.DIAG_MODE ?? 'trace';
const output = process.env.DIAG_OUTPUT ?? 'larder-diagnostic.json';
const seedPool = ['century', 'alpha', 'beta', 'gamma', 'delta', 'eps', 'zeta', 'eta'];
function start(name: string, seed: string): Simulation {
  const scenario = SCENARIOS[name];
  if (!scenario || scenario.world) throw new Error('Unsupported scenario: ' + name);
  const config = { ...scenario.config, seed };
  const sim = scenario.create?.(config) ?? new Simulation(config);
  scenario.setup?.(sim);
  if (!sim.player) sim.headlessFocusBand ??= sim.livingPeople()[0]?.bandId ?? null;
  return sim;
}
function actor(p: Person) {
  return { id: p.id, band: p.bandId, alive: p.alive, x: p.x, y: p.y,
    action: p.action, order: p.order, building: p.targetBuildingId,
    item: p.targetItemId, itemCount: p.targetItemCount, node: p.targetNodeId,
    animal: p.targetAnimalId, tree: p.targetTreeId, targetX: p.targetX, targetY: p.targetY,
    inventory: p.inventory.entries(), carrying: p.carrying, capacity: p.carryCapacity,
    needs: { ...p.needs }, health: p.health, plantLore: p.knownTech.has('plant_lore') };
}
function stores(buildings: readonly Building[]) {
  return buildings.filter(b => b.def.storage > 0 && b.store.total > 0).map(b => ({
    id: b.id, type: b.def.id, band: b.ownerBandId, x: b.centerX, y: b.centerY,
    complete: b.complete, ruined: b.ruined, stock: b.store.entries(),
    draftUser: b.draftUserId,
  })).sort((a,b) => a.id - b.id);
}
function trace() {
  telemetry.disable();
  const sim = start('band', '2');
  const initial = checkpointFingerprint(toCheckpointRecord(sim));
  const original = Brain.prototype.score;
  type Observation = { actor: ReturnType<typeof actor>; scores: ReturnType<Brain['score']>['scores'];
    food: string | null; larder: number | null; lamp: number | null; takeItem: string | null;
    stores: ReturnType<typeof stores> };
  let observations: Observation[] = [];
  Brain.prototype.score = function(p: Person, ctx: BrainContext) {
    const before = actor(p);
    const result = original.call(this, p, ctx);
    observations.push({ actor: before, scores: result.scores.map(s=>({...s})),
      food: result.found.foodToEat, larder: result.found.larderTarget?.id ?? null,
      lamp: result.found.lampFatStore?.id ?? null, takeItem: result.found.takeItemId,
      stores: stores(ctx.buildings) });
    return result;
  };
  const frames = [];
  try {
    for (let i=0; i<3000; i++) {
      observations = [];
      sim.step();
      frames.push({ tick: sim.time.tick, scores: observations,
        people: [...sim.peopleById.values()].sort((a,b)=>a.id-b.id).map(actor) });
    }
  } finally { Brain.prototype.score = original; }
  return { seed: '2', initial, final: checkpointFingerprint(toCheckpointRecord(sim)), frames };
}
function fingerprint() {
  telemetry.disable();
  const sim = start('band', '2');
  for (let i=0;i<3000;i++) sim.step();
  return { seed: '2', final: checkpointFingerprint(toCheckpointRecord(sim)) };
}
function cohort(name: string) {
  const scenario = SCENARIOS[name];
  if (!scenario || !['herders','orchard','lean','farmers','salters'].includes(name)) throw new Error('Invalid cohort');
  const rows = [];
  for (const seed of seedPool) {
    telemetry.reset(); telemetry.enable();
    const sim = start(name,seed);
    const initialIds = new Set(sim.peopleById.keys());
    const initial = sim.livingPeople().length;
    let actorDays=0, hungerSum=0, accessibleActorDays=0, storeFoodUnitDays=0, sampledDays=0;
    const takeStops: Record<string,number> = {};
    // Count stops even when the ordinary notice buffer suppresses an autonomous refusal.
    const observed = sim as unknown as { noteStop(p: Person, action: string, reason: string): void };
    const stop = observed.noteStop;
    observed.noteStop = function(p,action,reason) {
      if (action === 'take') takeStops[reason] = (takeStops[reason] ?? 0)+1;
      stop.call(this,p,action,reason);
    };
    try {
      for (let i=0;i<scenario.steps;i++) {
        sim.step();
        if (sim.time.tick % sim.config.time.ticksPerDay !== 0) continue;
        sampledDays++;
        const living=sim.livingPeople();
        const valid = sim.buildings.filter(b=>b.complete && !b.ruined && b.def.storage>0 && b.store.total>0);
        const food = valid.flatMap(b=>b.store.entries().filter(([id,count])=>(ITEMS[id]?.nutrition??0)>0 && count>0).map(([id,count])=>({
          b,id,count: isHerd(b.def)&&id==='meat' ? availableDraftHeads(b,sim.peopleById,sim.buildingsById) : count,
        }))).filter(x=>x.count>0);
        storeFoodUnitDays+=food.reduce((n,x)=>n+x.count,0);
        for (const p of living) {
          actorDays++; hungerSum+=p.needs.hunger;
          // Physical own-band opportunity, not a claim that the actor knows a remote shelf.
          if (food.some(x=>x.b.ownerBandId===p.bandId && p.carrying<p.carryCapacity &&
              !knowsPoisonous(p,x.id) && canTake(p,sim.config.carry,x.id,1))) accessibleActorDays++;
        }
      }
    } finally { observed.noteStop=stop; }
    const people=[...sim.peopleById.values()], counts=telemetry.snapshot();
    const deaths: Record<string,number>={};
    for (const p of people) if (!p.alive) {
      const cause=p.causeOfDeath??'unknown'; deaths[cause]=(deaths[cause]??0)+1;
    }
    const row={scenario:name,seed,steps:scenario.steps,initial,alive:sim.livingPeople().length,
      births:people.filter(p=>!initialIds.has(p.id)).length,deaths,
      actorDays,meanHunger:actorDays ? hungerSum/actorDays : null,accessibleActorDays,
      sampledDays,storeFoodUnitDays,takeStops,
      withdrawn:counts.withdrawn??0,stored:counts.stored??0,
      production:Object.fromEntries(Object.entries(counts).filter(([k])=>/^(harvest_|herd_|trap_|milk|wool|food_stored|preserv|ate_)/.test(k)))};
    rows.push(row);
    console.log('COHORT_ROW '+JSON.stringify(row));
    telemetry.disable();
  }
  return { scenario:name,seeds:seedPool,rows };
}
const result = mode==='trace' ? trace() : mode==='fingerprint' ? fingerprint() :
  mode==='cohort' ? cohort(process.env.DIAG_SCENARIO??'') : (()=>{throw new Error('Unknown mode');})();
writeFileSync(output,JSON.stringify(result)+'\n');
if ('final' in result) console.log('FINGERPRINT '+JSON.stringify({seed:result.seed,final:result.final}));
