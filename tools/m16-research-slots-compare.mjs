import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = arm => JSON.parse(readFileSync('evidence/' + arm + '/research-slots.json', 'utf8'));
const c = read('control'), x = read('candidate');
assert.equal(c.seed, x.seed);
for (const [arm, expected] of [[c, { ideas: 19, sleeps: 698, falls: 5576, assigned: 2, labour: 1, sleeping: 1158 }], [x, { ideas: 26, sleeps: 920, falls: 7034, assigned: 0, labour: 0, sleeping: 1923 }]]) {
  assert.equal(arm.steps, 36000);
  assert.equal(arm.discovery.conceived, expected.ideas, 'historical conceptions changed');
  assert.equal(arm.sleepStarts, expected.sleeps, 'historical sleep starts changed');
  assert.equal(arm.sleepFatigueFalls, expected.falls, 'historical fatigue recovery changed');
  assert.equal(arm.home.adultsSleeping, expected.sleeping);
  assert.equal(arm.labourCounters.job_assigned ?? 0, expected.assigned);
  assert.equal(arm.labourCounters.conceived_division_of_labour ?? 0, expected.labour);
  assert.equal(arm.discovery.consistent, true);
  const a = arm.audit;
  assert(a.adultDays > 0);
  assert.equal(Object.values(a.gates).reduce((sum, n) => sum + n, 0), a.adultDays);
  assert.equal(a.routes.reduce((sum, r) => sum + r.conceived, 0), expected.labour);
  assert.equal(a.routes.reduce((sum, r) => sum + r.selected, a.otherSelections), a.gates.eligible);
  for (const r of a.routes) {
    assert.equal(r.selected, r.conceived + r.rejected);
    assert(r.selected <= r.eligibleDays);
    assert(r.eligibleDays + r.slotBlockedDays <= r.satisfiedDays);
    assert(r.selectedChanceSum >= 0 && r.selectedChanceSum <= r.selected);
    for (const ingredient of r.ingredients) assert(ingredient.missingDays <= a.adultDays);
  }
  const s = a.researchSlots;
  assert.equal(s.adultDays,a.adultDays);
  assert.equal(s.blockedTargetDays,a.gates.slotsFull);
  assert.equal(s.occupancy.reduce((n,x)=>n+x,0),s.adultDays);
  assert.equal(s.occupancy.slice(s.maxIdeas).reduce((n,x)=>n+x,0),s.fullDays);
  assert.equal(s.occupancy.at(-1),0,'unexpected idea capacity overflow');
  assert.equal(s.rows.reduce((n,r)=>n+r.blockingSamples,0),s.blockedTargetDays*s.maxIdeas);
  assert.equal(s.rows.reduce((n,r)=>n+r.fullSamples,0),s.fullDays*s.maxIdeas);
  assert.equal(s.rows.reduce((n,r)=>n+r.samples,0),s.occupancy.reduce((n,x,i)=>n+x*i,0));
  for(const row of s.rows){
    assert.equal(row.firstObservations+row.changedSamples+row.unchangedSamples,row.samples);
    assert.equal(row.blockingFirstObservations+row.blockingChangedSamples+row.blockingUnchangedSamples,row.blockingSamples);
    assert(row.blockingSamples<=row.fullSamples&&row.fullSamples<=row.samples);
    assert(row.effortOnlyChangeSamples<=row.unchangedSamples);
    assert(row.blockingEffortOnlyChangeSamples<=row.blockingUnchangedSamples);
  }
  const stageSummary=Object.fromEntries(['conceived','researching','prototyped','proven'].map(stage=>{
    const rows=s.rows.filter(row=>row.stage===stage);
    return [stage,{samples:rows.reduce((n,r)=>n+r.samples,0),blocking:rows.reduce((n,r)=>n+r.blockingSamples,0),
      blockingUnchanged:rows.reduce((n,r)=>n+r.blockingUnchangedSamples,0),
      blockingNoEffort:rows.reduce((n,r)=>n+r.blockingNoEffortSamples,0)}];
  }));
  const blocking=s.rows.filter(r=>r.blockingSamples>0).sort((a,b)=>b.blockingSamples-a.blockingSamples);
  console.log('RESEARCH_SLOT_SUMMARY '+JSON.stringify({arm:arm.arm,adultDays:s.adultDays,fullDays:s.fullDays,
    blockedTargetDays:s.blockedTargetDays,occupancy:s.occupancy,stageSummary,blocking,researchCounters:arm.researchCounters}));
}
console.log('Coverage is not waived. Diagnose opportunities, slot saturation, competing routes and chance separately.');
