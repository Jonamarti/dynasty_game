/** #182: controlled child-pantry experiment. No production edits or forced
 * actions, no need resets or synthetic food additions during observation. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import {RNG} from '../src/sim/core/RNG.ts';
import {Person} from '../src/sim/entities/Person.ts';
import type {Building} from '../src/sim/entities/Building.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import {CHILD_FEED_AT,feederRole} from '../src/sim/ai/Feeding.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

export const CHILD_PANTRY_SEEDS=['feed-parent','m16-care-1','m16-care-2'] as const;
export type ChildPantrySeed=typeof CHILD_PANTRY_SEEDS[number];
export type ChildPantryVariant='hungry-stocked'|'hungry-empty'|'sated-stocked'|'adult-hungry-stocked'|
 'hungry-material-only'|'hungry-poison-only'|'hungry-already-supplied';

export function runChildPantryTrial(seed:ChildPantrySeed,variant:ChildPantryVariant,mode:'clean'|'observed') {
assert(!telemetry.isEnabled(),'Fixture requires an isolated telemetry session');
const sim=new Simulation({seed,
 world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
 wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,fishingSpots:0,treeDensity:0},
 population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:['plant_lore']},
 // Hunger rate and actual feeding physiology remain default. The other
 // need drains and night-sleep drive are neutralized for this short assay.
 needs:{thirstRate:0,fatigueRate:0,circadianAmplitude:0,coldRate:0,companyRate:0},
 motivation:{nightSleep:false},
 disabledModules:[...MODULE_IDS],
});
assert.equal(sim.bands.length,1);assert.equal(sim.livingPeople().length,2);
const mother=sim.livingPeople().find(p=>p.sex==='female')!;
const father=sim.livingPeople().find(p=>p.sex==='male')!;
assert(mother&&father&&mother.spouseId===father.id&&father.spouseId===mother.id);
assert(mother.householdId!==null&&mother.householdId===father.householdId);
assert(!sim.animals.some(a=>a.def.predator));
const internal=sim as unknown as {
 brain:Brain;actionSystem:ActionSystem;refreshEra():void;rebuildHashes():void;
 removeAnimal(a:Simulation['animals'][number],counter:string):void;
 removeBuilding(b:Simulation['buildings'][number]):void;
 removeTree(t:Simulation['trees'][number]):void;
 removePile(p:Simulation['piles'][number]):void;
 registerBirth(child:Person,mother:Person,father:Person|null):void;
};
for(const a of [...sim.animals])internal.removeAnimal(a,'lab_fixture_removed_transport_animal');
for(const b of [...sim.buildings])internal.removeBuilding(b);
for(const t of [...sim.trees])internal.removeTree(t);
for(const p of [...sim.piles])internal.removePile(p);
sim.nodes=[];sim.nodesById.clear();
assert(sim.world.isWalkable(mother.x,mother.y));
father.x=mother.x;father.y=mother.y;
// Construct one already-weaned dependent via the real entity/family
// registration path. This is setup only, not a birth being tested.
const child=new Person('Lab child',mother.x,mother.y,mother.bandId,
 new RNG(seed+':fixture-child'),sim.time.daysPerYear,sim.ids);
child.age=3*child.daysPerYear;child.motherId=mother.id;child.fatherId=father.id;
child.householdId=mother.householdId;child.surname=mother.surname;
child.placeMemory.configure(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
child.skillGain=sim.config.learning.skillGain;
internal.registerBirth(child,mother,father);
for(const p of [mother,father,child]){
 p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.workedTicks=0;p.job=null;
 p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
 for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
 p.needs.hunger=p.needs.thirst=p.needs.fatigue=p.needs.cold=p.needs.company=0;
 p.health=100;p.pregnant=false;
}
// Use a complete ordinary shared stockpile, not a synthetic larder context.
// A real storage building that requires no excavation isolates acquisition.
let candidate:Building|null=null;
for(let ring=0;ring<=12&&!candidate;ring++){
 for(let dy=-ring;dy<=ring&&!candidate;dy++)for(let dx=-ring;dx<=ring&&!candidate;dx++){
  if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
  const x=Math.floor(mother.x)+dx,y=Math.floor(mother.y)+dy;
  candidate=sim.place('stockpile',x,y,mother.bandId);
  if(candidate&&(!sim.world.isWalkable(candidate.centerX,candidate.centerY)||
    !sim.world.sameRegion(mother.x,mother.y,candidate.centerX,candidate.centerY))){
   internal.removeBuilding(candidate);candidate=null;
  }
 }
}
assert(candidate&&candidate.complete&&candidate.ownerBandId===mother.bandId,'Fixture lacks accessible own stockpile');
const pantry=candidate;
for(const p of [mother,father,child]){
 p.x=pantry.centerX;p.y=pantry.centerY;
 assert(p.inventory.total===0&&p.carryCapacity>0);
}
const supplied=24;
if(variant==='hungry-material-only')pantry.store.add('sticks',supplied);
else if(variant==='hungry-poison-only'){
 assert(mother.knownTech.has('plant_lore')&&father.knownTech.has('plant_lore'));
 pantry.store.add('toxic_berries',supplied);
}else if(variant!=='hungry-empty')pantry.store.add('berries',supplied);
if(variant==='hungry-already-supplied'){
 mother.inventory.add('berries',6);
 father.inventory.add('berries',6);
}
assert(pantry.store.total<=pantry.def.storage);
child.needs.hunger=variant==='sated-stocked'||variant==='adult-hungry-stocked'?0:60;
if(variant==='adult-hungry-stocked')mother.needs.hunger=60;
internal.refreshEra();internal.rebuildHashes();
assert.equal(sim.livingPeople().length,3);assert(child.isChild);
assert.equal(feederRole(mother,child,sim.config.childhood,sim.peopleById,sim.config.sightRadius),'parent');
assert.equal(feederRole(father,child,sim.config.childhood,sim.peopleById,sim.config.sightRadius),'parent');
assert.equal(sim.animals.length+sim.nodes.length+sim.trees.length+sim.piles.length,0);
assert(sim.config.needs.hungerRate>0);
assert.equal(sim.buildings.length,1);
assert.equal(pantry.store.count('berries'),['hungry-empty','hungry-material-only','hungry-poison-only'].includes(variant)?0:supplied);
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const snapshot=()=>({tick:sim.time.tick,day:sim.time.day,pantry:{id:pantry.id,berries:pantry.store.count('berries'),contents:pantry.store.entries(),complete:pantry.complete,ownerBandId:pantry.ownerBandId},
 people:[mother,father,child].map(p=>({id:p.id,alive:p.alive,action:p.action,order:p.order,
 target:p.targetPersonId,berries:p.inventory.count('berries'),inventory:p.inventory.entries(),
 health:p.health,needs:{...p.needs}}))});
const before=snapshot(),initial=canonical();
const choices:unknown[]=[];
const meals:{tick:number;actor:number;order:Person['order'];target:Person['targetPersonId'];debit:number;
 hungerBefore:number;hungerAfter:number;childPackBefore:number;childPackAfter:number}[]=[];
const withdrawals:{tick:number;actor:number;order:Person['order'];target:Person['targetBuildingId'];
 item:Person['targetItemId'];ownHunger:number;childHunger:number;debit:number;received:number}[]=[];
const deposits:{tick:number;actor:number;order:Person['order'];target:Person['targetBuildingId'];
 credit:number;debited:number}[]=[];
const unexplainedPantryChanges:{tick:number;actor:number;action:Person['action'];delta:number}[]=[];
const selfMeals:{tick:number;actor:number;order:Person['order'];debit:number;hungerBefore:number;hungerAfter:number}[]=[];
const scoreEvidence:{tick:number;actor:number;ownHunger:number;dependentHunger:number;pantryFood:number;
 carriedFood:number;takeScore:number|null;target:number|null;scores:{id:string;score:number}[]}[]=[];
const previousScores=new Map(lastScores);
let activeParent:Person|null=null;
let takeOffers=0,takeChoices=0,parentScoreCount=0;
let choiceCount=0,feedChoices=0;
const histogram:Record<string,number>={};
const {brain,actionSystem}=internal;
const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem),score=brain.score.bind(brain);
if(mode==='observed'){
 brain.score=function(p,ctx,onResearch){
  const result=score(p,ctx,onResearch);
  if(p===activeParent){
   parentScoreCount++;
   const take=result.scores.find(r=>r.id==='take');
   if(take&&take.score>0)takeOffers++;
   scoreEvidence.push({tick:ctx.time.tick,actor:p.id,ownHunger:p.needs.hunger,
     dependentHunger:ctx.dependentHunger(p),pantryFood:pantry.store.count('berries'),
     carriedFood:p.inventory.count('berries'),takeScore:take?.score??null,
     target:result.found.larderTarget?.id??null,
     scores:result.scores.map(r=>({...r}))});
  }
  return result;
 };
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const order=p.order;
  activeParent=p===mother||p===father?p:null;
  let chosen:ReturnType<Brain['think']>;
  try{chosen=think(p,ctx,allowed);}finally{activeParent=null;}
  choiceCount++;
  if(chosen==='take'&&p!==child&&p.targetBuildingId===pantry.id&&!allowed&&order===null)takeChoices++;
  histogram[chosen??'none']=(histogram[chosen??'none']??0)+1;
  if((chosen==='feed'||chosen==='give')&&p.targetPersonId===child.id&&
   (p===mother||p===father)&&!allowed&&order===null)feedChoices++;
  if(choices.length<256)choices.push({tick:ctx.time.tick,id:p.id,chosen,order,
    allowed:allowed?[...allowed]:null,target:p.targetPersonId,childHunger:child.needs.hunger,
    scores:structuredClone(lastScores.get(p.id)??[])});
  return chosen;
 };
 actionSystem.execute=function(p:Person,ctx:ActionContext){
  const action=p.action,target=p.targetPersonId,building=p.targetBuildingId,item=p.targetItemId,order=p.order,
    berries=p.inventory.count('berries'),hunger=child.needs.hunger,held=child.inventory.count('berries'),
    ownHunger=p.needs.hunger,stored=pantry.store.count('berries');
  execute(p,ctx);
  const delta=pantry.store.count('berries')-stored;
  if(action==='take'&&building===pantry.id&&delta<0)
   withdrawals.push({tick:ctx.tick,actor:p.id,order,target:building,item,ownHunger,childHunger:hunger,
     debit:-delta,received:p.inventory.count('berries')-berries});
  else if(action==='store'&&building===pantry.id&&delta>0)
   deposits.push({tick:ctx.tick,actor:p.id,order,target:building,
     credit:delta,debited:berries-p.inventory.count('berries')});
  else if(delta!==0)
   unexplainedPantryChanges.push({tick:ctx.tick,actor:p.id,action,delta});
  if(action==='eat'&&p!==child&&p.inventory.count('berries')<berries)
   selfMeals.push({tick:ctx.tick,actor:p.id,order,debit:berries-p.inventory.count('berries'),
     hungerBefore:ownHunger,hungerAfter:p.needs.hunger});
  if(p!==child&&action==='give'&&target===child.id&&
    p.inventory.count('berries')<berries){
   meals.push({tick:ctx.tick,actor:p.id,order,target,debit:berries-p.inventory.count('berries'),
    hungerBefore:hunger,hungerAfter:child.needs.hunger,
    childPackBefore:held,childPackAfter:child.inventory.count('berries')});
  }
 };
}
telemetry.reset();telemetry.enable();
// Fixed 180 ticks (three quarters of a day, before daily planning). All
// adults except the self-hunger comparator begin satisfied. No early stop.
const limit=180;
try{
 for(let i=0;i<limit;i++)sim.step();
 const after=snapshot(),final=canonical(),counts=telemetry.snapshot();
 const result={seed,variant,mode,initial,final,before,after,limit,childId:child.id,
  motherId:mother.id,fatherId:father.id,childFeedAt:CHILD_FEED_AT,choiceCount,feedChoices,histogram,
  choices,meals,withdrawals,deposits,unexplainedPantryChanges,selfMeals,scoreEvidence,parentScoreCount,takeOffers,takeChoices,telemetry:counts,
  limitations:'Weaned child, two parents, real accessible band-owned stockpile only, empty initial packs. Actual hunger and health; other need drains neutralized. No natural food, rivals, bandmates or daily planning. Not a survival or nursing test.'};
 return result;
}finally{
 brain.think=think;brain.score=score;actionSystem.execute=execute;
 telemetry.disable();telemetry.reset();
 lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
}
}
