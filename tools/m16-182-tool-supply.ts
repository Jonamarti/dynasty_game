/** #182: raw material acquisition before autonomous handaxe fabrication.
 * Observe the ordinary AI, including generic gathering and actual material
 * and hand capacity. No artificial collection targets or action orders. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import {RNG} from '../src/sim/core/RNG.ts';
import type {Building} from '../src/sim/entities/Building.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {ResourceNode} from '../src/sim/entities/ResourceNode.ts';
import {RECIPES,recipeTechPower} from '../src/sim/entities/Recipe.ts';
import {canTake} from '../src/sim/core/Carry.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

export const SEEDS=['building-sponsors','m16-build-1','m16-build-2'] as const;
export type Seed=typeof SEEDS[number];
export const VARIANTS=['fetch-flint','fetch-sticks','both-full','both-finite','no-flint','no-knowledge'] as const;
export type Variant=typeof VARIANTS[number];
type Mode='clean'|'observed';
function scene(seed:Seed,variant:Variant){
 const sim=new Simulation({seed,
  world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0,regrowthRate:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:variant==='no-knowledge'?[]:['cordage','hafting','stoneworking','carpentry','masonry']},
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
  p.health=100;p.skills.build=80;p.skills.knap=80;
  assert(p.alive&&!p.isChild&&!p.isPlayer&&p.order===null);
 }
 internal.refreshEra();internal.rebuildHashes();
 assert.equal(sim.animals.length+sim.nodes.length+sim.trees.length+sim.piles.length+sim.buildings.length,0);
 return {sim,internal,members,sponsor};
}

export function runToolSupply(seed:Seed,variant:Variant,mode:Mode){
 assert(!telemetry.isEnabled());
 const {sim,internal,members,sponsor}=scene(seed,variant);
 const recipe=RECIPES.handaxe!;
 assert.deepEqual(recipe.ingredients,{flint:1,sticks:1});
 assert.deepEqual(recipe.output,{handaxe:1});
 // Fix two distinct reachable material locations before treatment. Both
 // people start together, as in the other isolated work assays.
 const origin={x:sponsor.x,y:sponsor.y};
 const candidates:{x:number;y:number}[]=[];
 for(let ring=1;ring<=5;ring++)for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){
  if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
  const x=Math.floor(origin.x)+dx,y=Math.floor(origin.y)+dy;
  if(!sim.world.inBounds(x,y)||!sim.world.isWalkable(x,y)||sim.world.isWater(x,y))continue;
  if(!sim.world.sameRegion(origin.x,origin.y,x,y)||Math.hypot(x-origin.x,y-origin.y)>sim.config.sightRadius/2)continue;
  if(candidates.every(p=>Math.hypot(x-p.x,y-p.y)>=2))candidates.push({x,y});
 }
 assert(candidates.length>=2,'Two distinct reachable ingredient sources required');
 for(const p of members){p.x=origin.x;p.y=origin.y;}
 const materialIds=['flint','sticks'] as const;
 type Material=typeof materialIds[number];
 const nodes=new Map<Material,ResourceNode>();
 for(const [k,kind] of materialIds.entries()){
  const already=variant==='fetch-flint'&&kind==='sticks'||variant==='fetch-sticks'&&kind==='flint';
  if(already){for(const p of members)p.inventory.add(kind,1);continue;}
  if(variant==='no-flint'&&kind==='flint')continue;
  const point=candidates[k]!;
  const n=new ResourceNode(kind,point.x,point.y,new RNG(seed+':'+kind+':tool-supply'),sim.ids);
  n.amount=variant==='both-finite'?2:n.def.maxAmount;
  sim.nodes.push(n);sim.nodesById.set(n.id,n);nodes.set(kind,n);
 }
 internal.rebuildHashes();
 for(const n of nodes.values())assert(sim.nodeHash.queryRadius(sponsor.x,sponsor.y,sim.config.sightRadius).includes(n));
 assert.equal(sim.config.world.regrowthRate,0);
 assert(members.every(p=>p.order===null&&p.inventory.count('handaxe')===0&&
  (recipeTechPower(p,recipe)>0)===(variant!=='no-knowledge')));
 assert(members.every(p=>materialIds.every(id=>canTake(p,sim.config.carry,id,1))));
 const pack=(p:Person)=>({flint:p.inventory.count('flint'),sticks:p.inventory.count('sticks'),axe:p.inventory.count('handaxe')});
 const physical=(p:Person)=>({id:p.id,action:p.action,order:p.order,pack:pack(p),
  capacity:p.carryCapacity,carrying:p.carrying,
  room:Object.fromEntries(materialIds.map(id=>[id,canTake(p,sim.config.carry,id,1)])),
  x:p.x,y:p.y,health:p.health});
 const stocks=()=>Object.fromEntries(materialIds.map(id=>[id,nodes.get(id)?.amount??0]));
 const snapshot=()=>({tick:sim.time.tick,stocks:stocks(),people:sim.livingPeople().map(physical),
  piles:sim.piles.map(p=>({id:p.id,x:p.x,y:p.y,contents:p.contents.entries()})),
  buildings:sim.buildings.map(b=>({id:b.id,store:b.store.entries()}))});
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const before=snapshot(),initial=digest();
 const decisions:{tick:number;actor:number;chosen:string|null;order:Person['order'];allowed:string[]|null;
  node:number|null;recipe:string|null;before:ReturnType<typeof physical>;scores:unknown}[]=[];
 const harvests:{tick:number;actor:number;kind:Material;order:Person['order'];debit:number;credit:number}[]=[];
 const crafts:{tick:number;actor:number;order:Person['order'];before:ReturnType<typeof pack>;after:ReturnType<typeof pack>}[]=[];
 const unexplained:{tick:number;actor:number;kind:Material;delta:number;action:Person['action']}[]=[];
 const {brain,actionSystem}=internal;
 const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
 const previousScores=new Map(lastScores);
 if(mode==='observed'){
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   const state=physical(p),chosen=think(p,ctx,allowed);
   decisions.push({tick:ctx.time.tick,actor:p.id,chosen,order:state.order,allowed:allowed?[...allowed]:null,
    node:p.targetNodeId,recipe:p.targetRecipe,before:state,scores:structuredClone(lastScores.get(p.id)??[])});
   return chosen;
  };
  actionSystem.execute=function(p:Person,ctx:ActionContext){
   const action=p.action,order=p.order,aimNode=p.targetNodeId,aimRecipe=p.targetRecipe,prior=pack(p),priorStock=stocks();
   execute(p,ctx);
   const after=pack(p),postStock=stocks();
   for(const kind of materialIds){
    const debit=priorStock[kind]!-postStock[kind]!;
    if(debit===0)continue;
    if(debit>0&&action==='gather'&&aimNode===nodes.get(kind)?.id)
     harvests.push({tick:ctx.tick,actor:p.id,kind,order,debit,credit:after[kind]-prior[kind]});
    else unexplained.push({tick:ctx.tick,actor:p.id,kind,delta:-debit,action});
   }
   if(action==='craft'&&aimRecipe==='handaxe'&&after.axe>prior.axe)
    crafts.push({tick:ctx.tick,actor:p.id,order,before:prior,after});
  };
 }
 telemetry.reset();telemetry.enable();
 // Full fixed observation window, no change of resources or orders.
 const limit=660;
 try{
  for(let n=0;n<limit;n++)sim.step();
  const after=snapshot(),final=digest(),counts=telemetry.snapshot();
  return {seed,variant,mode,before,after,initial,final,limit,decisions,harvests,crafts,unexplained,
   sourceIds:Object.fromEntries([...nodes].map(([kind,node])=>[kind,node.id])),telemetry:counts};
 }finally{
  brain.think=think;actionSystem.execute=execute;
  telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
 }
}
