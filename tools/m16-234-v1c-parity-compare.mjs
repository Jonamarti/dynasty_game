/** Exact canonical parity across builds and observation modes. No policy verdict. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];assert(dir);
const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
const base=read('master-clean'),clean=read('candidate-clean'),observed=read('candidate-observed');
assert.equal(base.mode,'master-clean');assert.equal(clean.mode,'candidate-clean');assert.equal(observed.mode,'candidate-observed');
assert.equal(base.rows.length,14);assert.equal(clean.rows.length,14);assert.equal(observed.rows.length,14);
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
// The gate stream is independent of the physical effects stream. Check only
// what is actually sampled; missing checks/rows do not establish impossibility.
function gateSummary(row){
 const counts={},first={};
 let shadowRefusals=0,actualBodyRefusals=0,waterOffers=0,actualIntakeGates=0;
 for(const frame of row.frames){
  assert.equal(frame.droppedGates,0,'gate overflow '+row.spec.label);
  for(const d of frame.decisions){
   const waters=d.entryChecks.filter(x=>x.scope==='water_offer'),foods=d.entryChecks.filter(x=>x.scope==='own_pack');
   assert.equal(waters.length,1);assert.equal(foods.length,1);
   const water=waters[0],food=foods[0];
   assert.equal(water.status,'uncertain');
   assert.equal(water.mode,'legacy_lookup');
   const target=d.sharedSurvivalOffers.water;
   assert.deepEqual(water.target,target?{x:target.x,y:target.y}:null);
   assert.equal(water.reason,target?'arrival_not_checked':'no_known_offer');
   if(target){assert(['visible','remembered'].includes(water.knowledge));assert(['well','shore'].includes(water.source));waterOffers++;}
   assert.equal(food.itemId,d.sharedSurvivalOffers.food);
   assert.equal(food.mode,'shadow');
   for(const g of d.entryChecks){
    assert.equal(g.phase,'entry');
    bucket(counts,'entry/'+g.scope+'/'+g.status+'/'+(g.reason??'clear'));
    if(g.scope==='body'){
     assert.equal(g.mode,'shadow');
     assert(d.rows.some(r=>r.action===g.action&&r.score>0));
     if(g.status==='rule_refused'){
      shadowRefusals++;
      first.shadowRefusal??={tick:d.tick,action:g.action,reason:g.reason,chosen:d.chosen,needs:d.atChoice.needs,
        rows:d.rows.filter(r=>verbs.includes(r.action))};
     }
    }
   }
  }
  for(const [i,g] of frame.gateChecks.entries()){
   assert(g.phase==='continuation'||g.phase==='act');
   bucket(counts,'execution/'+g.scope+'/'+g.status+'/'+(g.reason??'clear'));
   if(g.scope==='body'){
    const prior=frame.gateChecks[i-1];
    assert(prior&&prior.scope==='interruption'&&prior.status==='admissible'&&prior.action===g.action&&prior.actorId===g.actorId,
      'body must follow actual interruption clearance');
    if(g.status==='rule_refused'){actualBodyRefusals++;first.actualBodyRefusal??=g;}
   }
   if(g.scope==='arrival'||g.scope==='meal_transaction'){actualIntakeGates++;first.intakeGate??=g;}
  }
 }
 return {counts,shadowRefusals,actualBodyRefusals,waterOffers,actualIntakeGates,first};
}
const summary=[];
for(let i=0;i<14;i++){
 const a=base.rows[i],b=clean.rows[i],c=observed.rows[i];
 for(const row of [b,c]){
  assert.deepEqual(row.spec,a.spec,'scene specification');
  assert.deepEqual(row.prepared,a.prepared,'initial geometry and needs '+a.spec.label);
  assert.equal(row.samples.length,81);
  assert.deepEqual(row.samples,a.samples,'canonical every-tick parity '+a.spec.label);
  assert.deepEqual(row.final,a.final,'final actor state '+a.spec.label);
  assert.deepEqual(row.telemetry,a.telemetry,'normal telemetry '+a.spec.label);
  assert.deepEqual(row.max,a.max,'normal max telemetry '+a.spec.label);
 }
 assert.equal(c.frames.length,80);
 const gates=gateSummary(c);
 summary.push({...summarize(c),gates});
}
assert(summary.some(r=>r.gates.shadowRefusals>0),'no shadow body refusals witnessed');
assert(summary.some(r=>r.gates.actualBodyRefusals>0),'no actual body refusals witnessed');
assert(summary.some(r=>r.gates.waterOffers>0),'no known water offers witnessed');
const result={schema:2,baseline:'b553ca09fe585073542aaee836974b85f5ad7c73',candidate:'08b0ce5d67fd9ed82406c963a87cde70f92dcc5d',recipe:'a79b3412baab568ecf3e1d64eaf94c9d2bb0d864',
 scenes:14,ticksPerScene:80,simulationTicksExecuted:14*80*3,canonicalBoundariesCompared:14*81*2,summary};
writeFileSync(join(dir,'summary.json'),JSON.stringify(result,null,2)+'\n');
console.log('PARITY: 14/14 scenes, exact V1b parent / clean V1c / observed V1c every tick, regular telemetry and final state.');
for(const row of summary){
 console.log(JSON.stringify({scene:row.label,decisions:row.decisions,chosen:row.chosen,
  drink:row.rowsByVerb.drink,eat:row.rowsByVerb.eat,physical:row.physical,stops:row.stops,
  initial:row.initial,final:row.final,gates:row.gates}));
}
console.log('No gameplay candidate, no demographic claim, no policy override.');
