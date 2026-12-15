/** #182: controlled autonomous tool manufacture and use.
 * Same prepared site/physical source discipline as verified supply lab. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import type {RNG} from '../src/sim/core/RNG.ts';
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
export const TOOL_VARIANTS=['craft-ready','craft-no-knowledge','craft-missing-flint',
 'use-carried','use-ground','use-no-axe','craft-use-chain'] as const;
export type Variant=typeof TOOL_VARIANTS[number];
type Mode='clean'|'observed';
function scene(seed:Seed,variant:Variant){
 const sim=new Simulation({seed,
  world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0,regrowthRate:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:variant==='craft-no-knowledge'?[]:['cordage','hafting','stoneworking','carpentry','masonry']},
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
 const {sim,internal,members,sponsor,place}=scene(seed,variant);
 const recipe=RECIPES.handaxe!;
 assert.deepEqual(recipe.ingredients,{flint:1,sticks:1});
 assert.deepEqual(recipe.output,{handaxe:1});
 assert(sim.config.carry.autoEquipTools,'Default tool fitting must stay active');
 const using=variant.startsWith('use-')||variant==='craft-use-chain';
 const crafting=variant.startsWith('craft-');
 let site:Building|null=null,tree:Tree|null=null,pileId:number|null=null;
 if(using){
  site=place();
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
  if(variant==='use-ground'){
   sim.dropAt(sponsor.x,sponsor.y,'handaxe',1);
   const p=sim.piles.find(p=>p.contents.count('handaxe')===1);
   assert(p&&sim.pileHash.queryRadius(sponsor.x,sponsor.y,sim.config.sightRadius,[]).includes(p));
   pileId=p.id;
  }else if(variant==='use-carried')sponsor.inventory.add('handaxe',1);
 }
 if(crafting){
  sponsor.inventory.add('sticks',1);
  if(variant!=='craft-missing-flint')sponsor.inventory.add('flint',1);
 }
 assert.equal(recipeTechPower(sponsor,recipe)>0,variant!=='craft-no-knowledge');
 assert.equal(hasFellingAxe(sponsor),variant==='use-carried');
 internal.refreshEra();internal.rebuildHashes();
 assert(members.every(p=>p.order===null));
 const wood=()=>({
  packs:sim.people.reduce((n,p)=>n+p.inventory.count('wood'),0),
  ground:sim.piles.reduce((n,p)=>n+p.contents.count('wood'),0),
  stored:sim.buildings.reduce((n,b)=>n+b.delivered.count('wood')+b.store.count('wood'),0)
 });
 const woodTotal=()=>Object.values(wood()).reduce((a,b)=>a+b,0);
 const equipment=(p:Person)=>({left:p.equipment.left?.item??null,right:p.equipment.right?.item??null});
 const pack=(p:Person)=>({sticks:p.inventory.count('sticks'),flint:p.inventory.count('flint'),axe:p.inventory.count('handaxe'),wood:p.inventory.count('wood')});
 const snapshot=()=>({tick:sim.time.tick,wood:wood(),woodTotal:woodTotal(),
  tree:tree?{id:tree.id,standing:tree.standing,progress:tree.chopProgress,yield:tree.woodYield,
   indexed:sim.treesById.has(tree.id)}:null,
  site:site?{id:site.id,wood:site.delivered.count('wood'),complete:site.complete}:null,
  people:sim.livingPeople().map(p=>({id:p.id,action:p.action,order:p.order,pack:pack(p),equipment:equipment(p),health:p.health})),
  piles:sim.piles.map(p=>({id:p.id,x:p.x,y:p.y,contents:p.contents.entries()}))});
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const before=snapshot(),initial=digest();
 assert.equal(before.woodTotal,0);
 const decisions:{tick:number;actor:number;chosen:string|null;order:Person['order'];allowed:string[]|null;
  recipe:string|null;tree:number|null;pile:number|null}[]=[];
 const crafts:{tick:number;actor:number;order:Person['order'];before:ReturnType<typeof pack>;after:ReturnType<typeof pack>}[]=[];
 const pickups:{tick:number;actor:number;order:Person['order'];debit:number;credit:number}[]=[];
 const strokes:{tick:number;actor:number;order:Person['order'];from:number;to:number;equipped:ReturnType<typeof equipment>;hasAxe:boolean}[]=[];
 const fellings:{tick:number;actor:number;order:Person['order'];yield:number;carried:number;ground:number;total:number}[]=[];
 const {brain,actionSystem}=internal;
 const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
 const previousScores=new Map(lastScores);
 if(mode==='observed'){
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   const order=p.order,chosen=think(p,ctx,allowed);
   if(chosen==='craft'||chosen==='chop'||chosen==='pickup')decisions.push({tick:ctx.time.tick,actor:p.id,chosen,order,
    allowed:allowed?[...allowed]:null,recipe:p.targetRecipe,tree:p.targetTreeId,pile:p.targetPileId});
   return chosen;
  };
  actionSystem.execute=function(p:Person,ctx:ActionContext){
   const action=p.action,order=p.order,aimRecipe=p.targetRecipe,aimTree=p.targetTreeId,aimPile=p.targetPileId;
   const prior=pack(p),priorWood=wood(),priorTotal=woodTotal(),progress=tree?.chopProgress??0,
    standing=tree?.standing??false,yielded=tree?.woodYield??0;
   const pileBefore=pileId===null?0:sim.pilesById.get(pileId)?.contents.count('handaxe')??0;
   execute(p,ctx);
   const after=pack(p);
   if(action==='craft'&&aimRecipe==='handaxe'&&after.axe>prior.axe)
    crafts.push({tick:ctx.tick,actor:p.id,order,before:prior,after});
   const pileAfter=pileId===null?0:sim.pilesById.get(pileId)?.contents.count('handaxe')??0;
   if(action==='pickup'&&aimPile===pileId&&pileBefore>pileAfter)
    pickups.push({tick:ctx.tick,actor:p.id,order,debit:pileBefore-pileAfter,credit:after.axe-prior.axe});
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
 const limit=660;
 try{
  for(let n=0;n<limit;n++){
   sim.step();
   if(using?!tree!.standing:variant==='craft-ready'&&sponsor.inventory.count('handaxe')>0)break;
  }
  const after=snapshot(),final=digest(),counts=telemetry.snapshot();
  return {seed,variant,mode,before,after,initial,final,limit,sponsorId:sponsor.id,pileId,
   decisions,crafts,pickups,strokes,fellings,telemetry:counts};
 }finally{
  brain.think=think;actionSystem.execute=execute;
  telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
 }
}
