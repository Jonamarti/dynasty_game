import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.argv[2];
const read=(arm,mode)=>JSON.parse(readFileSync(dir+'/'+arm+'-'+mode+'.json','utf8'));
const c=read('control','observed'),v=read('candidate','observed');
for(const a of [c,v]){
 const clean=read(a.arm,'clean');
 assert.equal(a.initial,clean.initial);
 assert.equal(a.final,clean.final,'Instrumentation altered final checkpoint');
 assert.deepEqual(a.daily,clean.daily,'Instrumentation altered daily checkpoint/telemetry');
 assert.deepEqual(a.telemetry,clean.telemetry);
 assert(a.decisions.length>0&&a.transfers.length>0);
 assert.equal(a.deathLog.length,a.telemetry.corpse_left??0,'Actual death event ledger missing bodies');
 assert.equal(a.births.length,a.telemetry.birth??0,'Actual birth event ledger mismatch');
 assert.equal(a.initialPopulation+a.births.length-a.deathLog.length,a.alive,'Unexpected population movement or unobserved event');
}
assert.deepEqual(c.recipe,v.recipe);
assert.equal(c.initial,v.initial,'Starting worlds differ');
assert(c.fixtureEligible,'Original fixture no longer satisfies original minimum');
assert(!v.fixtureEligible&&v.alive===10,'Exact candidate failure not reproduced');
const key=r=>JSON.stringify([r.tick,r.actor,r.allowed,r.chosen,r.after.action,r.after.order,r.after.target]);
let at=0;
while(at<Math.min(c.decisions.length,v.decisions.length)&&key(c.decisions[at])===key(v.decisions[at]))at++;
const first={index:at,control:c.decisions[at]??null,candidate:v.decisions[at]??null};
const firstDay=c.daily.findIndex((d,i)=>d.hash!==v.daily[i]?.hash);
assert(firstDay>0,'Expected a later checkpoint divergence');
const t=first.candidate?.tick??first.control?.tick??0,actor=first.candidate?.actor??first.control?.actor;
const nearby=a=>a.transfers.filter(r=>r.actor===actor&&r.tick>=t-1&&r.tick<=t+240).slice(0,40);
const deaths=a=>Object.fromEntries([...new Set(a.deathLog.map(d=>d.person.cause??'unknown'))].map(cause=>[cause,a.deathLog.filter(d=>(d.person.cause??'unknown')===cause).length]));
const summary={recipe:c.recipe,initial:c.initial,controlAlive:c.alive,candidateAlive:v.alive,
 sameBuildParity:true,firstDecisionDivergence:first,firstDailyDivergence:{control:c.daily[firstDay],candidate:v.daily[firstDay]},
 nearbyTransactions:{control:nearby(c),candidate:nearby(v)},deathCauses:{control:deaths(c),candidate:deaths(v)},
 populationLedger:{control:{births:c.births,deaths:c.deathLog},candidate:{births:v.births,deaths:v.deathLog}},
 daily:c.daily.map((d,i)=>({tick:d.tick,day:d.day,controlAlive:d.alive,candidateAlive:v.daily[i]?.alive,
  controlHunger:d.meanHunger,candidateHunger:v.daily[i]?.meanHunger,
  controlHealth:d.meanHealth,candidateHealth:v.daily[i]?.meanHealth,
  controlStoredSelectedFood:d.totalStoredFood,candidateStoredSelectedFood:v.daily[i]?.totalStoredFood})),
 limitation:'First observed decision divergence is not proof of causal attribution for all later deaths. Selected food stock is descriptive, not total nutrition. Exact historic control/candidate only, not current master after #185.'};
writeFileSync(dir+'/comparison.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
