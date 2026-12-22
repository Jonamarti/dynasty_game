/** Exact canonical parity across builds and observation modes. No policy verdict. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const dir=process.argv[2];assert(dir);
const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'));
const base=read('baseline-observed'),legacy=read('legacy-observed'),clean=read('gate-clean'),observed=read('gate-observed');
assert.equal(base.mode,'baseline-observed');assert.equal(legacy.mode,'legacy-observed');assert.equal(clean.mode,'gate-clean');assert.equal(observed.mode,'gate-observed');
for(const arm of [base,legacy,clean,observed]) assert.equal(arm.rows.length,14);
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

// Separate the gate's causal contract from the broader survival outcome.
// An empty admission set or a later physical stop is not disguised as success.
const redScenes=['hungry-inside','hungry-inside-low-cold','thirsty-inside-low-cold','both-inside','both-inside-low-cold'];
function equalWorld(a,b,description){
 assert.deepEqual(b.spec,a.spec,description+' specification');
 assert.deepEqual(b.prepared,a.prepared,description+' prepared scene');
 assert.equal(a.samples.length,81);assert.equal(b.samples.length,81);
 assert.deepEqual(b.samples,a.samples,description+' every canonical boundary');
 assert.deepEqual(b.final,a.final,description+' final actor');
 assert.deepEqual(b.telemetry,a.telemetry,description+' telemetry');
 assert.deepEqual(b.max,a.max,description+' max telemetry');
}
function admission(row,policy){
 let decisions=0,refusedRows=0,refusedChoices=0,enforcedRefusals=0,otherExcluded=0,empty=0,reopened=0,previousRefused=new Set();
 const first={};
 for(const frame of row.frames){
  assert.equal(frame.droppedGates,0);
  for(const d of frame.decisions){
   if(d.allowed!==null||d.atChoice.order!==null||d.atChoice.isPlayer===true)continue;
   decisions++;
   assert.equal(d.admissionPolicy,policy);
   const bodies=d.entryChecks.filter(c=>c.scope==='body');
   const refused=new Set(bodies.filter(c=>c.status==='rule_refused').map(c=>c.action));
   const enforced=new Set(bodies.filter(c=>c.mode==='enforced'&&c.status==='rule_refused').map(c=>c.action));
   if(policy==='body_gate'){
    assert(bodies.every(c=>c.mode==='enforced'));
    enforcedRefusals+=enforced.size;
   }else assert(bodies.every(c=>c.mode==='shadow'));
   for(const c of bodies)if(c.status==='admissible'&&previousRefused.has(c.action))reopened++;
   previousRefused=refused;
   for(const rr of d.rows){
    if(rr.permitted&&refused.has(rr.action))refusedRows++;
    const expected=rr.permitted&&!enforced.has(rr.action);
    assert.equal(rr.admitted,expected,'row identity admission '+row.spec.label+' tick '+d.tick+' '+rr.action);
    if(rr.inFinalPool)assert(rr.admitted,'final pool bypass '+rr.action);
    if(rr.permitted&&!rr.admitted&&!enforced.has(rr.action))otherExcluded++;
   }
   if(d.chosen&&refused.has(d.chosen)){
    refusedChoices++;
    first.refusedChoice??={tick:d.tick,chosen:d.chosen,needs:d.atChoice.needs,checks:bodies};
   }
   if(d.chosenRowIndex!==null)assert(d.rows[d.chosenRowIndex]?.admitted,'winner bypass');
   if(!d.rows.some(rr=>rr.admitted)){
    empty++;
    assert(d.source==='fallback_wander'||d.source==='restricted_no_action');
   }
   if(enforced.size&&!first.enforced){
    first.enforced={tick:d.tick,chosen:d.chosen,preferredDrive:d.preferredDrive,needs:d.atChoice.needs,
      checks:bodies,rows:d.rows.filter(rr=>verbs.includes(rr.action)),offers:d.sharedSurvivalOffers};
   }
  }
 }
 return {decisions,refusedRows,refusedChoices,enforcedRefusals,otherExcluded,empty,reopened,first};
}
const summary=[];
for(let i=0;i<14;i++){
 const a=base.rows[i],l=legacy.rows[i],c=clean.rows[i],o=observed.rows[i];
 const label=a.spec.label;
 equalWorld(a,l,label+' V1c / default legacy');
 equalWorld(c,o,label+' opt-in clean / observed');
 assert.deepEqual(o.prepared,a.prepared,label+' cross-policy prepared state');
 assert.equal(a.frames.length,80);assert.equal(l.frames.length,80);assert.equal(o.frames.length,80);
 assert.equal(c.frames.length,0);
 const old=summarize(l),next=summarize(o);
 const before=admission(l,'legacy'),after=admission(o,'body_gate');
 if(redScenes.includes(label)){
  assert.equal(before.refusedChoices,80,label+' historical red witness');
  assert.equal(old.physical.mealEvents,0);assert.equal(old.physical.freshTicks,0);
  assert.equal(Object.entries(old.stops).filter(([k])=>k==='sleep/hungry'||k==='sleep/thirsty').reduce((n,[,v])=>n+v,0),80);
 }
 assert.equal(after.refusedChoices,0,label+' selected definite body refusal');
 assert.equal(after.otherExcluded,0,label+' removed unrelated permitted row');
 const changedAt=o.samples.findIndex((s,j)=>s.hash!==a.samples[j].hash);
 const result={label,staged:{food:a.spec.food,well:a.spec.well},firstChangedTick:changedAt<0?null:o.samples[changedAt].tick,
  legacy:{chosen:old.chosen,physical:old.physical,stops:old.stops,initial:old.initial,final:old.final,admission:before},
  gate:{chosen:next.chosen,physical:next.physical,stops:next.stops,initial:next.initial,final:next.final,admission:after}};
 summary.push(result);
 console.log(JSON.stringify({scene:label,legacy:{chosen:old.chosen,physical:old.physical,stops:old.stops,refusedChoices:before.refusedChoices},
  gate:{chosen:next.chosen,physical:next.physical,stops:next.stops,refusedChoices:after.refusedChoices,enforcedRefusals:after.enforcedRefusals,
   empty:after.empty,reopened:after.reopened},firstChangedTick:result.firstChangedTick}));
}
assert(summary.some(x=>x.gate.admission.enforcedRefusals>0),'no enforced opportunity');
const physicalOutcome=summary.map(x=>({scene:x.label,staged:x.staged,mealUnits:x.gate.physical.mealUnits,
 freshTicks:x.gate.physical.freshTicks,sleepTicks:x.gate.physical.sleepTicks,
 noMealDespiteStaged:x.staged.food&&x.gate.physical.mealUnits===0,
 noDrinkDespiteStaged:x.staged.well&&x.gate.physical.freshTicks===0}));
const totals={legacyRefusedChoices:summary.reduce((n,x)=>n+x.legacy.admission.refusedChoices,0),
 gateRefusedChoices:summary.reduce((n,x)=>n+x.gate.admission.refusedChoices,0)};
const result={schema:1,baseline:'08b0ce5d67fd9ed82406c963a87cde70f92dcc5d',candidate:'999fa6d33aa4453a5eb13662a784a8e5341c38d7',recipe:'7303e6742cc0c7fa405db01619048a0cd7130e83',scenes:14,ticksPerScene:80,
 simulationTicksExecuted:4480,canonicalBoundariesCompared:2268,mechanismVerdict:'pass',policyAcceptance:'not_reviewed',
 totals,physicalOutcome,summary};
writeFileSync(join(dir,'summary.json'),JSON.stringify(result,null,2)+'\n');
console.log('PARITY: 14/14 scenes, default legacy / exact V1c and opt-in clean / observed.');
console.log('RED/GREEN body admission '+JSON.stringify(totals));
console.log('PHYSICAL OUTCOMES '+JSON.stringify(physicalOutcome));
console.log('No assertion of survival recovery, route opportunity, protected care/defense coverage, or policy acceptance.');
