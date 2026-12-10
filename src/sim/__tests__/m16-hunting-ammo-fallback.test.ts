/** #204: unloaded ranged weapon must not block an otherwise viable autonomous hunt.
 * Reuse the predeclared #182 moving-quarry fixture. Manual refusal is separate.
 * No change to hit chance, seed, quarry or physical ammo rules. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {MODULE_IDS} from '../core/SimulationModules.ts';
import {RNG} from '../core/RNG.ts';
import {Animal} from '../entities/Animal.ts';
import type {Building} from '../entities/Building.ts';
import type {Person} from '../entities/Person.ts';
import {Brain,type BrainContext,lastScores} from '../ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../systems/ActionSystem.ts';
import {PlaceMemory} from '../social/PlaceMemory.ts';
import {weaponItemOf} from '../knowledge/Tech.ts';
import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts';
import {stableJson} from '../../../tools/checkpoint-fingerprint.ts';
import {telemetry} from '../core/Telemetry.ts';

const SEEDS=['hunters','m16-hunt-1','m16-hunt-2'] as const;
const VARIANTS=['bare','spear','bow-loaded','bow-empty','bow-empty-spear','no-prey','urgent-thirst','manual-empty'] as const;
type Seed=typeof SEEDS[number];
type Variant=typeof VARIANTS[number];
const PRODUCTS=['meat','hide','fat'] as const;
type Product=typeof PRODUCTS[number];

function trial(seed:Seed,variant:Variant,observed:boolean){
 assert(!telemetry.isEnabled());
 const sim=new Simulation({seed,
  world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0,regrowthRate:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:['cordage','hafting','spear','bow']},
  needs:{hungerRate:0,thirstRate:0,fatigueRate:0,circadianAmplitude:0,coldRate:0,companyRate:0,spoilRate:0},
  motivation:{nightSleep:false},disabledModules:[...MODULE_IDS]});
 const internal=sim as unknown as {
  brain:Brain;actionSystem:ActionSystem;refreshEra():void;rebuildHashes():void;
  removeAnimal(a:Simulation['animals'][number],counter:string):void;
  removeBuilding(b:Building):void;
  removeTree(t:Simulation['trees'][number]):void;
  removePile(p:Simulation['piles'][number]):void;
 };
 const members=sim.livingPeople(),origin=members[0]!;
 assert.equal(members.length,2);
 for(const a of [...sim.animals])internal.removeAnimal(a,'lab_fixture_removed_transport_animal');
 for(const b of [...sim.buildings])internal.removeBuilding(b);
 for(const t of [...sim.trees])internal.removeTree(t);
 for(const p of [...sim.piles])internal.removePile(p);
 sim.nodes=[];sim.nodesById.clear();
 const bank={x:origin.x,y:origin.y};
 assert(sim.world.isWalkable(bank.x,bank.y)&&!sim.world.isWater(bank.x,bank.y));
 const candidates:{x:number;y:number}[]=[];
 for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
  const x=Math.floor(bank.x)+dx,y=Math.floor(bank.y)+dy,d=Math.hypot(x-bank.x,y-bank.y);
  if(d<1.1||d>3||!sim.world.inBounds(x,y)||!sim.world.isWalkable(x,y)||sim.world.isWater(x,y))continue;
  if(sim.world.sameRegion(bank.x,bank.y,x,y))candidates.push({x,y});
 }
 candidates.sort((a,b)=>Math.hypot(a.x-bank.x,a.y-bank.y)-Math.hypot(b.x-bank.x,b.y-bank.y)||a.y-b.y||a.x-b.x);
 const spot=candidates[0];assert(spot,'Connected dry prey opportunity');
 for(const p of members){
  p.age=25*p.daysPerYear;p.pregnant=false;
  p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.workedTicks=0;p.job=null;
  p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
  for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
  p.equipment={};p.carryContainerCapacity=0;p.armsTaken=0;
  p.x=bank.x;p.y=bank.y;p.health=100;
  p.needs.hunger=75;
  p.needs.thirst=variant==='urgent-thirst'?80:0;
  p.needs.fatigue=p.needs.cold=p.needs.company=0;
  p.skills.hunt=90;p.skills.track=80;
  if(variant==='spear'||variant==='bow-empty-spear')p.inventory.add('spear',1);
  if(variant.startsWith('bow-')||variant==='manual-empty')p.inventory.add('bow',1);
  if(variant==='bow-loaded')p.inventory.add('arrow',3);
  assert(p.alive&&!p.isChild&&!p.isPlayer&&p.order===null&&!p.isLaden);
  const expected=variant==='spear'?'spear':variant.startsWith('bow-')||variant==='manual-empty'?'bow':null;
  assert.equal(weaponItemOf(p,true,false,2,'deer'),expected);
 }
 let quarry:Animal|null=null;
 if(variant!=='no-prey'){
  quarry=new Animal('deer',spot.x,spot.y,sim.ids.claimGroupId('herd',1),new RNG(seed+':isolated-deer'),sim.ids);
  sim.animals.push(quarry);sim.animalsById.set(quarry.id,quarry);
 }
 internal.refreshEra();internal.rebuildHashes();
 if(quarry)assert(sim.animalHash.queryRadius(bank.x,bank.y,sim.config.sightRadius).includes(quarry));
 if(variant==='manual-empty'){
  assert(quarry);
  for(const p of members)assert(sim.order(p,'hunt',{animalId:quarry.id}),'Real explicit hunt order');
 }
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const goods=()=>Object.fromEntries(PRODUCTS.map(id=>[id,
  sim.people.reduce((n,p)=>n+p.inventory.count(id),0)+sim.piles.reduce((n,p)=>n+p.contents.count(id),0)+
  sim.buildings.reduce((n,b)=>n+b.store.count(id)+b.delivered.count(id),0)])) as Record<Product,number>;
 const snapshot=()=>({tick:sim.time.tick,quarry:quarry?{id:quarry.id,alive:quarry.alive,
  health:quarry.health,x:quarry.x,y:quarry.y,stamina:quarry.stamina,indexed:sim.animalsById.has(quarry.id)}:null,
  goods:goods(),people:members.map(p=>({id:p.id,health:p.health,action:p.action,order:p.order,
   x:p.x,y:p.y,hunger:p.needs.hunger,thirst:p.needs.thirst,arrow:p.inventory.count('arrow'),
   spear:p.inventory.count('spear'),bow:p.inventory.count('bow')}))});
 const initial=digest(),before=snapshot();
 assert(PRODUCTS.every(id=>before.goods[id]===0));
 const decisions:{tick:number;actor:number;chosen:string|null;order:Person['order'];allowed:string[]|null;
  target:number|null;thirst:number;scores:unknown}[]=[];
 const effects:{tick:number;actor:number;order:Person['order'];target:number|null;weapon:string|null;
  healthBefore:number;healthAfter:number;quarryAlive:boolean;indexed:boolean;ammoDebit:number;
  misses:number;wounds:number;kills:number;yielded:number;carriedMeat:number;
  goodsDelta:Record<Product,number>;meatUnrepresented:number;thirst:number;
  armed:number;fittedSpear:boolean;fittedBow:boolean;ammoRefused:number}[]=[];
 const {brain,actionSystem}=internal;
 const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
 const previousScores=new Map(lastScores);
 if(observed){
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   const order=p.order,thirst=p.needs.thirst,chosen=think(p,ctx,allowed);
   decisions.push({tick:ctx.time.tick,actor:p.id,chosen,order,allowed:allowed?[...allowed]:null,
    target:p.targetAnimalId,thirst,scores:structuredClone(lastScores.get(p.id)??[])});
   return chosen;
  };
  actionSystem.execute=function(p:Person,ctx:ActionContext){
   if(!quarry||p.action!=='hunt'||p.targetAnimalId!==quarry.id){execute(p,ctx);return;}
   const order=p.order,target=p.targetAnimalId,healthBefore=quarry.health,
    ammo=p.inventory.count('arrow'),meat=p.inventory.count('meat'),stock=goods(),prior=telemetry.snapshot(),
    weapon=weaponItemOf(p,true,false,2,quarry.species),thirst=p.needs.thirst;
   execute(p,ctx);
   const after=goods(),counts=telemetry.snapshot();
   const delta=(key:string)=>(counts[key]??0)-(prior[key]??0);
   const goodsDelta=Object.fromEntries(PRODUCTS.map(id=>[id,after[id]-stock[id]])) as Record<Product,number>;
   const yielded=delta('harvest_meat');
   effects.push({tick:ctx.tick,actor:p.id,order,target,weapon,healthBefore,healthAfter:quarry.health,
    quarryAlive:quarry.alive,indexed:sim.animalsById.has(quarry.id),ammoDebit:ammo-p.inventory.count('arrow'),
    misses:delta('hunt_missed'),wounds:delta('hunt_wounded'),kills:delta('hunt_killed'),yielded,
    carriedMeat:p.inventory.count('meat')-meat,goodsDelta,meatUnrepresented:yielded-goodsDelta.meat,thirst,
    armed:delta('armed_hunt'),fittedSpear:Object.values(p.equipment).some(e=>e?.item==='spear'),
    fittedBow:Object.values(p.equipment).some(e=>e?.item==='bow'),ammoRefused:delta('abandoned_projectile_ammo_missing')});
  };
 }
 telemetry.reset();telemetry.enable();
 // Stop at the first physical kill, not at a favorable chosen action.
 const limit=variant==='manual-empty'?10:200;
 try{
  for(let n=0;n<limit&&(!quarry||quarry.alive);n++){
   sim.step();
   if(variant==='manual-empty'&&members.every(p=>p.order===null))break;
  }
  return {seed,variant,initial,final:digest(),before,after:snapshot(),decisions,effects,
   telemetry:telemetry.snapshot(),limit,thirstLimit:sim.config.needs.workLimits.thirst};
 }finally{
  brain.think=think;actionSystem.execute=execute;
  telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
 }
}

describe('#204 feasible autonomous hunting with a carried but unloaded ranged weapon',()=>{
 for(const seed of SEEDS)for(const variant of VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=trial(seed,variant,false),b=trial(seed,variant,true);
   expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);
   expect(b.after).toEqual(a.after);expect(b.telemetry).toEqual(a.telemetry);
   const choices=b.decisions.filter(d=>d.chosen==='hunt'&&d.target===b.before.quarry?.id&&d.order===null&&d.allowed===null);
   const hits=b.effects.filter(e=>e.wounds+e.kills>0);
   const kills=b.effects.filter(e=>e.kills>0);
   const rejected=b.effects.reduce((n,e)=>n+e.ammoRefused,0);
   console.log('AMMO_EVIDENCE '+JSON.stringify({seed,variant,ticks:b.after.tick-b.before.tick,
    choices:choices.length,attempts:b.effects.length,rejected,hits,kills,parity:true}));
   if(variant==='manual-empty'){
    expect(b.before.people.every(p=>p.order==='hunt')).toBe(true);
    expect(b.after.people.every(p=>p.order===null)).toBe(true);
    expect(rejected).toBe(2);
    expect(hits).toHaveLength(0);expect(kills).toHaveLength(0);
    expect(b.after.goods).toEqual(b.before.goods);
    expect(b.effects.every(e=>e.order==='hunt'&&e.ammoDebit===0)).toBe(true);
    return;
   }
   expect(b.decisions.length).toBeGreaterThan(0);
   expect(choices.every(d=>d.thirst<=b.thirstLimit)).toBe(true);
   for(const e of b.effects){
    expect(e.order).toBeNull();expect(e.target).toBe(b.before.quarry?.id);
    expect(choices.some(d=>d.actor===e.actor&&d.tick<=e.tick)).toBe(true);
    expect(e.wounds+e.kills).toBeLessThanOrEqual(1);
    expect(e.ammoDebit).toBe(variant==='bow-loaded'?e.wounds+e.kills:0);
    if(e.wounds){
     expect(e.healthAfter).toBeLessThan(e.healthBefore);expect(e.healthAfter).toBeGreaterThan(0);
     expect(e.quarryAlive).toBe(true);
    }
    if(e.kills){
     expect(e.healthAfter).toBe(0);expect(e.quarryAlive).toBe(false);expect(e.indexed).toBe(false);
     expect(e.yielded).toBeGreaterThan(0);expect(e.carriedMeat).toBeGreaterThanOrEqual(0);
     expect(e.goodsDelta.meat).toBeGreaterThanOrEqual(e.carriedMeat);
     expect(e.goodsDelta.meat).toBeLessThanOrEqual(e.yielded);
     expect(e.goodsDelta.hide).toBe(1);expect(e.goodsDelta.fat).toBe(1);
     // #203 is independent: do not certify conservation from this pilot.
    }else{
     expect(e.yielded).toBe(0);expect(e.goodsDelta).toEqual({meat:0,hide:0,fat:0});
    }
   }
   expect(kills.length).toBeLessThanOrEqual(1);
   if(variant==='no-prey'){
    expect(choices).toHaveLength(0);expect(b.effects).toHaveLength(0);
    expect(b.after.goods).toEqual(b.before.goods);
   }else if(variant!=='urgent-thirst'){
    expect(choices.length,'unrestricted hunt opportunity').toBeGreaterThan(0);
    if(variant==='bow-empty'||variant==='bow-empty-spear')
     expect(rejected,'autonomous hunt must not repeat missing-ammo refusal').toBe(0);
    expect(kills,'physical kill in prepared favorable opportunity').toHaveLength(1);
    expect(hits.some(e=>e.wounds===1)).toBe(true);
    for(const h of hits){
     if(variant==='bare'||variant==='bow-empty')expect(h.armed).toBe(0);
     else if(variant==='spear'||variant==='bow-empty-spear'){
      expect(h.armed).toBe(1);expect(h.fittedSpear).toBe(true);
     }else{
      expect(h.armed).toBe(1);expect(h.fittedBow).toBe(true);
     }
    }
   }
  },20000);
 }
});
