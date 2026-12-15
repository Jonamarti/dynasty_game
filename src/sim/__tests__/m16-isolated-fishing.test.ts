/** #182: real autonomous fishing at a reachable shallow shoal.
 * Prepared opportunity only; no forced choice, order, executor or RNG edit. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {MODULE_IDS} from '../core/SimulationModules.ts';
import {RNG} from '../core/RNG.ts';
import {ResourceNode} from '../entities/ResourceNode.ts';
import type {Building} from '../entities/Building.ts';
import type {Person} from '../entities/Person.ts';
import {Brain,type BrainContext,lastScores} from '../ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../systems/ActionSystem.ts';
import {PlaceMemory} from '../social/PlaceMemory.ts';
import {itemCapacityFor} from '../core/Carry.ts';
import {forageYieldFactor} from '../knowledge/Tech.ts';
import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts';
import {stableJson} from '../../../tools/checkpoint-fingerprint.ts';
import {telemetry} from '../core/Telemetry.ts';

const SEEDS=['kipper','m16-fish-1','m16-fish-2'] as const;
const VARIANTS=['bare','fishing','net-known-no-net','net-known-with-net','net-untrained','urgent','depleted'] as const;
type Seed=typeof SEEDS[number];
type Variant=typeof VARIANTS[number];
function trial(seed:Seed,variant:Variant,observed:boolean){
 assert(!telemetry.isEnabled());
 const sim=new Simulation({seed,
  world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0,regrowthRate:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0,
   startingTech:['cordage','hafting','spear','fishing','netting']},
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
 const shallows=sim.world.shoreTiles.filter(tile=>sim.world.isShallow(tile.x,tile.y)&&
  sim.world.isWalkable(tile.x,tile.y)&&sim.world.sameRegion(origin.x,origin.y,tile.x,tile.y))
  .sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y)||a.y-b.y||a.x-b.x);
 let position:{shore:{x:number;y:number};bank:{x:number;y:number}}|null=null;
 for(const shore of shallows){
  for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]] as const){
   const x=shore.x+dx,y=shore.y+dy;
   if(sim.world.inBounds(x,y)&&sim.world.isWalkable(x,y)&&!sim.world.isWater(x,y)&&
    sim.world.sameRegion(x,y,shore.x,shore.y)){position={shore,bank:{x,y}};break;}
  }
  if(position)break;
 }
 assert(position,'Real connected dry bank and shallow shoal required');
 const {shore,bank}=position;
 const net=variant==='net-known-with-net'||variant==='net-untrained';
 for(const p of members){
  p.age=25*p.daysPerYear;p.pregnant=false;
  p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.workedTicks=0;p.job=null;
  p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
  for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
  p.equipment={};p.carryContainerCapacity=0;p.armsTaken=0;
  p.x=bank.x;p.y=bank.y;
  p.needs.hunger=variant==='urgent'?75:50;
  p.needs.thirst=p.needs.fatigue=p.needs.cold=p.needs.company=0;
  p.health=100;p.skills.hunt=70;
  if(variant==='bare'||variant==='urgent'||variant==='depleted'){
   p.knownTech.delete('fishing');p.knownTech.delete('netting');
  }else if(variant==='fishing'||variant==='net-untrained')p.knownTech.delete('netting');
  if(net)p.inventory.add('net',1);
  assert(p.alive&&!p.isChild&&!p.isPlayer&&p.order===null);
 }
 const node=new ResourceNode('fish',shore.x,shore.y,new RNG(seed+':isolated-shoal'),sim.ids);
 node.amount=variant==='depleted'?0:node.def.maxAmount;
 sim.nodes.push(node);sim.nodesById.set(node.id,node);
 internal.refreshEra();internal.rebuildHashes();
 assert.equal(sim.config.world.regrowthRate,0);
 assert(sim.world.isShallow(node.x,node.y));
 assert(sim.nodeHash.queryRadius(origin.x,origin.y,sim.config.sightRadius).includes(node));
 assert.equal(sim.nodes.length,1);
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const snapshot=()=>({tick:sim.time.tick,stock:node.amount,people:members.map(p=>({id:p.id,
  x:p.x,y:p.y,action:p.action,order:p.order,fish:p.inventory.count('fish'),
  net:p.inventory.count('net'),factor:forageYieldFactor(p,'fish'),hunger:p.needs.hunger,health:p.health}))});
 const initial=digest(),before=snapshot();
 const decisions:{tick:number;actor:number;chosen:string|null;order:Person['order'];allowed:string[]|null;target:number|null;scores:unknown}[]=[];
 const effects:{tick:number;actor:number;order:Person['order'];action:Person['action'];target:number|null;
  debit:number;carried:number;eaten:number;hungerBefore:number;hungerAfter:number;room:number;
  potential:number;factor:number;net:number;shallow:boolean}[]=[];
 const {brain,actionSystem}=internal;
 const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
 const previousScores=new Map(lastScores);
 if(observed){
  brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
   const order=p.order,chosen=think(p,ctx,allowed);
   decisions.push({tick:ctx.time.tick,actor:p.id,chosen,order,allowed:allowed?[...allowed]:null,
    target:p.targetNodeId,scores:structuredClone(lastScores.get(p.id)??[])});
   return chosen;
  };
  actionSystem.execute=function(p:Person,ctx:ActionContext){
   const stock=node.amount,held=p.inventory.count('fish'),hungerBefore=p.needs.hunger;
   const action=p.action,target=p.targetNodeId,order=p.order,factor=forageYieldFactor(p,'fish');
   const room=Math.max(0,Math.min(p.carryCapacity-p.carrying,itemCapacityFor(p,ctx.carry,'fish')-held));
   const potential=Math.max(1,Math.round((1+p.skillFactor('hunt'))*factor)),carriedNet=p.inventory.count('net');
   execute(p,ctx);
   const debit=stock-node.amount,carried=p.inventory.count('fish')-held;
   if(debit>0)effects.push({tick:ctx.tick,actor:p.id,order,action,target,debit,carried,eaten:debit-carried,
    hungerBefore,hungerAfter:p.needs.hunger,room,potential,factor,net:carriedNet,shallow:sim.world.isShallow(p.x,p.y)});
  };
 }
 telemetry.reset();telemetry.enable();
 const limit=180;
 try{
  for(let n=0;n<limit&&node.amount===before.stock;n++)sim.step();
  return {seed,variant,initial,final:digest(),before,after:snapshot(),decisions,effects,
   telemetry:telemetry.snapshot(),node:node.id,bank,shore,limit};
 }finally{
  brain.think=think;actionSystem.execute=execute;
  telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
 }
}

describe('#182 isolated real autonomous fishing',()=>{
 for(const seed of SEEDS)for(const variant of VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=trial(seed,variant,false),b=trial(seed,variant,true);
   expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);
   expect(b.after).toEqual(a.after);expect(b.telemetry).toEqual(a.telemetry);
   const choices=b.decisions.filter(d=>d.chosen==='forage'&&d.target===b.node&&d.order===null&&d.allowed===null);
   // Preserve the matched pilot's independent technology/item controls.
   // Known fishing increases potential by 1.5; a net contributes 1.7 only
   // when it is actually carried AND netting is known. No stock or tick pin.
   const expectedFactor=variant==='bare'||variant==='urgent'||variant==='depleted'?1:
    variant==='net-known-with-net'?1.5*1.7:1.5;
   for(const p of b.before.people)expect(p.factor).toBeCloseTo(expectedFactor,8);
   expect(b.decisions.length).toBeGreaterThan(0);
   if(variant==='depleted'){
    expect(b.after.tick-b.before.tick).toBe(b.limit);expect(b.after.stock).toBe(0);
    expect(b.effects).toHaveLength(0);expect(choices).toHaveLength(0);
   }else{
    expect(choices.length,'unrestricted selected fishing').toBeGreaterThan(0);
    expect(b.effects.length,'actual shoal debit').toBeGreaterThan(0);
    expect(b.before.stock-b.after.stock).toBeCloseTo(b.effects.reduce((n,e)=>n+e.debit,0),8);
    let remainingStock=b.before.stock;
    for(const e of b.effects){
     expect(e.factor).toBeCloseTo(expectedFactor,8);
     expect(e.order).toBeNull();expect(e.action).toBe('forage');expect(e.target).toBe(b.node);
     expect(choices.some(d=>d.actor===e.actor&&d.tick<=e.tick)).toBe(true);
     expect(e.debit).toBeGreaterThan(0);expect(e.debit).toBeLessThanOrEqual(e.potential);
     expect(e.carried).toBeGreaterThanOrEqual(0);expect(e.eaten).toBeGreaterThanOrEqual(0);
     if(variant!=='urgent'){
      expect(e.eaten).toBeCloseTo(0,8);
      expect(e.carried).toBeCloseTo(Math.min(e.room,e.potential,Math.floor(remainingStock)),8);
     }else{
      expect(e.eaten).toBeGreaterThan(0);expect(e.hungerAfter).toBeLessThan(e.hungerBefore);
     }
     if(variant==='net-known-with-net'||variant==='net-untrained')expect(e.net).toBe(1);
     remainingStock-=e.debit;
    }
    expect(b.telemetry.harvest_fish).toBeGreaterThan(0);
   }
  },20000);
 }
});
