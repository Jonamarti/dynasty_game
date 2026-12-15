/** #182: autonomous adult response to a real hostile blow.
 * Only the aggressor's initial action is prepared. Nobody is ordered to
 * defend or flee, harm markers are never injected, and RNG is unchanged. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Simulation} from '../src/sim/core/Simulation.ts';
import {MODULE_IDS} from '../src/sim/core/SimulationModules.ts';
import {Brain,type BrainContext,lastScores} from '../src/sim/ai/Brain.ts';
import {ActionSystem,type ActionContext} from '../src/sim/systems/ActionSystem.ts';
import type {Person} from '../src/sim/entities/Person.ts';
import {PlaceMemory} from '../src/sim/social/PlaceMemory.ts';
import {assailantOf,isHeld,UNDER_ATTACK_TICKS} from '../src/sim/social/Defence.ts';
import {fightingPower} from '../src/sim/social/Vulnerability.ts';
import {toCheckpointRecord} from '../src/sim/persistence/CheckpointRecords.ts';
import {stableJson} from './checkpoint-fingerprint.ts';
import {telemetry} from '../src/sim/core/Telemetry.ts';

import type {TrialMode} from './m16-isolated-sowing.ts';
export const DEFENCE_SEEDS=['defence-test','m16-defence-1','m16-defence-2'] as const;
export const DEFENCE_VARIANTS=['strong-defender','weak-defender','neutral-no-attack','hostile-no-order'] as const;
export function runDefenceTrial(seed:typeof DEFENCE_SEEDS[number],variant:typeof DEFENCE_VARIANTS[number],mode:TrialMode){
 assert(!telemetry.isEnabled(),'Fixture requires an isolated telemetry session');
const sim=new Simulation({seed,
 world:{width:96,height:96,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
 wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,fishingSpots:0,treeDensity:0},
 population:{bands:2,peoplePerBand:2,conceptionChance:0,startingTech:[]},
 needs:{hungerRate:0,thirstRate:0,fatigueRate:0,circadianAmplitude:0,coldRate:0,companyRate:0},
 motivation:{nightSleep:false},
 disabledModules:[...MODULE_IDS],
});
assert.equal(sim.bands.length,2);
assert.equal(sim.livingPeople().length,4);
const internal=sim as unknown as {
 brain:Brain;actionSystem:ActionSystem;refreshEra():void;rebuildHashes():void;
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
const [raiderBand,defenderBand]=sim.bands;
assert(raiderBand&&defenderBand);
const raider=sim.people.find(p=>p.bandId===raiderBand.id&&p.sex==='male')!;
const defender=sim.people.find(p=>p.bandId===defenderBand.id&&p.sex==='male')!;
assert(raider&&defender&&raider!==defender);
assert(sim.people.indexOf(raider)<sim.people.indexOf(defender));
const others=sim.people.filter(p=>p!==raider&&p!==defender);
assert.equal(others.length,2);
for(const p of sim.people){
 p.age=25*p.daysPerYear;p.pregnant=false;
 p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.workedTicks=0;p.job=null;
 p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
 for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
 p.needs.hunger=p.needs.thirst=p.needs.fatigue=p.needs.cold=p.needs.company=0;
 p.health=100;
 // Equal temper; different fighting practice is the controlled power input.
 p.traits.aggression=0.5;
 assert(p.alive&&!p.isChild&&!p.isPlayer&&p.lastHarmedBy===null);
}
raider.skills.fight=30;
defender.skills.fight=variant==='weak-defender'?0:90;
const anchor={x:Math.floor(defenderBand.homeX),y:Math.floor(defenderBand.homeY)};
function findDry(predicate:(x:number,y:number)=>boolean){
 for(let ring=0;ring<=45;ring++)for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){
  if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
  const x=anchor.x+dx+0.5,y=anchor.y+dy+0.5;
  if(x<2||y<2||x>=sim.world.width-2||y>=sim.world.height-2)continue;
  if(!sim.world.isWalkable(x,y)||sim.world.isWater(x,y)||!predicate(x,y))continue;
  return {x,y};
 }
 throw Error('Fixture lacks a suitable dry tile');
}
const arena=findDry((x,y)=>sim.world.sameRegion(defender.x,defender.y,x,y)&&
 // Nearby open ground is necessary for a genuine retreat option.
 [[-2,0],[2,0],[0,-2],[0,2]].every(([dx,dy])=>sim.world.isWalkable(x+dx!,y+dy!)&&!sim.world.isWater(x+dx!,y+dy!)));
raider.x=defender.x=arena.x;raider.y=defender.y=arena.y;
for(const p of others){
 const far=findDry((x,y)=>Math.hypot(x-arena.x,y-arena.y)>sim.config.sightRadius*2+4&&
   sim.world.sameRegion(arena.x,arena.y,x,y));
 p.x=far.x;p.y=far.y;
}
const orderedAttack=variant==='strong-defender'||variant==='weak-defender';
if(variant!=='neutral-no-attack')sim.bandRelations.add(raider.bandId,defender.bandId,-80);
if(orderedAttack){
 // Explicit stimulus: an ordinary attack already at the last tick of
 // wind-up, in range. The executor itself creates the blow and the event.
 // This is NOT a test that an attacker chooses to invade autonomously.
 raider.action='attack';raider.order='attack';raider.targetPersonId=defender.id;
 raider.targetX=defender.x;raider.targetY=defender.y;raider.actionTimer=1;
}
assert.equal(defender.order,null);assert.equal(defender.lastHarmedBy,null);
assert.equal(sim.animals.length+sim.nodes.length+sim.trees.length+sim.piles.length+sim.buildings.length,0);
internal.refreshEra();internal.rebuildHashes();
const canonical=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
const state=(p:Person)=>({id:p.id,band:p.bandId,alive:p.alive,action:p.action,order:p.order,
 target:p.targetPersonId,fleeFrom:p.fleeFromId,x:p.x,y:p.y,health:p.health,
 fight:p.skills.fight,power:fightingPower(p),lastHarmedBy:p.lastHarmedBy,lastHarmedTick:p.lastHarmedTick,
 knockedOutUntil:p.knockedOutUntil,needs:{...p.needs}});
const snapshot=()=>({tick:sim.time.tick,people:sim.people.map(state),
 standing:sim.bandRelations.standing(raider.bandId,defender.bandId)});
const initial=canonical(),before=snapshot();
const {brain,actionSystem}=internal;
const think=brain.think.bind(brain),execute=actionSystem.execute.bind(actionSystem);
const previousScores=new Map(lastScores);
const decisions:{tick:number;actor:number;chosen:string|null;order:Person['order'];allowed:string[]|null;
 attacker:number|null;capable:boolean;health:number;power:number;attackerPower:number|null;
 target:Person['targetPersonId'];fleeFrom:Person['fleeFromId'];scores:unknown}[]=[];
const blows:{tick:number;actor:number;target:number;order:Person['order'];healthBefore:number;healthAfter:number;
 victimAction:Person['action'];victimAlive:boolean;knockedOutUntil:number}[]=[];
const retreat:{tick:number;order:Person['order'];from:number;to:number;moved:number;x:number;y:number;walkable:boolean}[]=[];
let choices=0;
if(mode==='observed'){
 brain.think=function(p:Person,ctx:BrainContext,allowed?:ReadonlySet<string>){
  const assailant=assailantOf(p,id=>ctx.peopleById.get(id),ctx.time.tick);
  const old=state(p),chosen=think(p,ctx,allowed);
  if(p===defender){
   choices++;
   decisions.push({tick:ctx.time.tick,actor:p.id,chosen,order:old.order,allowed:allowed?[...allowed]:null,
    attacker:assailant?.id??null,capable:p.alive&&p.knockedOutUntil<ctx.time.tick&&!isHeld(p,ctx.time.tick)&&p.captiveOf===null,
    health:old.health,power:old.power,attackerPower:assailant?fightingPower(assailant):null,
    target:p.targetPersonId,fleeFrom:p.fleeFromId,scores:structuredClone(lastScores.get(p.id)??[])});
  }
  return chosen;
 };
 actionSystem.execute=function(p:Person,ctx:ActionContext){
  const action=p.action,target=p.targetPersonId,order=p.order;
  const other=target===null?undefined:sim.peopleById.get(target);
  const prior=other?state(other):null;
  const from=state(p),distance=p.distanceTo(raider);
  execute(p,ctx);
  if(action==='attack'&&other&&prior&&other.lastHarmedTick!==prior.lastHarmedTick&&other.lastHarmedBy===p.id){
   blows.push({tick:ctx.tick,actor:p.id,target:other.id,order,healthBefore:prior.health,healthAfter:other.health,
    victimAction:prior.action,victimAlive:other.alive,knockedOutUntil:other.knockedOutUntil});
  }
  if(p===defender&&action==='flee'&&from.fleeFrom===raider.id){
   const moved=Math.hypot(p.x-from.x,p.y-from.y);
   if(moved>0)retreat.push({tick:ctx.tick,order,from:distance,to:p.distanceTo(raider),moved,
    x:p.x,y:p.y,walkable:sim.world.isWalkable(p.x,p.y)});
  }
 };
}
telemetry.reset();telemetry.enable();
const limit=UNDER_ATTACK_TICKS+20;
try{
 for(let i=0;i<limit;i++)sim.step();
 const after=snapshot(),final=canonical(),counts=telemetry.snapshot();
 const result={seed,variant,mode,initial,final,before,after,limit,raiderId:raider.id,defenderId:defender.id,
 choices,decisions,blows,retreat,telemetry:counts,
 limitations:'Two real bands with two adults each, companions initially distant. A prepared last-tick attack is the controlled stimulus; only defender autonomy is tested. Other needs neutralized, normal wounds, movement, threat perception and combat. No forced defence or harm flags. No large battle, aid of children or attack initiation claim.'};
 return result;
}finally{
 brain.think=think;actionSystem.execute=execute;
 telemetry.disable();telemetry.reset();
 lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
}
}
