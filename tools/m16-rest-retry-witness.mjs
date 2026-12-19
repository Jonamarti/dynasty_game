import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {SCENARIOS,runScenario} from './simcheck.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {attachPhysicalTrace} from '../src/sim/core/PhysicalTrace.ts';

const [id,file]=process.argv.slice(2);
assert(['millers','harsh-winter'].includes(id)&&file);
const scenario=SCENARIOS[id];
assert(scenario);
const control=runScenario(scenario);
const original=ActionSystem.prototype.execute;
const last=new Map(), buckets={}, firstRepeats=[];
let rows=0, matched=0, outsideGate=0, recoverySteps=0, firstTickStops=0, interruptedAfterProgress=0;
const focus=new Set(['sleep','rest']);
const count=key=>{buckets[key]=(buckets[key]??0)+1;};
const window=24; // Classification for reporting; not a delay or policy.
ActionSystem.prototype.execute=function(p,ctx){
 if(!p.alive)return original.call(this,p,ctx);
 const previous=last.get(p.id);
 if(!focus.has(p.action)){
  if(p.action!=='idle'&&previous)previous.otherAction=true;
  return original.call(this,p,ctx);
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
let observed;
try{observed=runScenario(scenario);}finally{ActionSystem.prototype.execute=original;}
assert.deepEqual(control.checks.filter(row=>row.id!=='perf-budget'),
 observed.checks.filter(row=>row.id!=='perf-budget'));
assert.deepEqual(observed.telemetry,control.telemetry);
assert(rows>0&&recoverySteps>0&&matched>0,'scenario does not exercise rest boundaries');
const out={id,rows,matched,outsideGate,recoverySteps,firstTickStops,interruptedAfterProgress,buckets,firstRepeats,
 explanation:'Window is a report-only filter. Repeated stop reason does not prove a continuous blocker. Progress means a real OBS fatigue reduction; an open attempt is not success.'};
writeFileSync(file,JSON.stringify(out,null,2)+'\n');
console.log('REST_RETRY_WITNESS '+JSON.stringify(out));
