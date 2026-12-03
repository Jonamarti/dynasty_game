import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=arm=>JSON.parse(readFileSync('evidence/'+arm+'/millers-evidence.json','utf8'));
const control=read('control'),candidate=read('candidate');
assert.equal(candidate.discovery.conceived,26,'original conception count did not reproduce');
const check=(arm,id)=>arm.checks.find(c=>c.id===id);
assert.equal(check(candidate,'discovery-is-situated').ok,false);
assert.equal(check(candidate,'jobs-bias-work').skipped,true);
assert.equal(check(candidate,'sleep-restores').skipped,true);
assert.equal(candidate.sleepStarts,0);
for(const id of ['discovery-is-situated','jobs-bias-work','sleep-restores']){
 assert.equal(check(control,id).ok,true,'control must reproduce passing '+id);
 assert(!check(control,id).skipped,'control must have coverage for '+id);
}
for(const arm of [control,candidate]){
 assert.equal(arm.oldSparkTotal,arm.discovery.named+arm.discovery.wanting);
 console.log('VERIFIED_MILLERS '+JSON.stringify(arm));
}
console.log('DISCOVERY_COMPARISON '+JSON.stringify({
 conceived:candidate.discovery.conceived,named:candidate.discovery.named,
 duplicateSubset:candidate.discovery.wanting,oldSparkTotal:candidate.oldSparkTotal,
 correctedConsistent:candidate.discovery.consistent,
 invalidWantingKeys:candidate.discovery.invalidWantingKeys,
}));
console.log('Coverage is not waived: jobs and sleep remain separate checks.');
