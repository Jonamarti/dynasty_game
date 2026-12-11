/** #204: diagnose actual global hunters changes, not tune the historical seed.
 * Read-only real action observation and full same-arm report parity. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {ActionSystem,pressedByNeed,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import {Brain,type BrainContext} from '../src/sim/ai/Brain.ts';
import {canTake} from '../src/sim/core/Carry.ts';
import {mayTakeFromPile} from '../src/sim/social/Property.ts';
import {RECIPES,recipeTechPower,hasIngredients} from '../src/sim/entities/Recipe.ts';
import type {ItemPile} from '../src/sim/entities/ItemPile.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {weaponAmmoItem,weaponItemOf,techPower} from '../src/sim/knowledge/Tech.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';
import {SCENARIOS,runScenario,markMatrixRun,type Report} from './simcheck.ts';
import {stableJson} from './checkpoint-fingerprint.ts';

const goods=['meat','hide','fat','bone','sinew'] as const;
const counters=['abandoned_projectile_ammo_missing','armed_hunt','hunt_missed','hunt_wounded','hunt_killed',
 'harvest_meat','harvest_hide','harvest_fat','harvest_bone','harvest_sinew'] as const;
function canonicalReport(report:Report){
 const {wallClockMs,stepsPerSecond,checks,...rest}=report;
 // Time-based runner speed is the sole nondeterministic measurement.
 void wallClockMs;void stepsPerSecond;
 return {...rest,checks:checks.filter(c=>c.id!=='perf-budget')};
}
function observe(p:Person,ctx:ActionContext,execute:()=>void){
 const quarry=p.targetAnimalId===null?undefined:ctx.animalsById.get(p.targetAnimalId);
 const preferred=weaponItemOf(p,true,false,2,quarry?.species??null),ammo=weaponAmmoItem(preferred);
 const ground=()=>Object.fromEntries(goods.map(id=>[id,
  [...ctx.pilesById.values()].reduce((n,pile)=>n+pile.contents.count(id),0)])) as Record<typeof goods[number],number>;
 const held=()=>Object.fromEntries(goods.map(id=>[id,p.inventory.count(id)])) as Record<typeof goods[number],number>;
 const before={tick:ctx.tick,actor:p.id,band:p.bandId,order:p.order,player:p.isPlayer,
  target:p.targetAnimalId,quarry:quarry?{id:quarry.id,species:quarry.species,x:quarry.x,y:quarry.y,health:quarry.health,alive:quarry.alive}:null,
  preferred,ammo,ammoHeld:ammo?p.inventory.count(ammo):null,boneKnowledge:techPower(p,'bone_working'),
  pack:p.inventory.entries(),equipment:structuredClone(p.equipment),load:p.carrying,capacity:p.carryCapacity,
  x:p.x,y:p.y,needs:{...p.needs},huntSkill:p.skills.hunt,ground:ground(),held:held()};
 const old=Object.fromEntries(counters.map(id=>[id,telemetry.get(id)])) as Record<typeof counters[number],number>;
 execute();
 const afterGround=ground(),afterHeld=held();
 const after={action:p.action,order:p.order,x:p.x,y:p.y,load:p.carrying,capacity:p.carryCapacity,
  equipment:structuredClone(p.equipment),pack:p.inventory.entries(),
  quarryHealth:quarry?.health??null,quarryAlive:quarry?.alive??null,
  indexed:quarry?ctx.animalsById.has(quarry.id):null,
  counts:Object.fromEntries(counters.map(id=>[id,telemetry.get(id)-old[id]])) as Record<typeof counters[number],number>,
  carried:Object.fromEntries(goods.map(id=>[id,afterHeld[id]-before.held[id]])) as Record<typeof goods[number],number>,
  ground:Object.fromEntries(goods.map(id=>[id,afterGround[id]-before.ground[id]])) as Record<typeof goods[number],number>};
 return {before,after};
}
type Event=ReturnType<typeof observe>;
// Track the identity of actual ground deposits, not just global yield counters.
const boneItems=['bone','sinew'] as const;
const boneRecipes=['needle','bone_point'] as const;
function pileSnapshot(p:ItemPile){
 return {id:p.id,x:p.x,y:p.y,owner:p.ownerId,bone:p.contents.count('bone'),sinew:p.contents.count('sinew')};
}
function bonePiles(piles:ReadonlyMap<number,ItemPile>){
 return [...piles.values()].filter(p=>boneItems.some(id=>p.contents.count(id)>0)).map(pileSnapshot);
}
type BonePile=ReturnType<typeof pileSnapshot>;
function decisionWitness(p:Person,ctx:BrainContext,r:ReturnType<Brain['score']>,tracked:ReadonlySet<number>,allowed:ReadonlySet<string>|undefined){
 const visible=ctx.pileHash?.queryRadius(p.x,p.y,ctx.sightRadius)??[];
 const sources=visible.filter(q=>tracked.has(q.id)&&boneItems.some(id=>q.contents.count(id)>0)).map(q=>({
  ...pileSnapshot(q),indexed:ctx.pilesById?.get(q.id)===q,
  sameRegion:ctx.world.sameRegion(p.x,p.y,q.x,q.y),
  permitted:mayTakeFromPile(p,q,ctx.peopleById,ctx),
  room:ctx.carry?Object.fromEntries(boneItems.map(id=>[id,canTake(p,ctx.carry!,id,1)])):null
 }));
 const recipes=boneRecipes.map(id=>{
  const recipe=RECIPES[id]!;
  return {id,known:recipeTechPower(p,recipe)>0,output:p.inventory.count(id),keep:recipe.keep,
   missing:Object.fromEntries(Object.entries(recipe.ingredients).map(([item,n])=>[item,Math.max(0,n-p.inventory.count(item))])),
   ready:hasIngredients(p.inventory,recipe)};
 });
 const holds=boneItems.some(id=>p.inventory.count(id)>0);
 // Include all actual thinks with the tracked material in sight, plus anyone
 // holding bone/sinew. No extra invocation of score or think is allowed.
 if(!sources.length&&!holds)return null;
 return {tick:ctx.time.tick,actor:p.id,child:p.isChild,player:p.isPlayer,order:p.order,
  x:p.x,y:p.y,load:p.carrying,capacity:p.carryCapacity,needs:{...p.needs},
  workAllowed:!pressedByNeed(p,ctx.needs.workLimits),allowed:allowed?[...allowed]:null,
  inventory:p.inventory.entries().map(([id,n])=>[id,n]),sources,recipes,
  pickup:r.found.pickupPile?{pile:r.found.pickupPile.id,item:r.found.pickupItem}:null,
  recipe:r.found.recipe,rows:r.scores.map(row=>({...row})),chosen:null as string|null};
}
type Witness=NonNullable<ReturnType<typeof decisionWitness>>;
function summarizeBoneChain(chain:BoneChain){
 const free=chain.decisions.filter(d=>!d.child&&!d.player&&d.order===null&&d.allowed===null);
 const opportunities=free.filter(d=>d.workAllowed&&d.recipes.some(r=>r.id==='needle'&&r.known&&r.output<r.keep&&r.missing.bone!>0&&
  d.sources.some(p=>p.indexed&&p.sameRegion&&p.permitted&&p.room?.bone&&p.bone>=r.missing.bone!)));
 const pickupOffered=opportunities.filter(d=>d.pickup?.item==='bone'&&d.sources.some(p=>p.id===d.pickup!.pile)&&d.rows.some(row=>row.id==='pickup'));
 const ready=free.filter(d=>d.workAllowed&&d.recipes.some(r=>r.known&&r.ready&&r.output<r.keep));
 const countChoices=(rows:Witness[])=>Object.fromEntries([...new Set(rows.map(d=>d.chosen??'null'))].sort().map(key=>[key,rows.filter(d=>(d.chosen??'null')===key).length]));
 return {deposits:chain.deposits,finalPiles:chain.finalPiles,observedDecisions:chain.decisions.length,
  unrestrictedAdultDecisions:free.length,needleOpportunityDecisions:opportunities.length,
  needleOpportunityActors:[...new Set(opportunities.map(d=>d.actor))],
  needleOpportunityChoices:countChoices(opportunities),bonePickupOffered:pickupOffered.length,
  bonePickupChosen:pickupOffered.filter(d=>d.chosen==='pickup').length,
  firstOpportunity:opportunities[0]??null,readyBoneRecipeDecisions:ready.length,
  readyChoices:countChoices(ready),pickupExecutions:chain.pickups.length,
  actualPickupTransfers:chain.pickups.filter(p=>p.taken.bone>0||p.taken.sinew>0)};
}
type BoneChain={
 deposits:{tick:number;actor:number;pile:BonePile;delta:{bone:number;sinew:number}}[];
 decisions:Witness[];
 pickups:{tick:number;actor:number;pile:number;item:string|null;before:BonePile|null;after:BonePile|null;taken:{bone:number;sinew:number}}[];
 finalPiles:BonePile[];
};
function collect(out:string){
 markMatrixRun();
 const scenario=SCENARIOS.hunters!;assert.equal(scenario.steps,9000);assert.equal(scenario.config.seed,'bone');
 assert(!scenario.world);
 const clean=canonicalReport(runScenario(scenario));
 const original=ActionSystem.prototype.execute,events:Event[]=[];
 const originalThink=Brain.prototype.think,originalScore=Brain.prototype.score;
 const tracked=new Set<number>();
 const boneChain:BoneChain={deposits:[],decisions:[],pickups:[],finalPiles:[]};
 let lastPiles:ReadonlyMap<number,ItemPile>|undefined;
 let frame:{person:Person;tick:number;allowed:ReadonlySet<string>|undefined;row:Witness|null}|null=null;
 Brain.prototype.think=function(p,ctx,allowed){
  if(tracked.size===0)return originalThink.call(this,p,ctx,allowed);
  const local={person:p,tick:ctx.time.tick,allowed,row:null as Witness|null};
  const previous=frame;frame=local;
  try{
   const chosen=originalThink.call(this,p,ctx,allowed);
   if(local.row){local.row.chosen=chosen;boneChain.decisions.push(local.row);}
   return chosen;
  }finally{frame=previous;}
 };
 Brain.prototype.score=function(p,ctx,onResearch){
  const result=originalScore.call(this,p,ctx,onResearch);
  if(frame?.person===p&&frame.tick===ctx.time.tick)frame.row=decisionWitness(p,ctx,result,tracked,frame.allowed);
  return result;
 };
 ActionSystem.prototype.execute=function(p,ctx){
  lastPiles=ctx.pilesById;
  if(p.action==='hunt'){
   const before=bonePiles(ctx.pilesById);
   const event=observe(p,ctx,()=>original.call(this,p,ctx));events.push(event);
   if(event.after.counts.hunt_killed>0){
    for(const pile of bonePiles(ctx.pilesById)){
     const prior=before.find(q=>q.id===pile.id);
     const delta={bone:pile.bone-(prior?.bone??0),sinew:pile.sinew-(prior?.sinew??0)};
     if(delta.bone>0||delta.sinew>0){tracked.add(pile.id);boneChain.deposits.push({tick:ctx.tick,actor:p.id,pile,delta});}
    }
   }
  }else if(p.action==='pickup'&&p.targetPileId!==null&&tracked.has(p.targetPileId)){
   const pile=p.targetPileId,item=p.targetItemId,source=ctx.pilesById.get(pile);
   const before=source?pileSnapshot(source):null;
   const bone=p.inventory.count('bone'),sinew=p.inventory.count('sinew');
   original.call(this,p,ctx);
   const remaining=ctx.pilesById.get(pile);
   boneChain.pickups.push({tick:ctx.tick,actor:p.id,pile,item,before,after:remaining?pileSnapshot(remaining):null,
    taken:{bone:p.inventory.count('bone')-bone,sinew:p.inventory.count('sinew')-sinew}});
  }else original.call(this,p,ctx);
 };
 let observed:ReturnType<typeof canonicalReport>;
 try{observed=canonicalReport(runScenario(scenario));}
 finally{ActionSystem.prototype.execute=original;Brain.prototype.think=originalThink;Brain.prototype.score=originalScore;}
 boneChain.finalPiles=lastPiles?[...lastPiles.values()].filter(p=>tracked.has(p.id)).map(pileSnapshot):[];
 const differences=Object.keys(clean).filter(key=>stableJson(clean[key as keyof typeof clean])!==stableJson(observed[key as keyof typeof observed]));
 assert.deepEqual(differences,[],'Instrumented deterministic report changed');
 assert(events.length>0);
 const total=(key:typeof counters[number])=>events.reduce((sum,e)=>sum+e.after.counts[key],0);
 for(const key of ['hunt_killed','hunt_wounded','hunt_missed'] as const)
  assert.equal(total(key),observed.telemetry[key]??0,'Observed actual hunting counters must reconcile '+key);
 const result={report:observed,events,boneChain,parity:true};
 writeFileSync(out,JSON.stringify(result)+'\n');
 console.log(JSON.stringify({scenario:observed.scenario,steps:observed.stepsSimulated,
  events:events.length,kills:total('hunt_killed'),missingAmmo:total('abandoned_projectile_ammo_missing'),parity:true}));
}
type Trial={report:ReturnType<typeof canonicalReport>;events:Event[];boneChain:BoneChain;parity:true};
function compare(aPath:string,bPath:string,out:string){
 const a=JSON.parse(readFileSync(aPath,'utf8')) as Trial,b=JSON.parse(readFileSync(bPath,'utf8')) as Trial;
 assert(a.parity&&b.parity);assert.equal(a.report.scenario,'hunters');assert.equal(b.report.scenario,a.report.scenario);
 assert.equal(a.report.seed,b.report.seed);
 const status=(check:Report['checks'][number]|undefined)=>!check?'missing':check.skipped?'na':check.ok?'passed':'failed';
 const changed=a.report.checks.flatMap(old=>{
  const next=b.report.checks.find(c=>c.id===old.id);
  return next&&status(old)!==status(next)?[{id:old.id,old,next}]:[];
 });
 for(const [id,old,next] of [['children-are-taught','passed','na'],['trials-accumulate','passed','na'],['kills-are-butchered-for-bone','na','failed']]){
  assert.equal(status(a.report.checks.find(c=>c.id===id)),old,'Exact original '+id);
  assert.equal(status(b.report.checks.find(c=>c.id===id)),next,'Exact candidate '+id);
 }
 const index=a.events.findIndex((e,i)=>stableJson(e)!==stableJson(b.events[i]));
 assert(index>=0&&b.events[index],'Expected a first matched actual hunt difference');
 const old=a.events[index]!,next=b.events[index]!;
 assert.deepEqual(old.before,next.before,'First changed observed hunt inputs must match');
 assert.equal(old.after.counts.abandoned_projectile_ammo_missing,1);
 assert.equal(next.after.counts.abandoned_projectile_ammo_missing,0);
 assert(old.before.preferred&&old.before.ammo&&old.before.ammoHeld===0);
 assert(!old.before.player&&old.before.order===null);
 const physicalKills=(r:Trial)=>r.events.filter(e=>e.after.counts.hunt_killed>0).map(e=>({
  tick:e.before.tick,actor:e.before.actor,quarry:e.before.quarry,boneKnowledge:e.before.boneKnowledge,
  capacity:e.after.capacity,load:e.after.load,carried:e.after.carried,ground:e.after.ground,
  harvestBone:e.after.counts.harvest_bone,harvestSinew:e.after.counts.harvest_sinew,
  indexed:e.after.indexed}));
 const select=(r:Trial)=>Object.fromEntries(Object.entries(r.report.telemetry).filter(([id])=>
  /^(hunt_|armed_hunt|harvest_(bone|sinew|meat)|crafted_(needle|bone_point|fur_coat)|child_taught|taught|proven_|prototype_trial|birth|death|corpse_left|abandoned_projectile_ammo_missing)/.test(id)));
 const boneChain={control:summarizeBoneChain(a.boneChain),candidate:summarizeBoneChain(b.boneChain)};
 assert.equal(b.boneChain.deposits.reduce((n,d)=>n+d.delta.bone,0),physicalKills(b).reduce((n,k)=>n+k.ground.bone,0));
 assert.equal(b.boneChain.deposits.reduce((n,d)=>n+d.delta.sinew,0),physicalKills(b).reduce((n,k)=>n+k.ground.sinew,0));
 const result={firstDifferentHunt:{index,control:old,candidate:next},changed,boneChain,
  physicalKills:{control:physicalKills(a),candidate:physicalKills(b)},
  telemetry:{control:select(a),candidate:select(b)},
  populationSamples:{control:a.report.samples,candidate:b.report.samples},
  limitation:'Matched first observed hunt transaction and exact global check reproduction; not proof of causal attribution for later lessons, trials, deaths or crafting. Ground yields and carried-yield telemetry are separate evidence.'};
 writeFileSync(out,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({firstDifferentHunt:result.firstDifferentHunt,changed,physicalKills:result.physicalKills,boneChain:result.boneChain,
  telemetry:result.telemetry,limitation:result.limitation},null,2));
}
const [mode,a,b,c]=process.argv.slice(2).filter(x=>x!=='--');
if(mode==='collect'&&a)collect(a);
else if(mode==='compare'&&a&&b&&c)compare(a,b,c);
else throw Error('Expected collect output or compare original candidate output');
