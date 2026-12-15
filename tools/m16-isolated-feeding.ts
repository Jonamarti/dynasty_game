/** #182: controlled child-feeding experiment. No production edits or forced
 * actions, no need resets or synthetic food additions during observation. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import {RNG} from '../src/sim/core/RNG.ts';
import {Person} from '../src/sim/entities/Person.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import {CHILD_FEED_AT,feederRole} from '../src/sim/ai/Feeding.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

export const FEEDING_SEEDS=['feed-parent','m16-care-1','m16-care-2'] as const;
export type FeedingSeed=typeof FEEDING_SEEDS[number];
export type FeedingVariant='hungry-stocked'|'hungry-empty'|'sated-stocked';
import type {TrialMode} from './m16-isolated-sowing.ts';

export function runFeedingTrial(seed:FeedingSeed,variant:FeedingVariant,mode:TrialMode) {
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
const supplied=Math.min(6,mother.carryCapacity);
assert(supplied>=2);
if(variant!=='hungry-empty')mother.inventory.add('berries',supplied);
child.needs.hunger=variant==='sated-stocked'?0:60;
internal.refreshEra();internal.rebuildHashes();
assert.equal(sim.livingPeople().length,3);assert(child.isChild);
assert.equal(feederRole(mother,child,sim.config.childhood,sim.peopleById,sim.config.sightRadius),'parent');
assert.equal(feederRole(father,child,sim.config.childhood,sim.peopleById,sim.config.sightRadius),'parent');
assert.equal(sim.animals.length+sim.nodes.length+sim.trees.length+sim.piles.length+sim.buildings.length,0);
assert(sim.config.needs.hungerRate>0);
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const snapshot=()=>({tick:sim.time.tick,day:sim.time.day,
 people:[mother,father,child].map(p=>({id:p.id,alive:p.alive,action:p.action,order:p.order,
 target:p.targetPersonId,berries:p.inventory.count('berries'),inventory:p.inventory.entries(),
 health:p.health,needs:{...p.needs}}))});
const before=snapshot(),initial=canonical();
const choices:unknown[]=[];
const meals:{tick:number;actor:number;order:Person['order'];target:Person['targetPersonId'];
 debit:number;hungerBefore:number;hungerAfter:number;childPackBefore:number;childPackAfter:number}[]=[];
let choiceCount=0,feedChoices=0;
const histogram:Record<string,number>={};
const previousScores=new Map(lastScores);
const {brain,actionSystem}=internal;
const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
if(mode==='observed'){
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const order=p.order,chosen=think(p,ctx,allowed);
  choiceCount++;
  histogram[chosen??'none']=(histogram[chosen??'none']??0)+1;
  if((chosen==='feed'||chosen==='give')&&p.targetPersonId===child.id&&
   (p===mother||p===father)&&!allowed&&order===null)feedChoices++;
  if(choices.length<256)choices.push({tick:ctx.time.tick,id:p.id,chosen,order,
    allowed:allowed?[...allowed]:null,target:p.targetPersonId,childHunger:child.needs.hunger,
    scores:structuredClone(lastScores.get(p.id)??[])});
  return chosen;
 };
 actionSystem.execute=function(p:Person,ctx:ActionContext){
  const action=p.action,target=p.targetPersonId,order=p.order,
    berries=p.inventory.count('berries'),hunger=child.needs.hunger,held=child.inventory.count('berries');
  execute(p,ctx);
  if(p!==child&&action==='give'&&target===child.id&&
    p.inventory.count('berries')<berries){
   meals.push({tick:ctx.tick,actor:p.id,order,target,debit:berries-p.inventory.count('berries'),
    hungerBefore:hunger,hungerAfter:child.needs.hunger,
    childPackBefore:held,childPackAfter:child.inventory.count('berries')});
  }
 };
}
telemetry.reset();telemetry.enable();
// Fixed 120-tick observation (8 normal 15-tick giving lengths, half a day).
// No early-success stop: all variants accrue equal hunger and opportunity.
const limit=120;
try{
 for(let i=0;i<limit;i++)sim.step();
 const after=snapshot(),final=canonical(),counts=telemetry.snapshot();
 const result={seed,variant,mode,initial,final,before,after,limit,childId:child.id,
  motherId:mother.id,fatherId:father.id,childFeedAt:CHILD_FEED_AT,choiceCount,feedChoices,histogram,
  choices,meals,telemetry:counts,
  limitations:'One weaned child, two parents, safe camp, food initially carried rather than stored; actual hunger and health; other need drains neutralized. No wild food, rivals, other bandmates or daily planning interval. Not a long-term survival or nursing test.'};
 return result;
}finally{
 brain.think=think;actionSystem.execute=execute;
 telemetry.disable();telemetry.reset();
 lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
}
}
