import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';

const arms=['carried','confidence-only','purpose-split','split-confidence'];
const seeds=["yield-pilot-01","yield-pilot-02","yield-pilot-03","yield-pilot-04","yield-pilot-05","yield-pilot-06"];
const read=(arm,seed)=>JSON.parse(readFileSync('evidence/'+arm+'/'+seed+'.json','utf8'));
const status=c=>c.skipped?'na':c.ok?'pass':'fail';
const selected=['population-persists','health-holds-up','needs-not-pinned','shelter-answers-cold',
 'generations-turn-over','nights-are-slept','sleep-restores','jobs-bias-work','discovery-is-situated',
 'hunts-succeed-and-fail','people-eat-meat','people-act-on-what-they-know','bands-dont-overbuild'];
const data=Object.fromEntries(arms.map(arm=>[arm,seeds.map(seed=>read(arm,seed))]));
const reference=data.carried[0];
const median=values=>{
 const sorted=[...values].sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);
 return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
};
const sum=values=>values.reduce((n,x)=>n+x,0);
function summarize(d){
 const r=d.report, f=r.samples.at(-1), first=r.samples[0];
 assert(first&&f);
 // Sample-based exposure, not a counted person-day ledger.
 let personTicks=0;
 for(let i=1;i<r.samples.length;i++){
   const a=r.samples[i-1],b=r.samples[i];
   assert(b.tick>=a.tick);
   personTicks+=(a.population+b.population)/2*(b.tick-a.tick);
 }
 const t=r.telemetry;
 const poisoning=sum(Object.entries(t).filter(([k])=>/^poisoned_/.test(k)).map(([,n])=>n));
 return {seed:d.seed,steps:r.stepsSimulated,initial:first.population,population:f.population,
  births:t.birth??0,conceptions:t.conception??0,jobs:t.job_assigned??0,
  hunger:f.avgHunger,thirst:f.avgThirst,cold:f.avgCold,health:f.avgHealth,
  sleeps:r.wildlife.sleepStarts,kills:t.hunt_killed??0,sourceMeals:t.ate_at_source??0,
  poisoning,approxPersonTicks:personTicks,
  poisoningsPer10000ApproxPersonTicks:personTicks>0?poisoning/personTicks*10000:null,
  checks:Object.fromEntries(r.checks.filter(c=>c.id!=='perf-budget').map(c=>[c.id,status(c)])),
  selectedChecks:r.checks.filter(c=>selected.includes(c.id))};
}
const rows=Object.fromEntries(arms.map(arm=>[arm,data[arm].map((d,i)=>{
 assert.equal(d.arm,arm);assert.equal(d.seed,seeds[i]);assert.equal(d.report.seed,seeds[i]);
 assert.equal(d.node,reference.node);assert.equal(d.v8,reference.v8);
 assert.equal(d.report.stepsRequested,36000);
 const control=data.carried[i].report;
 assert.equal(d.report.stepsRequested,control.stepsRequested);
 assert.equal(d.report.samples[0].population,control.samples[0].population);
 const r=summarize(d);
 for(const key of ['population','births','conceptions','jobs','hunger','thirst','cold','health','sleeps','kills','poisoning'])
   assert(Number.isFinite(r[key]),'missing or nonfinite '+key+' in '+arm+'/'+d.seed);
 return r;
})]));
assert.deepEqual(rows.carried.map(r=>r.population),[16,11,9,4,11,16],'control population does not reproduce prior cohort');
assert.deepEqual(rows.carried.map(r=>r.births),[2,1,1,1,1,2],'control births do not reproduce prior cohort');
assert.deepEqual(rows.carried.map(r=>r.jobs),[4,0,4,0,0,0],'control jobs do not reproduce prior cohort');
assert.deepEqual(rows.carried.map(r=>r.poisoning),[85,91,166,68,59,94],'control poisoning does not reproduce prior cohort');
const metrics=['population','births','conceptions','jobs','hunger','thirst','cold','health','sleeps','kills','poisoning'];
const results=[];
for(const arm of arms){
 const cohort=rows[arm],control=rows.carried;
 const statistics=Object.fromEntries(metrics.map(metric=>{
  const values=cohort.map(r=>r[metric]);
  const diff=cohort.map((r,i)=>r[metric]-control[i][metric]);
  return [metric,{median:median(values),min:Math.min(...values),max:Math.max(...values),
    medianPairedDelta:median(diff),higher:diff.filter(x=>x>0).length,
    lower:diff.filter(x=>x<0).length,equal:diff.filter(x=>x===0).length}];
 }));
 const coverage=Object.fromEntries(selected.map(id=>{
  const statuses=cohort.map(r=>r.checks[id]??'not-present');
  return [id,{pass:statuses.filter(s=>s==='pass').length,fail:statuses.filter(s=>s==='fail').length,
    na:statuses.filter(s=>s==='na').length,missing:statuses.filter(s=>s==='not-present').length}];
 }));
 const transitions={};
 const adverse=[];
 for(let i=0;i<cohort.length;i++){
  for(const [id,from] of Object.entries(control[i].checks)){
    const to=cohort[i].checks[id]??'not-present';
    if(from===to)continue;
    const k=from+'->'+to;transitions[k]=(transitions[k]??0)+1;
    if((from==='pass'&&(to==='fail'||to==='na'))||(from==='na'&&to==='fail'))
      adverse.push({seed:cohort[i].seed,id,from,to});
  }
 }
 const summary={arm,seeds,statistics,coverage,transitions,adverse,
  perSeed:cohort.map(({seed,steps,population,births,hunger,thirst,cold,health,jobs,poisoning})=>
    ({seed,steps,population,births,hunger,thirst,cold,health,jobs,poisoning}))};
 results.push(summary);
 console.log('PURPOSE_YIELD_SUMMARY '+JSON.stringify({...summary,adverse:undefined}));
}
writeFileSync('purpose-yield-summary.json',JSON.stringify({results,rows,
 limitations:'Six reused paired seeds, fresh process per run, same millers setup. Experimental, not held-out validation or full CI. Self-return is carried nominal food plus immediate measured hunger relief; provisioning remains carried nominal food. Own-only bounded WeakMap memory is not saved or transmitted. Confidence weighting blends the bounded multiplier towards the neutral prior. No causal skill estimate or policy approval. No baseline write.'},null,2)+'\n');
console.log('All 24 paired cohort runs collected; report every seed, not a selected winner. No baseline write.');
