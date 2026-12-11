/** #204 follow-up: real autonomous collection of the exact missing needle load.
 * Prepared ground opportunity, no forced choice, action, roll or outcome. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {DEFAULT_CONFIG} from '../core/Config.ts';
import {MODULE_IDS} from '../core/SimulationModules.ts';
import type {Building} from '../entities/Building.ts';
import type {Person} from '../entities/Person.ts';
import {Brain,type BrainContext,lastScores,lastDrives} from '../ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../systems/ActionSystem.ts';
import {PlaceMemory} from '../social/PlaceMemory.ts';
import {canTake} from '../core/Carry.ts';
import {techPower} from '../knowledge/Tech.ts';
import {RECIPES} from '../entities/Recipe.ts';
import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts';
import {stableJson} from '../../../tools/checkpoint-fingerprint.ts';
import {telemetry} from '../core/Telemetry.ts';

const SEEDS=['bone','m16-bone-1','m16-bone-2'] as const;
const VARIANTS=['missing-two','missing-one','unknown','already-equipped','insufficient-source','insufficient-room','urgent-thirst'] as const;
type Variant=typeof VARIANTS[number];
function trial(seed:string,variant:Variant,observed:boolean){
 assert(!telemetry.isEnabled());
 const sim=new Simulation({seed,sightRadius:6,light:{...DEFAULT_CONFIG.light,enabled:false},
  world:{width:64,height:64,heightSight:0,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0,regrowthRate:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:['bone_working']},
  needs:{hungerRate:0,thirstRate:0,fatigueRate:0,circadianAmplitude:0,coldRate:0,companyRate:0,spoilRate:0},
  motivation:{nightSleep:false},disabledModules:[...MODULE_IDS]});
 const internal=sim as unknown as {
  brain:Brain;actionSystem:ActionSystem;refreshEra():void;rebuildHashes():void;
  removeAnimal(a:Simulation['animals'][number],counter:string):void;
  removeBuilding(b:Building):void;
  removeTree(t:Simulation['trees'][number]):void;
  removePile(p:Simulation['piles'][number]):void;
 };
 const members=sim.livingPeople(),actor=members[0]!,peer=members[1]!;
 assert.equal(members.length,2);
 for(const a of [...sim.animals])internal.removeAnimal(a,'lab_fixture_removed_transport_animal');
 for(const b of [...sim.buildings])internal.removeBuilding(b);
 for(const t of [...sim.trees])internal.removeTree(t);
 for(const p of [...sim.piles])internal.removePile(p);
 sim.nodes=[];sim.nodesById.clear();
 const start={x:Math.floor(actor.x),y:Math.floor(actor.y)};
 assert(sim.world.isWalkable(start.x,start.y)&&!sim.world.isWater(start.x,start.y));
 const tiles:{x:number;y:number;distance:number}[]=[];
 for(let y=1;y<sim.world.height-1;y++)for(let x=1;x<sim.world.width-1;x++){
  if(!sim.world.isWalkable(x,y)||sim.world.isWater(x,y)||!sim.world.sameRegion(start.x,start.y,x,y))continue;
  tiles.push({x,y,distance:Math.hypot(x-start.x,y-start.y)});
 }
 tiles.sort((a,b)=>a.distance-b.distance||a.y-b.y||a.x-b.x);
 const source=tiles.find(t=>t.distance>=2&&t.distance<=3);
 assert(source,'Real dry source within actual sight');
 const distant=tiles.find(t=>t.distance>12)??tiles.at(-1)!;
 for(const p of members){
  p.age=25*p.daysPerYear;p.pregnant=false;p.forgetPlans();p.clearTarget();
  p.action='idle';p.actionTimer=0;p.workedTicks=0;p.job=null;
  p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
  p.placeMemoryStaticCell=-1;p.placeMemoryStaticDay=-1;p.waterQuestionAttempts.clear();
  for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
  p.equipment={};p.carryContainerCapacity=0;p.armsTaken=0;
  p.x=p===actor?start.x:distant.x;p.y=p===actor?start.y:distant.y;
  p.health=100;p.skills.knap=90;
  p.needs.hunger=p.needs.thirst=p.needs.fatigue=p.needs.cold=p.needs.company=0;
  p.knownTech.delete('bone_working');
  if(p===actor&&variant!=='unknown')p.knownTech.add('bone_working');
  assert(p.alive&&!p.isChild&&!p.isPlayer&&p.order===null);
 }
 assert.equal(techPower(actor,'bone_working')>0,variant!=='unknown');
 if(variant==='missing-one')actor.inventory.add('bone',1);
 if(variant==='already-equipped')actor.inventory.add('needle',1);
 if(variant==='urgent-thirst')actor.needs.thirst=90;
 if(variant==='insufficient-room'){
  for(const item of ['sticks','earth','thatch','flint','wood']){
   while(canTake(actor,sim.config.carry,'bone',2)&&canTake(actor,sim.config.carry,item,1))actor.inventory.add(item,1);
  }
  assert(!canTake(actor,sim.config.carry,'bone',2),'Genuine capacity constraint');
 }
 const stock=variant==='insufficient-source'?1:3;
 sim.dropAt(source.x,source.y,'bone',stock);
 internal.refreshEra();internal.rebuildHashes();
 const pile=sim.piles.find(p=>p.contents.count('bone')>0);
 assert(pile&&pile.ownerId===null&&sim.pilesById.get(pile.id)===pile);
 assert(sim.sightOf(actor)>=source.distance);
 const wanted=(RECIPES.needle!.ingredients.bone??0)-actor.inventory.count('bone');
 assert(wanted===1||wanted===2);
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const snapshot=()=>({tick:sim.time.tick,stock:pile.contents.count('bone'),actor:{x:actor.x,y:actor.y,
  bone:actor.inventory.count('bone'),needle:actor.inventory.count('needle'),load:actor.carrying,
  health:actor.health,action:actor.action},peer:{bone:peer.inventory.count('bone'),needle:peer.inventory.count('needle')}});
 const initial=digest(),before=snapshot();
 const decisions:{tick:number;chosen:string|null;order:Person['order'];allowed:string[]|null;
  offered:boolean;target:number|null;quantity:number|null;indexed:boolean}[]=[];
 const effects:{tick:number;action:Person['action'];order:Person['order'];target:number|null;
  debit:number;boneDelta:number;needleDelta:number;requested:number|null}[]=[];
 const {brain,actionSystem}=internal;
 const think=brain.think.bind(brain),score=brain.score.bind(brain),execute=actionSystem.execute.bind(actionSystem);
 const previousScores=new Map(lastScores),previousDrives=new Map(lastDrives);
 let frame:{offered:boolean;indexed:boolean}|null=null;
 if(observed){
  brain.score=function(p,ctx,onResearch){
   const result=score(p,ctx,onResearch);
   if(p===actor&&frame){
    frame.offered=result.found.pickupPile?.id===pile.id&&result.found.pickupItem==='bone'&&result.scores.some(r=>r.id==='pickup'&&r.score>0);
    frame.indexed=ctx.pileHash?.queryRadius(p.x,p.y,ctx.sightRadius).some(q=>q.id===pile.id)??false;
   }
   return result;
  };
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   if(p!==actor)return think(p,ctx,allowed);
   const order=p.order,local={offered:false,indexed:false};frame=local;
   let chosen:string|null;
   try{chosen=think(p,ctx,allowed);}finally{frame=null;}
   decisions.push({tick:ctx.time.tick,chosen,order,allowed:allowed?[...allowed]:null,
    offered:local.offered,indexed:local.indexed,target:p.targetPileId,quantity:p.targetItemCount});
   return chosen;
  };
  actionSystem.execute=function(p:Person,ctx:ActionContext){
   if(p!==actor){execute(p,ctx);return;}
   const prior=pile.contents.count('bone'),bone=p.inventory.count('bone'),needle=p.inventory.count('needle');
   const action=p.action,order=p.order,target=p.targetPileId,requested=p.targetItemCount;
   execute(p,ctx);
   const debit=prior-pile.contents.count('bone'),boneDelta=p.inventory.count('bone')-bone,needleDelta=p.inventory.count('needle')-needle;
   if(debit||boneDelta||needleDelta)effects.push({tick:ctx.tick,action,order,target,debit,boneDelta,needleDelta,requested});
  };
 }
 telemetry.reset();telemetry.enable();
 const positive=variant==='missing-two'||variant==='missing-one';
 const limit=positive?600:45;
 try{
  for(let n=0;n<limit;n++){
   sim.step();
   if(positive&&actor.inventory.count('needle')>before.actor.needle)break;
  }
  return {initial,final:digest(),before,after:snapshot(),decisions,effects,telemetry:telemetry.snapshot(),wanted,pile:pile.id};
 }finally{
  brain.think=think;brain.score=score;actionSystem.execute=execute;
  telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
  lastDrives.clear();for(const [id,row] of previousDrives)lastDrives.set(id,row);
 }
}

describe('#204 exact missing needle ingredients',()=>{
 for(const seed of SEEDS)for(const variant of VARIANTS)it(seed+' / '+variant,()=>{
  const a=trial(seed,variant,false),b=trial(seed,variant,true);
  expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);
  expect(b.after).toEqual(a.after);expect(b.telemetry).toEqual(a.telemetry);
  expect(b.decisions.length).toBeGreaterThan(0);
  const first=b.decisions[0]!;
  expect(first.indexed,'Actual source visible and indexed on first decision').toBe(true);
  expect(first.order).toBeNull();
  if(variant!=='urgent-thirst')expect(first.allowed).toBeNull();
  const positive=variant==='missing-two'||variant==='missing-one';
  if(!positive){
   expect(first.offered).toBe(false);
   if(variant!=='urgent-thirst')expect(b.effects.filter(e=>e.action==='pickup'&&e.debit>0)).toHaveLength(0);
   return;
  }
  expect(first.offered,'expected actionable exact bone pickup').toBe(true);
  const pickups=b.effects.filter(e=>e.action==='pickup'&&e.debit>0);
  expect(pickups.length).toBeGreaterThan(0);
  expect(pickups.reduce((n,e)=>n+e.debit,0)).toBe(b.wanted);
  for(const e of pickups){
   expect(e.order).toBeNull();expect(e.target).toBe(b.pile);
   expect(e.boneDelta).toBe(e.debit);expect(e.requested).toBe(b.wanted);
   expect(b.decisions.some(d=>d.chosen==='pickup'&&d.target===b.pile&&d.quantity===b.wanted&&d.tick<=e.tick)).toBe(true);
  }
  const made=b.effects.filter(e=>e.action==='craft'&&e.needleDelta>0);
  expect(made.length).toBe(1);expect(made[0]!.order).toBeNull();
  expect(b.after.actor.needle-b.before.actor.needle).toBe(1);
  expect(b.before.stock-b.after.stock).toBe(b.wanted);
  expect(b.before.actor.bone+b.wanted-b.after.actor.bone).toBe(RECIPES.needle!.ingredients.bone);
  expect(b.telemetry.crafted_needle).toBeGreaterThan(0);
 },30000);
});
