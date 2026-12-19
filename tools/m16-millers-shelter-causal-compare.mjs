import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';

const [off,on] = ['off','on'].map(mode => JSON.parse(readFileSync(mode + '.json','utf8')));
assert.deepEqual([off.mode,on.mode], ['off','on']);
assert.equal(off.steps,36000);
assert.equal(on.steps,36000);
const knowledge = r => r.checks.find(c=>c.id === 'people-act-on-what-they-know');
assert.equal(knowledge(off)?.ok,true);
assert.equal(knowledge(on)?.ok,false);
assert.match(knowledge(on).detail,/^3620\/3622 .*unknown by action: hunt=2$/);
assert.equal(off.unknown.length,0);
assert.equal(on.unknown.length,2);
const time = (a,b) => a.tick-b.tick || a.actor-b.actor;
const pair = [off.actions.slice().sort(time), on.actions.slice().sort(time)];
const index = pair[0].findIndex((a, i) => JSON.stringify(a) !== JSON.stringify(pair[1][i]));
assert.ok(index>=0, 'No shelter executor divergence seen in observation budget');
const a=pair[0][index], b=pair[1][index];
assert.ok(b);
assert.deepEqual([a.tick,a.actor,a.building,a.before],[b.tick,b.actor,b.building,b.before]);
assert.equal(a.enclosed,true);
assert.equal(b.enclosed,true);
assert.equal(a.inside,false);
assert.equal(b.inside,false);
assert.equal(a.after.fatigue,Math.max(0,a.before.fatigue-0.2));
assert.equal(b.after.fatigue,b.before.fatigue);
assert.ok(a.tick < on.unknown[0].tick);
const summary = {comparedShelterCallsBeforeFirstDifference:index,
  firstShelterDifference:{off:a,on:b}, originalMatrixWitnessReproduced:knowledge(on),
  offChecks:off.checks,onChecks:on.checks,unknownHunts:on.unknown};
writeFileSync('comparison.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
