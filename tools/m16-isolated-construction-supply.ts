/** #182: construction supply, derived from the validated isolated shelter scene.
 * All resources are prepared before the trial. Actual Brain and ActionSystem,
 * no orders or artificial delivery during measurement. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import {RNG} from '../src/sim/core/RNG.ts';
import type {Building} from '../src/sim/entities/Building.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {ResourceNode} from '../src/sim/entities/ResourceNode.ts';
import type {ItemPile} from '../src/sim/entities/ItemPile.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

export const SUPPLY_SEEDS=['building-sponsors','m16-build-1','m16-build-2'] as const;
export type Seed=typeof SUPPLY_SEEDS[number];
export const SUPPLY_VARIANTS=['node-stocked','node-short','no-source','ground-stocked'] as const;
export type Variant=typeof SUPPLY_VARIANTS[number];
type Mode='clean'|'observed';
function scene(seed:Seed){
 const sim=new Simulation({seed,
  world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0,regrowthRate:0},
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

export function runSupplyTrial(seed:Seed,variant:Variant,mode:Mode){
 assert(!telemetry.isEnabled(),'Fixture requires an isolated telemetry session');
 const {sim,internal,members,sponsor,place}=scene(seed);
 const site=place();
 assert.equal(site.def.id,'lean_to');assert.equal(site.def.materials.sticks,10);
 site.delivered.add('sticks',4);
 site.delivered.add('thatch',site.def.materials.thatch!);
 assert.equal(site.stillNeeds('sticks'),6);
 for(const p of members){p.x=site.centerX;p.y=site.centerY;}
 assert(sponsor.carryCapacity>0&&sponsor.order===null);
 // Use the same physically reachable source coordinates in all arms.
 let point:{x:number;y:number}|null=null;
 for(let ring=3;ring<=6&&!point;ring++)for(let dy=-ring;dy<=ring&&!point;dy++)
  for(let dx=-ring;dx<=ring&&!point;dx++){
   if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
   const x=Math.floor(site.centerX)+dx,y=Math.floor(site.centerY)+dy;
   if(!sim.world.inBounds(x,y)||!sim.world.isWalkable(x,y)||sim.world.isWater(x,y))continue;
   if(!sim.world.sameRegion(site.centerX,site.centerY,x,y)||sim.buildingAt(x,y))continue;
   if(Math.hypot(x-site.centerX,y-site.centerY)>sim.config.sightRadius/2)continue;
   point={x,y};
  }
 assert(point,'Fixture lacks a distinct accessible material source');
 let node:ResourceNode|null=null,pile:ItemPile|null=null;
 if(variant==='node-stocked'||variant==='node-short'){
  node=new ResourceNode('sticks',point.x,point.y,new RNG(seed+':site-supply'),sim.ids);
  node.amount=variant==='node-stocked'?node.def.maxAmount:4;
  assert.equal(node.def.maxAmount,12);
  sim.nodes.push(node);sim.nodesById.set(node.id,node);
 }else if(variant==='ground-stocked'){
  // Static piles must enter the real spatial index. rebuildHashes only
  // refreshes moving actors/nodes, not piles. Use the actual deposit path.
  sim.dropAt(point.x,point.y,'sticks',12);
  pile=sim.piles.find(p=>p.contents.count('sticks')===12)??null;
  assert(pile&&pile.ownerId===null,'Fixture deposit not created');
  assert(sim.pilesById.get(pile.id)===pile);
  assert(sim.pileHash.queryRadius(sponsor.x,sponsor.y,sim.config.sightRadius,[]).includes(pile),
   'Fixture pile must be physically indexed and visible');
 }
 internal.rebuildHashes();
 assert.equal(sim.config.world.regrowthRate,0);
 assert.equal(sim.nodes.length,node?1:0);
 assert.equal(sim.piles.length,pile?1:0);
 assert(members.every(p=>p.inventory.total===0&&p.order===null));
 const source=()=>node?.amount??pile?.contents.count('sticks')??0;
 const total=()=>source()+
  sim.people.reduce((n,p)=>n+p.inventory.count('sticks'),0)+
  sim.piles.filter(p=>p!==pile).reduce((n,p)=>n+p.contents.count('sticks'),0)+
  sim.buildings.reduce((n,b)=>n+b.delivered.count('sticks')+b.store.count('sticks'),0);
 const snapshot=()=>({tick:sim.time.tick,day:sim.time.day,
  source:source(),total:total(),site:{id:site.id,complete:site.complete,progress:site.progress,
   sticks:site.delivered.count('sticks'),thatch:site.delivered.count('thatch'),haulTrips:site.haulTrips,
   remaining:site.stillNeeds('sticks'),exists:sim.buildingsById.has(site.id)},
  people:sim.livingPeople().map(p=>({id:p.id,x:p.x,y:p.y,action:p.action,order:p.order,
   health:p.health,inventory:p.inventory.entries(),capacity:p.carryCapacity})),
  nodes:sim.nodes.map(n=>({id:n.id,kind:n.kind,amount:n.amount})),
  piles:sim.piles.map(p=>({id:p.id,x:p.x,y:p.y,contents:p.contents.entries()}))});
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const before=snapshot(),initial=digest();
 const decisions:{tick:number;actor:number;chosen:string|null;order:Person['order'];allowed:string[]|null;
  nodeId:number|null;pileId:number|null;buildingId:number|null;sticks:number}[]=[];
 const acquisitions:{tick:number;actor:number;action:Person['action'];order:Person['order'];debit:number;
  credit:number;x:number;y:number}[]=[];
 const deliveries:{tick:number;actor:number;order:Person['order'];debit:number;credit:number;
  x:number;y:number;remaining:number}[]=[];
 const work:{tick:number;actor:number;order:Person['order'];from:number;to:number;ready:boolean;complete:boolean}[]=[];
 const unexplainedSourceChanges:{tick:number;actor:number;action:Person['action'];delta:number}[]=[];
 const {brain,actionSystem}=internal;
 const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
 const previousScores=new Map(lastScores);
 if(mode==='observed'){
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   const order=p.order,chosen=think(p,ctx,allowed);
   decisions.push({tick:ctx.time.tick,actor:p.id,chosen,order,allowed:allowed?[...allowed]:null,
    nodeId:p.targetNodeId,pileId:p.targetPileId,buildingId:p.targetBuildingId,sticks:p.inventory.count('sticks')});
   return chosen;
  };
  actionSystem.execute=function(p:Person,ctx:ActionContext){
   const action=p.action,order=p.order,buildingId=p.targetBuildingId,
    targetNode=p.targetNodeId,targetPile=p.targetPileId;
   const fromSource=source(),held=p.inventory.count('sticks'),delivered=site.delivered.count('sticks'),
    progress=site.progress,ready=site.materialsReady,complete=site.complete;
   execute(p,ctx);
   const debit=fromSource-source(),packDelta=p.inventory.count('sticks')-held,
    siteDelta=site.delivered.count('sticks')-delivered;
   if(debit!==0){
    if(debit>0&&((node&&targetNode===node.id&&action==='gather')||
     (pile&&targetPile===pile.id&&action==='pickup')))
     acquisitions.push({tick:ctx.tick,actor:p.id,action,order,debit,credit:packDelta,x:p.x,y:p.y});
    else unexplainedSourceChanges.push({tick:ctx.tick,actor:p.id,action,delta:-debit});
   }
   if(action==='haul'&&buildingId===site.id&&siteDelta>0)
    deliveries.push({tick:ctx.tick,actor:p.id,order,debit:-packDelta,credit:siteDelta,x:p.x,y:p.y,
     remaining:site.stillNeeds('sticks')});
   if(action==='build'&&buildingId===site.id&&site.progress>progress)
    work.push({tick:ctx.tick,actor:p.id,order,from:progress,to:site.progress,ready,complete:!complete&&site.complete});
  };
 }
 telemetry.reset();telemetry.enable();
 // Same bound as the validated work assay; stop on first real completion.
 // At 600 ticks, negative controls remain below the next planning interval.
 const limit=600;
 try{
  for(let i=0;i<limit&&!site.complete;i++)sim.step();
  const after=snapshot(),final=digest(),counts=telemetry.snapshot();
  return {seed,variant,mode,before,after,initial,final,limit,sponsorId:sponsor.id,sourcePoint:point,
   sourceId:node?.id??pile?.id??null,sitePoint:{x:site.centerX,y:site.centerY},
   decisions,acquisitions,deliveries,work,unexplainedSourceChanges,telemetry:counts};
 }finally{
  brain.think=think;actionSystem.execute=execute;
  telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
 }
}
