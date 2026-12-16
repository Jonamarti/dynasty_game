/** Observation-only cohort comparison on the exact current master and candidate
 * source blobs. No scenario, seed, duration, gate or game policy changes. */
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain} from '../src/sim/ai/Brain.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {coversShelter} from '../src/sim/ai/Occupancy.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {SCENARIOS,runScenario,markMatrixRun} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {Person} from '../src/sim/entities/Person.ts';
import type {Animal} from '../src/sim/entities/Animal.ts';
import {techPower} from '../src/sim/knowledge/Tech.ts';
import type {Building} from '../src/sim/entities/Building.ts';

const [name,arm,mode,out]=process.argv.slice(2).filter(s=>s!=='--');
assert(['millers','culture','farmers'].includes(name!));
assert(['control','entry','intake','both'].includes(arm!));
assert(mode==='clean'||mode==='observed');assert(out);
const scenario=SCENARIOS[name!]!;
assert(!scenario.world,'newly generated scenario only');
const fingerprint=(sim:Simulation)=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
let active:Simulation|null=null,initial:string|null=null;
const counts:Record<string,number>={};
const inc=(key:string,n=1)=>{counts[key]=(counts[key]??0)+n;};
const window=240; // diagnostic follow-up only, not a game threshold
const choices:unknown[][]=[];
const samples:unknown[]=[];
// Additional observation-only traces: distinguish population outcomes, actual
// tame opportunities per animal, and the first physical divergence from the
// first later scorer divergence. No game state is written by these observers.
const shelterTrace:unknown[][]=[];
const deathTrace:unknown[]=[];
const tameMeals:unknown[]=[];
const tameStops:Record<string,number>={};
const tameTargets=new Map<number,{animal:Animal;choices:number;executions:number;firstTick:number;lastTick:number;maxMeals:number;lastNeeded:number|null;stops:Record<string,number>}>();
function seenTame(a:Animal,tick:number){
 let row=tameTargets.get(a.id);
 if(!row){row={animal:a,choices:0,executions:0,firstTick:tick,lastTick:tick,maxMeals:a.meals,lastNeeded:null,stops:{}};tameTargets.set(a.id,row);}
 row.lastTick=tick;row.maxMeals=Math.max(row.maxMeals,a.meals);return row;
}
const lastExit=new Map<number,number>();
const follow=new Map<number,{tick:number;cold:number}>();
const intakeBreak=(p:Person)=>p.needs.thirst>45||p.needs.hunger>55;
const actualCover=(b:Building,p:Person)=>b.complete&&!b.ruined&&b.def.shelter>0&&coversShelter(b,p);
const anyCover=(buildings:Iterable<Building>,p:Person)=>{
 for(const b of buildings)if(actualCover(b,p))return true;
 return false;
};
const step=Simulation.prototype.step,think=Brain.prototype.think,execute=ActionSystem.prototype.execute,die=Person.prototype.die;
Simulation.prototype.step=function(){
 if(active===null){active=this;assert.equal(this.time.tick,0);initial=fingerprint(this);}
 assert(active===this,'single scenario owner');
 step.call(this);
 if(mode!=='observed')return;
 for(const [id,tick] of lastExit)if(this.time.tick-tick>window)lastExit.delete(id);
 for(const [id,e] of follow){
  const p=this.peopleById.get(id);
  if(!p?.alive){inc('followDeath');follow.delete(id);continue;}
  if(anyCover(this.buildings,p)){
   inc(this.time.tick===e.tick?'followCoveredSameTick':'followCoveredLater');
   inc('followColdChangeAtCover',p.needs.cold-e.cold);
   follow.delete(id);
  }else if(this.time.tick-e.tick>=window){
   inc('followNoCoverWithinWindow');follow.delete(id);
  }
 }
};
if(mode==='observed'){
 Person.prototype.die=function(cause){
  const wasAlive=this.alive;
  const snapshot={tick:active?.time.tick??null,actor:this.id,band:this.bandId,age:this.age,
   action:this.action,x:this.x,y:this.y,health:this.health,needs:{...this.needs}};
  die.call(this,cause);
  if(wasAlive&&!this.alive)deathTrace.push({...snapshot,cause:this.causeOfDeath});
 };
 Brain.prototype.think=function(p,ctx,allowed){
  const previous=p.action,h=p.needs.hunger,t=p.needs.thirst,c=p.needs.cold;
  const x=p.x,y=p.y,preRng=structuredClone(ctx.choiceRng.getState());
  const chosen=think.call(this,p,ctx,allowed);
  choices.push([ctx.time.tick,p.id,chosen,p.targetBuildingId,p.targetNodeId,p.targetPersonId,
   p.targetItemId,p.targetX,p.targetY,previous,h,t,c,x,y,preRng,p.targetAnimalId]);
  if(chosen==='tame'&&p.targetAnimalId!==null){
   // BrainContext has a spatial hash, not the executor's animal lookup.
   // The observer can read the exact active simulation without changing its scorer.
   const animal=active?.animalsById.get(p.targetAnimalId);
   if(animal)seenTame(animal,ctx.time.tick).choices++;
   else inc('tameChoiceMissingTarget');
  }
  return chosen;
 };
 ActionSystem.prototype.execute=function(p,ctx){
  const action=p.action,h=p.needs.hunger,t=p.needs.thirst,c=p.needs.cold;
  const x=p.x,y=p.y,wasBreak=intakeBreak(p);
  const target=p.targetBuildingId;
  if(action==='shelter'){
   const roof=target===null?undefined:ctx.buildingsById.get(target);
   const coveredBefore=!!roof&&actualCover(roof,p);
   const before=[ctx.tick,p.id,target,x,y,p.targetX,p.targetY,h,t,c,p.needs.fatigue,coveredBefore];
   const stops:string[]=[];
   const onStopped=ctx.onStopped;
   ctx.onStopped=(person,verb,reason)=>{
    if(person===p&&verb==='shelter')stops.push(reason);
    onStopped(person,verb,reason);
   };
   try{execute.call(this,p,ctx);}finally{ctx.onStopped=onStopped;}
   const moved=p.x!==x||p.y!==y,coveredAfter=!!roof&&actualCover(roof,p);
   shelterTrace.push([...before,p.action,p.x,p.y,p.targetX,p.targetY,p.needs.fatigue,coveredAfter,stops]);
   inc('shelterExecutions');
   inc(coveredBefore?'coveredBefore':'uncoveredBefore');
   if(coveredAfter)inc('coveredAfter');
   if(!coveredBefore&&coveredAfter)inc('enteredCoverage');
   for(const reason of stops)inc('explicitStop:'+reason);
   if(p.action==='idle'&&!moved){
    inc('stationaryIdleExit');
    if(!coveredAfter)inc('uncoveredStationaryIdleExit');
    if(wasBreak&&stops.length===0){
     inc('stationaryIntakeExit');
     if(!coveredAfter)inc('uncoveredStationaryIntakeExit');
     lastExit.set(p.id,ctx.tick);
     if(samples.length<100)samples.push({tick:ctx.tick,actor:p.id,building:target,
      hunger:h,thirst:t,cold:c,coveredBefore,coveredAfter,action:p.action,stops});
    }
   }
   return;
  }
  if(action==='tame'){
   const animal=p.targetAnimalId===null?undefined:ctx.animalsById.get(p.targetAnimalId);
   const row=animal?seenTame(animal,ctx.tick):undefined;
   const beforeMeals=animal?.meals??0,beforeOwner=animal?.tamedBy??null;
   const power=techPower(p,'taming');
   const needed=animal&&power>0?Math.max(1,Math.round((4+animal.temperament*6)/power)):null;
   const distance=animal?p.distanceTo(animal):null;
   const stops:string[]=[];
   const onStopped=ctx.onStopped;
   ctx.onStopped=(person,verb,reason)=>{
    if(person===p&&verb==='tame')stops.push(reason);
    onStopped(person,verb,reason);
   };
   try{execute.call(this,p,ctx);}finally{ctx.onStopped=onStopped;}
   inc('tameExecutions');
   if(row&&animal){row.executions++;row.maxMeals=Math.max(row.maxMeals,animal.meals);row.lastNeeded=needed;}
   for(const reason of stops){
    tameStops[reason]=(tameStops[reason]??0)+1;
    if(row)row.stops[reason]=(row.stops[reason]??0)+1;
   }
   if(animal&&animal.meals>beforeMeals){
    inc('observedAnimalMeals',animal.meals-beforeMeals);
    tameMeals.push({tick:ctx.tick,actor:p.id,animal:animal.id,species:animal.species,
     before:beforeMeals,after:animal.meals,needed,power,temperament:animal.temperament,
     owner:animal.tamedBy,distance,hunger:h,thirst:t,cold:c});
   }
   if(animal&&beforeOwner===null&&animal.tamedBy!==null)inc('observedAnimalTamed');
  }else execute.call(this,p,ctx);
  if(p.needs.thirst<t){
   inc('thirstReliefTicks');
   if(action==='drink')inc('actualDrinkReliefTicks');
   inc('totalThirstRelief',t-p.needs.thirst);
  }
  if(p.needs.hunger<h){
   inc('hungerReliefTicks');inc('totalHungerRelief',h-p.needs.hunger);
  }
  const exit=lastExit.get(p.id);
  if(exit!==undefined&&ctx.tick-exit<=window&&wasBreak&&!intakeBreak(p)&&
     (p.needs.thirst<t||p.needs.hunger<h)){
   inc('intakeBreakResolvedAfterExit');lastExit.delete(p.id);
   if(p.needs.cold>=8&&!follow.has(p.id)){
    inc('coldFollowups');follow.set(p.id,{tick:ctx.tick,cold:p.needs.cold});
   }
  }
 };
}
try{
 markMatrixRun();
 const raw=runScenario(scenario);
 assert(active&&initial);
 const finalSim:Simulation=active;
 assert.equal(finalSim.time.tick,scenario.steps);
 const final=fingerprint(finalSim);
 // Matrix performance is intentionally reported but not judged. Only its
 // machine-dependent text and the two wall-clock fields are normalized.
 const {wallClockMs,stepsPerSecond,...rest}=raw;
 const report={...rest,checks:raw.checks.map(c=>c.id==='perf-budget'?{...c,detail:'wall clock omitted'}:c)};
 counts.followCensored=follow.size;
 const tameAnimals=Array.from(tameTargets.values(),({animal,...row})=>({
  ...row,id:animal.id,species:animal.species,temperament:animal.temperament,
  finalMeals:animal.meals,owner:animal.tamedBy,alive:animal.alive,
  present:finalSim.animalsById.has(animal.id)
 }));
 const demographics=Object.fromEntries(Object.entries(raw.telemetry).filter(([key])=>
  key.startsWith('death_')||key.startsWith('conception')||['birth','marriage','animal_fed','animal_tamed'].includes(key)));
 // Compare the first differing *recorded* shelter execution, not a proof
 // that it is the first divergent state anywhere in the simulation. The
 // first 12 fields contain the observed inputs, the rest its outcome.
 let firstShelterDifference:unknown=null;
 const controlPath=join(dirname(out),'control-observed.json');
 if(mode==='observed'&&arm!=='control'&&existsSync(controlPath)){
  const control=JSON.parse(readFileSync(controlPath,'utf8')) as {initial:string;shelterTrace:unknown[][]};
  assert.equal(control.initial,initial,'shelter trace common initial state');
  const left=control.shelterTrace,right=shelterTrace;
  let i=0;
  while(i<left.length&&i<right.length&&JSON.stringify(left[i])===JSON.stringify(right[i]))i++;
  if(i<left.length||i<right.length){
   const before=left[i]??null,after=right[i]??null;
   firstShelterDifference={index:i,control:before,candidate:after,
    recordedInputsEqual:before!==null&&after!==null&&
      JSON.stringify(before.slice(0,12))===JSON.stringify(after.slice(0,12))};
  }
 }
 const result={name,arm,mode,initial,final,focus:finalSim.headlessFocusBand,report,counts,choices,samples,
  shelterTrace,firstShelterDifference,deathTrace,tameMeals,tameStops,tameAnimals,demographics};
 writeFileSync(out,JSON.stringify(result)+'\n');
 // Keep the diagnostic artifact even if a coverage assertion fails.
 if(mode==='observed'){
  console.log(JSON.stringify({name,arm,diagnostics:{demographics,deathCalls:deathTrace.length,
   firstDeaths:deathTrace.slice(0,5),firstShelterDifference,tameStops,tameTargets:tameAnimals.length,
   tameTargetsWithMeals:tameAnimals.filter(row=>row.maxMeals>0).map(row=>({id:row.id,species:row.species,
    maxMeals:row.maxMeals,lastNeeded:row.lastNeeded,owner:row.owner,alive:row.alive,present:row.present})),
   observedAnimalMeals:counts.observedAnimalMeals??0,observedAnimalTamed:counts.observedAnimalTamed??0}}));
  assert.equal(counts.observedAnimalMeals??0,raw.telemetry.animal_fed??0,'actual meal observation coverage');
  assert.equal(counts.observedAnimalTamed??0,raw.telemetry.animal_tamed??0,'actual taming observation coverage');
 }
 console.log(JSON.stringify({name,arm,mode,initial,final,focus:result.focus,steps:raw.stepsSimulated,
  alive:raw.samples.at(-1)?.population,meanCold:raw.samples.at(-1)?.avgCold,
  meanThirst:raw.samples.at(-1)?.avgThirst,counts,choices:choices.length}));
}finally{Simulation.prototype.step=step;Brain.prototype.think=think;ActionSystem.prototype.execute=execute;Person.prototype.die=die;}
