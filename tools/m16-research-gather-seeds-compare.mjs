import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const seeds = ['quern', 'quern-01', 'quern-02', 'quern-03'];
const engines = ['control', 'candidate'];
const read = (arm, policy, seed) => JSON.parse(readFileSync(
  'evidence/' + arm + '-' + policy + '-' + seed + '/research-slots.json', 'utf8'));
const sum = (rows, key) => rows.reduce((total,row) => total + row[key],0);
const counterSum = (r, prefix) => Object.entries(r.researchCounters)
  .filter(([k]) => k.startsWith(prefix)).reduce((n,[,v]) => n+v,0);
const metrics = ['avgHealth', 'avgHunger', 'avgThirst', 'avgFatigue', 'avgCold'];
// Approximate person-tick exposure using left-endpoint samples. Means are
// conditional on living sampled population, never substitute zero for death.
// Keep population exposure and extinction separately to expose survivor bias.
function exposure(samples, horizon) {
  let personTicks=0, observedTicks=0;
  const total=Object.fromEntries(metrics.map(k=>[k,0]));
  const denominator=Object.fromEntries(metrics.map(k=>[k,0]));
  for(let i=0;i<samples.length;i++){
    const s=samples[i], stop=samples[i+1]?.tick ?? horizon;
    const dt=Math.max(0,Math.min(horizon,stop)-s.tick);
    if(!dt)continue;
    observedTicks+=dt;
    const weight=s.population*dt;
    personTicks+=weight;
    for(const k of metrics) if(weight>0 && Number.isFinite(s[k])) {
      total[k]+=s[k]*weight;denominator[k]+=weight;
    }
  }
  return {personTicks,observedTicks,
    ...Object.fromEntries(metrics.map(k=>[k,denominator[k]>0?total[k]/denominator[k]:null]))};
}
function summarize(r) {
  const {researchAttention:a,researchSlots:s}=r.audit;
  assert.equal(sum(a.blockingWindows,'samples'),sum(s.rows,'blockingSamples'));
  for(const row of a.blockingWindows){
    assert.equal(row.firstSamples+row.observedWindows,row.samples);
    assert.equal(row.totals.workable,row.totals.selected+row.totals.lostTie+row.totals.lostPressure);
  }
  assert(r.survivalSamples.length>0);
  assert.equal(r.requestedSteps,36000);
  assert.equal(r.survivalSamples.at(-1).tick,r.steps);
  for(let i=1;i<r.survivalSamples.length;i++)assert(r.survivalSamples[i].tick>r.survivalSamples[i-1].tick);
  const end=r.survivalSamples.at(-1);
  // A prematurely stopped non-extinct trajectory is missing evidence.
  assert(r.steps===r.requestedSteps || end.population===0);
  const living=r.survivalSamples.filter(x=>x.population>0);
  const firstExtinct=r.survivalSamples.find(x=>x.population===0)?.tick??null;
  return { steps:r.steps,end,minPop:Math.min(...r.survivalSamples.map(x=>x.population)),
    firstExtinct, exposure:exposure(r.survivalSamples,r.requestedSteps),
    adultDays:s.adultDays, fullDays:s.fullDays, blocked:s.blockedTargetDays,
    blockedPer100AdultDays:s.adultDays>0?100*s.blockedTargetDays/s.adultDays:null,
    saturation:s.adultDays>0?s.fullDays/s.adultDays:null,
    gatherSelections:counterSum(r,'research_material_gather_'),
    prototypes:counterSum(r,'prototyped_'),
    discoveries:counterSum(r,'discovered_'),
    labourConceived:r.labourCounters.conceived_division_of_labour??0,
    labourProven:r.labourCounters.proven_division_of_labour??0,
    failedChecks:r.allChecks.filter(c=>!c.ok&&!c.skipped).map(c=>c.id),
    skippedChecks:r.allChecks.filter(c=>c.skipped).map(c=>c.id),
    resourceEnd:r.resourceSamples.at(-1), livingSamples:living.length,
    researchCounters:r.researchCounters };
}
const pairs=[];
for(const arm of engines)for(const seed of seeds){
  const legacy=read(arm,'legacy',seed),gather=read(arm,'gather',seed);
  assert.equal(legacy.seed,seed);assert.equal(gather.seed,seed);
  assert.equal(legacy.arm,arm);assert.equal(gather.arm,arm);
  assert.equal(legacy.policy,'legacy');assert.equal(gather.policy,'gather');
  const before=summarize(legacy),after=summarize(gather);
  assert.equal(before.gatherSelections,0);
  // The repeated anchor must also reproduce the measured treatment, not merely
  // the legacy reference. These counts come from run 47427848297.
  if(seed==='quern'){
    const expected=arm==='control'?[5,7,1,5,17,20,1,0]:[12,12,2,9,38,22,0,0];
    assert.deepEqual([before.end.population,after.end.population,before.prototypes,after.prototypes,
      before.blocked,after.blocked,before.labourProven,after.labourProven],expected);
  }
  const pair={arm,seed,legacy:before,gather:after};
  pairs.push(pair);
  console.log('RESEARCH_GATHER_SEED_PAIR '+JSON.stringify(pair));
}
const delta=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?b-a:null;
const median=xs=>{const a=xs.filter(Number.isFinite).sort((a,b)=>a-b);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null;};
const measures={
  population:p=>p.end.population, personTicks:p=>p.exposure.personTicks,
  prototypes:p=>p.prototypes, discoveries:p=>p.discoveries,
  labourProven:p=>p.labourProven, blockedPer100AdultDays:p=>p.blockedPer100AdultDays,
  saturation:p=>p.saturation, livingHealth:p=>p.exposure.avgHealth,
  livingHunger:p=>p.exposure.avgHunger,livingCold:p=>p.exposure.avgCold,
  livingThirst:p=>p.exposure.avgThirst,livingFatigue:p=>p.exposure.avgFatigue,
};
function aggregate(group) {
  return {pairs:group.length,legacyExtinctions:group.filter(p=>p.legacy.firstExtinct!==null).length,
    gatherExtinctions:group.filter(p=>p.gather.firstExtinct!==null).length,
    gatherExercised:group.filter(p=>p.gather.gatherSelections>0).length,
    // Preserve all pairs, no dropping unfavourable seeds. Null is unmeasured.
    metrics:Object.fromEntries(Object.entries(measures).map(([k,f])=>{
      const ds=group.map(p=>delta(f(p.legacy),f(p.gather)));
      return [k,{measured:ds.filter(Number.isFinite).length,medianDelta:median(ds),
        increased:ds.filter(x=>x!==null&&x>0).length,decreased:ds.filter(x=>x!==null&&x<0).length,
        equal:ds.filter(x=>x===0).length,deltas:ds}];
    }))};
}
const summary=Object.fromEntries(engines.map(arm=>[arm,aggregate(pairs.filter(p=>p.arm===arm))]));
console.log('RESEARCH_GATHER_SEED_SCREEN '+JSON.stringify(summary));
writeFileSync('research-gather-seed-screen.json',JSON.stringify({pairs,summary},null,2)+'\n');
console.log('Prespecified four seeds per engine, descriptive screening only; not a statistical guarantee or authorization to change defaults. No historical reference edits.');
