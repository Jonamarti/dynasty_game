/** #188/#180: replay the exact village_with_crafts recipe without relaxing its
 * minimum population. Record the outcome even if the historical fixture
 * aborts. Observation only; no changed config, RNG, or chosen action. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {FIXTURE_RECIPES} from './fixtures.ts';
import {SCENARIOS} from './simcheck.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

const [arm,mode,output]=process.argv.slice(2).filter(s=>s!=='--');
assert(arm==='control'||arm==='pantry'||arm==='rest');assert(mode==='clean'||mode==='observed');assert(output);
const recipe=FIXTURE_RECIPES.find(r=>r.name==='village_with_crafts')!;
assert(recipe.scenario==='labour'&&recipe.seed==='foreman'&&recipe.steps===12000&&recipe.minAlive===12);
const scenario=SCENARIOS[recipe.scenario]!;
const config={...scenario.config,seed:recipe.seed};
// Keep this preparation identical to fixtures.ts:createRecipeWorld.
const sim=scenario.create?.(config)??new Simulation(config);
scenario.setup?.(sim);
if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const internal=sim as unknown as {brain:Brain;actionSystem:ActionSystem;cleanupDead():void;registerBirth(child:Person,mother:Person,father:Person|null):void};
const {brain,actionSystem}=internal;
// Observe the existing executor stop boundary, without changing its decisions.
type StopInternal={stop(person:Person,reason:string,ctx:ActionContext,prefix?:string):void};
const stopInternal=actionSystem as unknown as StopInternal;
const originalStop=stopInternal.stop;
assert.equal(typeof originalStop,'function');
const restStopCounts:Record<string,number>={};
const restStops:{tick:number;actor:number;reason:string;before:unknown;after:unknown}[]=[];
const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
const initial=canonical(),initialPopulation=sim.livingPeople().length;
const target=(p:Person)=>[p.targetPersonId,p.targetBuildingId,p.targetNodeId,p.targetPileId,p.targetItemId,p.targetItemCount,p.targetX,p.targetY];
const physical=(p:Person)=>({id:p.id,alive:p.alive,band:p.bandId,x:p.x,y:p.y,action:p.action,
 order:structuredClone(p.order),target:target(p),health:p.health,needs:{...p.needs},pack:p.inventory.entries(),
 mother:p.motherId,father:p.fatherId,children:[...p.childIds],cause:p.causeOfDeath});
const decisions:{tick:number;actor:number;allowed:string[]|null;chosen:string|null;before:ReturnType<typeof physical>;
 after:ReturnType<typeof physical>;dependentHunger:number;scores:unknown;preChoiceRng:unknown;postChoiceRng:unknown;childHunger:{id:number;hunger:number;alive:boolean}[]}[]=[];
// Observation only: join exact sleep wake-ups to the same-tick real scorer.
const lastDecision=new Map<number,(typeof decisions)[number]>();
const sleepWakeCounts:Record<string,number>={};
const sleepJoinCounts:Record<string,number>={};
const sleepWakeExamples:unknown[]=[];
const sleepWakeWindows:unknown[]=[];
function countSleep(row:Record<string,number>,key:string){row[key]=(row[key]??0)+1;}
const transfers:{tick:number;actor:number;action:string;target:ReturnType<typeof target>;
 before:ReturnType<typeof physical>;after:ReturnType<typeof physical>;
 stockBefore:ReturnType<Person['inventory']['entries']>|null;
 stockAfter:ReturnType<Person['inventory']['entries']>|null;
 recipientBefore:ReturnType<typeof physical>|null;recipientAfter:ReturnType<typeof physical>|null}[]=[];
const daily:{tick:number;day:number;hash:string;alive:number;children:number;deaths:{id:number;cause:string|null}[];
 meanHunger:number;meanThirst:number;meanHealth:number;totalStoredFood:number;events:Record<string,number>}[]=[];
const deathLog:{tick:number;person:ReturnType<typeof physical>}[]=[];
const seenDead=new Set(sim.people.filter(p=>!p.alive).map(p=>p.id));
const births:{tick:number;id:number;mother:number;father:number|null}[]=[];
const cleanupDead=internal.cleanupDead.bind(sim),registerBirth=internal.registerBirth.bind(sim);
function sample(){
 const living=sim.livingPeople(),mean=(read:(p:Person)=>number)=>living.length?living.reduce((n,p)=>n+read(p),0)/living.length:0;
 daily.push({tick:sim.time.tick,day:sim.time.day,hash:canonical(),alive:living.length,
  children:living.filter(p=>p.isChild).length,deaths:sim.people.filter(p=>!p.alive).map(p=>({id:p.id,cause:p.causeOfDeath})),
  meanHunger:mean(p=>p.needs.hunger),meanThirst:mean(p=>p.needs.thirst),meanHealth:mean(p=>p.health),
  totalStoredFood:sim.buildings.reduce((n,b)=>n+b.store.entries().reduce((s,[id,count])=>
   s+(['berries','grain','meat','fish','roasted_meat','roasted_fish'].includes(id)?count:0),0),0),
  events:telemetry.snapshot()});
}
if(mode==='observed'){
 stopInternal.stop=function(p,reason,ctx,prefix){
  if(p.action==='sleep'&&prefix==='woke_'){
   const before=physical(p),decision=lastDecision.get(p.id);
   originalStop.call(this,p,reason,ctx,prefix);
   const after=physical(p);
   countSleep(sleepWakeCounts,reason);
   if(decision?.tick===ctx.tick&&decision.chosen==='sleep'&&decision.allowed===null&&
      decision.before.order===null&&(reason==='hungry'||reason==='thirsty')){
    countSleep(sleepJoinCounts,'sameTickIntakeStop');
    const scores=(decision.scores??[]) as {id:string;score:number}[];
    const pertinent=scores.filter(row=>row.score>0&&(reason==='thirsty'
      ?row.id==='drink':['eat','forage','pick'].includes(row.id)));
    const stationary=before.x===after.x&&before.y===after.y&&after.action==='idle'&&
      after.needs.fatigue===before.needs.fatigue;
    if(stationary)countSleep(sleepJoinCounts,'stationaryNoRecovery');
    if(stationary&&pertinent.length>0){
     countSleep(sleepJoinCounts,'stationaryWithPertinentOffer');
     countSleep(sleepJoinCounts,'stationaryWithPertinentOffer_'+reason);
     const witness={tick:ctx.tick,actor:p.id,reason,before,after,pertinent,
      scores,preChoiceRng:decision.preChoiceRng,postChoiceRng:decision.postChoiceRng};
     if(sleepWakeExamples.length<64)sleepWakeExamples.push(witness);
     if((arm==='control'&&p.id===11&&ctx.tick>=6427&&ctx.tick<=6534)||
        (arm==='rest'&&p.id===7&&ctx.tick>=10478&&ctx.tick<=10642))sleepWakeWindows.push(witness);
    }
   }
   return;
  }
  if(p.action!=='rest')return originalStop.call(this,p,reason,ctx,prefix);
  const before=physical(p);
  originalStop.call(this,p,reason,ctx,prefix);
  restStopCounts[reason]=(restStopCounts[reason]??0)+1;
  if(restStops.length<256)restStops.push({tick:ctx.tick,actor:p.id,reason,before,after:physical(p)});
 };
 // Capture actual dead actors before cleanup removes them from the live
 // array. The earlier post-step observation never saw any of those deaths.
 internal.cleanupDead=function(){
  for(const p of sim.people)if(!p.alive&&!seenDead.has(p.id)){
   seenDead.add(p.id);deathLog.push({tick:sim.time.tick,person:physical(p)});
  }
  cleanupDead();
 };
 internal.registerBirth=function(child,mother,father){
  registerBirth(child,mother,father);
  births.push({tick:sim.time.tick,id:child.id,mother:mother.id,father:father?.id??null});
 };
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const before=physical(p),dependentHunger=ctx.dependentHunger(p),preChoiceRng=structuredClone(ctx.choiceRng.getState());
  const children=p.childIds.map(id=>ctx.peopleById.get(id)).filter((c):c is Person=>!!c)
   .map(c=>({id:c.id,hunger:c.needs.hunger,alive:c.alive}));
  const chosen=think(p,ctx,allowed);
  decisions.push({tick:ctx.time.tick,actor:p.id,allowed:allowed?[...allowed]:null,chosen,before,after:physical(p),
   dependentHunger,childHunger:children,preChoiceRng,postChoiceRng:structuredClone(ctx.choiceRng.getState()),
   scores:chosen==='take'||chosen==='rest'||dependentHunger>=30||before.needs.hunger>50||before.needs.thirst>45
    ?structuredClone(lastScores.get(p.id)??[]):null});
  lastDecision.set(p.id,decisions[decisions.length-1]!);
  return chosen;
 };
 actionSystem.execute=function(p:Person,ctx:ActionContext){
  if(!['take','give','feed','eat','store','forage','pick','pickup','drink','hunt','fish'].includes(p.action)){
   execute(p,ctx);return;
  }
  const action=p.action,aim=target(p),before=physical(p);
  const b=p.targetBuildingId===null?null:sim.buildingsById.get(p.targetBuildingId)??null;
  const r=p.targetPersonId===null?null:sim.peopleById.get(p.targetPersonId)??null;
  const stockBefore=b?.store.entries()??null,recipientBefore=r?physical(r):null;
  execute(p,ctx);
  const after=physical(p),stockAfter=b?.store.entries()??null,recipientAfter=r?physical(r):null;
  if(stableJson(before.pack)!==stableJson(after.pack)||before.needs.hunger!==after.needs.hunger||before.needs.thirst!==after.needs.thirst||
   stableJson(stockBefore)!==stableJson(stockAfter)||recipientBefore?.needs.hunger!==recipientAfter?.needs.hunger)
   transfers.push({tick:ctx.tick,actor:p.id,action,target:aim,before,after,stockBefore,stockAfter,recipientBefore,recipientAfter});
 };
}
telemetry.reset();telemetry.enable();
try{
 sample();
 for(let i=0;i<recipe.steps;i++){
  sim.step();
  if((i+1)%sim.config.time.ticksPerDay===0||i+1===recipe.steps)sample();
 }
 const final=canonical(),alive=sim.livingPeople().length;
 const result={arm,mode,runtime:process.version,recipe,initial,final,initialPopulation,alive,
  fixtureEligible:alive>=recipe.minAlive,daily,decisions,transfers,deathLog,births,restStopCounts,restStops,
  sleepWakeCounts,sleepJoinCounts,sleepWakeExamples,sleepWakeWindows,
  telemetry:telemetry.snapshot(),telemetryMax:telemetry.maxSnapshot()};
 writeFileSync(output,JSON.stringify(result)+'\n');
 if(mode==='observed'){
  console.log(JSON.stringify({arm,sleepWakeCounts,sleepJoinCounts,windowCount:sleepWakeWindows.length,
   firstWindow:sleepWakeWindows[0]??null,lastWindow:sleepWakeWindows.at(-1)??null}));
  for(const reason of ['hungry','thirsty'])
   assert.equal(sleepWakeCounts[reason]??0,result.telemetry['woke_'+reason]??0,'sleep wake observation coverage '+reason);
 }
 console.log(JSON.stringify({arm,mode,initial,final,initialPopulation,alive,
  fixtureEligible:result.fixtureEligible,decisions:decisions.length,transfers:transfers.length,
  deaths:deathLog.length,births:births.length,recipe}));
}finally{stopInternal.stop=originalStop;internal.cleanupDead=cleanupDead;internal.registerBirth=registerBirth;brain.think=think;actionSystem.execute=execute;telemetry.disable();telemetry.reset();}
