/** #204 follow-up: actual hunt extraction, not autonomous decision. Prepared fixed deer opportunities and real explicit orders. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {MODULE_IDS} from '../core/SimulationModules.ts';
import {RNG} from '../core/RNG.ts';
import {Animal} from '../entities/Animal.ts';
import type {Building} from '../entities/Building.ts';
import type {Person} from '../entities/Person.ts';
import {ActionSystem,type ActionContext} from '../systems/ActionSystem.ts';
import {PlaceMemory} from '../social/PlaceMemory.ts';
import {techPower} from '../knowledge/Tech.ts';
import {canTake,equipContainer,itemCapacityFor} from '../core/Carry.ts';
import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts';
import {stableJson} from '../../../tools/checkpoint-fingerprint.ts';
import {telemetry} from '../core/Telemetry.ts';

const SEEDS=['hunters','m16-hunt-1','m16-hunt-2'] as const;
const VARIANTS=['unknown','full','partial-bone','partial-sinew','roomy','item-limit'] as const;
type Seed=typeof SEEDS[number];
type Variant=typeof VARIANTS[number];
const PRODUCTS=['bone','sinew'] as const;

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
  actionSystem:ActionSystem;refreshEra():void;rebuildHashes():void;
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
  p.needs.thirst=0;
  p.needs.fatigue=p.needs.cold=p.needs.company=0;
  p.skills.hunt=90;p.skills.track=80;
  p.knownTech.delete('bone_working');
  if(variant!=='unknown')p.knownTech.add('bone_working');
  assert.equal(techPower(p,'bone_working')>0,variant!=='unknown');
  if(variant==='partial-bone'||variant==='partial-sinew'||variant==='roomy'){
   assert(canTake(p,sim.config.carry,'hide_bag',1));
   p.inventory.add('hide_bag',1);assert(equipContainer(p,'hide_bag'));
   if(variant!=='roomy'){
    // A fitted small-item bag adds total room, but not meat room.
    const wanted=variant==='partial-bone'?1:4;
    const filler=p.carryCapacity-p.carrying-itemCapacityFor(p,sim.config.carry,'meat')-2-wanted;
    assert(filler>=0&&canTake(p,sim.config.carry,'flint',filler),'Valid prepared load');
    p.inventory.add('flint',filler);
   }
  }else if(variant==='item-limit'){
   assert(canTake(p,sim.config.carry,'bundle',1));
   p.inventory.add('bundle',1);assert(equipContainer(p,'bundle'));
   const held=itemCapacityFor(p,sim.config.carry,'bone')-1;
   assert(held>0&&canTake(p,sim.config.carry,'bone',held));
   p.inventory.add('bone',held);
  }
  assert(p.alive&&!p.isChild&&!p.isPlayer&&p.order===null&&!p.isLaden);
 }
 const quarry=new Animal('deer',spot.x,spot.y,sim.ids.claimGroupId('herd',1),new RNG(seed+':isolated-deer'),sim.ids);
 sim.animals.push(quarry);sim.animalsById.set(quarry.id,quarry);
 internal.refreshEra();internal.rebuildHashes();
 assert(sim.animalHash.queryRadius(bank.x,bank.y,sim.config.sightRadius).includes(quarry));
 for(const p of members)assert(sim.order(p,'hunt',{animalId:quarry.id}),'Real explicit hunt order');
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const ground=(id:typeof PRODUCTS[number],x?:number,y?:number)=>sim.piles
  .filter(q=>x===undefined||y===undefined||Math.hypot(q.x-x,q.y-y)<=1.2)
  .reduce((n,q)=>n+q.contents.count(id),0);
 const snapshot=()=>({tick:sim.time.tick,alive:quarry.alive,inventory:members.map(p=>p.inventory.entries()),ground:PRODUCTS.map(id=>ground(id))});
 const initial=digest(),before=snapshot();
 const events:{tick:number;actor:number;known:boolean;load:number;capacity:number;preBoneLoad:number;
  held:number[];taken:number[];deposited:number[];local:number[];itemCaps:number[];counters:number[];
  kill:number;wound:number;indexed:boolean;allPilesIndexed:boolean}[]=[];
 const {actionSystem}=internal,execute=actionSystem.execute.bind(actionSystem);
 if(observed)actionSystem.execute=function(p:Person,ctx:ActionContext){
  if(p.action!=='hunt'||p.targetAnimalId!==quarry.id){execute(p,ctx);return;}
  const x=quarry.x,y=quarry.y,held=PRODUCTS.map(id=>p.inventory.count(id)),g=PRODUCTS.map(id=>ground(id)),
   local=PRODUCTS.map(id=>ground(id,x,y)),prior=telemetry.snapshot(),known=techPower(p,'bone_working')>0;
  execute(p,ctx);
  const taken=PRODUCTS.map((id,i)=>p.inventory.count(id)-held[i]!);
  const delta=(key:string)=>telemetry.get(key)-(prior[key]??0);
  events.push({tick:ctx.tick,actor:p.id,known,load:p.carrying,capacity:p.carryCapacity,
   preBoneLoad:p.carrying-taken.reduce((a,b)=>a+b,0),held,taken,
   deposited:PRODUCTS.map((id,i)=>ground(id)-g[i]!),local:PRODUCTS.map((id,i)=>ground(id,x,y)-local[i]!),
   itemCaps:PRODUCTS.map(id=>itemCapacityFor(p,sim.config.carry,id)),
   counters:PRODUCTS.map(id=>delta('harvest_'+id)),
   kill:delta('hunt_killed'),wound:delta('hunt_wounded'),indexed:sim.animalsById.has(quarry.id),
   allPilesIndexed:sim.piles.filter(q=>PRODUCTS.some(id=>q.contents.count(id)>0)).every(q=>
    sim.pilesById.get(q.id)===q&&sim.pileHash.queryRadius(q.x,q.y,0.1).includes(q))});
 };
 telemetry.reset();telemetry.enable();
 try{
  for(let n=0;n<400&&quarry.alive;n++)sim.step();
  return {initial,final:digest(),before,after:snapshot(),events,telemetry:telemetry.snapshot()};
 }finally{actionSystem.execute=execute;telemetry.disable();telemetry.reset();}
}

describe('#204 bone and sinew extraction respects carrying limits',()=>{
 for(const seed of SEEDS)for(const mode of VARIANTS)it(seed+' / '+mode,()=>{
  const a=trial(seed,mode,false),b=trial(seed,mode,true);
  expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);expect(b.after).toEqual(a.after);
  expect(b.telemetry).toEqual(a.telemetry);
  const kills=b.events.filter(e=>e.kill>0);
  expect(kills,'actual deer killed by ordinary execution').toHaveLength(1);
  const k=kills[0]!;
  expect(k.indexed).toBe(false);expect(k.known).toBe(mode!=='unknown');
  const offered=k.known?[3,2]:[0,0];
  let room=k.capacity-k.preBoneLoad;
  const expected=offered.map((n,i)=>{const amount=Math.max(0,Math.min(n,room,k.itemCaps[i]!-k.held[i]!));room-=amount;return amount;});
  console.log('BUTCHER_EVIDENCE '+JSON.stringify({seed,mode,expected,...k,parity:true}));
  // Preconditions must hold on both arms before the physical red witness.
  if(mode==='partial-bone')expect(expected[0]).toBe(1);
  if(mode==='partial-sinew')expect(expected).toEqual([3,1]);
  if(mode==='roomy')expect(expected).toEqual([3,2]);
  if(mode==='full')expect(expected).toEqual([0,0]);
  if(mode==='item-limit')expect(expected[0]).toBe(1);
  expect(k.taken,'exact total and per-item capacity').toEqual(expected);
  expect(k.load).toBeLessThanOrEqual(k.capacity);
  expect(k.deposited).toEqual(offered.map((n,i)=>n-expected[i]!));
  expect(k.local).toEqual(k.deposited);expect(k.allPilesIndexed).toBe(true);
  expect(k.counters).toEqual(k.taken);
  for(const e of b.events.filter(e=>e.kill===0)){
   expect(e.taken).toEqual([0,0]);expect(e.deposited).toEqual([0,0]);expect(e.counters).toEqual([0,0]);
  }
 },30000);
});
