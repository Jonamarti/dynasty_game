/** Run via vite-node on exact detailed band fixture. No shadow data reaches the engine. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {checkpointFingerprint,stableJson} from './checkpoint-fingerprint.ts';
import {createShadow,needs,meal,poisonLoss,executed,validateShadow,close} from './m16-229-shadow-ledger.mjs';
import {initThermal,observeThermal,validateThermal} from './m16-230-thermal-shadow-ledger.mjs';
import {lastScores} from '../src/sim/ai/Brain.ts';
import {coversShelter,hasRoomFor} from '../src/sim/ai/Occupancy.ts';
import {isUnderRoof} from '../src/sim/systems/LifeSystem.ts';
import {focused,localProjection,makeAudit} from './m16-230-decision-audit.mjs';
const [mode,seed,output]=process.argv.slice(2).filter(s=>s!=='--');
assert(['clean','observed'].includes(mode));assert(['1','2','3','winter','millers'].includes(seed));assert(output);
const scenario=seed==='winter'?SCENARIOS['harsh-winter']:seed==='millers'?SCENARIOS.millers:SCENARIOS.band,config=seed==='millers'?{...scenario.config}:{...scenario.config,seed};
const sim=scenario.create?.(config)??new Simulation(config);scenario.setup?.(sim);
if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const initial=canonical(),shadows=new Map(),pending=new Map(),phaseCounts={},samples=[];
const initialAdults=sim.livingPeople().filter(p=>!p.isChild);
const initialIds=new Set(initialAdults.map(p=>p.id));
const all={meals:0,nominalNutrition:0,units:0,mealOutcomes:{},needs:0,thermal:0,poisonLoss:0,events:{}};
const inc=(r,k,n=1)=>r[k]=(r[k]??0)+n;
const eventKeys=['sleeping','sleeping_open','sleeping_furniture','rest','sheltering','drink_fresh','drink_sea'];
const actionSystem=sim.actionSystem,originalExecute=actionSystem.execute,originalCount=telemetry.count;
const witness=[];
const audit=makeAudit(),exposures=new Map(),brain=sim.brain,originalThink=brain.think,
 originalStop=actionSystem.stop,originalAbandon=actionSystem.abandon;
let executing=null;
const autonomous=p=>shadows.has(p.id)&&!p.isPlayer&&!p.isChild&&p.order===null;
const target=p=>({targetBuildingId:p.targetBuildingId,targetX:p.targetX,targetY:p.targetY});
const needsNow=p=>({hunger:p.needs.hunger,thirst:p.needs.thirst,fatigue:p.needs.fatigue,cold:p.needs.cold});
const stateNow=s=>({coreDebt:s.thermal.coreDebt,discomfort:s.thermal.discomfort,
 reserve:s.energy.reserve,energyDebt:s.energy.debt,water:s.water.water,sleepDebt:s.sleep.sleepDebt});
function physicalTarget(p,ctx){
 const b=p.targetBuildingId===null?null:ctx.buildingsById.get(p.targetBuildingId);
 if(!b)return null;
 return {id:b.id,complete:b.complete,ruined:b.ruined,
  covered:coversShelter(b,p),underRoof:!!(b.def.interior||b.def.roofed)&&isUnderRoof(b,p.x,p.y),
  admitted:b.def.places===undefined?null:hasRoomFor(b,p,ctx.peopleHash),shelter:b.def.shelter};
}
if(mode==='observed'){
 brain.think=function(p,ctx,allowed){
  const track=autonomous(p)&&allowed===undefined;
  const chosen=originalThink.call(this,p,ctx,allowed);
  if(track&&focused(chosen)){
   const s=shadows.get(p.id);
   audit.choice({actor:p.id,tick:ctx.time.tick,action:chosen,actualAction:p.action,
    ...target(p),x:p.x,y:p.y,needs:needsNow(p),...stateNow(s),
    topSixRaw:(lastScores.get(p.id)??[]).map(row=>({id:row.id,score:row.score}))});
  }
  return chosen;
 };
 actionSystem.stop=function(p,reason,...args){
  if(executing?.actor===p.id)executing.stops.push({kind:'stop',reason});
  return originalStop.call(this,p,reason,...args);
 };
 actionSystem.abandon=function(p,reason,...args){
  if(executing?.actor===p.id)executing.stops.push({kind:'abandon',reason});
  return originalAbandon.call(this,p,reason,...args);
 };
 for(const p of initialAdults){const s=createShadow({hunger:p.needs.hunger,thirst:p.needs.thirst,
  ticksPerDay:sim.config.time.ticksPerDay,hungerRate:sim.config.needs.hungerRate});initThermal(s,p.needs.cold);shadows.set(p.id,s);}
 telemetry.count=function(key,n=1){
  if(!key.startsWith('lab229:'))return originalCount.call(this,key,n);
  const e=JSON.parse(key.slice(7)),s=shadows.get(e.actor);
  assert.equal(e.tick,sim.time.tick);
  if(e.kind==='meal'){
   all.meals++;all.units+=e.amount;all.nominalNutrition+=e.nutrition;
   inc(all.mealOutcomes,e.itemId+'_'+e.outcome+'_events');
   inc(all.mealOutcomes,e.itemId+'_'+e.outcome+'_units',e.amount);
   if(s)meal(s,e);
   if(witness.length<20)witness.push(e);
  }else if(e.kind==='needs'){
   all.needs++;if(s){assert(!pending.has(e.actor),'duplicate needs');needs(s,e);pending.set(e.actor,e.tick);}
  }else if(e.kind==='thermal'){
   all.thermal++;if(s){assert.equal(pending.get(e.actor),e.tick,'thermal before needs or after execution');observeThermal(s,e);
    const p=sim.peopleById.get(e.actor);
    assert(p);exposures.set(e.actor,{...e,x:p.x,y:p.y});}
  }else if(e.kind==='poisonLoss'){all.poisonLoss++;if(s)poisonLoss(s,e);}
  else throw Error('unknown event '+e.kind);
 };
 actionSystem.execute=function(p,ctx){
  const before=eventKeys.map(k=>telemetry.get(k));
  const q=telemetry.get('homes_sleep_recovery_effective_quality_sum');
  const fatigue=p.needs.fatigue;
  const action=p.action;
  const track=autonomous(p),sBefore=shadows.get(p.id),exposure=exposures.get(p.id);
  const positionMatches=exposure?.tick===ctx.tick&&exposure.x===p.x&&exposure.y===p.y;
  const row=track?{actor:p.id,tick:ctx.tick,action,x:p.x,y:p.y,...target(p),
   needs:needsNow(p),...stateNow(sBefore),coverage:positionMatches?exposure.buildingShelter:null,
   targetPhysical:focused(action)?physicalTarget(p,ctx):null,stops:[]}:null;
  // Snapshot before any food/sleep execution changes the shared shadow.
  const snapshot=row&&focused(action)?{energy:{...sBefore.energy},thermal:{...sBefore.thermal},policy:sBefore.policy}:null;
  executing=row;
  try{originalExecute.call(this,p,ctx);}finally{executing=null;}
  const events=Object.fromEntries(eventKeys.map((k,i)=>[k,telemetry.get(k)-before[i]]));
  for(const [k,n] of Object.entries(events))if(n)inc(all.events,k,n);
  if(row){
   Object.assign(row,{events,afterAction:p.action,afterX:p.x,afterY:p.y,moved:p.x!==row.x||p.y!==row.y,afterNeeds:needsNow(p)});
   row.projection=snapshot?localProjection(row,exposure,snapshot):null;
   audit.execute(row);
  }
  const sleep=events.sleeping+events.sleeping_open+events.sleeping_furniture;
  assert(sleep<=1&&events.rest<=1&&!(sleep&&events.rest));
  const s=shadows.get(p.id);
  if(s){
   assert.equal(pending.get(p.id),ctx.tick,'execution without same-tick adult need event');
   pending.delete(p.id);
   const phase=sleep?'sleep':events.rest?'rest':'awake';
   executed(s,{phase,fresh:events.drink_fresh>0,salt:events.drink_sea>0,
    quality:telemetry.get('homes_sleep_recovery_effective_quality_sum')-q});
   inc(phaseCounts,phase);
   if(sleep&&p.needs.fatigue===fatigue)inc(phaseCounts,'sleep_without_fatigue_delta');
   if(action==='sleep'&&!sleep)inc(phaseCounts,'sleep_label_without_sleep_event');
  }
 };
}
telemetry.reset();telemetry.enable();
try{
 samples.push({tick:sim.time.tick,hash:initial});
 for(let i=0;i<scenario.steps;i++){
  sim.step();
  if(mode==='observed'){
   for(const id of pending.keys())shadows.get(id).totals.unknownPhaseTicks++;
   pending.clear();audit.endTick();exposures.clear();
  }
  if((i+1)%120===0)samples.push({tick:sim.time.tick,hash:canonical()});
 }
 const record=toCheckpointRecord(sim),pin=checkpointFingerprint(record),final=canonical(),report=telemetry.snapshot();
 const adults=[...shadows.entries()].map(([id,s])=>{
  validateShadow(s);validateThermal(s);
  const p=sim.peopleById.get(id);
  return {id,alive:p?.alive??false,game:p?{needs:p.needs,health:p.health}:null,
   energy:s.energy,water:s.water,sleep:s.sleep,totals:s.totals,thermal:s.thermal,thermalTotals:s.thermalTotals};
 });
 const living=sim.livingPeople();
 const legacy={alive:living.length,avgCold:living.length?living.reduce((n,p)=>n+p.needs.cold,0)/living.length:null};
 const result={mode,seed,scenario:scenario.name,steps:scenario.steps,legacy,initial,final,pin,samples,report,max:telemetry.maxSnapshot(),initialAdultCount:initialIds.size,
  all,phaseCounts,adults,witness,decisionAudit:mode==='observed'?audit.result():null};
 writeFileSync(output,JSON.stringify(result)+'\n');
 if(mode==='observed'){
  assert.equal(all.meals,report.eat??0,'meal event coverage');
  close(all.nominalNutrition,report.diet_nutrition_total??0);
  for(const [k,n] of Object.entries(all.mealOutcomes))close(n,report['meal_outcome_'+k]??0);
  for(const k of eventKeys)close(all.events[k]??0,report[k]??0);
  assert.equal(all.thermal,all.needs,'all-age thermal event coverage');
  assert(all.needs>0&&all.meals>0&&adults.length>0);
  assert(result.decisionAudit.totals.executions>0,'no focused autonomous executions observed');
  assert(result.decisionAudit.totals.matchedChoices>0,'no same-tick choices matched');
 }
 console.log(JSON.stringify({mode,seed,pin,initialAdultCount:initialIds.size,all,phaseCounts,adultCount:adults.length}));
}finally{actionSystem.execute=originalExecute;brain.think=originalThink;actionSystem.stop=originalStop;actionSystem.abandon=originalAbandon;telemetry.count=originalCount;telemetry.disable();telemetry.reset();}
