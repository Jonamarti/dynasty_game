/** #182: is a real timber demand enough to motivate autonomous tool ingredient acquisition? */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import {RNG} from '../src/sim/core/RNG.ts';
import {ResourceNode} from '../src/sim/entities/ResourceNode.ts';
import {canTake} from '../src/sim/core/Carry.ts';
import type {Building} from '../src/sim/entities/Building.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {Tree} from '../src/sim/entities/Tree.ts';
import {RECIPES,recipeTechPower} from '../src/sim/entities/Recipe.ts';
import {hasFellingAxe} from '../src/sim/knowledge/Felling.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

export const TOOL_SEEDS=['building-sponsors','m16-build-1','m16-build-2'] as const;
export type Seed=typeof TOOL_SEEDS[number];
export const TOOL_VARIANTS=['site-prepared','site-full','site-finite','site-no-flint','no-site-full','site-unknown','site-carried-axe','site-thirsty','site-ground-axe'] as const;
export type Variant=typeof TOOL_VARIANTS[number];
type Mode='clean'|'observed';
function scene(seed:Seed){
 const sim=new Simulation({seed,
  world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0,regrowthRate:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:['cordage','hafting','stoneworking','carpentry','masonry']},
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
 const place=()=>{
  const ax=Math.floor(sponsor.x),ay=Math.floor(sponsor.y);
  for(let ring=0;ring<=16;ring++)for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){
   if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
   const b=sim.place('stone_house',ax+dx,ay+dy,band.id,sponsor.id);
   if(!b)continue;
   if(sim.world.isWalkable(b.centerX,b.centerY)&&sim.world.sameRegion(sponsor.x,sponsor.y,b.centerX,b.centerY))return b;
   internal.removeBuilding(b);
  }
  throw Error('Fixture has no accessible shelter footprint');
 };
 return {sim,internal,band,members,sponsor,place};
}


export function runToolTrial(seed:Seed,variant:Variant,mode:Mode){
 assert(!telemetry.isEnabled(),'Fixture requires an isolated telemetry session');
 const {sim,internal,members,sponsor,place}=scene(seed);
 const recipe=RECIPES.handaxe!;
 assert.deepEqual(recipe.ingredients,{flint:1,sticks:1});
 assert.deepEqual(recipe.output,{handaxe:1});
 assert(sim.config.carry.autoEquipTools,'Default tool fitting must stay active');
 const crafting=variant==='site-prepared';
 let site:Building|null=null,tree:Tree|null=null;
 const nodes=new Map<'flint'|'sticks',ResourceNode>();
 type Material='flint'|'sticks';
 {
  site=place();
  if(variant!=='no-site-full')
   for(const [id,n] of Object.entries(site.def.materials))if(id!=='wood')site.delivered.add(id,n);
  assert.equal(site.stillNeeds('wood'),6);
  for(const p of members){p.x=site.centerX;p.y=site.centerY;}
  const anchor={x:Math.floor(site.centerX),y:Math.floor(site.centerY)};
  let point:{x:number;y:number}|null=null;
  for(let ring=3;ring<=8&&!point;ring++)for(let dy=-ring;dy<=ring&&!point;dy++)
   for(let dx=-ring;dx<=ring&&!point;dx++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
    const x=anchor.x+dx,y=anchor.y+dy;
    if(!sim.world.inBounds(x,y)||!sim.world.isWalkable(x,y)||sim.world.isWater(x,y)||sim.buildingAt(x,y))continue;
    if(!sim.world.sameRegion(sponsor.x,sponsor.y,x,y)||Math.hypot(x-sponsor.x,y-sponsor.y)>sim.config.sightRadius/2)continue;
    point={x,y};
   }
  assert(point,'Fixture has no accessible mature tree position');
  tree=new Tree('pine',point.x,point.y,40*sponsor.daysPerYear,sponsor.daysPerYear,sim.ids);
  sim.trees.push(tree);sim.treesById.set(tree.id,tree);sim.treeHash.insert(tree);
  assert(tree.isMature&&tree.woodYield>6);
  assert(sim.treeHash.queryRadius(sponsor.x,sponsor.y,sim.config.sightRadius,[]).includes(tree));
  // Keep the identical positions and tree in the no-project arm. Remove
  // its empty plan, never abandon a supplied project or inject a refund.
  if(variant==='no-site-full'){internal.removeBuilding(site);site=null;}
  const points:{x:number;y:number}[]=[];
  for(let ring=3;ring<=8;ring++)for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){
   if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
   const x=anchor.x+dx,y=anchor.y+dy;
   if(!sim.world.inBounds(x,y)||!sim.world.isWalkable(x,y)||sim.world.isWater(x,y)||sim.buildingAt(x,y))continue;
   if(!sim.world.sameRegion(sponsor.x,sponsor.y,x,y)||Math.hypot(x-sponsor.x,y-sponsor.y)>sim.config.sightRadius/2)continue;
   if(Math.hypot(x-tree.x,y-tree.y)<2||points.some(p=>Math.hypot(x-p.x,y-p.y)<2))continue;
   // Same footprint exclusion in both project and no-project arms.
   if(Math.abs(x-anchor.x)<=2&&Math.abs(y-anchor.y)<=2)continue;
   points.push({x,y});
  }
  assert(points.length>=2,'Two distinct material sources required');
  if(!crafting)for(const [i,kind] of (['flint','sticks'] as const).entries()){
   if(variant==='site-no-flint'&&kind==='flint')continue;
   const p=points[i]!,n=new ResourceNode(kind,p.x,p.y,new RNG(seed+':purposeful:'+kind),sim.ids);
   n.amount=variant==='site-finite'?2:n.def.maxAmount;
   sim.nodes.push(n);sim.nodesById.set(n.id,n);nodes.set(kind,n);
  }
 }
 if(crafting){sponsor.inventory.add('sticks',1);sponsor.inventory.add('flint',1);}
 if(variant==='site-unknown')for(const p of members)p.knownTech.delete('hafting');
 if(variant==='site-carried-axe')sponsor.inventory.add('handaxe',1);
 if(variant==='site-thirsty')sponsor.needs.thirst=75;
 if(variant==='site-ground-axe')sim.dropAt(sponsor.x,sponsor.y,'handaxe',1);
 assert.equal(recipeTechPower(sponsor,recipe)>0,variant!=='site-unknown');
 assert.equal(hasFellingAxe(sponsor),variant==='site-carried-axe');
 internal.refreshEra();internal.rebuildHashes();
 for(const n of nodes.values())assert(sim.nodeHash.queryRadius(sponsor.x,sponsor.y,sim.config.sightRadius).includes(n));
 assert(members.every(p=>p.order===null));
 assert.equal(sim.config.world.regrowthRate,0);
 const wood=()=>({
  packs:sim.people.reduce((n,p)=>n+p.inventory.count('wood'),0),
  ground:sim.piles.reduce((n,p)=>n+p.contents.count('wood'),0),
  stored:sim.buildings.reduce((n,b)=>n+b.delivered.count('wood')+b.store.count('wood'),0)
 });
 const woodTotal=()=>Object.values(wood()).reduce((a,b)=>a+b,0);
 const equipment=(p:Person)=>({left:p.equipment.left?.item??null,right:p.equipment.right?.item??null});
 const pack=(p:Person)=>({sticks:p.inventory.count('sticks'),flint:p.inventory.count('flint'),axe:p.inventory.count('handaxe'),wood:p.inventory.count('wood')});
 const stock=()=>Object.fromEntries((['flint','sticks'] as const).map(kind=>[kind,nodes.get(kind)?.amount??0]));
 const snapshot=()=>({tick:sim.time.tick,wood:wood(),woodTotal:woodTotal(),stock:stock(),
  tree:tree?{id:tree.id,standing:tree.standing,progress:tree.chopProgress,yield:tree.woodYield,
   indexed:sim.treesById.has(tree.id)}:null,
  site:site?{id:site.id,wood:site.delivered.count('wood'),complete:site.complete}:null,
  people:sim.livingPeople().map(p=>({id:p.id,action:p.action,order:p.order,pack:pack(p),equipment:equipment(p),health:p.health})),
  piles:sim.piles.map(p=>({id:p.id,x:p.x,y:p.y,contents:p.contents.entries()}))});
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const before=snapshot(),initial=digest();
 assert.equal(before.woodTotal,0);
 const decisions:{tick:number;actor:number;chosen:string|null;order:Person['order'];allowed:string[]|null;
  recipe:string|null;tree:number|null;node:number|null;blocked:boolean;scores:unknown;
  building:number|null;item:string|null;count:number|null}[]=[];
 const crafts:{tick:number;actor:number;order:Person['order'];before:ReturnType<typeof pack>;after:ReturnType<typeof pack>}[]=[];
 const harvests:{tick:number;actor:number;order:Person['order'];kind:Material;debit:number;credit:number;requested:number|null;heldBefore:number}[]=[];
 const unexplained:{tick:number;actor:number;kind:Material;debit:number;action:Person['action']}[]=[];
 const strokes:{tick:number;actor:number;order:Person['order'];from:number;to:number;equipped:ReturnType<typeof equipment>;hasAxe:boolean}[]=[];
 const fellings:{tick:number;actor:number;order:Person['order'];yield:number;carried:number;ground:number;total:number}[]=[];
 const {brain,actionSystem}=internal;
 const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem),score=brain.score.bind(brain);
 const firstScores:{actor:number;tick:number;supply:{node:number;item:string;siteId:number;count:number}|null;score:number;offers:unknown}[]=[];
 const previousScores=new Map(lastScores);
 if(mode==='observed'){
  brain.score=function(p,ctx,onResearch){
   const r=score(p,ctx,onResearch);
   if(!firstScores.some(x=>x.actor===p.id)){
    // Read optional experimental metadata without requiring the control
    // engine to contain it. Do not select or inject any action.
    const found=r.found as typeof r.found & {axeMaterialSupply?:{node:ResourceNode;siteId:number;count:number}};
    const s=found.axeMaterialSupply;
    firstScores.push({actor:p.id,tick:ctx.time.tick,
      supply:s?{node:s.node.id,item:s.node.itemId,siteId:s.siteId,count:s.count}:null,
      score:r.scores.find(x=>x.id==='gather_for_site')?.score??0,offers:structuredClone(r.scores)});
   }
   return r;
  };
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   const order=p.order,chosen=think(p,ctx,allowed);
   const n=p.targetNodeId===null?null:sim.nodesById.get(p.targetNodeId);
   decisions.push({tick:ctx.time.tick,actor:p.id,chosen,order,
    allowed:allowed?[...allowed]:null,recipe:p.targetRecipe,tree:p.targetTreeId,node:p.targetNodeId,
    building:p.targetBuildingId,item:p.targetItemId,count:p.targetItemCount,
    blocked:(chosen==='gather'||chosen==='gather_for_site')&&!!n&&!canTake(p,sim.config.carry,n.itemId,1),
    scores:structuredClone(lastScores.get(p.id)??[])});
   return chosen;
  };
  actionSystem.execute=function(p:Person,ctx:ActionContext){
   const action=p.action,order=p.order,aimRecipe=p.targetRecipe,aimTree=p.targetTreeId,aimNode=p.targetNodeId,
    item=p.targetItemId,requested=p.targetItemCount;
   const prior=pack(p),priorWood=wood(),priorTotal=woodTotal(),progress=tree?.chopProgress??0,
    standing=tree?.standing??false,yielded=tree?.woodYield??0;
   const stockBefore=stock();
   execute(p,ctx);
   const after=pack(p);
   if(action==='craft'&&aimRecipe==='handaxe'&&after.axe>prior.axe)
    crafts.push({tick:ctx.tick,actor:p.id,order,before:prior,after});
   const stockAfter=stock();
   for(const kind of ['flint','sticks'] as const){
    const debit=stockBefore[kind]!-stockAfter[kind]!;
    if(debit===0)continue;
    if(debit>0&&action==='gather'&&aimNode===nodes.get(kind)?.id)
     harvests.push({tick:ctx.tick,actor:p.id,order,kind,debit,credit:after[kind]-prior[kind],
      requested:item===kind?requested:null,heldBefore:prior[kind]});
    else unexplained.push({tick:ctx.tick,actor:p.id,kind,debit,action});
   }
   if(tree&&action==='chop'&&aimTree===tree.id&&tree.chopProgress>progress)
    strokes.push({tick:ctx.tick,actor:p.id,order,from:progress,to:tree.chopProgress,
     equipped:equipment(p),hasAxe:hasFellingAxe(p)});
   if(tree&&standing&&!tree.standing&&action==='chop'&&aimTree===tree.id){
    fellings.push({tick:ctx.tick,actor:p.id,order,yield:yielded,carried:after.wood-prior.wood,
     ground:wood().ground-priorWood.ground,total:woodTotal()-priorTotal});
   }
  };
 }
 telemetry.reset();telemetry.enable();
 // All arms use a fixed cap below the next 3-day planning interval.
 // Stop positives only on the actual target effect; negatives run full cap.
 const limit=['site-unknown','site-carried-axe','site-thirsty','site-ground-axe'].includes(variant)?1:660;
 try{
  for(let n=0;n<limit;n++){
   sim.step();
   if(!tree!.standing)break;
  }
  const after=snapshot(),final=digest(),counts=telemetry.snapshot();
  return {seed,variant,mode,before,after,initial,final,limit,sponsorId:sponsor.id,sourceIds:Object.fromEntries([...nodes].map(([kind,n])=>[kind,n.id])),
   decisions,firstScores,crafts,harvests,unexplained,strokes,fellings,telemetry:counts};
 }finally{
  brain.think=think;brain.score=score;actionSystem.execute=execute;
  telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
 }
}
