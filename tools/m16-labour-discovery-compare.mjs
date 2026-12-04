import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = arm => JSON.parse(readFileSync('evidence/' + arm + '/labour-discovery.json', 'utf8'));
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
  console.log('VERIFIED_FUNNEL ' + JSON.stringify({ arm: arm.arm, ...a }));
}
console.log('Coverage is not waived. Diagnose opportunities, slot saturation, competing routes and chance separately.');
