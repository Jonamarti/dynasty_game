/** #182: autonomous hydration from a real visible or remembered shore.
 * The unknown-water control may explore or ask and subsequently find water;
 * it must not start with omniscient targeting. No mocked movement or action. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {beforeAll,describe,expect,it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {DEFAULT_CONFIG} from '../core/Config.ts';
import {MODULE_IDS} from '../core/SimulationModules.ts';
import type {Building} from '../entities/Building.ts';
import type {Person} from '../entities/Person.ts';
import {Brain,type BrainContext,lastScores} from '../ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../systems/ActionSystem.ts';
import {PlaceMemory} from '../social/PlaceMemory.ts';
import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts';
import {stableJson} from '../../../tools/checkpoint-fingerprint.ts';
import {telemetry} from '../core/Telemetry.ts';

const SEEDS=['water','m16-water-1','m16-water-2'] as const;
const VARIANTS=['visible','remembered','unknown','sated'] as const;
type Seed=typeof SEEDS[number];
type Variant=typeof VARIANTS[number];
type Point={x:number;y:number};
function trial(seed:Seed,variant:Variant,observed:boolean){
 assert(!telemetry.isEnabled());
 // Isolate source knowledge from the independent light/elevation sight modifiers.
 // The first pilot ran at night with only nominal sight, not actual visibility.
 // makeConfig currently replaces the light object wholesale; retain all checkpoint fields.
 const sim=new Simulation({seed,sightRadius:6,light:{...DEFAULT_CONFIG.light,enabled:false},
  world:{width:64,height:64,heightSight:0,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0,regrowthRate:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0},
  needs:{hungerRate:0,thirstRate:0,fatigueRate:0,circadianAmplitude:0,coldRate:0,companyRate:0,spoilRate:0},
  motivation:{nightSleep:false},disabledModules:[...MODULE_IDS]});
 const internal=sim as unknown as {
  brain:Brain;actionSystem:ActionSystem;refreshEra():void;rebuildHashes():void;
  removeAnimal(a:Simulation['animals'][number],counter:string):void;
  removeBuilding(b:Building):void;
  removeTree(t:Simulation['trees'][number]):void;
  removePile(p:Simulation['piles'][number]):void;
 };
 const members=sim.livingPeople(),origin=members[0]!;
 assert.equal(members.length,2);
 for(const a of [...sim.animals])internal.removeAnimal(a,'lab_fixture_removed_transport_animal');
 for(const b of [...sim.buildings])internal.removeBuilding(b);
 for(const t of [...sim.trees])internal.removeTree(t);
 for(const p of [...sim.piles])internal.removePile(p);
 sim.nodes=[];sim.nodesById.clear();
 const inland=variant==='remembered'||variant==='unknown';
 const positions:{start:Point;shore:Point;distance:number}[]=[];
 // Pick from actual generated dry terrain, using the same real shore index.
 // Fixed geometric opportunity criteria, not successful-trajectory selection.
 for(let y=2;y<sim.world.height-2;y++)for(let x=2;x<sim.world.width-2;x++){
  if(!sim.world.isWalkable(x,y)||sim.world.isWater(x,y)||!sim.world.sameRegion(origin.x,origin.y,x,y))continue;
  const shore=sim.freshShoreHash.findNearest(x,y,13,s=>
   sim.world.isWalkable(s.x,s.y)&&sim.world.sameRegion(x,y,s.x,s.y));
  if(!shore)continue;
  const distance=Math.hypot(x-shore.x,y-shore.y);
  if(inland?distance<8||distance>12:distance<3||distance>5)continue;
  if(inland&&sim.freshShoreHash.queryRadius(x,y,sim.config.sightRadius).length)continue;
  positions.push({start:{x,y},shore:{x:shore.x,y:shore.y},distance});
 }
 positions.sort((a,b)=>Math.hypot(a.start.x-origin.x,a.start.y-origin.y)-Math.hypot(b.start.x-origin.x,b.start.y-origin.y)||a.start.y-b.start.y||a.start.x-b.start.x);
 const scene=positions[0];assert(scene,'Real dry starting tile and reachable fresh shore required');
 const {start,shore,distance}=scene;
 assert(sim.world.isFreshShore(shore.x,shore.y));
 for(const p of members){
  p.age=25*p.daysPerYear;p.pregnant=false;
  p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.workedTicks=0;p.job=null;
  p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
  p.placeMemoryStaticCell=-1;p.placeMemoryStaticDay=-1;p.waterQuestionAttempts.clear();
  for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
  p.equipment={};p.carryContainerCapacity=0;p.armsTaken=0;
  p.x=start.x;p.y=start.y;p.health=100;
  p.needs.thirst=variant==='sated'?0:60;
  p.needs.hunger=p.needs.fatigue=p.needs.cold=p.needs.company=0;
  if(variant==='remembered')p.placeMemory.remember('water',shore.x,shore.y,sim.time.day,2,'seen');
  assert(p.alive&&!p.isChild&&!p.isPlayer&&p.order===null);
 }
 internal.refreshEra();internal.rebuildHashes();
 for(const p of members){
  assert.equal(sim.sightOf(p),sim.config.sightRadius,'Actual initial sight, not just nominal sight');
  const visible=sim.freshShoreHash.findNearest(p.x,p.y,sim.sightOf(p),s=>sim.world.sameRegion(p.x,p.y,s.x,s.y));
  assert.equal(!!visible,!inland,'Actual initial reachable visible shore');
 }
 assert.equal(sim.nodes.length+sim.animals.length+sim.trees.length+sim.piles.length+sim.buildings.length,0);
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const snapshot=()=>({tick:sim.time.tick,people:members.map(p=>({id:p.id,x:p.x,y:p.y,
  thirst:p.needs.thirst,health:p.health,action:p.action,order:p.order,
  memories:p.placeMemory.allRecords().filter(r=>r.kind==='water')}))});
 const initial=digest(),before=snapshot();
 const scores:{tick:number;actor:number;x:number;y:number;thirst:number;target:Point|null;
  visible:boolean;known:boolean;drinkScore:number}[]=[];
 const decisions:{tick:number;actor:number;chosen:string|null;order:Person['order'];allowed:string[]|null;
  target:Point|null;offer:typeof scores[number]|null}[]=[];
 const drinks:{tick:number;actor:number;before:number;after:number;x:number;y:number;
  freshWithinReach:boolean;healthBefore:number;healthAfter:number;order:Person['order'];finished:boolean}[]=[];
 const {brain,actionSystem}=internal;
 const score=brain.score.bind(brain),think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
 const previousScores=new Map(lastScores);
 if(observed){
  brain.score=function(p,ctx,onResearch){
   const r=score(p,ctx,onResearch),w=r.found.water;
   scores.push({tick:ctx.time.tick,actor:p.id,x:p.x,y:p.y,thirst:p.needs.thirst,
    target:w?{x:w.x,y:w.y}:null,
    visible:!!w&&Math.hypot(w.x-p.x,w.y-p.y)<=ctx.sightRadius,
    known:!!w&&p.placeMemory.hasNear('water',w.x,w.y,0.001),
    drinkScore:r.scores.find(s=>s.id==='drink')?.score??0});
   return r;
  };
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   const order=p.order,index=scores.length,chosen=think(p,ctx,allowed),offer=scores[index]??null;
   assert(offer&&offer.actor===p.id&&offer.tick===ctx.time.tick,'Real think has a score witness');
   decisions.push({tick:ctx.time.tick,actor:p.id,chosen,order,allowed:allowed?[...allowed]:null,
    target:chosen==='drink'&&p.targetX!==null&&p.targetY!==null?{x:p.targetX,y:p.targetY}:null,offer});
   return chosen;
  };
  actionSystem.execute=function(p:Person,ctx:ActionContext){
   const action=p.action,thirst=p.needs.thirst,health=p.health,order=p.order;
   execute(p,ctx);
   if(action==='drink'&&p.needs.thirst<thirst){
    let freshWithinReach=false;
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)
     if(sim.world.isDrinkingWater(Math.round(p.x)+dx,Math.round(p.y)+dy))freshWithinReach=true;
    drinks.push({tick:ctx.tick,actor:p.id,before:thirst,after:p.needs.thirst,x:p.x,y:p.y,
     freshWithinReach,healthBefore:health,healthAfter:p.health,order,finished:p.action==='idle'});
   }
  };
 }
 telemetry.reset();telemetry.enable();
 const limit=180;
 try{
  for(let n=0;n<limit;n++)sim.step();
  return {seed,variant,initial,final:digest(),before,after:snapshot(),scores,decisions,drinks,
   telemetry:telemetry.snapshot(),scene:{start,shore,distance},limit};
 }finally{
  brain.score=score;brain.think=think;actionSystem.execute=execute;
  telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
 }
}

describe('#182 isolated autonomous hydration and known shore',()=>{
 for(const seed of SEEDS)describe(seed,()=>{
  const results=new Map<Variant,{a:ReturnType<typeof trial>;b:ReturnType<typeof trial>}>();
  beforeAll(()=>{
   for(const variant of VARIANTS){
    results.set(variant,{a:trial(seed,variant,false),b:trial(seed,variant,true)});
   }
   expect(results.get('remembered')!.b.scene).toEqual(results.get('unknown')!.b.scene);
   expect(results.get('visible')!.b.scene).toEqual(results.get('sated')!.b.scene);
  },30000);
  for(const variant of VARIANTS)it(variant,()=>{
   const {a,b}=results.get(variant)!;
   expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);
   expect(b.after).toEqual(a.after);expect(b.telemetry).toEqual(a.telemetry);
   const chosen=b.decisions.filter(d=>d.chosen==='drink'&&d.order===null&&d.allowed===null);
   expect(b.decisions.length).toBeGreaterThan(0);
   const first=b.decisions[0]!;
   for(const d of chosen){
    expect(d.offer?.drinkScore??0).toBeGreaterThan(0);
    expect(d.target).toEqual(d.offer?.target);
    expect(d.offer?.visible||d.offer?.known,'a water target must be perceived or remembered').toBe(true);
   }
   for(const d of b.drinks){
    expect(d.order).toBeNull();expect(d.freshWithinReach).toBe(true);
    expect(d.after).toBeCloseTo(Math.max(0,d.before-6),8);
    expect(d.healthAfter).toBe(d.healthBefore);
    expect(chosen.some(c=>c.actor===d.actor&&c.tick<=d.tick)).toBe(true);
   }
   expect(b.telemetry.drink_sea_ai??0).toBe(0);
   expect(b.telemetry.abandoned_no_water??0).toBe(0);
   if(variant==='sated'){
    expect(chosen).toHaveLength(0);expect(b.drinks).toHaveLength(0);
    expect(b.after.people.every(p=>p.thirst===0)).toBe(true);
   }else if(variant==='unknown'){
    // Only the initial decision is a negative: actual subsequent exploration,
    // a sighting or a peer's knowledge may legitimately enable a later drink.
    expect(first.offer?.target).toBeNull();
    expect(first.chosen).not.toBe('drink');
   }else{
    expect(first.chosen).toBe('drink');
    expect(first.offer?.visible).toBe(variant==='visible');
    if(variant==='remembered')expect(first.offer?.known).toBe(true);
    expect(b.drinks.length).toBeGreaterThan(0);
    expect(b.after.people.every(p=>p.thirst===0)).toBe(true);
    expect(b.telemetry.drink_finished).toBeGreaterThanOrEqual(2);
    expect(b.drinks.some(d=>Math.hypot(d.x-b.scene.start.x,d.y-b.scene.start.y)>0.5)).toBe(true);
   }
  },20000);
 });
});
