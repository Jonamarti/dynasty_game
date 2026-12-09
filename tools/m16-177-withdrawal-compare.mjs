import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const [name, dir] = process.argv.slice(2);
if (!name || !dir) throw Error('Usage: node tools/m16-177-withdrawal-compare.mjs <scenario> <result directory>');
const read = (arm, mode) => JSON.parse(readFileSync(dir+'/'+arm+'-'+mode+'.json', 'utf8'));
const c0 = read('control','clean'), c1 = read('control','observed');
const p0 = read('candidate','clean'), p1 = read('candidate','observed');
for (const x of [c0,c1,p0,p1]) {
  assert.equal(x.scenario,name);
  assert.equal(x.runtime,'v22.23.3');
  assert.equal(x.seed,c0.seed);
  assert.equal(x.steps,c0.steps);
}
for (const [clean, observed] of [[c0,c1],[p0,p1]]) {
  assert.equal(clean.checkpoint,observed.checkpoint,'Observer altered final canonical checkpoint');
  assert.deepEqual(clean.matrix,observed.matrix,'Observer altered check verdicts');
  assert.deepEqual(clean.samples,observed.samples,'Observer altered sampled trajectory');
  assert.deepEqual(clean.telemetry,observed.telemetry,'Observer altered event totals');
  assert.equal(observed.projections[0]?.tick,1);
  assert.equal(observed.opportunities.length,Math.min(observed.opportunityCount,128));
  assert.equal(observed.firstTick,observed.opportunities[0]?.before.tick ?? null);
}
let firstProjectionDifference = null;
const overlap = Math.min(c1.projections.length,p1.projections.length);
for (let i=0;i<overlap;i++) {
  const c=c1.projections[i], p=p1.projections[i];
  assert.equal(c.tick,p.tick,'Projection ticks not aligned');
  if (c.digest!==p.digest) { firstProjectionDifference=c.tick; break; }
}
const firstControl=c1.opportunities[0]??null, firstCandidate=p1.opportunities[0]??null;
const comparableFirstArrival=!!(firstControl && firstCandidate &&
  JSON.stringify(firstControl.before)===JSON.stringify(firstCandidate.before));
const status = (matrix,id) => matrix.passed.includes(id)?'passed':matrix.failed.includes(id)?'failed':matrix.na.includes(id)?'na':'missing';
const ids=new Set([...c0.matrix.passed,...c0.matrix.failed,...c0.matrix.na,...p0.matrix.passed,...p0.matrix.failed,...p0.matrix.na]);
const changedChecks=[...ids].map(id=>({id,control:status(c0.matrix,id),candidate:status(p0.matrix,id)})).filter(x=>x.control!==x.candidate);
const relevantCounters = x => Object.fromEntries(Object.entries(x.telemetry).filter(([k])=>/^(ate_|drink|withdrawn|abandoned_(no_food|hands_full)|death|died|birth)/.test(k)));
const result = { scenario:name, seed:c0.seed, steps:c0.steps, runtime:c0.runtime,
  observerParity:true, overlap, firstProjectionDifference, comparableFirstArrival,
  firstControl, firstCandidate, counts:{control:c1.opportunityCount,candidate:p1.opportunityCount},
  truncated:{control:c1.truncated,candidate:p1.truncated},
  checkpoints:{control:c0.checkpoint,candidate:p0.checkpoint},
  final:{control:c0.samples.at(-1),candidate:p0.samples.at(-1)},
  counters:{control:relevantCounters(c0),candidate:relevantCounters(p0)},
  changedChecks };
writeFileSync(dir+'/comparison.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
