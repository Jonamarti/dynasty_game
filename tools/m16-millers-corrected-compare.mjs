import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=arm=>JSON.parse(readFileSync('evidence/'+arm+'/millers-evidence.json','utf8'));
const control=read('control'),candidate=read('candidate');
const check=(arm,id)=>arm.checks.find(c=>c.id===id);
assert.equal(control.discovery.conceived,19,'control trajectory changed');
assert.equal(candidate.discovery.conceived,26,'candidate trajectory changed');
assert.equal(control.buildings.total,14);
assert.equal(candidate.buildings.total,18);
assert.equal(control.buildings.stored,455);
assert.equal(candidate.buildings.stored,639);
assert.equal(control.home.adultsSleeping,1158);
assert.equal(candidate.home.adultsSleeping,1923);
for(const arm of [control,candidate]){
 assert.equal(arm.discovery.consistent,true);
 assert.equal(check(arm,'discovery-is-situated').ok,true);
 assert(!check(arm,'discovery-is-situated').skipped);
 console.log('CORRECTED_MILLERS '+JSON.stringify(arm));
}
assert.equal(check(control,'jobs-bias-work').ok,true);
assert(!check(control,'jobs-bias-work').skipped);
assert.equal(check(candidate,'jobs-bias-work').skipped,true,'unexpected change in job coverage');
console.log('SLEEP_COMPARISON '+JSON.stringify({
 control:{starts:control.sleepStarts,falls:control.sleepFatigueFalls,check:check(control,'sleep-restores')},
 candidate:{starts:candidate.sleepStarts,falls:candidate.sleepFatigueFalls,check:check(candidate,'sleep-restores')}
}));
console.log('Sleep coverage and job coverage are separate. No waiver or reference advancement.');
