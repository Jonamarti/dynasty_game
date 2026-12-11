/** #204 exact three-arm follow-up. Observes the real historical scenarios
 * without changing decisions, thresholds, RNG, inputs or their reports. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {Brain} from '../src/sim/ai/Brain.ts';
import {ActionSystem} from '../src/sim/systems/ActionSystem.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {SCENARIOS,runScenario,markMatrixRun,type Report} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const scenarios=['hunters','culture'] as const;
const checks=['kills-are-butchered-for-bone','children-are-taught','trials-accumulate','spatial-hash-spreads','animals-are-tamed','the-hurt-are-tended','needs-not-pinned'];
const relevant=/^(hunt_|harvest_(bone|sinew|meat)|abandoned_projectile_ammo_missing|crafted_(needle|bone_point|fur_coat)|child_taught|taught|proven_|prototype_trial|animal_fed|animal_tamed|hurt_person_days|tended_ticks|birth|death)/;
function canonical(report:Report){
 const {wallClockMs,stepsPerSecond,checks,...rest}=report;
 void wallClockMs;void stepsPerSecond;
 return {...rest,checks:checks.filter(c=>c.id!=='perf-budget')};
}
function personState(p:Person){
 return {id:p.id,x:p.x,y:p.y,band:p.bandId,household:p.householdId,child:p.isChild,alive:p.alive,
  action:p.action,order:p.order,needs:{...p.needs},load:p.carrying,capacity:p.carryCapacity,
  inventory:p.inventory.entries().map(([id,n])=>[id,n]),targetItem:p.targetItemId,
  targetCount:p.targetItemCount,targetPile:p.targetPileId,targetAnimal:p.targetAnimalId};
}
type Decision={tick:number;actor:number;allowed:string[]|null;before:ReturnType<typeof personState>;
 offer:{item:string|null;pile:number|null;score:number|null}|null;
 chosen:string|null;after:ReturnType<typeof personState>|null};
function spatial(sim:Simulation){
 const hash=sim.peopleHash;
 // Read actual buckets, not a reconstruction that assumes the index is correct.
 const raw=(hash as unknown as {cells:Map<number,Person[]>}).cells;
 assert(raw instanceof Map,'Expected real SpatialHash cells');
 const buckets=[...raw.entries()].map(([key,people])=>({key,ids:people.map(p=>p.id),people:people.map(p=>({
  id:p.id,x:p.x,y:p.y,alive:p.alive,band:p.bandId,household:p.householdId,action:p.action,child:p.isChild}))}))
  .sort((a,b)=>b.ids.length-a.ids.length||a.key-b.key);
 const ids=buckets.flatMap(b=>b.ids),living=sim.people.filter(p=>p.alive);
 const current=new Map<string,number[]>();
 for(const p of living){
  const key=Math.floor(p.x/hash.cellSize)+','+Math.floor(p.y/hash.cellSize);
  const a=current.get(key)??[];a.push(p.id);current.set(key,a);
 }
 const fresh=[...current].map(([key,ids])=>({key,ids})).sort((a,b)=>b.ids.length-a.ids.length||a.key.localeCompare(b.key));
 assert.deepEqual(hash.stats(),{cells:buckets.length,items:ids.length,maxBucket:buckets[0]?.ids.length??0});
 return {cellSize:hash.cellSize,stats:hash.stats(),living:living.length,
  duplicateIds:ids.filter((id,i)=>ids.indexOf(id)!==i),
  missingLiving:living.filter(p=>!ids.includes(p.id)).map(p=>p.id),
  indexedDead:buckets.flatMap(b=>b.people.filter(p=>!p.alive).map(p=>p.id)),
  biggestBucket:buckets[0]??null,freshLargest:fresh[0]??null,
  note:'Actual buckets versus fresh end-of-step positions; rebuild cadence can legitimately differ.'};
}
function collect(name:typeof scenarios[number]){
 markMatrixRun();
 const scenario=SCENARIOS[name]!;
 assert.equal(scenario.steps,9000);assert.equal(scenario.config.seed,name==='hunters'?'bone':'ochre');
 assert(!scenario.world);
 const clean=canonical(runScenario(scenario));
 const think=Brain.prototype.think,score=Brain.prototype.score,execute=ActionSystem.prototype.execute,step=Simulation.prototype.step;
 const decisions:Decision[]=[];
 const transfers:{tick:number;actor:number;pile:number|null;before:number;after:number;stockBefore:number;stockAfter:number}[]=[];
 const samples:{tick:number;spatial:ReturnType<Simulation['peopleHash']['stats']>;living:number;telemetry:Record<string,number>}[]=[];
 let frame:Decision|null=null;
 let last:Simulation|undefined;
 Brain.prototype.think=function(p,ctx,allowed){
  const row:Decision={tick:ctx.time.tick,actor:p.id,allowed:allowed?[...allowed]:null,
   before:personState(p),offer:null,chosen:null,after:null};
  const previous=frame;frame=row;
  try{const result=think.call(this,p,ctx,allowed);row.chosen=result;row.after=personState(p);decisions.push(row);return result;}
  finally{frame=previous;}
 };
 Brain.prototype.score=function(p,ctx,onResearch){
  const result=score.call(this,p,ctx,onResearch);
  if(frame?.actor===p.id&&frame.tick===ctx.time.tick)frame.offer={
   item:result.found.pickupItem??null,pile:result.found.pickupPile?.id??null,
   score:result.scores.find(s=>s.id==='pickup')?.score??null};
  return result;
 };
 ActionSystem.prototype.execute=function(p,ctx){
  if(p.action!=='pickup'||p.targetItemId!=='bone')return execute.call(this,p,ctx);
  const pile=p.targetPileId,before=p.inventory.count('bone'),stockBefore=pile===null?0:ctx.pilesById.get(pile)?.contents.count('bone')??0;
  execute.call(this,p,ctx);
  const after=p.inventory.count('bone'),stockAfter=pile===null?0:ctx.pilesById.get(pile)?.contents.count('bone')??0;
  if(after!==before||stockAfter!==stockBefore)transfers.push({tick:ctx.tick,actor:p.id,pile,before,after,stockBefore,stockAfter});
 };
 Simulation.prototype.step=function(){
  step.call(this);last=this;
  if(this.time.tick%300===0)samples.push({tick:this.time.tick,spatial:this.peopleHash.stats(),living:this.livingPeople().length,
   telemetry:Object.fromEntries(Object.entries(telemetry.snapshot()).filter(([k])=>relevant.test(k)))});
 };
 let observed:ReturnType<typeof canonical>;
 try{observed=canonical(runScenario(scenario));}
 finally{Brain.prototype.think=think;Brain.prototype.score=score;ActionSystem.prototype.execute=execute;Simulation.prototype.step=step;}
 assert.equal(stableJson(observed),stableJson(clean),'Observer must not change canonical report');
 assert(last);const finalSpatial=spatial(last);
 assert.deepEqual(finalSpatial.stats,observed.spatial);
 assert(decisions.length>0);
 return {report:observed,decisions,transfers,samples,finalSpatial,parity:true};
}
type Trial=ReturnType<typeof collect>;
function compact(d:Decision|undefined){if(!d)return null;return {tick:d.tick,actor:d.actor,allowed:d.allowed,before:d.before,offer:d.offer,chosen:d.chosen,after:d.after};}
function compare(a:Trial,b:Trial){
 assert(a.parity&&b.parity);assert.equal(a.report.scenario,b.report.scenario);assert.equal(a.report.seed,b.report.seed);
 const status=(c:Report['checks'][number]|undefined)=>!c?'missing':c.skipped?'na':c.ok?'passed':'failed';
 const changed=a.report.checks.flatMap(old=>{const next=b.report.checks.find(c=>c.id===old.id);
  return status(old)!==status(next)?[{id:old.id,old,next}]:[];});
 const n=Math.max(a.decisions.length,b.decisions.length);
 let firstChoice=-1,firstOffer=-1;
 for(let i=0;i<n;i++){
  const x=a.decisions[i],y=b.decisions[i];
  if(firstOffer<0&&stableJson(x?.offer??null)!==stableJson(y?.offer??null))firstOffer=i;
  if(firstChoice<0&&(!x||!y||x.tick!==y.tick||x.actor!==y.actor||x.chosen!==y.chosen||
    x.after?.targetItem!==y.after?.targetItem||x.after?.targetPile!==y.after?.targetPile||x.after?.targetCount!==y.after?.targetCount))firstChoice=i;
  if(firstChoice>=0&&firstOffer>=0)break;
 }
 const witness=(i:number)=>i<0?null:{index:i,matchedBefore:stableJson(a.decisions[i]?.before??null)===stableJson(b.decisions[i]?.before??null),
  control:compact(a.decisions[i]),candidate:compact(b.decisions[i])};
 const summarize=(t:Trial)=>({scenario:t.report.scenario,checks:t.report.checks.filter(c=>checks.includes(c.id)),
  telemetry:Object.fromEntries(Object.entries(t.report.telemetry).filter(([k])=>relevant.test(k))),
  finalSpatial:t.finalSpatial,transfers:t.transfers,firstBoneChoice:compact(t.decisions.find(d=>d.chosen==='pickup'&&d.after?.targetItem==='bone')),
  population:t.report.samples.map(s=>s.population)});
 return {changed,firstOffer:witness(firstOffer),firstChoice:witness(firstChoice),control:summarize(a),candidate:summarize(b),
  limit:'An aligned first decision is an observation, not proof of causal attribution for downstream deaths, lessons, taming, healing or clustering. No thresholds changed.'};
}
const [mode,...args]=process.argv.slice(2).filter(x=>x!=='--');
if(mode==='collect'&&args.length===1){
 const trials=Object.fromEntries(scenarios.map(name=>[name,collect(name)]));
 writeFileSync(args[0]!,JSON.stringify(trials)+'\n');
 console.log(JSON.stringify(Object.fromEntries(scenarios.map(name=>[name,{parity:trials[name]!.parity,decisions:trials[name]!.decisions.length,spatial:trials[name]!.report.spatial,transfers:trials[name]!.transfers.length}]))));
}else if(mode==='compare'&&args.length===4){
 const [base,ammo,bone]=args.slice(0,3).map(path=>JSON.parse(readFileSync(path,'utf8')) as Record<typeof scenarios[number],Trial>);
 const results=Object.fromEntries(scenarios.map(name=>[name,{ammoOnly:compare(base![name],ammo![name]),boneAddition:compare(ammo![name],bone![name]),combined:compare(base![name],bone![name])}]));
 writeFileSync(args[3]!,JSON.stringify(results,null,2)+'\n');
 for(const name of scenarios)console.log(JSON.stringify({scenario:name,boneAddition:results[name]!.boneAddition},null,2));
}else throw Error('collect output or compare base ammo bone output');
