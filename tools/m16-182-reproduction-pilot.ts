/** #182: five-couple controlled autonomous reproduction cohort.
 * All preparation precedes observation. Real engine steps, night roof
 * sampling, fertility rolls, gestation, and birth registration. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import {RNG} from '../src/sim/core/RNG.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import type {Building} from '../src/sim/entities/Building.ts';
import {foundBand,FOUNDING_ACQUAINTANCE} from '../src/sim/systems/Founding.ts';
import {gestationDays,LifeSystem,type LifeContext,isUnderRoof} from '../src/sim/systems/LifeSystem.ts';
import {houseInteriorTiles,applyHouseWalls} from '../src/sim/world/HouseInterior.ts';
import {Brain,type BrainContext} from '../src/sim/ai/Brain.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

const seeds=Array.from({length:8},(_,i)=>'m16-family-'+(i+1));
const [seed,variant,mode,output]=process.argv.slice(2).filter(s=>s!=='--');
assert(seed&&seeds.includes(seed));assert(variant==='private-homes'||variant==='no-roof');
assert(mode==='clean'||mode==='observed');assert(output);
const sim=new Simulation({seed,
 world:{width:96,height:96,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
 wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
 fishingSpots:0,treeDensity:0},
 population:{bands:1,peoplePerBand:2,startingTech:['plant_lore']},
 // This is a physiological ablation, NOT proof of autonomous procurement.
 // Keep fatigue, circadian rhythm, and night sleep at their normal values.
 // Zero unrelated need drains from startup, not per-tick state resets.
 needs:{hungerRate:0,thirstRate:0,coldRate:0,companyRate:0},
 disabledModules:[...MODULE_IDS],
});
assert.equal(sim.bands.length,1);assert.equal(sim.livingPeople().length,2);
assert.equal(sim.config.population.conceptionChance,0.12);
assert(sim.config.needs.fatigueRate>0&&sim.config.needs.circadianAmplitude>0&&sim.config.motivation.nightSleep);
const band=sim.bands[0]!;
const internal=sim as unknown as {
 brain:Brain;lifeSystem:LifeSystem;refreshEra():void;rebuildHashes():void;
 removeAnimal(a:Simulation['animals'][number],counter:string):void;
 removeBuilding(b:Simulation['buildings'][number]):void;
 removeTree(t:Simulation['trees'][number]):void;
 removePile(p:Simulation['piles'][number]):void;
};
for(const a of [...sim.animals])internal.removeAnimal(a,'lab_fixture_removed_transport_animal');
for(const b of [...sim.buildings])internal.removeBuilding(b);
for(const t of [...sim.trees])internal.removeTree(t);
for(const p of [...sim.piles])internal.removePile(p);
sim.nodes=[];sim.nodesById.clear();
// Use the ordinary founding family builder with room=2 exactly four more
// times; it produces married, childless pairs through the real social path.
for(let i=1;i<5;i++){
 const family=foundBand(band,2,sim.foundingContext(new RNG(seed+':founder-pair:'+i)));
 assert.equal(family.people.length,2);assert.equal(family.households.length,1);
 for(const p of family.people){sim.people.push(p);sim.peopleById.set(p.id,p);}
 for(const h of family.households){sim.households.push(h);sim.householdsById.set(h.id,h);}
}
assert.equal(sim.people.length,10);assert.equal(sim.households.length,5);
const ctx=sim.foundingContext(new RNG(seed+':acquaintance'));
for(const a of sim.people)for(const b of sim.people)if(a!==b&&a.householdId!==b.householdId){
 ctx.social.introduce(a,b);ctx.relationships.addFamiliarity(a.id,b.id,FOUNDING_ACQUAINTANCE,0);
}
const couples=sim.households.map(h=>{
 const members=h.memberIds.map(id=>sim.peopleById.get(id)!);
 assert.equal(members.length,2);
 const mother=members.find(p=>p.sex==='female'),father=members.find(p=>p.sex==='male');
 assert(mother&&father&&mother.spouseId===father.id&&father.spouseId===mother.id);
 return {household:h,mother,father,home:null as Building|null};
});
for(const p of sim.people){
 p.age=25*p.daysPerYear;p.lastBirthDay=-9999;p.pregnant=false;p.gestationLeft=0;p.pregnantBy=null;
 p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.workedTicks=0;p.job=null;
 p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
 p.knownTech.add('plant_lore');
 for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
 p.needs.hunger=p.needs.thirst=p.needs.fatigue=p.needs.cold=p.needs.company=0;
 p.health=100;
 assert(!p.isChild&&p.childIds.length===0&&p.lifespanDays>p.age);
}
for(const c of couples)assert(c.mother.canBearChildren);
internal.rebuildHashes();internal.refreshEra();
// Find five physically valid, nonoverlapping walled-house footprints on
// the camp's region. Plan the same footprints in both arms before the
// treatments diverge. No seed selection or changing layout mid-run.
const anchor={x:Math.floor(band.homeX),y:Math.floor(band.homeY)};
function placeNearCamp(id:string):Building {
 for(let ring=0;ring<=30;ring++){
  for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){
   if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
   const b=sim.place(id,anchor.x+dx,anchor.y+dy,band.id);
   if(!b)continue;
   if(sim.world.sameRegion(band.homeX,band.homeY,b.centerX,b.centerY))return b;
   internal.removeBuilding(b);
  }
 }
 throw Error('Fixture unavailable: '+id+' footprint near camp');
}
for(const c of couples)c.home=placeNearCamp('mud_hut');
const pantry=placeNearCamp('stockpile');
assert(pantry.complete&&pantry.def.storage>=24);
pantry.store.add('berries',24);
const assigned:{household:number;mother:number;father:number;house:number;motherPosition:{x:number;y:number};fatherPosition:{x:number;y:number}}[]=[];
for(const c of couples){
 const h=c.home!;
 assert(h.def.interior&&h.def.places!==undefined&&h.def.places>=2);
 const tiles=houseInteriorTiles(h);
 assert(tiles.length>=2);
 c.mother.x=tiles[0]!.x;c.mother.y=tiles[0]!.y;
 c.father.x=tiles[1]!.x;c.father.y=tiles[1]!.y;
 assigned.push({household:c.household.id,mother:c.mother.id,father:c.father.id,house:h.id,
  motherPosition:tiles[0],fatherPosition:tiles[1]});
 if(variant==='private-homes'){
  for(const [id,count] of Object.entries(h.def.materials))h.delivered.add(id,count);
  assert(h.addWork(h.def.workTicks));
  c.household.homeBuildingId=h.id;
  h.store.add('berries',24);
 }else c.household.homeBuildingId=null;
}
internal.rebuildHashes();
if(variant==='private-homes'){
 for(const c of couples){
  const h=c.home!;
  applyHouseWalls(sim.world,h,band,sim.peopleHash,true);
  assert(h.complete&&!h.ruined&&h.wallsApplied);
  assert(isUnderRoof(h,c.mother.x,c.mother.y)&&isUnderRoof(h,c.father.x,c.father.y));
  assert(sim.world.isWalkable(c.mother.x,c.mother.y)&&sim.world.isWalkable(c.father.x,c.father.y));
 }
}else{
 // Remove the EMPTY plans, not finished houses, so the control receives no
 // construction-material windfall; still give it the same food stock.
 for(const c of couples){
  internal.removeBuilding(c.home!);
  c.home=null;
 }
 // Real separate stockpiles hold the identical 120 additional berries.
 for(let i=0;i<5;i++)placeNearCamp('stockpile').store.add('berries',24);
}
internal.rebuildHashes();
assert.equal(sim.livingPeople().length,10);
assert.equal(sim.animals.length+sim.nodes.length+sim.trees.length+sim.piles.length,0);
assert.equal(sim.buildings.filter(b=>b.complete&&b.def.shelter>0).length,variant==='private-homes'?5:0);
assert.equal(sim.buildings.reduce((n,b)=>n+b.store.count('berries'),0),144);
assert(couples.every(c=>c.mother.order===null&&c.father.order===null));
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const snapshot=()=>({tick:sim.time.tick,day:sim.time.day,living:sim.livingPeople().length,
 people:sim.people.map(p=>({id:p.id,alive:p.alive,sex:p.sex,age:p.age,spouse:p.spouseId,
  mother:p.motherId,father:p.fatherId,household:p.householdId,x:p.x,y:p.y,action:p.action,
  order:p.order,health:p.health,needs:{...p.needs},pregnant:p.pregnant,pregnantBy:p.pregnantBy,
  gestationLeft:p.gestationLeft,lastBirthDay:p.lastBirthDay,children:[...p.childIds]})),
 homes:sim.households.map(h=>({id:h.id,home:h.homeBuildingId})),
 roofs:sim.buildings.filter(b=>b.complete&&!b.ruined&&b.def.shelter>0).map(b=>b.id)});
const initial=canonical(),before=snapshot();
const {lifeSystem:life,brain}=internal;
type ConceptionInternals={tryConceive(mother:Person,ctx:LifeContext):void};
const reproductive=life as unknown as ConceptionInternals;
const conceive=reproductive.tryConceive.bind(life),daily=life.daily.bind(life),think=brain.think.bind(brain);
assert.equal(typeof conceive,'function');
const attempts:unknown[]=[],nights:unknown[]=[],births:unknown[]=[],pregnancies:unknown[]=[];
const choices:Record<string,number>={};
let sharedRoofNights=0,assignedRoofNights=0,privateAssignedRoofNights=0,sharedEligibleAttempts=0,sharedExpectedRolls=0;
const counters=['conception_attempt','conception_expected_rolls','conception_roll_miss','conception_no_roof',
 'conception','conception_block_spacing','conception_block_partner','conception_block_health','conception_block_hunger'] as const;
if(mode==='observed'){
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const chosen=think(p,ctx,allowed);
  if(p.order===null&&(chosen==='sleep'||chosen==='rest'))choices[chosen]=(choices[chosen]??0)+1;
  return chosen;
 };
 reproductive.tryConceive=function(mother:Person,ctx:LifeContext){
  const husband=mother.spouseId===null?undefined:ctx.peopleById.get(mother.spouseId);
  const ownRoof=ctx.roofTonight.get(mother.id)??null;
  const otherRoof=husband?ctx.roofTonight.get(husband.id)??null:null;
  const shared=ownRoof!==null&&ownRoof===otherRoof;
  const pre=counters.map(k=>telemetry.get(k));
  conceive(mother,ctx);
  const measured=Object.fromEntries(counters.map((k,i)=>[k,telemetry.get(k)-pre[i]!]));
  if(shared&&measured.conception_attempt>0){
   sharedEligibleAttempts+=measured.conception_attempt;sharedExpectedRolls+=measured.conception_expected_rolls;
  }
  attempts.push({tick:ctx.tick,day:ctx.day,mother:mother.id,father:husband?.id??null,
   ownRoof,otherRoof,shared,health:mother.health,hunger:mother.needs.hunger,
   measured,pregnant:mother.pregnant,gestationLeft:mother.gestationLeft});
 };
 life.daily=function(people:Person[],ctx:LifeContext){
  const prior=new Set(people.map(p=>p.id));
  const pregnantBefore=new Map(couples.map(c=>[c.mother.id,c.mother.pregnant]));
  for(const c of couples){
   const a=ctx.roofTonight.get(c.mother.id)??null,b=ctx.roofTonight.get(c.father.id)??null;
   const shared=a!==null&&a===b,assignedRoof=assigned.find(h=>h.mother===c.mother.id)!.house;
   const present=shared?people.filter(p=>p.alive&&ctx.roofTonight.get(p.id)===a).map(p=>p.id):[];
   const house=shared?sim.buildingsById.get(a!):null;
   const awakeOutsiders=house?people.filter(p=>p.alive&&p.id!==c.mother.id&&p.id!==c.father.id&&
    p.action!=='sleep'&&isUnderRoof(house,p.x,p.y)).map(p=>p.id):[];
   if(shared)sharedRoofNights++;
   if(shared&&a===assignedRoof){assignedRoofNights++;if(!awakeOutsiders.length)privateAssignedRoofNights++;}
   nights.push({tick:ctx.tick,day:ctx.day,mother:c.mother.id,father:c.father.id,
    ownRoof:a,otherRoof:b,shared,assignedRoof,present,awakeOutsiders,
    motherAction:c.mother.action,fatherAction:c.father.action,
    motherHealth:c.mother.health,fatherHealth:c.father.health,
    motherHunger:c.mother.needs.hunger,fatherHunger:c.father.needs.hunger,
    pregnant:c.mother.pregnant});
  }
  daily(people,ctx);
  for(const c of couples)if(!pregnantBefore.get(c.mother.id)&&c.mother.pregnant)
   pregnancies.push({tick:ctx.tick,day:ctx.day,mother:c.mother.id,father:c.mother.pregnantBy,gestationLeft:c.mother.gestationLeft});
  for(const p of people)if(!prior.has(p.id))births.push({tick:ctx.tick,day:ctx.day,id:p.id,
   mother:p.motherId,father:p.fatherId,household:p.householdId,age:p.age});
 };
}
const gestation=gestationDays(couples[0]!.mother);
assert.equal(gestation,10);
const days=gestation*3,limit=days*sim.config.time.ticksPerDay;
telemetry.reset();telemetry.enable();
try{
 for(let i=0;i<limit;i++)sim.step();
 const after=snapshot(),final=canonical(),counts=telemetry.snapshot();
 const result={seed,variant,mode,initial,final,before,after,assigned,days,gestation,limit,
  conceptionChance:sim.config.population.conceptionChance,attempts,nights,births,pregnancies,choices,
  sharedRoofNights,assignedRoofNights,privateAssignedRoofNights,sharedEligibleAttempts,sharedExpectedRolls,
  telemetry:counts,limitations:'Five real founded pairs, age 25, initial homes assigned or absent. Zero unrelated need drains including hunger/thirst; food stocked but acquisition and survival deliberately excluded. Normal fatigue, night sleep, fertility and life cycle. Daily planning and core social AI still active; houses are band-owned, privacy measured not forced.'};
 writeFileSync(output,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({seed,variant,mode,initial,final,days,limit,living:after.living,
  sharedRoofNights,assignedRoofNights,privateAssignedRoofNights,sharedEligibleAttempts,sharedExpectedRolls,
  births:births.length,pregnancies:pregnancies.length,telemetry:counts}));
}finally{telemetry.disable();telemetry.reset();}
