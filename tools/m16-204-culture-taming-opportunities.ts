/** #204/#216: paired observation of the exact culture trajectory.
 * No intervention in the simulation. Match the clean canonical report in each arm. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Brain} from '../src/sim/ai/Brain.ts';
import {Simulation} from '../src/sim/core/Simulation.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {coversShelter,hasRoomFor} from '../src/sim/ai/Occupancy.ts';
import {drivePressures} from '../src/sim/ai/Drives.ts';
import {ActionSystem,pressedByNeed} from '../src/sim/systems/ActionSystem.ts';
import {techPower} from '../src/sim/knowledge/Tech.ts';
import {ITEMS} from '../src/sim/entities/Item.ts';
import {hydrationOf,knowsPoisonous} from '../src/sim/core/Macros.ts';
import {SCENARIOS,runScenario,markMatrixRun,type Report} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const [arm,path]=process.argv.slice(2).filter(x=>x!=='--');
assert(arm==='control'||arm==='recovery'||arm==='combined');
assert(path);
const scenario=SCENARIOS.culture!;
assert.equal(scenario.steps,9000);
assert.equal(scenario.config.seed,'ochre');
assert(!scenario.world);
function canonical(report:Report){
 const {wallClockMs,stepsPerSecond,checks,...rest}=report;
 void wallClockMs;void stepsPerSecond;
 return {...rest,checks:checks.filter(c=>c.id!=='perf-budget')};
}
markMatrixRun();
const clean=canonical(runScenario(scenario));
const counts:Record<string,number>={};
const inc=(key:string)=>{counts[key]=(counts[key]??0)+1;};
const selected:Record<string,number>={};
const competing:Record<string,number>={};
const reasons:Record<string,number>={};
const sample:unknown[]=[];
const choiceTrace:unknown[]=[];
const routeStops:unknown[]=[];
const shelterCompetition:unknown[]=[];
// Join a real winning shelter decision to the first actual executor call,
// without guessing arrival from centre distance or treating idle as refusal.
const pendingShelter=new Map<number,{tick:number;building:number|null;details:unknown}>();
const shelterExecutions:unknown[]=[];
const shelterCounts:Record<string,number>={};
const shelterInc=(key:string)=>{shelterCounts[key]=(shelterCounts[key]??0)+1;};
const recentFeeder=new Map<number,{tick:number;animal:number}>();
const followups:unknown[]=[];
function actor(p:Person){
 return {id:p.id,action:p.action,animal:p.targetAnimalId,building:p.targetBuildingId,
  cold:p.needs.cold,hunger:p.needs.hunger,thirst:p.needs.thirst,fatigue:p.needs.fatigue,
  health:p.health,laden:p.isLaden,commitment:p.commitment?{...p.commitment}:null,x:p.x,y:p.y};
}
type StopHook={noteStop(p:Person,action:string,reason:string):void};
const stopHook=Simulation.prototype as unknown as StopHook;
const originalStop=stopHook.noteStop;
stopHook.noteStop=function(p,action,reason){
 if(action==='tame')routeStops.push({tick:(this as unknown as Simulation).time.tick,reason,before:actor(p)});
 originalStop.call(this,p,action,reason);
};
const transfers:unknown[]=[];
const animalRoutes:Record<string,{chosen:number;execute:number;approach:number;alarmed:number;laden:number;meals:number;stops:Record<string,number>;minDistance:number|null;lastOwner:number|null;needed:number|null}>={};
function route(id:number){return animalRoutes[String(id)]??(animalRoutes[String(id)]={chosen:0,execute:0,approach:0,alarmed:0,laden:0,meals:0,stops:{},minDistance:null,lastOwner:null,needed:null});}
const think=Brain.prototype.think,score=Brain.prototype.score,execute=ActionSystem.prototype.execute;
let frame:{actor:number;tick:number;offered:boolean;feasible:boolean;best:string|null;details:unknown}|null=null;
Brain.prototype.score=function(p,ctx,onResearch){
 const adult=p.alive&&!p.isChild;
 const knows=adult&&techPower(p,'taming')>0;
 const comfortable=knows&&!pressedByNeed(p,ctx.needs.workLimits);
 // Use the same food reserve and indexed ranges as Brain's taming section.
 // A geometric opportunity does not certify a usable path.
 const nutrition=knows?p.inventory.entries().reduce((sum,[id,n])=>sum+(ITEMS[id]?.nutrition??0)*n,0):0;
 const spare=comfortable&&nutrition-p.needs.hunger-90>0;
 const owned=spare&&ctx.animalHash.queryRadius(p.x,p.y,ctx.sightRadius*2).some(a=>a.alive&&a.tamedBy===p.id);
 const nearby=spare&&!owned?ctx.animalHash.findNearest(p.x,p.y,ctx.sightRadius,
  a=>a.alive&&a.tamedBy===null&&ctx.world.sameRegion(p.x,p.y,a.x,a.y)):null;
 const result=score.call(this,p,ctx,onResearch);
 const raw=result.scores.find(r=>r.id==='tame'&&r.score>0);
 const feasible=!!nearby;
 const active=frame?.actor===p.id&&frame.tick===ctx.time.tick;
 if(active){
  inc('scored');
  if(adult)inc('adult');
  if(knows)inc('knows');
  if(comfortable)inc('comfortable');
  if(spare)inc('spare');
  if(spare&&!owned)inc('no_owned');
  if(feasible)inc('geometric_opportunity');
  if(raw)inc('raw_tame_offer');
  if(feasible&&!raw)inc('opportunity_without_raw_offer');
  if(raw&&!feasible)inc('offer_without_reconstructed_opportunity');
  frame!.offered=!!raw;frame!.feasible=feasible;
  frame!.best=[...result.scores].sort((a,b)=>b.score-a.score)[0]?.id??null;
  if(raw||p.action==='tame'||recentFeeder.has(p.id)){
   const roof=result.found.shelter;
   const food=result.found.foodToEat;
   frame!.details={before:actor(p),pressures:drivePressures(p,{world:ctx.world,peopleById:ctx.peopleById??new Map(),buildingsById:ctx.buildingsById,householdsById:ctx.householdsById,homes:ctx.homes??new Map(),motivation:ctx.motivation,time:ctx.time,needs:ctx.needs}),temperature:ctx.time.temperature,
    nutrition,spareNutrition:nutrition-p.needs.hunger-90,rawTame:raw?.score??null,
    target:result.found.strayAnimal?.id??null,
    targetAlreadyFed:result.found.strayAnimal?.fedBy.has(p.id)??false,
    intake:{water:result.found.water,drinkOffered:result.scores.some(r=>r.id==='drink'&&r.score>0),
      food,foodCount:food===null?0:p.inventory.count(food),
      foodHydration:food===null?0:hydrationOf(food,ctx.world.waterKind!==undefined),
      foodKnownPoison:food===null?false:knowsPoisonous(p,food),
      eatOffered:result.scores.some(r=>r.id==='eat'&&r.score>0)},
    shelter:roof?{id:roof.id,kind:roof.def.id,distance:Math.hypot(roof.centerX-p.x,roof.centerY-p.y),
      cover:coversShelter(roof,p),contains:roof.contains(p.x,p.y),roofed:!!roof.def.roofed,
      interior:!!roof.def.interior,room:hasRoomFor(roof,p,ctx.peopleHash),quality:roof.def.shelter}:null,
    scores:result.scores.slice(0,8).map(x=>({id:x.id,score:x.score}))};
  }
  if((feasible||raw)&&sample.length<40)sample.push({tick:ctx.time.tick,actor:p.id,nutrition,
   hunger:p.needs.hunger,thirst:p.needs.thirst,cold:p.needs.cold,load:p.carrying,
   capacity:p.carryCapacity,animal:nearby?.id??null,distance:nearby?p.distanceTo(nearby):null,
   tameScore:raw?.score??null,top:[...result.scores].sort((a,b)=>b.score-a.score).slice(0,5)});
 }
 return result;
};
Brain.prototype.think=function(p,ctx,allowed){
 const previous=frame;
 const row={actor:p.id,tick:ctx.time.tick,offered:false,feasible:false,best:null as string|null,details:null as unknown};
 const before=actor(p);
 frame=row;
 try{
  const chosen=think.call(this,p,ctx,allowed);
  const event={tick:ctx.time.tick,chosen,before,after:actor(p),details:row.details};
  if(before.action==='tame'||chosen==='tame')choiceTrace.push(event);
  if(row.offered&&chosen==='shelter'){
   shelterCompetition.push(event);
   if(pendingShelter.has(p.id))shelterInc('superseded_before_execute');
   pendingShelter.set(p.id,{tick:ctx.time.tick,building:p.targetBuildingId,details:row.details});
  }else if(pendingShelter.delete(p.id))shelterInc('other_choice_before_execute');
  const meal=recentFeeder.get(p.id);
  if(meal&&ctx.time.tick-meal.tick<=240)followups.push({...event,meal});
  if(meal&&ctx.time.tick-meal.tick>240)recentFeeder.delete(p.id);
  if(row.offered){
   inc('offered_think');
   if(allowed&&!allowed.has('tame'))inc('masked_by_allowed');
   if(chosen!=='tame'){
    inc('offered_not_selected');
    const key=chosen??'none';
    competing[key]=(competing[key]??0)+1;
   }
  }
  if(chosen==='tame'){
   inc('selected_tame');
   selected[String(p.id)]=(selected[String(p.id)]??0)+1;
   if(p.targetAnimalId!==null)route(p.targetAnimalId).chosen++;
  }
  return chosen;
 }finally{frame=previous;}
};
ActionSystem.prototype.execute=function(p,ctx){
 const pending=pendingShelter.get(p.id);
 if(pending&&p.action==='shelter'&&p.targetBuildingId===pending.building){
  pendingShelter.delete(p.id);
  const roof=p.targetBuildingId===null?null:ctx.buildingsById.get(p.targetBuildingId);
  const before=actor(p);
  const contains=roof?.contains(p.x,p.y)??false;
  const coverBefore=roof?coversShelter(roof,p):false;
  const room=roof?hasRoomFor(roof,p,ctx.peopleHash):false;
  const flags={contains,coverBefore,room,roofed:!!roof?.def.roofed,interior:!!roof?.def.interior,
   thirstExit:p.needs.thirst>45,hungerExit:p.needs.hunger>55,warmExit:p.needs.cold<8};
  const stops:string[]=[];
  const prev=ctx.onStopped;
  ctx.onStopped=(person,action,reason)=>{
   if(person===p&&action==='shelter')stops.push(reason);
   prev(person,action,reason);
  };
  try{execute.call(this,p,ctx);}
  finally{ctx.onStopped=prev;}
  const after=actor(p);
  const moved=before.x!==after.x||before.y!==after.y;
  const coverAfter=roof?coversShelter(roof,p):false;
  const immediateIdle=after.action==='idle';
  shelterInc('matched');
  if(ctx.tick===pending.tick)shelterInc('same_tick');
  if(immediateIdle)shelterInc('idle_after_first_execute');
  if(moved)shelterInc('moved');
  if(stops.length)shelterInc('explicit_stop');
  if(contains&&room&&!flags.roofed&&flags.interior&&!coverBefore&&!coverAfter&&!moved&&immediateIdle
    &&(flags.thirstExit||flags.hungerExit)&&stops.length===0)
   shelterInc('uncovered_footprint_intake_exit');
  shelterExecutions.push({tick:ctx.tick,decisionTick:pending.tick,actor:p.id,building:pending.building,
   before,after,flags,coverAfter,moved,immediateIdle,stops,decision:pending.details});
  return;
 }
 if(pending&&p.action!=='shelter'){
  pendingShelter.delete(p.id);shelterInc('not_shelter_at_execute');
 }
 if(p.action!=='tame')return execute.call(this,p,ctx);
 inc('tame_execute_ticks');
 const animal=p.targetAnimalId===null?null:ctx.animalsById.get(p.targetAnimalId);
 const old=animal?.meals??0;
 const food=p.inventory.bestFood();
 const stock=food===null?0:p.inventory.count(food);
 const distance=animal?p.distanceTo(animal):null;
 const target=animal?route(animal.id):null;
 if(target&&animal){
  target.execute++; if(distance!==null){target.minDistance=target.minDistance===null?distance:Math.min(target.minDistance,distance);if(distance>1.6)target.approach++;}
  if(animal.isAlarmed(ctx.tick))target.alarmed++;
  if(p.isLaden)target.laden++;
  const power=techPower(p,'taming');if(power>0)target.needed=Math.max(1,Math.round((4+animal.temperament*6)/power));
 }
 if(distance!==null&&distance>1.6)inc('approach_ticks');
 if(animal?.isAlarmed(ctx.tick))inc('alarmed_ticks');
 const prev=ctx.onStopped;
 // Forward the original callback exactly once, recording actual reasons.
 ctx.onStopped=(person,action,reason)=>{
  if(person===p&&action==='tame'){reasons[reason]=(reasons[reason]??0)+1;if(target)target.stops[reason]=(target.stops[reason]??0)+1;}
  prev(person,action,reason);
 };
 try{execute.call(this,p,ctx);}
 finally{ctx.onStopped=prev;}
 if(animal&&target){target.meals+=animal.meals-old;target.lastOwner=animal.tamedBy;}
 if(animal&&animal.meals!==old)recentFeeder.set(p.id,{tick:ctx.tick,animal:animal.id});
 if(animal&&animal.meals!==old)transfers.push({tick:ctx.tick,actor:p.id,animal:animal.id,
  mealDelta:animal.meals-old,food,debit:food===null?0:stock-p.inventory.count(food),
  distance,owner:animal.tamedBy,needed:target?.needed??null,mealsAfter:animal.meals});
};
let observed:ReturnType<typeof canonical>;
try{observed=canonical(runScenario(scenario));}
finally{Brain.prototype.think=think;Brain.prototype.score=score;ActionSystem.prototype.execute=execute;stopHook.noteStop=originalStop;}
assert.equal(stableJson(observed),stableJson(clean),'observer must preserve canonical report');
const check=observed.checks.find(c=>c.id==='animals-are-tamed');
assert(check);
const fed=observed.telemetry.animal_fed??0,tamed=observed.telemetry.animal_tamed??0;
// Do not fit expected world outcomes; report each actual arm and preserve all checks.
assert.equal(transfers.reduce<number>((sum,row)=>sum+(row as {mealDelta:number}).mealDelta,0),fed);
const result={arm,scenario:'culture',parity:true,check,fed,tamed,counts,competing,selected,reasons,animalRoutes,sample,transfers,choiceTrace,routeStops,shelterCompetition,followups,
 shelterExecutions,shelterCounts:{...shelterCounts,pendingAtEnd:pendingShelter.size},
 limitation:'Opportunity counts are nested scorer observations, not distinct people or proof of reachable routes; first trajectory divergence does not establish causality.'};
writeFileSync(path,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({...result,sample:sample.slice(0,6),transfers:transfers.slice(0,8),
 followups:followups.slice(0,30),shelterCompetition:shelterCompetition.slice(0,12),
 shelterCompetitionCount:shelterCompetition.length,followupCount:followups.length,
 shelterExecutions:shelterExecutions.slice(0,12),shelterExecutionCount:shelterExecutions.length}));
