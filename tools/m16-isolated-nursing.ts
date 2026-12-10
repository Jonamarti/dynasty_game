/** #182: controlled autonomous nursing experiment. No production edits or forced
 * actions, no need resets or synthetic food additions during observation. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import {RNG} from '../src/sim/core/RNG.ts';
import {Person} from '../src/sim/entities/Person.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import {NURSING_HUNGER,NURSING_THIRST,NURSE_TICKS,nurslingHungerFactor,cryOf} from '../src/sim/ai/Nursing.ts';
import {isNursling,isLactating} from '../src/sim/entities/LifeStage.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

import type {TrialMode} from './m16-isolated-sowing.ts';
export const NURSING_SEEDS=['feed-parent','m16-care-1','m16-care-2'] as const;
export const NURSING_VARIANTS=['hungry','thirsty','sated-short','recurring'] as const;
export function runNursingTrial(seed:typeof NURSING_SEEDS[number],variant:typeof NURSING_VARIANTS[number],mode:TrialMode){
 assert(!telemetry.isEnabled(),'Fixture requires an isolated telemetry session');
const sim=new Simulation({seed,
 world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
 wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,fishingSpots:0,treeDensity:0},
 population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:['plant_lore']},
 // Hunger rate and actual feeding physiology remain default. The other
 // need drains and night-sleep drive are neutralized for this short assay.
 needs:{fatigueRate:0,circadianAmplitude:0,coldRate:0,companyRate:0},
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
child.age=0.25*child.daysPerYear;child.motherId=mother.id;child.fatherId=father.id;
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
// The baby is already held, a valid physical prerequisite for this assay.
// Test carrying/pickup and wet nursing separately. Do not alter needs per tick.
assert(sim.config.childhood.carryBaby);
assert.equal(mother.armsTaken,0);
child.carriedBy=mother.id;
mother.armsTaken=1;
child.needs.hunger=variant==='hungry'?60:0;
child.needs.thirst=variant==='thirsty'?60:0;
internal.refreshEra();internal.rebuildHashes();
assert.equal(sim.livingPeople().length,3);
assert(isNursling(child,sim.config.childhood));
assert(isLactating(mother,sim.peopleById,sim.config.childhood));
assert(!isLactating(father,sim.peopleById,sim.config.childhood));
assert.equal(sim.animals.length+sim.nodes.length+sim.trees.length+sim.piles.length+sim.buildings.length,0);
assert(sim.config.needs.hungerRate>0&&sim.config.needs.thirstRate>0);
assert(sim.config.motivation.urgentNursing);
const factor=nurslingHungerFactor(sim.config.childhood.feedsPerDay,sim.config.time.ticksPerDay,sim.config.needs.hungerRate);
assert(Number.isFinite(factor)&&factor>0);
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const snapshot=()=>({tick:sim.time.tick,day:sim.time.day,
 people:[mother,father,child].map(p=>({id:p.id,alive:p.alive,action:p.action,order:p.order,
 target:p.targetPersonId,carriedBy:p.carriedBy,armsTaken:p.armsTaken,
 lastNursedTick:p.lastNursedTick,inventory:p.inventory.entries(),health:p.health,needs:{...p.needs}})),
 cry:cryOf(child)});
const before=snapshot(),initial=canonical();
const choices:unknown[]=[];
const sessions:{tick:number;actor:number;action:Person['action'];order:Person['order'];target:Person['targetPersonId'];
 cry:number;hungerBefore:number;hungerAfter:number;thirstBefore:number;thirstAfter:number;
 maternalHungerBefore:number;maternalHungerAfter:number;childPack:ReturnType<Person['inventory']['entries']>}[]=[];
let choiceCount=0,nurseChoices=0,cryTicks=0,maxHunger=child.needs.hunger,maxThirst=child.needs.thirst;
const histogram:Record<string,number>={};
const {brain,actionSystem}=internal;
const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
const previousScores=new Map(lastScores);
if(mode==='observed'){
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const order=p.order,chosen=think(p,ctx,allowed);
  choiceCount++;
  histogram[chosen??'none']=(histogram[chosen??'none']??0)+1;
  if(chosen==='nurse'&&p===mother&&p.targetPersonId===child.id&&order===null)nurseChoices++;
  if(choices.length<256||chosen==='nurse')choices.push({tick:ctx.time.tick,id:p.id,chosen,order,
    allowed:allowed?[...allowed]:null,target:p.targetPersonId,childHunger:child.needs.hunger,
    childThirst:child.needs.thirst,cry:cryOf(child),scores:structuredClone(lastScores.get(p.id)??[])});
  return chosen;
 };
 actionSystem.execute=function(p:Person,ctx:ActionContext){
  const action=p.action,target=p.targetPersonId,order=p.order,
    last=child.lastNursedTick,hunger=child.needs.hunger,thirst=child.needs.thirst,
    maternalHunger=p.needs.hunger,cry=cryOf(child);
  execute(p,ctx);
  if(child.lastNursedTick!==last){
   sessions.push({tick:ctx.tick,actor:p.id,action,order,target,cry,
    hungerBefore:hunger,hungerAfter:child.needs.hunger,
    thirstBefore:thirst,thirstAfter:child.needs.thirst,
    maternalHungerBefore:maternalHunger,maternalHungerAfter:p.needs.hunger,
    childPack:child.inventory.entries()});
  }
 };
}
telemetry.reset();telemetry.enable();
// The three short assays end before a newborn beginning at zero can reach
// the normal hunger cry threshold. The recurrent assay spans three quarters
// of one simulation day, with both hunger and thirst running naturally.
const limit=variant==='recurring'?180:20;
assert(20<sim.config.time.ticksPerDay/sim.config.childhood.feedsPerDay-NURSE_TICKS);
try{
 for(let i=0;i<limit;i++){
  sim.step();
  if(cryOf(child)>0)cryTicks++;
  maxHunger=Math.max(maxHunger,child.needs.hunger);
  maxThirst=Math.max(maxThirst,child.needs.thirst);
 }
 const after=snapshot(),final=canonical(),counts=telemetry.snapshot();
 const result={seed,variant,mode,initial,final,before,after,limit,childId:child.id,
  motherId:mother.id,fatherId:father.id,nurseTicks:NURSE_TICKS,hungerThreshold:NURSING_HUNGER,
  thirstThreshold:NURSING_THIRST,factor,choiceCount,nurseChoices,cryTicks,maxHunger,maxThirst,
  histogram,choices,sessions,sessionCount:telemetry.get('nursing_sessions'),telemetry:counts,
  limitations:'One healthy nursing mother and infant already held, no external threats; actual hunger and thirst rates, normal lactation factor; unrelated needs neutralized. No work interruption, wet nursing, movement to shelter or long-term family survival claim.'};
 return result;
}finally{
 brain.think=think;actionSystem.execute=execute;
 telemetry.disable();telemetry.reset();
 lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
}
}
