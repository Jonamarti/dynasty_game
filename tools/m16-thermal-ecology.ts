/** Read-only ecological accounting for a fixed 10-year primitive-world pilot.
 * The wrappers call the original mutation once and observe its actual delta.
 * Local stocks are around the founding group's fixed centroid, not proof of
 * access, path reachability, ownership or individual knowledge.
 */
import { writeFileSync } from 'node:fs';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';
import { ResourceNode } from '../src/sim/entities/ResourceNode.ts';
import { Tree } from '../src/sim/entities/Tree.ts';
import { ITEMS } from '../src/sim/entities/Item.ts';
import { checkpointFingerprint } from './checkpoint-fingerprint.ts';
import { toCheckpointRecord } from '../src/sim/persistence/CheckpointRecords.ts';
import assert from 'node:assert/strict';
import {beginBodyEnergyLab,endBodyEnergyLab,bodyEnergyLabRows} from '../src/sim/core/BodyEnergyLab.ts';
import {beginThermalLab,endThermalLab,thermalLabRows} from '../src/sim/core/ThermalLab.ts';
const arm=process.env.THERMAL_ARM;
if(!arm||!['control','reserve','reserve-thermal'].includes(arm))throw new Error('invalid thermal arm');

const seed=process.env.ECOLOGY_SEED;
const bands=Number(process.env.ECOLOGY_BANDS);
if(!seed||![1,3].includes(bands))throw new Error('Invalid experiment arm');
const sim:Simulation=new Simulation({seed,world:{predators:0},population:{bands,peoplePerBand:bands===1?12:4,startingTech:[]},
  knowledge:{conceptionBase:0,trialChance:0}});
if(!sim.player)sim.headlessFocusBand??=sim.livingPeople()[0]?.bandId??null;
telemetry.reset();telemetry.enable();
const founders=sim.livingPeople();
const founderIds=new Set(founders.map(p=>p.id));
const everIds=new Set(founderIds),deadIds=new Set<number>(),techs=new Set<string>();
const deaths:Record<string,number>={};
const origin=checkpointFingerprint(toCheckpointRecord(sim));
if(arm!=='control')beginBodyEnergyLab(founders,{ticksPerDay:sim.config.time.ticksPerDay,hungerRate:sim.config.needs.hungerRate,
 criticalDamage:sim.config.needs.criticalDamage,variableExpenditure:true});
if(arm==='reserve-thermal')beginThermalLab(founders,sim.config.time.ticksPerDay);
const centres=[...new Set(founders.map(p=>p.bandId))].map(id=>{
  const members=founders.filter(p=>p.bandId===id);
  return {band:id,x:members.reduce((n,p)=>n+p.x,0)/members.length,y:members.reduce((n,p)=>n+p.y,0)/members.length};
});
type Counts=Record<string,number>;
function add(m:Counts,key:string,n:number){m[key]=(m[key]??0)+n;}
const flow={nodeGrowth:{} as Counts,nodeHarvest:{} as Counts,treeGrowth:{} as Counts,treeDrop:{} as Counts,treeHarvest:{} as Counts};
const original={regrow:ResourceNode.prototype.regrow,take:ResourceNode.prototype.take,
  day:Tree.prototype.advanceDay,pick:Tree.prototype.pick};
ResourceNode.prototype.regrow=function(...args:Parameters<ResourceNode['regrow']>){
 const before=this.amount;original.regrow.apply(this,args);if(this.amount>before)add(flow.nodeGrowth,this.itemId,this.amount-before);
};
ResourceNode.prototype.take=function(...args:Parameters<ResourceNode['take']>){
 const taken=original.take.apply(this,args);if(taken>0)add(flow.nodeHarvest,this.itemId,taken);return taken;
};
Tree.prototype.advanceDay=function(...args:Parameters<Tree['advanceDay']>){
 const before=this.fruit,result=original.day.apply(this,args),id=this.def.fruitItem;
 if(id&&this.fruit>before)add(flow.treeGrowth,id,this.fruit-before);
 if(id&&this.fruit<before)add(flow.treeDrop,id,before-this.fruit);
 return result;
};
Tree.prototype.pick=function(...args:Parameters<Tree['pick']>){
 const taken=original.pick.apply(this,args);if(this.def.fruitItem&&taken>0)add(flow.treeHarvest,this.def.fruitItem,taken);return taken;
};
const preySpecies=new Set(['deer','boar','hare']);
function foodCount(entries:readonly (readonly [string,number])[],into:Counts){
 for(const [id,n] of entries)if((ITEMS[id]?.nutrition??0)>0||id==='acorn')add(into,id,n);
}
function calories(items:Counts){
 return Object.entries(items).reduce((n,[id,amount])=>n+(id==='toxic_berries'?0:(ITEMS[id]?.nutrition??0)*amount),0);
}
function scanResources(){
 const nodeAmount:Counts={},nodeAvailable:Counts={},nodeCapacity:Counts={},nodeDepleted:Counts={},nodeCount:Counts={};
 for(const n of sim.nodes){const id=n.itemId;
   add(nodeAmount,id,n.amount);add(nodeAvailable,id,Math.floor(n.amount));add(nodeCapacity,id,n.def.maxAmount);
   add(nodeCount,id,1);if(n.depleted)add(nodeDepleted,id,1);
 }
 const treeFruit:Counts={},matureTree:Counts={};let standingTrees=0;
 for(const t of sim.trees){if(!t.standing)continue;standingTrees++;const id=t.def.fruitItem;
  if(!id)continue;add(treeFruit,id,t.fruit);if(t.isMature)add(matureTree,id,1);
 }
 const prey:Counts={},tamedPrey:Counts={},herds=new Map<number,{species:string,n:number}>();
 let potentialMeat=0;
 for(const a of sim.animals){if(!a.alive||!preySpecies.has(a.species))continue;
  if(a.tamedBy!==null){add(tamedPrey,a.species,1);continue;}
  add(prey,a.species,1);potentialMeat+=a.def.meat;
  const h=herds.get(a.herdId)??{species:a.species,n:0};h.n++;herds.set(a.herdId,h);
 }
 const breedingHerds:Counts={},singletons:Counts={};for(const h of herds.values())add(h.n>=2?breedingHerds:singletons,h.species,1);
 return {nodeAmount,nodeAvailable,nodeCapacity,nodeDepleted,nodeCount,treeFruit,matureTree,standingTrees,prey,tamedPrey,potentialMeat,
   breedingHerds,singletons,edgeReserve:{...sim.edgeReserve},
   local:centres.map(c=>{
    const nodes:Counts={},fruit:Counts={},animals:Counts={};
    const near=(o:{x:number,y:number})=>Math.hypot(o.x-c.x,o.y-c.y)<=12;
    for(const n of sim.nodes)if(near(n))add(nodes,n.itemId,Math.floor(n.amount));
    for(const t of sim.trees)if(t.standing&&t.def.fruitItem&&near(t))add(fruit,t.def.fruitItem,t.fruit);
    for(const a of sim.animals)if(a.alive&&a.tamedBy===null&&preySpecies.has(a.species)&&near(a))add(animals,a.species,1);
    return {band:c.band,nodes,fruit,animals};
   })};
}
function observe(){
 const living=sim.livingPeople(),stored:Counts={},carried:Counts={},loose:Counts={};
 for(const b of sim.buildings)if(b.complete&&!b.ruined)foodCount(b.store.entries(),stored);
 for(const p of living)foodCount(p.inventory.entries(),carried);
 for(const pile of sim.piles)foodCount(pile.contents.entries(),loose);
 for(const p of sim.peopleById.values()){
  everIds.add(p.id);for(const tech of p.knownTech)techs.add(tech);
  if(!p.alive&&!deadIds.has(p.id)){deadIds.add(p.id);add(deaths,p.causeOfDeath??'unknown',1);}
 }
 const counters=Object.fromEntries(Object.entries(telemetry.snapshot()).filter(([k])=>/^(animal_|herd_|hunt_|harvest_meat$|compact_food_nutrition_|diet_nutrition_total$|death_|ate_at_source$|hand_capacity_blocked$|eaten_|sheltering$)/.test(k)));
 const energy=bodyEnergyLabRows(),thermal=thermalLabRows();
 assert.ok(energy.every(r=>r.accountingError<1e-5),'energy accounting drift');
 return {arm,energy:{shiverDemand:energy.reduce((n,r)=>n+r.shiverDemand,0),demand:energy.reduce((n,r)=>n+r.demand,0),drawn:energy.reduce((n,r)=>n+r.drawn,0),uncovered:energy.reduce((n,r)=>n+r.uncovered,0)},
  thermal:{enrolled:thermal.length,alive:thermal.filter(r=>r.alive).length,shiverTicks:thermal.reduce((n,r)=>n+r.shiverTicks,0),maxCoreDebt:Math.max(0,...thermal.map(r=>r.maxDebt))},
  day:sim.time.day,tick:sim.time.tick,season:sim.time.season,alive:living.length,
  adults:living.filter(p=>!p.isChild).length,birthsObserved:everIds.size-founderIds.size,deathsObserved:{...deaths},
  viableBands:new Set(living.filter(p=>p.sex==='female'&&!p.isChild&&p.years<45&&living.some(q=>q.bandId===p.bandId&&q.sex==='male'&&!q.isChild)).map(p=>p.bandId)).size,
  criticalHunger:living.filter(p=>p.needs.hunger>=sim.config.needs.criticalThreshold).length,
  stored,carried,loose,availableFoodEnergy:calories(stored)+calories(carried)+calories(loose),
  resources:scanResources(),flows:JSON.parse(JSON.stringify(flow)),counters,techs:[...techs].sort()};
}
const initial=observe();
const daily=[initial],annual=[initial];
const dayTicks=sim.config.time.ticksPerDay,yearTicks=dayTicks*sim.config.time.daysPerSeason*4;
let peak=founders.length;
try{
 for(let step=1;step<=10*yearTicks;step++){
  sim.step();
  if(step%dayTicks!==0)continue;
  const row=observe();daily.push(row);peak=Math.max(peak,row.alive);
  if(step%yearTicks===0){
   annual.push(row);
   const report={seed,bands,arm,origin,energy:row.energy,thermal:row.thermal,year:step/yearTicks,founders:founders.length,alive:row.alive,peak,
    adults:row.adults,births:row.birthsObserved,deaths:row.deathsObserved,viableBands:row.viableBands,
    fish:row.resources.nodeAmount.fish??0,berries:row.resources.nodeAmount.berries??0,
    treeFruit:row.resources.treeFruit,prey:row.resources.prey,breedingHerds:row.resources.breedingHerds,
    edgeReserve:row.resources.edgeReserve,foodEnergy:row.availableFoodEnergy,
    fishRegrowth:row.flows.nodeGrowth.fish??0,fishHarvest:row.flows.nodeHarvest.fish??0,
    berryRegrowth:row.flows.nodeGrowth.berries??0,berryHarvest:row.flows.nodeHarvest.berries??0,
    counters:row.counters,techs:row.techs};
   console.log('ECOLOGY_YEAR '+JSON.stringify(report));
   writeFileSync('thermal-ecology-'+arm+'.json',JSON.stringify({seed,bands,arm,origin,centres,complete:step===10*yearTicks,initial,annual,daily},null,2));
  }
 }
}finally{endThermalLab();endBodyEnergyLab();ResourceNode.prototype.regrow=original.regrow;ResourceNode.prototype.take=original.take;
 Tree.prototype.advanceDay=original.day;Tree.prototype.pick=original.pick;}
