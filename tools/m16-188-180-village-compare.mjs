import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.argv[2];
assert(dir,'output directory required');
const arms=['control','pantry','rest'];
const read=(arm,mode)=>JSON.parse(readFileSync(dir+'/'+arm+'-'+mode+'.json','utf8'));
const data=Object.fromEntries(arms.map(arm=>[arm,read(arm,'observed')]));
const c=data.control;
for(const a of Object.values(data)){
 const clean=read(a.arm,'clean');
 assert.equal(a.runtime,'v22.23.3');
 assert.equal(clean.runtime,a.runtime);
 assert.deepEqual(a.recipe,c.recipe);
 assert.equal(a.initial,c.initial,'Starting worlds differ');
 assert.equal(a.initial,clean.initial);
 assert.equal(a.final,clean.final,'Instrumentation altered final checkpoint');
 assert.deepEqual(a.daily,clean.daily,'Instrumentation altered daily checkpoint/telemetry');
 assert.deepEqual(a.telemetry,clean.telemetry);
 assert.deepEqual(a.telemetryMax,clean.telemetryMax);
 assert(a.decisions.length>0&&a.transfers.length>0,'Missing observations');
 assert.equal(a.deathLog.length,a.telemetry.corpse_left??0,'Actual death event ledger missing bodies');
 assert.equal(a.births.length,a.telemetry.birth??0,'Actual birth event ledger mismatch');
 assert.equal(a.initialPopulation+a.births.length-a.deathLog.length,a.alive,'Unexpected population movement or unobserved event');
 assert.equal(a.daily.at(-1)?.tick,a.recipe.steps);
}
const key=r=>JSON.stringify([r.tick,r.actor,r.allowed,r.chosen,r.after.action,r.after.order,r.after.target]);
const deathCauses=a=>Object.fromEntries([...new Set(a.deathLog.map(d=>d.person.cause??'unknown'))].sort().map(cause=>[cause,a.deathLog.filter(d=>(d.person.cause??'unknown')===cause).length]));
const summarize=v=>{
 let at=0;
 while(at<Math.min(c.decisions.length,v.decisions.length)&&key(c.decisions[at])===key(v.decisions[at]))at++;
 const changed=at<c.decisions.length||at<v.decisions.length;
 const first=changed?{index:at,control:c.decisions[at]??null,candidate:v.decisions[at]??null}:null;
 const firstDay=c.daily.findIndex((d,i)=>d.hash!==v.daily[i]?.hash);
 const t=first?.candidate?.tick??first?.control?.tick??0,actor=first?.candidate?.actor??first?.control?.actor;
 const nearby=a=>a.transfers.filter(r=>r.actor===actor&&r.tick>=t-1&&r.tick<=t+240).slice(0,60);
 return {arm:v.arm,controlAlive:c.alive,candidateAlive:v.alive,fixtureEligible:v.fixtureEligible,
  firstDecisionDivergence:first,firstDailyDivergence:firstDay<0?null:{control:c.daily[firstDay],candidate:v.daily[firstDay]},
  nearbyTransactions:{control:nearby(c),candidate:nearby(v)},
  restStops:{control:c.restStopCounts,candidate:v.restStopCounts},
  nearbyRestStops:{control:c.restStops.filter(r=>r.actor===actor&&Math.abs(r.tick-t)<=240),candidate:v.restStops.filter(r=>r.actor===actor&&Math.abs(r.tick-t)<=240)},
  restStopsTraceLimit:256,
  deathCauses:{control:deathCauses(c),candidate:deathCauses(v)},
  populationLedger:{control:{births:c.births,deaths:c.deathLog},candidate:{births:v.births,deaths:v.deathLog}},
  daily:c.daily.map((d,i)=>({tick:d.tick,day:d.day,controlAlive:d.alive,candidateAlive:v.daily[i]?.alive,
   controlHunger:d.meanHunger,candidateHunger:v.daily[i]?.meanHunger,controlThirst:d.meanThirst,candidateThirst:v.daily[i]?.meanThirst,
   controlHealth:d.meanHealth,candidateHealth:v.daily[i]?.meanHealth,
   controlStoredSelectedFood:d.totalStoredFood,candidateStoredSelectedFood:v.daily[i]?.totalStoredFood}))};
};
const expected={control:14,pantry:10,rest:11};
const reproduction=Object.fromEntries(arms.map(arm=>[arm,{expected:expected[arm],actual:data[arm].alive,matches:expected[arm]===data[arm].alive}]));
const summary={recipe:c.recipe,initial:c.initial,sameBuildObserverParity:true,reproduction,
 comparisons:[summarize(data.pantry),summarize(data.rest)],
 limitation:'Exact historical heads from the current blocked PRs; no combined candidate. First observed decision divergence is not proof of causation for later mortality. Selected stock is descriptive, not total nutrition. Rest stops are aggregate actual executor observations; detailed stop samples capped at 256 per arm. Full raw traces are retained in artifacts.'};
writeFileSync(dir+'/comparison.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify({recipe:summary.recipe,reproduction,parity:summary.sameBuildObserverParity,comparisons:summary.comparisons.map(x=>({arm:x.arm,firstDecisionDivergence:x.firstDecisionDivergence,firstDailyDivergence:x.firstDailyDivergence?{controlTick:x.firstDailyDivergence.control.tick,candidateTick:x.firstDailyDivergence.candidate.tick}:null,restStops:x.restStops,deathCauses:x.deathCauses}))},null,2));
assert(c.fixtureEligible&&!data.pantry.fixtureEligible&&!data.rest.fixtureEligible,'Historical fixture outcomes not reproduced');
assert(Object.values(reproduction).every(r=>r.matches),'Exact historical population outcome changed; investigate before attribution');
assert(summary.comparisons.every(x=>x.firstDecisionDivergence&&x.firstDailyDivergence),'No divergence observed');
