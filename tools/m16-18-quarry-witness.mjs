import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {runScenario, SCENARIOS} from './simcheck.ts';
import {Brain} from '../src/sim/ai/Brain.ts';

const [name, mode, output] = process.argv.slice(2);
assert.ok(['smiths','conquest'].includes(name));
assert.ok(['before','after'].includes(mode));
const unknown = [];
const sample = p => ({ x: p.x, y: p.y, action:p.action, fatigue:p.needs.fatigue,
  cold:p.needs.cold, targetX:p.targetX,targetY:p.targetY,targetBuildingId:p.targetBuildingId });
let scratch = null;
const think = Brain.prototype.think;
const knowledge = Brain.prototype.noteKnownTarget;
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


let report;
try { report = runScenario(SCENARIOS[name]); }
finally { Brain.prototype.think = think; Brain.prototype.noteKnownTarget = knowledge; }
const result = {name, mode, steps:SCENARIOS[name].steps, checks:report.checks, unknown};
writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log('QUARRY_WITNESSES '+JSON.stringify({name,mode,steps:result.steps,unknown,
  checks:result.checks.filter(row=>['people-act-on-what-they-know','hills-see-farther','crafts-happen-at-stations','the-hearth-warms'].includes(row.id))}));
