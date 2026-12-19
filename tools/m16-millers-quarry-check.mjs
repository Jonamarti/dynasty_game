import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {runScenario, SCENARIOS} from './simcheck.ts';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain} from '../src/sim/ai/Brain.ts';
import {ActionSystem, setExperimentalShelterInterior} from '../src/sim/systems/ActionSystem.ts';
import {isUnderRoof} from '../src/sim/systems/LifeSystem.ts';

const [mode, output, override] = process.argv.slice(2);
assert.ok(mode === 'off' || mode === 'on');
assert.ok(output);
const enabled = mode === 'on';
const actions = [], unknown = [];
const sample = p => ({ x: p.x, y: p.y, action: p.action, fatigue: p.needs.fatigue,
  cold: p.needs.cold, targetX: p.targetX, targetY: p.targetY, targetBuildingId: p.targetBuildingId });
let scratch = null;
const think = Brain.prototype.think;
const knowledge = Brain.prototype.noteKnownTarget;
const exec = ActionSystem.prototype.execute;

Brain.prototype.think = function (person, ctx, ...rest) {
  const prior = scratch;
  const memory = person.placeMemory;
  const animals = ctx.animalHash;
  const nearest = memory.nearestAny;
  const find = animals.findNearest;
  scratch = { memoryReads: [], animalReads: [] };
  memory.nearestAny = function (...args) {
    const row = nearest.apply(this, args);
    if (row?.kind.startsWith('herd:')) scratch.memoryReads.push({kind: row.kind, x: row.x, y: row.y});
    return row;
  };
  animals.findNearest = function (x,y,r,...args) {
    const animal = find.call(this,x,y,r,...args);
    scratch.animalReads.push({ x,y,r, id: animal?.id ?? null,
      species: animal?.species ?? null, animalX: animal?.x ?? null, animalY: animal?.y ?? null });
    return animal;
  };
  try { return think.call(this,person,ctx,...rest); }
  finally { delete memory.nearestAny; delete animals.findNearest; scratch = prior; }
};

Brain.prototype.noteKnownTarget = function (p, action, x, y, kinds, sight, tick) {
  const distance = p.distanceTo({x,y});
  if (action === 'hunt' && distance > sight && !kinds.some(k => p.placeMemory.hasNear(k,x,y))) {
    assert.ok(unknown.length < 50,'unbounded witness count');
    unknown.push({ tick, actor: p.id, x,y,distance,sight,kinds,
      state: sample(p), memory: scratch?.memoryReads.slice(), search: scratch?.animalReads.slice() });
  }
  return knowledge.call(this,p,action,x,y,kinds,sight,tick);
};

ActionSystem.prototype.execute = function (p, ctx) {
  if (actions.length >= 512 || !p.alive || p.action !== 'shelter') return exec.call(this,p,ctx);
  const target = ctx.buildingsById.get(p.targetBuildingId);
  const before = sample(p);
  const inside = target ? isUnderRoof(target,p.x,p.y) : null;
  const result = exec.call(this,p,ctx);
  actions.push({tick:ctx.tick,actor:p.id,building:target?.def.id ?? target?.def.name ?? null,
    enclosed:target?.def.interior !== undefined, roofed:target?.def.roofed === true,
    inside,before,after:sample(p)});
  return result;
};
let report;
try {
  assert.ok(!SCENARIOS.millers.create && !SCENARIOS.millers.world);
  report = runScenario({...SCENARIOS.millers, create(config) {
    const sim = new Simulation(config);
    setExperimentalShelterInterior(sim.world, enabled);
    return sim;
  }}, override === undefined ? undefined : Number(override));
} finally {
  Brain.prototype.think = think;
  Brain.prototype.noteKnownTarget = knowledge;
  ActionSystem.prototype.execute = exec;
}
const checks = report.checks.filter(row => ['people-act-on-what-they-know','shelter-answers-cold'].includes(row.id));
writeFileSync(output,JSON.stringify({mode,steps:override ?? SCENARIOS.millers.steps,checks,actions,unknown}));
console.log(JSON.stringify({mode,checks,unknown}));
