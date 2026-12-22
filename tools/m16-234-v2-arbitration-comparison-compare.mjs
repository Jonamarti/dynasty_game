/** Exact canonical parity across builds and observation modes. No policy verdict. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];assert(dir);
const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
const base=read('baseline-observed'),dominant=read('dominant-observed'),unionClean=read('union-clean'),union=read('union-observed'),jointClean=read('joint-clean'),joint=read('joint-observed');
for(const [arm,mode] of [[base,'baseline-observed'],[dominant,'dominant-observed'],[unionClean,'union-clean'],[union,'union-observed'],[jointClean,'joint-clean'],[joint,'joint-observed']]){assert.equal(arm.mode,mode);assert.equal(arm.rows.length,14);}
const verbs=['drink','eat','forage','pick','take','explore','sleep','rest','shelter','go_home','wander','nurse','feed','give'];
function bucket(map,key){map[key]=(map[key]??0)+1;}
function witness(d,f,action){
 return {tick:d.tick,actorId:d.actorId,action,chosen:d.chosen,source:d.source,drive:d.preferredDrive,
  pressures:d.pressures,needs:d.atChoice.needs,offers:d.sharedSurvivalOffers,
  rows:d.rows.filter(r=>verbs.includes(r.action)),
  preparedAction:d.afterThink?.action??null,preparedTarget:d.afterThink?.target??null,
  sameTickEffects:f.effects.filter(e=>e.kind!=='thermal_update')};
}
function summarize(row){
 const chosen={},stops={},rowsByVerb={},first={},physical={mealEvents:0,mealUnits:0,poisoningEvents:0,
  hungerRelief:0,mealThirstRelief:0,freshTicks:0,freshThirstRelief:0,saltTicks:0,
  sleepTicks:0,restTicks:0,shelterRecoveryTicks:0,fatigueRelief:0,thermalTicks:0,
  protectedThermalTicks:0,thermalColdRelief:0,nursingEvents:0};
 for(const v of verbs) rowsByVerb[v]={positive:0,permitted:0,final:0,positiveExcluded:0,permittedExcluded:0,chosen:0};
 let decisions=0,restricted=0,noThinkTicks=0;
 for(const f of row.frames){
  if(!f.decisions.length)noThinkTicks++;
  for(const d of f.decisions){
   if(d.allowed!==null||d.atChoice.order!==null){restricted++;continue;}
   decisions++;bucket(chosen,d.chosen??'null');
   for(const v of verbs){
    const offer=d.rows.filter(r=>r.action===v), positive=offer.length>0, permitted=offer.some(r=>r.permitted), final=offer.some(r=>r.inFinalPool);
    const counts=rowsByVerb[v];if(positive)counts.positive++;if(permitted)counts.permitted++;if(final)counts.final++;
    if(positive&&!final)counts.positiveExcluded++;
    if(permitted&&!final)counts.permittedExcluded++;
    if(d.chosen===v)counts.chosen++;
    if((v==='drink'||v==='eat')&&permitted&&!final&&d.chosen!==v&&!first[v+'Excluded'])
     first[v+'Excluded']=witness(d,f,v);
   }
   if(d.sharedSurvivalOffers.water!==null&&!d.rows.some(r=>r.action==='drink')&&!first.waterTargetWithoutRow)
    first.waterTargetWithoutRow=witness(d,f,'drink');
   if(d.sharedSurvivalOffers.food!==null&&!d.rows.some(r=>r.action==='eat')&&!first.foodTargetWithoutRow)
    first.foodTargetWithoutRow=witness(d,f,'eat');
  }
  for(const e of f.effects){
   if(e.kind==='meal'&&e.subjectId===row.prepared.actor){
    physical.mealEvents++;physical.mealUnits+=e.amount;
    physical.hungerRelief+=e.before.hunger-e.after.hunger;physical.mealThirstRelief+=e.before.thirst-e.after.thirst;
    if(e.outcome==='poisoning_event')physical.poisoningEvents++;
   }else if(e.kind==='water'&&e.subjectId===row.prepared.actor){
    if(e.source==='fresh'){physical.freshTicks++;physical.freshThirstRelief+=e.thirstBefore-e.thirstAfter;}
    else physical.saltTicks++;
   }else if(e.kind==='fatigue_recovery'){
    if(e.action==='sleep')physical.sleepTicks++;else if(e.action==='rest')physical.restTicks++;else physical.shelterRecoveryTicks++;
    physical.fatigueRelief+=e.fatigueBefore-e.fatigueAfter;
   }else if(e.kind==='thermal_update'){
    physical.thermalTicks++;if(e.buildingShelter>0)physical.protectedThermalTicks++;
    physical.thermalColdRelief+=e.coldBefore-e.coldAfter;
   }else if(e.kind==='stop_notice'){
    bucket(stops,e.action+'/'+e.reason);
    if(!first.stopNotice)first.stopNotice=e;
   }else if(e.kind==='nursing')physical.nursingEvents++;
  }
 }
 return {label:row.spec.label,decisions,restricted,noThinkTicks,chosen,rowsByVerb,physical,stops,first,
  initial:row.prepared.state.needs,final:row.final.needs,alive:row.final.alive};
}


function equalWorld(a,b,description){
 assert.deepEqual(b.spec,a.spec,description+' specification');
 assert.deepEqual(b.prepared,a.prepared,description+' prepared scene');
 assert.equal(a.samples.length,81);assert.equal(b.samples.length,81);
 assert.deepEqual(b.samples,a.samples,description+' every canonical boundary');
 assert.deepEqual(b.final,a.final,description+' final actor');
 assert.deepEqual(b.telemetry,a.telemetry,description+' telemetry');
 assert.deepEqual(b.max,a.max,description+' max telemetry');
}
function competition(row,policy){
 const sources={},drives={},rowCounts={},first={};
 let decisions=0,bodyRefusedChoices=0,admittedCount=0,finalCount=0,empty=0,knownWater=0,knownPackFood=0;
 for(const f of row.frames){
  assert.equal(f.droppedGates,0);
  for(const d of f.decisions){
   if(d.allowed!==null||d.atChoice.order!==null||d.atChoice.isPlayer===true)continue;
   decisions++;bucket(sources,d.source);
   assert.equal(d.admissionPolicy,'body_gate');
   assert.equal(d.arbitrationPolicy,policy);
   const bodies=d.entryChecks.filter(c=>c.scope==='body');
   assert(bodies.every(c=>c.mode==='enforced'));
   const refused=new Set(bodies.filter(c=>c.status==='rule_refused').map(c=>c.action));
   const water=d.entryChecks.find(c=>c.scope==='water_offer'), food=d.entryChecks.find(c=>c.scope==='own_pack');
   if(water?.target)knownWater++;
   if(food?.status==='admissible')knownPackFood++;
   if(d.chosen&&refused.has(d.chosen))bodyRefusedChoices++;
   if(policy==='dominant')assert.equal(d.competingDrives,null);
   else {
    assert(Array.isArray(d.competingDrives));
    if(d.preferredDrive!==null)assert(d.competingDrives.includes(d.preferredDrive));
    for(const drive of d.competingDrives)bucket(drives,drive);
   }
   for(const rr of d.rows){
    assert.equal(rr.admitted,rr.permitted&&!refused.has(rr.action),'body admission '+row.spec.label);
    if(rr.inFinalPool)assert(rr.admitted,'final bypass');
    if(policy==='dominant')assert.equal(rr.inJointNeedPool,null);
    else {
     assert(typeof rr.inJointNeedPool==='boolean');
     if(rr.inJointNeedPool)assert(rr.admitted);
     assert.equal(rr.inFinalPool,policy==='joint'?rr.admitted:rr.inJointNeedPool,'actual arbitration membership');
     if(d.competingDrives.length===0)assert.equal(rr.inJointNeedPool,rr.admitted,'no-eligible fallback');
    }
    admittedCount+=Number(rr.admitted);finalCount+=Number(rr.inFinalPool);
    const counts=rowCounts[rr.action]??={positive:0,permitted:0,admitted:0,final:0,jointNeed:0};
    counts.positive++;counts.permitted+=Number(rr.permitted);counts.admitted+=Number(rr.admitted);
    counts.final+=Number(rr.inFinalPool);counts.jointNeed+=Number(rr.inJointNeedPool===true);
   }
   if(d.chosenRowIndex!==null)assert(d.rows[d.chosenRowIndex]?.admitted,'winner bypass');
   if(!d.rows.some(rr=>rr.admitted))empty++;
   if(!first.multiDrive&&d.competingDrives?.length>1)first.multiDrive={
    tick:d.tick,chosen:d.chosen,source:d.source,drives:d.competingDrives,preferred:d.preferredDrive,
    needs:d.atChoice.needs,rows:d.rows.filter(rr=>verbs.includes(rr.action)),offers:d.sharedSurvivalOffers};
   if(!first.intakeExcluded&&d.rows.some(rr=>(rr.action==='eat'||rr.action==='drink')&&rr.admitted&&!rr.inFinalPool))
    first.intakeExcluded={tick:d.tick,chosen:d.chosen,source:d.source,preferred:d.preferredDrive,needs:d.atChoice.needs,
      rows:d.rows.filter(rr=>verbs.includes(rr.action)),offers:d.sharedSurvivalOffers};
  }
 }
 assert.equal(bodyRefusedChoices,0,row.spec.label+' body refusal selected');
 return {decisions,bodyRefusedChoices,admittedCount,finalCount,empty,knownWater,knownPackFood,sources,drives,rowCounts,first};
}
function outcome(row,policy){
 const s=summarize(row), c=competition(row,policy);
 return {chosen:s.chosen,physical:s.physical,stops:s.stops,initial:s.initial,final:s.final,alive:s.alive,competition:c};
}
const summary=[];
for(let i=0;i<14;i++){
 const a=base.rows[i],d=dominant.rows[i],uc=unionClean.rows[i],u=union.rows[i],jc=jointClean.rows[i],j=joint.rows[i];
 const label=a.spec.label;
 equalWorld(a,d,label+' exact V1 body gate / V2 dominant');
 equalWorld(uc,u,label+' union clean / observed');
 equalWorld(jc,j,label+' joint clean / observed');
 for(const arm of [u,j])assert.deepEqual(arm.prepared,a.prepared,label+' cross-policy prepared state');
 for(const arm of [a,d,u,j])assert.equal(arm.frames.length,80);
 for(const arm of [uc,jc])assert.equal(arm.frames.length,0);
 const dom=outcome(d,'dominant'),un=outcome(u,'eligible_union'),jo=outcome(j,'joint');
 const firstDiff=arm=>{const n=arm.samples.findIndex((s,k)=>s.hash!==a.samples[k].hash);return n<0?null:arm.samples[n].tick;};
 const result={scene:label,staged:{food:a.spec.food,well:a.spec.well},dominant:dom,eligible_union:un,joint:jo,
   firstChangedTick:{eligible_union:firstDiff(u),joint:firstDiff(j)}};
 summary.push(result);
 const compact=x=>({chosen:x.chosen,physical:x.physical,stops:x.stops,alive:x.alive,
   admittedCount:x.competition.admittedCount,finalCount:x.competition.finalCount,knownWater:x.competition.knownWater,
   knownPackFood:x.competition.knownPackFood,empty:x.competition.empty,sources:x.competition.sources,drives:x.competition.drives,
   firstIntakeExcluded:x.competition.first.intakeExcluded??null});
 console.log(JSON.stringify({scene:label,staged:result.staged,dominant:compact(dom),eligible_union:compact(un),
  joint:compact(jo),firstChangedTick:result.firstChangedTick}));
}
assert(summary.some(x=>x.eligible_union.competition.first.multiDrive),'no union competing-drive opportunity');
assert(summary.some(x=>x.joint.competition.first.multiDrive),'no joint competing-drive opportunity');
const totals={};
for(const policy of ['dominant','eligible_union','joint']){
 const rows=summary.map(s=>s[policy]), sum=f=>rows.reduce((n,x)=>n+f(x),0);
 totals[policy]={mealUnits:sum(x=>x.physical.mealUnits),freshTicks:sum(x=>x.physical.freshTicks),
   mealScenes:rows.filter(x=>x.physical.mealUnits>0).length,drinkScenes:rows.filter(x=>x.physical.freshTicks>0).length,
   anyIntakeScenes:rows.filter(x=>x.physical.mealUnits>0||x.physical.freshTicks>0).length,
   missedStagedFood:summary.filter(x=>x.staged.food&&x[policy].physical.mealUnits===0).map(x=>x.scene),
   missedStagedWater:summary.filter(x=>x.staged.well&&x[policy].physical.freshTicks===0).map(x=>x.scene),
   shelterRecoveryTicks:sum(x=>x.physical.shelterRecoveryTicks),sleepTicks:sum(x=>x.physical.sleepTicks),
   protectedThermalTicks:sum(x=>x.physical.protectedThermalTicks),empty:sum(x=>x.competition.empty),
   bodyRefusedChoices:sum(x=>x.competition.bodyRefusedChoices),admittedCount:sum(x=>x.competition.admittedCount),
   finalCount:sum(x=>x.competition.finalCount)};
}
const result={schema:1,baseline:'999fa6d33aa4453a5eb13662a784a8e5341c38d7',candidate:'d7775122697b25d34c5e9e657b50d3ab9beaef2c',recipe:'92ecfaca3b8c7eecb8ba5b9ee29368e94caaf27a',
  scenes:14,ticksPerScene:80,simulationTicksExecuted:6720,canonicalBoundariesCompared:3402,
  mechanismVerdict:'pass',policyAcceptance:'not_reviewed',totals,summary};
writeFileSync(join(dir,'summary.json'),JSON.stringify(result,null,2)+'\n');
console.log('PARITY: 14/14 scenes, three exact within-policy comparisons.');
console.log('ARBITRATION OUTCOMES '+JSON.stringify(totals));
console.log('No chosen policy, proof of general survival, or assertion of care/defense/route opportunity.');
