/** Observation-only cohort comparison on the exact current master and candidate
 * source blobs. No scenario, seed, duration, gate or game policy changes. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain} from '../src/sim/ai/Brain.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {coversShelter} from '../src/sim/ai/Occupancy.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {SCENARIOS,runScenario,markMatrixRun} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import type {Person} from '../src/sim/entities/Person.ts';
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
const lastExit=new Map<number,number>();
const follow=new Map<number,{tick:number;cold:number}>();
const intakeBreak=(p:Person)=>p.needs.thirst>45||p.needs.hunger>55;
const actualCover=(b:Building,p:Person)=>b.complete&&!b.ruined&&b.def.shelter>0&&coversShelter(b,p);
const anyCover=(buildings:Iterable<Building>,p:Person)=>{
 for(const b of buildings)if(actualCover(b,p))return true;
 return false;
};
const step=Simulation.prototype.step,think=Brain.prototype.think,execute=ActionSystem.prototype.execute;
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
 Brain.prototype.think=function(p,ctx,allowed){
  const previous=p.action,h=p.needs.hunger,t=p.needs.thirst,c=p.needs.cold;
  const x=p.x,y=p.y,preRng=structuredClone(ctx.choiceRng.getState());
  const chosen=think.call(this,p,ctx,allowed);
  choices.push([ctx.time.tick,p.id,chosen,p.targetBuildingId,p.targetNodeId,p.targetPersonId,
   p.targetItemId,p.targetX,p.targetY,previous,h,t,c,x,y,preRng]);
  return chosen;
 };
 ActionSystem.prototype.execute=function(p,ctx){
  const action=p.action,h=p.needs.hunger,t=p.needs.thirst,c=p.needs.cold;
  const x=p.x,y=p.y,wasBreak=intakeBreak(p);
  const target=p.targetBuildingId;
  if(action==='shelter'){
   const roof=target===null?undefined:ctx.buildingsById.get(target);
   const coveredBefore=!!roof&&actualCover(roof,p);
   const stops:string[]=[];
   const onStopped=ctx.onStopped;
   ctx.onStopped=(person,verb,reason)=>{
    if(person===p&&verb==='shelter')stops.push(reason);
    onStopped(person,verb,reason);
   };
   try{execute.call(this,p,ctx);}finally{ctx.onStopped=onStopped;}
   const moved=p.x!==x||p.y!==y,coveredAfter=!!roof&&actualCover(roof,p);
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
  execute.call(this,p,ctx);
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
 const result={name,arm,mode,initial,final,focus:finalSim.headlessFocusBand,report,counts,choices,samples};
 writeFileSync(out,JSON.stringify(result)+'\n');
 console.log(JSON.stringify({name,arm,mode,initial,final,focus:result.focus,steps:raw.stepsSimulated,
  alive:raw.samples.at(-1)?.population,meanCold:raw.samples.at(-1)?.avgCold,
  meanThirst:raw.samples.at(-1)?.avgThirst,counts,choices:choices.length}));
}finally{Simulation.prototype.step=step;Brain.prototype.think=think;ActionSystem.prototype.execute=execute;}
