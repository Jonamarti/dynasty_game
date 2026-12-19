import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {SCENARIOS,runScenario} from './simcheck.ts';
import {Brain} from '../src/sim/ai/Brain.ts';
import {attachDecisionTrace} from '../src/sim/ai/DecisionTrace.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {attachPhysicalTrace} from '../src/sim/core/PhysicalTrace.ts';

const [id,file,mode='legacy']=process.argv.slice(2);
assert(['legacy','body_gate','thirst_gate'].includes(mode));
assert(['millers','harsh-winter'].includes(id)&&file);
const base=SCENARIOS[id];
assert(base && !base.world);
const scenario={...base,setup(sim){
 base.setup?.(sim);
 sim.brain.setExperimentalEntryPolicy(mode);
}};
const control=runScenario(scenario);
const original=ActionSystem.prototype.execute;
const last=new Map(), buckets={}, firstRepeats=[];
let freshDrinkSteps=0, freshThirstRelief=0, saltDrinkSteps=0;
let rows=0, matched=0, outsideGate=0, recoverySteps=0, firstTickStops=0, interruptedAfterProgress=0;
const focus=new Set(['sleep','rest']);
const count=key=>{buckets[key]=(buckets[key]??0)+1;};
const window=24; // Classification for reporting; not a delay or policy.
ActionSystem.prototype.execute=function(p,ctx){
 if(!p.alive)return original.call(this,p,ctx);
 const previous=last.get(p.id);
 if(!focus.has(p.action)){
  if(p.action!=='idle'&&previous)previous.otherAction=true;
  if(p.action!=='drink')return original.call(this,p,ctx);
  const {recorder,detach}=attachPhysicalTrace(p);
  try{
   const r=original.call(this,p,ctx);
   const {effects,droppedEffects}=recorder.drain();assert.equal(droppedEffects,0);
   for(const e of effects){
    if(e.kind==='water'&&e.source==='fresh'){
     freshDrinkSteps++;
     freshThirstRelief+=Math.max(0,e.thirstBefore-e.thirstAfter);
    }else if(e.kind==='water'&&e.source==='salt')saltDrinkSteps++;
   }
   return r;
  }finally{detach();}
 }
 const action=p.action, ordered=p.order!==null;
 const target=p.targetBuildingId===null?
  ((p.targetX===null||p.targetY===null)?'here':'point:'+Math.floor(p.targetX)+','+Math.floor(p.targetY)):
  'building:'+p.targetBuildingId;
 const newAttempt=!previous||previous.action!==action||previous.target!==target||
   previous.ordered!==ordered||previous.stopped||previous.otherAction||previous.tick+1!==ctx.tick;
 const attempt=newAttempt?{action,target,ordered,started:ctx.tick,tick:ctx.tick,progress:0}:previous;
 const {recorder,detach}=attachPhysicalTrace(p);
 let ret;
 try{ret=original.call(this,p,ctx);}finally{detach();}
 const {effects,droppedEffects}=recorder.drain(), {gateChecks,droppedGates}=recorder.drainGates();
 assert.equal(droppedEffects+droppedGates,0);
 rows++;
 if(effects.some(e=>e.kind==='fatigue_recovery'&&e.action===action&&e.fatigueAfter<e.fatigueBefore)){
  attempt.progress++;recoverySteps++;
 }
 const stop=effects.find(e=>e.kind==='stop_notice'&&e.action===action&&e.actorId===p.id);
 if(stop){
  const gate=gateChecks.find(e=>e.action===action&&e.reason===stop.reason);
  if(gate)matched++;else outsideGate++;
  count(action+':'+stop.reason);
  if(attempt.progress>0)interruptedAfterProgress++;
  if(ctx.tick===attempt.started&&attempt.progress===0)firstTickStops++;
  if(!ordered && previous?.stopped && !previous.otherAction && previous.target===target &&
      previous.action===action && previous.reason===stop.reason &&
      previous.immediate && ctx.tick===attempt.started && attempt.progress===0 && ctx.tick-previous.tick<=window){
   count('immediateRepeat:'+action+':'+stop.reason);
   count('repeatGroup:'+(p.isChild?'child':'adult')+':'+action+':'+stop.reason);
   if(firstRepeats.length<12)firstRepeats.push({actor:p.id,action,target,reason:stop.reason,
    elapsed:ctx.tick-previous.tick,from:previous.tick,to:ctx.tick,bodyGate:gate?.scope??null});
  }
  attempt.stopped=true;attempt.reason=stop.reason;
  attempt.immediate=ctx.tick===attempt.started&&attempt.progress===0;
 }
 attempt.tick=ctx.tick;
 last.set(p.id,attempt);
 return ret;
};
const think = Brain.prototype.think;
const waterChoices={}, samples=[];
const tally=(group,key)=>{(waterChoices[group]??={})[key]=((waterChoices[group]??{})[key]??0)+1;};
const includes=(d,verb)=>d.rows.find(row=>row.action===verb);
Brain.prototype.think=function(person,context,allowed){
 if(person.isPlayer||person.isChild||person.order!==null||allowed!==undefined||person.needs.thirst<=45){
  return think.call(this,person,context,allowed);
 }
 const {recorder,detach}=attachDecisionTrace(person);
 let ret;
 try{ret=think.call(this,person,context,allowed);}finally{detach();}
 const {decisions,droppedDecisions}=recorder.drain();
 assert.equal(droppedDecisions,0);assert.equal(decisions.length,1);
 const d=decisions[0];
 const group=context.time.isNight?'night':'notNight';
 const drink=includes(d,'drink');
 const hadRest=d.entryChecks.some(row=>(row.action==='sleep'||row.action==='rest')&&row.scope==='body'&&row.reason==='thirsty');
 tally(group,'allThirstyAdultDecisions');
 tally(group,hadRest?'offeredRestWhileThirsty':'noRestOffer');
 const category=!drink?'drinkNotScored':!drink.permitted?'removedByOuterRestriction':!drink.admitted?'notAdmitted':
  !drink.inFinalPool?'lostBeforeFinalPool':d.chosen==='drink'?'drinkChosen':'otherChosenWithDrinkInFinalPool';
 tally(group,category);
 tally(group,'action:'+String(d.chosen));
 if(hadRest)tally(group,'withRestOffer:'+category);
 if(drink&&category!=='drinkChosen'&&samples.length<12){
  samples.push({tick:d.tick,actor:d.actorId,group,category,source:d.source,
   preferredDrive:d.preferredDrive,chosen:d.chosen,water:d.sharedSurvivalOffers.water});
 }
 return ret;
};
let observed;
try{observed=runScenario(scenario);}finally{ActionSystem.prototype.execute=original;Brain.prototype.think=think;}
assert.deepEqual(control.checks.filter(row=>row.id!=='perf-budget'),
 observed.checks.filter(row=>row.id!=='perf-budget'));
assert.deepEqual(observed.telemetry,control.telemetry);
assert(rows>0&&recoverySteps>0,'scenario does not exercise rest boundaries');
if(mode==='legacy')assert(matched>0 && buckets['immediateRepeat:sleep:thirsty']>0);
const out={id,mode,waterChoices,samples,checks:observed.checks.filter(row=>row.id!=='perf-budget'),
 freshDrinkSteps,freshThirstRelief,saltDrinkSteps,rows,matched,outsideGate,recoverySteps,firstTickStops,interruptedAfterProgress,buckets,firstRepeats,
 explanation:'Window is a report-only filter. Repeated stop reason does not prove a continuous blocker. Progress means a real OBS fatigue reduction; an open attempt is not success.'};
writeFileSync(file,JSON.stringify(out,null,2)+'\n');
console.log('REST_RETRY_WITNESS '+JSON.stringify(out));
