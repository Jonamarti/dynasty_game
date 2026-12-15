/** #174: explain the two newly lost farmers opportunities without tuning
 * fertility, restoring historic events, or treating low coverage as success.
 * Read-only observation of the exact old and new builds. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain} from '../src/sim/ai/Brain.ts';
import {LifeSystem,type LifeContext} from '../src/sim/systems/LifeSystem.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {knowsPoisonous,hydrationOf} from '../src/sim/core/Macros.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {SCENARIOS,runScenario,markMatrixRun,type Report} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const ids=['the-pregnant-are-spared','bodies-are-found','population-persists',
 'generations-turn-over','the-hurt-are-tended','conception-needs-a-roof','the-wise-avoid-baneberries',
 'shelter-answers-cold','needs-not-pinned','families-exist','health-holds-up'];
const conceptionCounters=['conception_attempt','conception_roll_miss','conception_no_roof','conception',
 'conception_block_spacing','conception_block_partner','conception_block_health','conception_block_hunger',
 'conception_expected_rolls'] as const;
const mealCounters=['ate_toxic_wise','ate_toxic_unwise','poisoned_toxic_berries'] as const;
function actor(p:Person){
 return {id:p.id,alive:p.alive,band:p.bandId,x:p.x,y:p.y,action:p.action,
  target:[p.targetX,p.targetY,p.targetPersonId,p.targetBuildingId,p.targetNodeId,p.targetPileId,p.targetItemId,p.targetItemCount],
  timer:p.actionTimer,order:p.order,needs:{...p.needs},health:p.health,pack:p.inventory.entries().map(([id,n])=>[id,n]),
  pregnant:p.pregnant,pregnantBy:p.pregnantBy,gestation:p.gestationLeft,spouse:p.spouseId,
  plantLore:knowsPoisonous(p,'toxic_berries')};
}
function canonical(r:Report){
 const {wallClockMs,stepsPerSecond,checks,...rest}=r;
 void wallClockMs;void stepsPerSecond;
 return {...rest,checks:checks.filter(c=>c.id!=='perf-budget')};
}
function delta(keys:readonly string[],before:number[]){
 return Object.fromEntries(keys.map((k,i)=>[k,telemetry.get(k)-before[i]!]));
}
type Decision={tick:number;actor:number;before:ReturnType<typeof actor>;water:{x:number;y:number}|null;
 food:string|null;hydratingPack:{id:string;count:number;hydration:number;knownPoison:boolean}[];
 offers:{id:string;score:number}[];allowed:string[]|null;selected:string|null;after:ReturnType<typeof actor>|null};
function trial(){
 const scenario=SCENARIOS.farmers!;assert(scenario&&scenario.config.seed==='furrow'&&!scenario.world);
 markMatrixRun();
 const clean=canonical(runScenario(scenario));
 const hashes:{tick:number;digest:string}[]=[],decisions:Decision[]=[],lifeCalls:unknown[]=[],meals:unknown[]=[],days:unknown[]=[];
 let thinking:Person|null=null,latest:Decision|null=null;
 const think=Brain.prototype.think,score=Brain.prototype.score,step=Simulation.prototype.step,execute=ActionSystem.prototype.execute;
 type LifePrivate={tryConceive(mother:Person,ctx:LifeContext):void};
 const life=LifeSystem.prototype as unknown as LifePrivate,conceive=life.tryConceive;
 Brain.prototype.score=function(p,ctx,onResearch){
  const found=score.call(this,p,ctx,onResearch);
  if(thinking===p&&knowsPoisonous(p,'toxic_berries')&&p.inventory.count('toxic_berries')>0){
   const water=found.found.water;
   latest={tick:ctx.time.tick,actor:p.id,before:actor(p),
    water:water?{x:water.x,y:water.y}:null,food:found.found.foodToEat,
    hydratingPack:p.inventory.entries().map(([id,count])=>({id,count,
     hydration:hydrationOf(id,ctx.world.waterKind!==undefined),knownPoison:knowsPoisonous(p,id)}))
     .filter(x=>x.count>0&&x.hydration>0),
    offers:found.scores.slice(0,12).map(row=>({id:row.id,score:row.score})),allowed:null,selected:null,after:null};
  }
  return found;
 };
 Brain.prototype.think=function(p,ctx,allowed){
  const previous=thinking,previousDecision=latest;thinking=p;latest=null;
  try{
   const selected=think.call(this,p,ctx,allowed);
   const observed=latest as Decision|null;
   if(observed){observed.allowed=allowed?[...allowed]:null;observed.selected=selected;observed.after=actor(p);decisions.push(observed);}
   return selected;
  }finally{thinking=previous;latest=previousDecision;}
 };
 life.tryConceive=function(mother,ctx){
  const father=mother.spouseId===null?undefined:ctx.peopleById.get(mother.spouseId);
  const a=ctx.roofTonight.get(mother.id)??null,b=father?ctx.roofTonight.get(father.id)??null:null;
  const before=conceptionCounters.map(k=>telemetry.get(k));
  const row={tick:ctx.tick,day:ctx.day,mother:mother.id,father:father?.id??null,
   shared:a!==null&&a===b,roofA:a,roofB:b,health:mother.health,hunger:mother.needs.hunger,
   action:mother.action,fatherAction:father?.action??null};
  conceive.call(this,mother,ctx);
  lifeCalls.push({...row,measured:delta(conceptionCounters,before),conceived:mother.pregnant});
 };
 ActionSystem.prototype.execute=function(p,ctx){
  const before=mealCounters.map(k=>telemetry.get(k)),prior=actor(p);
  execute.call(this,p,ctx);
  const measured=delta(mealCounters,before);
  if(Object.values(measured).some(n=>n!==0))meals.push({tick:ctx.tick,prior,after:actor(p),measured});
 };
 Simulation.prototype.step=function(){
  step.call(this);
  // Not a full checkpoint: a compact, explicitly named actor-state signature
  // allows the first observed behavioral difference to be located cheaply.
  const digest=createHash('sha256').update(stableJson(this.people.map(actor))).digest('hex');
  hashes.push({tick:this.time.tick,digest});
  if(this.time.tick%this.config.time.ticksPerDay===0){
   const living=this.people.filter(p=>p.alive);
   days.push({tick:this.time.tick,day:this.time.day,living:living.length,pregnant:living.filter(p=>p.pregnant).map(p=>p.id),
    children:living.filter(p=>p.isChild).length,adults:living.filter(p=>!p.isChild).length,
    roofs:this.buildings.filter(b=>b.complete&&!b.ruined&&b.def.shelter>0).map(b=>({id:b.id,places:b.def.places})),
    deaths:this.people.filter(p=>!p.alive).map(p=>p.id)});
  }
 };
 let observed:ReturnType<typeof canonical>;
 try{observed=canonical(runScenario(scenario));}
 finally{Brain.prototype.think=think;Brain.prototype.score=score;Simulation.prototype.step=step;ActionSystem.prototype.execute=execute;life.tryConceive=conceive;}
 assert.equal(stableJson(observed),stableJson(clean),'observation must preserve canonical report');
 return {seed:observed.seed,steps:observed.stepsSimulated,parity:true,hashes,decisions,lifeCalls,meals,days,
  checks:observed.checks,last:observed.samples.at(-1),conceptions:observed.conceptions,pregnancy:observed.pregnancy,
  telemetry:Object.fromEntries(Object.entries(observed.telemetry).filter(([k])=>/^(conception|birth|death|ate_toxic|poisoned|sleep_home|sleep_mood_samples|roof_full)/.test(k)))};
}
type Trial=ReturnType<typeof trial>;
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8')) as Trial;
const brief=(t:Trial)=>({checks:t.checks.filter(c=>ids.includes(c.id)),last:t.last,conceptions:t.conceptions,
 pregnancy:t.pregnancy,telemetry:t.telemetry,decisionCount:t.decisions.length,meals:t.meals,
 sharedLifeCalls:t.lifeCalls.filter(r=>(r as {shared:boolean}).shared).length,days:t.days.slice(-5)});
function compare(a:Trial,b:Trial,out:string){
 assert(a.parity&&b.parity);assert.equal(a.seed,b.seed);assert.equal(a.steps,b.steps);
 assert.equal(a.hashes.length,b.hashes.length);
 const first=a.hashes.findIndex((r,i)=>r.tick!==b.hashes[i]!.tick||r.digest!==b.hashes[i]!.digest);
 const tick=first<0?null:a.hashes[first]!.tick;
 const around=(t:Trial)=>tick===null?[]:t.decisions.filter(r=>Math.abs(r.tick-tick)<=2);
 const firstKnown=(t:Trial)=>t.decisions.slice(0,8);
 const changes=a.checks.flatMap(old=>{const next=b.checks.find(c=>c.id===old.id);
  return next&&(old.ok!==next.ok||!!old.skipped!==!!next.skipped)?[{old,next}]:[]});
 const result={firstActorStateDifference:tick,firstSignature:first<0?null:{control:a.hashes[first],candidate:b.hashes[first]},
  decisionsAroundFirst:{control:around(a),candidate:around(b)},firstKnownCarrierDecisions:{control:firstKnown(a),candidate:firstKnown(b)},
  changes,control:brief(a),candidate:brief(b),
  limit:'Actor-state signature is not complete checkpoint parity across builds. Same-arm canonical parity holds. A first changed decision is not causal proof of subsequent birth/death outcomes.'};
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));
}
const [mode,a,b,c]=process.argv.slice(2).filter(s=>s!=='--');
if(mode==='collect'&&a){const t=trial();writeFileSync(a,JSON.stringify(t)+'\n');console.log(JSON.stringify({parity:t.parity,...brief(t)}));}
else if(mode==='compare'&&a&&b&&c)compare(read(a),read(b),c);
else throw Error('collect output or compare control candidate output');
