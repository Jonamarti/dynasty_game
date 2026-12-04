import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const arms=['carried','fruit-gross','node-gross','all-gross'];
const data=Object.fromEntries(arms.map(arm=>[arm,JSON.parse(readFileSync('evidence/'+arm+'/source-yield.json','utf8'))]));
const base=data.carried.report;
assert.equal(base.stepsSimulated,36000);
assert.equal(base.samples.at(-1).population,8);
assert(Math.abs(base.samples.at(-1).avgCold-93.1)<0.1);
assert.deepEqual(data.carried.replays.map(r=>r.hash),['df366c09','d3529211','302c5244']);
const oldFirst=data.carried.replays[1].firstOwn;
const newFirst=data['fruit-gross'].replays[1].firstOwn;
assert.equal(oldFirst.actor,1); assert.equal(oldFirst.step,1581); assert.equal(oldFirst.value,0);
assert.equal(newFirst.actor,1); assert.equal(newFirst.step,1581);
assert(Math.abs(newFirst.value-15/55*100)<1e-8,'same first meal has incorrect nominal gross rate');
const selected=['population-persists','people-survive','health-holds-up','needs-not-pinned','shelter-answers-cold',
 'generations-turn-over','nights-are-slept','sleep-restores','jobs-bias-work','discovery-is-situated','hunts-succeed-and-fail','people-eat-meat'];
const status=c=>c.skipped?'na':c.ok?'pass':'fail';
const summaries=[];
for(const arm of arms){
  const d=data[arm], r=d.report;
  assert.equal(d.arm,arm);assert.equal(d.node,data.carried.node);assert.equal(d.v8,data.carried.v8);
  assert.equal(r.stepsSimulated,base.stepsSimulated);assert.equal(r.seed,base.seed);
  const deltas=r.checks.filter(c=>c.id!=='perf-budget').flatMap(c=>{
    const old=base.checks.find(x=>x.id===c.id);
    return old&&status(old)!==status(c)?[{id:c.id,from:status(old),to:status(c),detail:c.detail}]:[];
  });
  const result={arm,replays:d.replays,firstSeed2:d.replays[1].firstOwn,
    final:r.samples.at(-1),samples:r.samples,
    checks:r.checks.filter(c=>selected.includes(c.id)),deltas,
    actions:Object.fromEntries(Object.entries(r.actionTotals).filter(([k])=>['pick','forage','hunt','sleep','shelter','rest'].includes(k))),
    counters:Object.fromEntries(Object.entries(r.telemetry).filter(([k])=>/^(yield_obs_|compact_food_nutrition_|ate_at_source$|born$|birth|conception|conceived_division_of_labour$|job_assigned$|hunt_killed$|poisoned_|ate_toxic_)/.test(k)))};
  summaries.push(result);
  console.log('SOURCE_YIELD_SUMMARY '+JSON.stringify({...result,samples:undefined}));
}
writeFileSync('source-yield-summary.json',JSON.stringify(summaries,null,2)+'\n');
console.log('Exploratory gross nominal yield only; not net relief, family provisioning or skill. No baseline write or approval.');
