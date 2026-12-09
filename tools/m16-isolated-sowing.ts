/** #182: first controlled autonomous farming experiment.
 * Only preparation changes state. The measured interval uses Simulation.step,
 * no orders, forced choices, score edits, or per-tick need resets. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import {SOW_SEED,SOW_TICKS} from '../src/sim/entities/Field.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import type {Building} from '../src/sim/entities/Building.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

export const SOWING_SEEDS=['farming-test','m16-farm-1','m16-farm-2'] as const;
export type SowingSeed=typeof SOWING_SEEDS[number];
export type SowingVariant='eligible'|'no-seed'|'no-knowledge';
export type TrialMode='clean'|'observed';

export function prepareFarmScene(seed:SowingSeed,variant:SowingVariant) {
 assert(!telemetry.isEnabled(),'Fixture requires an isolated telemetry session');
 const sim=new Simulation({
 seed,
 world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0},
 population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:['plant_lore','grinding','farming']},
 needs:{hungerRate:0,thirstRate:0,fatigueRate:0,circadianAmplitude:0,coldRate:0,companyRate:0},
 motivation:{nightSleep:false},
 disabledModules:[...MODULE_IDS],
});
assert.equal(sim.bands.length,1);
assert.equal(sim.livingPeople().length,2);
assert(sim.livingPeople().every(p=>!p.isChild));
// Transport animals have a separate spawn pass; remove them only in this prepared fixture.
assert(!sim.animals.some(a=>a.def.predator));
assert(!sim.nodes.some(n=>n.itemId==='grain'));
const [farmer,partner]=sim.livingPeople() as [Person,Person];
const internals=sim as unknown as {
 brain:Brain;actionSystem:ActionSystem;refreshEra():void;removeBuilding(b:Building):void;
 removeAnimal(a:Simulation['animals'][number],counter:string):void;rebuildHashes():void;
};
for(const a of [...sim.animals])internals.removeAnimal(a,'lab_fixture_removed_transport_animal');
internals.rebuildHashes();
assert.equal(sim.animals.length,0);
// A supplied field is the prerequisite to sowing, not evidence that the
// planner can originate a field project. Test the latter separately.
for(const b of [...sim.buildings])internals.removeBuilding(b);
internals.refreshEra();
let field:Building|null=null;
for(let ring=0;ring<=18&&!field;ring++){
 for(let dy=-ring;dy<=ring&&!field;dy++)for(let dx=-ring;dx<=ring&&!field;dx++){
  if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
  const x=Math.floor(farmer.x)+dx,y=Math.floor(farmer.y)+dy;
  field=sim.place('field',x,y,farmer.bandId);
  if(field&&!sim.world.sameRegion(farmer.x,farmer.y,field.centerX,field.centerY)){
   internals.removeBuilding(field);field=null;
  }
 }
}
assert(field&&field.crop,'Fixture unavailable: no valid reachable arable plot');
const plot=field;
assert(plot.addWork(plot.def.workTicks),'Fixture field could not be completed');
assert(!sim.soilReport(plot).spent&&plot.crop!.isFallow);
assert(sim.world.isWalkable(plot.centerX,plot.centerY));
for(const p of [farmer,partner]){
 p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.workedTicks=0;
 p.x=plot.centerX;p.y=plot.centerY;p.job=null;
 for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
 p.needs.hunger=p.needs.thirst=p.needs.fatigue=p.needs.cold=p.needs.company=0;
 p.health=100;
 p.pregnant=false;
 if(variant==='no-knowledge')p.knownTech.delete('farming');
}
if(variant!=='no-seed')farmer.inventory.add('grain',SOW_SEED);
internals.refreshEra();
assert(farmer.inventory.total<farmer.carryCapacity,'Fixture seed load occupies all hands');
assert.equal(farmer.knownTech.has('farming'),variant!=='no-knowledge');
assert(sim.time.growth>0,'Fixture season unavailable');
return {sim,plot,farmer,partner,internals};
}

export function runSowingTrial(seed:SowingSeed,variant:SowingVariant,mode:TrialMode) {
const {sim,plot,internals}=prepareFarmScene(seed,variant);
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const snapshot=()=>({tick:sim.time.tick,day:sim.time.day,crop:{...plot.crop!},soil:sim.soilReport(plot),
 people:sim.livingPeople().map(p=>({id:p.id,action:p.action,order:p.order,grain:p.inventory.count('grain'),
   health:p.health,needs:{...p.needs},knownFarming:p.knownTech.has('farming'),capacity:p.carryCapacity}))});
const initial=canonical(),before=snapshot();
const choices:unknown[]=[];
const effects: {tick:number;actor:number;action:Person['action'];order:Person['order'];
 target:Person['targetBuildingId'];seedBefore:number;seedAfter:number;seedDebit:number;
 workBefore:number;soilBefore:number;soilAfter:number}[]=[];
let choiceCount=0,sowChoices=0,workTicks=0;
const histogram:Record<string,number>={};
const previousScores=new Map(lastScores);
const {brain,actionSystem}=internals;
const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
if(mode==='observed'){
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const order=p.order,chosen=think(p,ctx,allowed);
  choiceCount++;
  histogram[chosen??'none']=(histogram[chosen??'none']??0)+1;
  if(chosen==='sow'&&p.targetBuildingId===plot.id&&!allowed&&order===null)sowChoices++;
  if(choices.length<256||chosen==='sow')choices.push({tick:ctx.time.tick,id:p.id,chosen,order,
    allowed:allowed?[...allowed]:null,target:p.targetBuildingId,grain:p.inventory.count('grain'),
    needs:{...p.needs},scores:structuredClone(lastScores.get(p.id)??[])});
  return chosen;
 };
 actionSystem.execute=function(p:Person,ctx:ActionContext){
  const target=p.targetBuildingId,action=p.action,order=p.order,grain=p.inventory.count('grain');
  const stage=plot.crop!.stage,worked=p.workedTicks,soil=sim.soilReport(plot).organic;
  execute(p,ctx);
  if(action==='sow'&&target===plot.id){
   if(p.workedTicks>worked)workTicks++;
   if(stage==='fallow'&&!plot.crop!.isFallow){
    effects.push({tick:ctx.tick,actor:p.id,action,order,target,seedBefore:grain,
     seedAfter:p.inventory.count('grain'),seedDebit:grain-p.inventory.count('grain'),
     workBefore:worked,soilBefore:soil,soilAfter:sim.soilReport(plot).organic});
   }
  }
 };
}
telemetry.reset();telemetry.enable();
const limit=SOW_TICKS*8;
try{
 // Stop on the first actual sowing, or at the predeclared bound.
 for(let i=0;i<limit&&plot.crop!.isFallow;i++)sim.step();
 const after=snapshot(),final=canonical(),counts=telemetry.snapshot();
 const result={seed,variant,mode,initial,final,before,after,limit,choiceCount,sowChoices,
   workTicks,histogram,choices,effects,telemetry:counts,
   limitations:'Prepared plot, two adults, supplies in hands, unrelated need rates zero, no hostile fauna or immigration, five registered modules disabled. Other core systems and daily planning remain active. Not a test of field initiation, growth or reaping.'};
 return result;
}finally{
 brain.think=think;actionSystem.execute=execute;
 telemetry.disable();telemetry.reset();
 lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
}
}
