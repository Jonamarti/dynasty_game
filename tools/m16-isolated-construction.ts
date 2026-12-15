/** #182 isolated construction capability and cancellation contract.
 * Policy tests call the real planner at explicit day boundaries; execution
 * tests step the ordinary engine. No production code or defaults changed. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import type {RNG} from '../src/sim/core/RNG.ts';
import type {Building} from '../src/sim/entities/Building.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {planBuildings} from '../src/sim/systems/BandConstructionPlanner.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

export const CONSTRUCTION_SEEDS=['building-sponsors','m16-build-1','m16-build-2'] as const;
export type Seed=typeof CONSTRUCTION_SEEDS[number];
type Mode='clean'|'observed';
type Variant='plan-no-roof'|'plan-roof-covered'|'work-ready'|'work-missing-sticks'|
 'retire-stalled'|'retain-work-progress'|'retain-delivery-progress'|'retain-player';
export const CONSTRUCTION_VARIANTS:readonly Variant[]=['plan-no-roof','plan-roof-covered',
 'work-ready','work-missing-sticks','retire-stalled','retain-work-progress','retain-delivery-progress','retain-player'];

function scene(seed:Seed){
 const sim=new Simulation({seed,
  world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:[]},
  needs:{hungerRate:0,thirstRate:0,fatigueRate:0,circadianAmplitude:0,coldRate:0,companyRate:0},
  motivation:{nightSleep:false},disabledModules:[...MODULE_IDS]});
 const internal=sim as unknown as {
  brain:Brain;actionSystem:ActionSystem;forestRng:RNG;refreshEra():void;rebuildHashes():void;
  removeAnimal(a:Simulation['animals'][number],counter:string):void;
  removeBuilding(b:Building):void;
  abandonSite(b:Building):void;
  removeTree(t:Simulation['trees'][number]):void;
  removePile(p:Simulation['piles'][number]):void;
 };
 assert.equal(sim.bands.length,1);assert.equal(sim.livingPeople().length,2);
 const band=sim.bands[0]!,members=sim.livingPeople();
 const sponsor=members[0]!;
 for(const a of [...sim.animals])internal.removeAnimal(a,'lab_fixture_removed_transport_animal');
 for(const b of [...sim.buildings])internal.removeBuilding(b);
 for(const t of [...sim.trees])internal.removeTree(t);
 for(const p of [...sim.piles])internal.removePile(p);
 sim.nodes=[];sim.nodesById.clear();
 for(const p of members){
  p.age=25*p.daysPerYear;p.pregnant=false;
  p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.workedTicks=0;p.job=null;
  p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
  for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
  p.needs.hunger=p.needs.thirst=p.needs.fatigue=p.needs.cold=p.needs.company=0;
  p.health=100;p.skills.build=80;
  assert(p.alive&&!p.isChild&&!p.isPlayer&&p.order===null);
 }
 internal.refreshEra();internal.rebuildHashes();
 assert.equal(sim.animals.length+sim.nodes.length+sim.trees.length+sim.piles.length+sim.buildings.length,0);
 const place=(playerPlaced=false)=>{
  const ax=Math.floor(sponsor.x),ay=Math.floor(sponsor.y);
  for(let ring=0;ring<=16;ring++)for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){
   if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
   const b=sim.place('lean_to',ax+dx,ay+dy,band.id,sponsor.id,playerPlaced);
   if(!b)continue;
   if(sim.world.isWalkable(b.centerX,b.centerY)&&sim.world.sameRegion(sponsor.x,sponsor.y,b.centerX,b.centerY))return b;
   internal.removeBuilding(b);
  }
  throw Error('Fixture has no accessible shelter footprint');
 };
 return {sim,internal,band,members,sponsor,place};
}
const materialIds=['sticks','thatch'] as const;
const materialCount=(b:Building)=>Object.fromEntries(materialIds.map(id=>[id,b.delivered.count(id)]));
const stockAll=(sim:Simulation)=>Object.fromEntries(materialIds.map(id=>[id,
 sim.people.reduce((n,p)=>n+p.inventory.count(id),0)+
 sim.piles.reduce((n,p)=>n+p.contents.count(id),0)+
 sim.buildings.reduce((n,b)=>n+b.delivered.count(id)+b.store.count(id),0)]));
const siteState=(b:Building)=>({id:b.id,design:b.def.id,complete:b.complete,progress:b.progress,
 sponsor:b.sponsorId,playerPlaced:b.playerPlaced,delivered:materialCount(b),x:b.centerX,y:b.centerY});
const fill=(b:Building)=>{for(const [id,n] of Object.entries(b.def.materials))b.delivered.add(id,n);};

export function runConstructionTrial(seed:Seed,variant:Variant,mode:Mode){
 assert(!telemetry.isEnabled(),'Fixture requires an isolated telemetry session');
 const {sim,internal,band,members,sponsor,place}=scene(seed);
 const planning=variant.startsWith('plan-');
 const working=variant.startsWith('work-');
 let target:Building|null=null;
 if(variant==='plan-roof-covered'){
  target=place();fill(target);assert(target.addWork(target.def.workTicks));
 }else if(!planning){
  target=place(variant==='retain-player');
  if(variant==='work-ready'||variant==='retain-work-progress')fill(target);
  else if(variant==='work-missing-sticks')target.delivered.add('thatch',target.def.materials.thatch!);
  else{target.delivered.add('sticks',4);target.delivered.add('thatch',2);}
  if(working)for(const p of members){p.x=target.centerX;p.y=target.centerY;}
  if(variant==='retain-work-progress')assert(!target.addWork(1));
 }
 internal.rebuildHashes();
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const snapshot=()=>({tick:sim.time.tick,day:sim.time.day,buildings:sim.buildings.map(siteState),
  stock:stockAll(sim),people:sim.people.map(p=>({id:p.id,action:p.action,order:p.order,
  target:p.targetBuildingId,health:p.health,inventory:p.inventory.entries()}))});
 const initial=digest(),before=snapshot();
 const {brain,actionSystem}=internal;
 const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
 const previousScores=new Map(lastScores);
 const decisions:{tick:number;actor:number;chosen:string|null;order:string|null;target:number|null;allowed:string[]|null}[]=[];
 const work:{tick:number;actor:number;order:string|null;from:number;to:number;completed:boolean;materialsReady:boolean;materialsBefore:ReturnType<typeof materialCount>;materialsAfter:ReturnType<typeof materialCount>}[]=[];
 const marks=new Map<number,{mark:number;day:number}>();
 const checks:{day:number;exists:boolean;progress:number;delivered:ReturnType<typeof materialCount>;mark:{mark:number;day:number}|null}[]=[];
 const retirements:{day:number;site:number;before:ReturnType<typeof materialCount>;after:ReturnType<typeof materialCount>;
  drop:{x:number;y:number;contents:ReturnType<typeof materialCount>}[];stockBefore:ReturnType<typeof stockAll>;
  stockAfter:ReturnType<typeof stockAll>;notice:boolean;gone:boolean}[]=[];
 const placed:{day:number;site:number;design:string;sponsor:number|null}[]=[];
 const retirement=(b:Building,day:number,manual=false)=>{
  const prior=new Set(sim.piles.map(p=>p.id)),materials=materialCount(b),stockBefore=stockAll(sim);
  if(manual)assert(sim.cancelConstruction(sponsor,b));
  else internal.abandonSite(b);
  const drop=sim.piles.filter(p=>!prior.has(p.id)).map(p=>({x:p.x,y:p.y,
   contents:Object.fromEntries(materialIds.map(id=>[id,p.contents.count(id)]))}));
  const row={day,site:b.id,before:materials,after:materialCount(b),drop,stockBefore,
   stockAfter:stockAll(sim),notice:sim.insights.some(n=>n.personId===b.sponsorId&&
    n.x===b.centerX&&n.y===b.centerY&&n.text.includes('was shelved')),
   gone:!sim.buildingsById.has(b.id)&&!sim.buildings.some(x=>x.id===b.id)};
  // Retirement ledger is measurement of the actual transition; no inferred
  // refund from a final inventory or movement during later ticks.
  retirements.push(row);
 };
 const invokePlan=(day:number)=>{
  const context:Parameters<typeof planBuildings>[2]={
   // Direct planner checks advance a synthetic day, without stepping the world.
   buildings:sim.buildings,rng:internal.forestRng,day,tick:day*sim.config.time.ticksPerDay,world:sim.world,
   buildingHash:sim.buildingHash,personById:id=>sim.peopleById.get(id),
   place:(id,x,y,bandId,sponsorId)=>{
    const b=sim.place(id,x,y,bandId,sponsorId);
    if(b)placed.push({day,site:b.id,design:b.def.id,sponsor:b.sponsorId});
    return b;
   },
   abandonSite:b=>retirement(b,day),
  };
  planBuildings(band,members,context,new Map(),marks);
  if(target)checks.push({day,exists:sim.buildingsById.has(target.id),progress:target.progress,
   delivered:materialCount(target),mark:marks.get(target.id)?{...marks.get(target.id)!}:null});
 };
 if(mode==='observed'&&working){
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   const order=p.order,chosen=think(p,ctx,allowed);
   decisions.push({tick:ctx.time.tick,actor:p.id,chosen,order,target:p.targetBuildingId,
    allowed:allowed?[...allowed]:null});
   return chosen;
  };
  actionSystem.execute=function(p:Person,ctx:ActionContext){
   const b=target!,from=b.progress,ready=b.materialsReady,complete=b.complete,order=p.order,
    action=p.action,site=p.targetBuildingId,materialsBefore=materialCount(b);
   execute(p,ctx);
   if(action==='build'&&site===b.id&&b.progress>from)
    work.push({tick:ctx.tick,actor:p.id,order,from,to:b.progress,
     completed:!complete&&b.complete,materialsReady:ready,materialsBefore,materialsAfter:materialCount(b)});
  };
 }
 telemetry.reset();telemetry.enable();
 try{
  if(planning)invokePlan(0);
  else if(working){
   // Below the next 3-day planning interval. A completed building ends the
   // positive; a missing-material control runs the full fixed 600 ticks.
   for(let i=0;i<600&&!target!.complete;i++)sim.step();
  }else{
   // Direct policy calls at the real planner cadence, not 9 days of
   // full-world simulation. Prepared progress models a completed work
   // increment or a delivery between the checks; actual work is tested above.
   invokePlan(0);
   if(variant==='retain-work-progress')assert(!target!.addWork(1));
   if(variant==='retain-delivery-progress')target!.delivered.add('sticks',1);
   invokePlan(3);
   invokePlan(6);
   invokePlan(9);
   if(variant==='retain-player'){
    assert(sim.buildingsById.has(target!.id),'Player-marked site vanished');
    retirement(target!,9,true);
   }
  }
  const after=snapshot(),final=digest(),counts=telemetry.snapshot();
  return {seed,variant,mode,initial,final,before,after,placed,checks,retirements,decisions,work,
   target:target?siteState(target):null,telemetry:counts};
 }finally{
  brain.think=think;actionSystem.execute=execute;
  telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
 }
}
