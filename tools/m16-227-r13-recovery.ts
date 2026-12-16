/** Branch-only exact R13 replay, actual executor observations, no policy changes. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint,stableJson} from './checkpoint-fingerprint.ts';

const [arm,mode,seed,output]=process.argv.slice(2).filter(s=>s!=='--');
assert(arm==='control'||arm==='candidate');assert(mode==='clean'||mode==='observed');
assert(['1','2','3'].includes(seed));assert(output);
const scenario=SCENARIOS.band!;
const config={...scenario.config,seed};
const sim=scenario.create?.(config)??new Simulation(config);
scenario.setup?.(sim);
if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
const {brain,actionSystem}=sim as unknown as {brain:Brain;actionSystem:ActionSystem};
const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const snapshot=(p:Person)=>({id:p.id,band:p.bandId,alive:p.alive,isChild:p.isChild,isPlayer:p.isPlayer,
 x:p.x,y:p.y,action:p.action,order:structuredClone(p.order),needs:{...p.needs},
 health:p.health,pack:p.inventory.entries(),
 target:[p.targetPersonId,p.targetBuildingId,p.targetNodeId,p.targetAnimalId,p.targetPileId,p.targetItemId,p.targetX,p.targetY]});
const decisions:{tick:number;actor:number;allowed:string[]|null;chosen:string|null;before:ReturnType<typeof snapshot>;
 after:ReturnType<typeof snapshot>;scores:unknown;preChoiceRng:unknown;postChoiceRng:unknown}[]=[];
const recoveryEvents=['sleeping','sleeping_open','sleeping_furniture','rest','sheltering','drink_fresh','drink_sea',
 'woke_hungry','woke_thirsty','rest_ended_hungry','rest_ended_thirsty'] as const;
const eventCounts:Record<string,number>={};
const samples:unknown[]=[];
const recoveryTrace:unknown[]=[];
const recoveryOutcomes:Record<string,number>={};
function inc(row:Record<string,number>,key:string,n=1){row[key]=(row[key]??0)+n;}
const initial=canonical();
if(mode==='observed'){
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const before=snapshot(p),preChoiceRng=structuredClone(ctx.choiceRng.getState());
  const chosen=think(p,ctx,allowed);
  decisions.push({tick:ctx.time.tick,actor:p.id,allowed:allowed?[...allowed]:null,chosen,
   before,after:snapshot(p),scores:structuredClone((lastScores.get(p.id)??[]).slice(0,12)),
   preChoiceRng,postChoiceRng:structuredClone(ctx.choiceRng.getState())});
  return chosen;
 };
 actionSystem.execute=function(p:Person,ctx:ActionContext){
  const action=p.action;
  if(!['sleep','rest','shelter','drink'].includes(action)){execute(p,ctx);return;}
  const before=snapshot(p),counts=recoveryEvents.map(key=>telemetry.get(key));
  const qualityBefore=telemetry.get('homes_sleep_recovery_effective_quality_sum');
  const stops:string[]=[];
  const onStopped=ctx.onStopped;
  ctx.onStopped=(person,verb,reason)=>{
   if(person===p&&verb===action)stops.push(reason);
   onStopped(person,verb,reason);
  };
  try{execute(p,ctx);}finally{ctx.onStopped=onStopped;}
  const after=snapshot(p);
  const events=Object.fromEntries(recoveryEvents.map((key,i)=>[key,telemetry.get(key)-counts[i]!]).filter(([,n])=>Number(n)>0)) as Record<string,number>;
  for(const [key,n] of Object.entries(events))inc(eventCounts,key,n);
  const slept=(events.sleeping??0)+(events.sleeping_open??0)+(events.sleeping_furniture??0)>0;
  const outcome=slept?'actual_sleep':events.rest?'actual_rest':events.sheltering?'shelter_event':
   events.drink_fresh?'freshwater_tick':events.drink_sea?'saltwater_tick':
   stops.length?'stopped':before.x!==after.x||before.y!==after.y?'travel':'no_observed_transaction';
  inc(recoveryOutcomes,action+':'+outcome);
  if(slept&&before.needs.fatigue===after.needs.fatigue)inc(recoveryOutcomes,'actual_sleep_without_fatigue_delta');
  if(stops.length||slept||events.rest||events.sheltering||events.drink_fresh||events.drink_sea){
   // Compact witness arrays are diagnostic only. Every aggregate event is
   // counted; physical cover cannot be inferred merely from sheltering.
   recoveryTrace.push({tick:ctx.tick,actor:p.id,action,outcome,events,stops,
    positionBefore:[before.x,before.y],positionAfter:[after.x,after.y],
    fatigueBefore:before.needs.fatigue,fatigueAfter:after.needs.fatigue,
    thirstBefore:before.needs.thirst,thirstAfter:after.needs.thirst,
    qualityDelta:telemetry.get('homes_sleep_recovery_effective_quality_sum')-qualityBefore});
  }
 };
}
telemetry.reset();telemetry.enable();
try{
 samples.push({tick:sim.time.tick,hash:initial});
 for(let i=0;i<3000;i++){
  sim.step();
  if((i+1)%120===0)samples.push({tick:sim.time.tick,hash:canonical()});
 }
 const record=toCheckpointRecord(sim),final=canonical(),pin=checkpointFingerprint(record);
 const result={arm,mode,seed,runtime:process.version,initial,final,pin,samples,decisions,recoveryEvents,
  eventCounts,recoveryOutcomes,recoveryTrace,telemetry:telemetry.snapshot(),telemetryMax:telemetry.maxSnapshot()};
 writeFileSync(output,JSON.stringify(result)+'\n');
 console.log(JSON.stringify({arm,mode,seed,initial,final,pin,decisionCount:decisions.length,eventCounts,recoveryOutcomes}));
 if(mode==='observed'){
  assert(decisions.length>0,'no decision observation');
  for(const key of recoveryEvents)assert.equal(eventCounts[key]??0,result.telemetry[key]??0,'executor event coverage '+key);
 }
}finally{brain.think=think;actionSystem.execute=execute;telemetry.disable();telemetry.reset();}
