import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [dir,seed]=process.argv.slice(2);
const read=(arm,mode)=>JSON.parse(readFileSync(dir+'/'+arm+'-'+mode+'.json','utf8'));
const c=read('control','observed'),v=read('candidate','observed');
const expectedControl={'1':'beabf6f9','2':'7aabc27f','3':'69fec403'};
const expectedCandidate={'1':'662f1c4a','2':'36514af2','3':'a4c94238'};
for(const a of [c,v]){
 const clean=read(a.arm,'clean');
 assert.equal(a.runtime,'v22.23.3');assert.equal(a.seed,seed);assert.equal(clean.seed,seed);
 assert.equal(a.initial,clean.initial);assert.equal(a.final,clean.final);
 assert.equal(a.pin,clean.pin);assert.deepEqual(a.samples,clean.samples);
 assert.deepEqual(a.telemetry,clean.telemetry);assert.deepEqual(a.telemetryMax,clean.telemetryMax);
 assert(a.decisions.length>0);
}
assert.equal(c.initial,v.initial,'starting states differ');
assert.equal(c.pin,expectedControl[seed],'historical master not reproduced');
assert.equal(v.pin,expectedCandidate[seed],'historical candidate not reproduced');
const key=r=>JSON.stringify([r.tick,r.actor,r.allowed,r.chosen,r.after.action,r.after.order,r.after.target]);
let i=0;
while(i<Math.min(c.decisions.length,v.decisions.length)&&key(c.decisions[i])===key(v.decisions[i]))i++;
const first={index:i,control:c.decisions[i]??null,candidate:v.decisions[i]??null};
const firstCheckpoint=c.samples.findIndex((s,j)=>s.hash!==v.samples[j]?.hash);
assert(firstCheckpoint>=0,'no sampled divergence');
assert(first.control||first.candidate,'no decision divergence');
const summary={seed,parity:true,controlPin:c.pin,candidatePin:v.pin,
 firstDecisionDifference:first,recordedInputsEqual:first.control&&first.candidate?
 JSON.stringify(first.control.before)===JSON.stringify(first.candidate.before):null,
 firstDifferentSample:{control:c.samples[firstCheckpoint],candidate:v.samples[firstCheckpoint]},
 recovery:{control:c.recoveryOutcomes,candidate:v.recoveryOutcomes},
 events:{control:c.eventCounts,candidate:v.eventCounts},
 limitation:'First differing recorded choice/target and sampled checkpoint, not proof of first global divergence or cause of later matrix failures. Sleep events are actual executor counters; shelter event alone is not cover.'};
writeFileSync(dir+'/comparison.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary));
