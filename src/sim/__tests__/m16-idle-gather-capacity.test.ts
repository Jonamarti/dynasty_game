/** #198: real unrestricted decision scoring, no injected action or target.
 * Test specific material capacity independently of recipe motivation. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {MODULE_IDS} from '../core/SimulationModules.ts';
import {RNG} from '../core/RNG.ts';
import type {Building} from '../entities/Building.ts';
import {ResourceNode} from '../entities/ResourceNode.ts';
import {Brain,lastScores} from '../ai/Brain.ts';
import type {ActionSystem} from '../systems/ActionSystem.ts';
import {itemCapacityFor,canTake} from '../core/Carry.ts';
import {PlaceMemory} from '../social/PlaceMemory.ts';
import {toCheckpointRecord} from '../persistence/CheckpointRecords.ts';
import {stableJson} from '../../../tools/checkpoint-fingerprint.ts';
import {telemetry} from '../core/Telemetry.ts';

const SEEDS=['building-sponsors','m16-build-1','m16-build-2'] as const;
type Seed=typeof SEEDS[number];
const VARIANTS=['flint-full-alternative','flint-full-only','flint-room','sticks-full-alternative','pack-full','pack-fraction','flint-fraction'] as const;
type Variant=typeof VARIANTS[number];
function scene(seed:Seed){
 const sim=new Simulation({seed,
  world:{width:64,height:64,predators:0,gameHerds:0,edgeReserve:0,edgeEntryChance:0,
   wildGrainPatches:0,berryBushes:0,flintOutcrops:0,deadwood:0,reedBeds:0,clayBanks:0,
   fishingSpots:0,treeDensity:0,regrowthRate:0},
  population:{bands:1,peoplePerBand:2,conceptionChance:0,startingTech:[]},
  needs:{hungerRate:0,thirstRate:0,fatigueRate:0,circadianAmplitude:0,coldRate:0,companyRate:0},
  motivation:{nightSleep:false},disabledModules:[...MODULE_IDS]});
 const internal=sim as unknown as {
  brain:Brain;actionSystem:ActionSystem;forestRng:RNG;refreshEra():void;rebuildHashes():void;
  removeAnimal(a:Simulation['animals'][number],counter:string):void;
  removeBuilding(b:Building):void;
  abandonSite(b:Building):void;
  removeTree(t:Simulation['trees'][number]):void;
  removePile(p:Simulation['piles'][number]):void;
 };
 assert.equal(sim.bands.length,1);assert.equal(sim.livingPeople().length,2);
 const members=sim.livingPeople();
 const sponsor=members[0]!;
 for(const a of [...sim.animals])internal.removeAnimal(a,'lab_fixture_removed_transport_animal');
 for(const b of [...sim.buildings])internal.removeBuilding(b);
 for(const t of [...sim.trees])internal.removeTree(t);
 for(const p of [...sim.piles])internal.removePile(p);
 sim.nodes=[];sim.nodesById.clear();
 for(const p of members){
  p.age=25*p.daysPerYear;p.pregnant=false;
  p.forgetPlans();p.clearTarget();p.action='idle';p.actionTimer=0;p.workedTicks=0;p.job=null;
  p.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,sim.config.knowledge.placeMemoryPerKind);
  for(const [id,count] of p.inventory.entries())p.inventory.remove(id,count);
  p.needs.hunger=p.needs.thirst=p.needs.fatigue=p.needs.cold=p.needs.company=0;
  p.health=100;p.skills.build=80;p.skills.knap=80;
  assert(p.alive&&!p.isChild&&!p.isPlayer&&p.order===null);
 }
 internal.refreshEra();internal.rebuildHashes();
 assert.equal(sim.animals.length+sim.nodes.length+sim.trees.length+sim.piles.length+sim.buildings.length,0);
 return {sim,internal,members,sponsor};
}


function trial(seed:Seed,variant:Variant,observed:boolean){
 assert(!telemetry.isEnabled());
 const {sim,internal,members,sponsor}=scene(seed);
 assert(members.every(p=>p.order===null));
 const origin={x:sponsor.x,y:sponsor.y};
 const candidates:{x:number;y:number}[]=[];
 for(let ring=0;ring<=5;ring++)for(let dy=-ring;dy<=ring;dy++)for(let dx=-ring;dx<=ring;dx++){
  if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
  const x=Math.floor(origin.x)+dx,y=Math.floor(origin.y)+dy;
  if(!sim.world.inBounds(x,y)||!sim.world.isWalkable(x,y)||sim.world.isWater(x,y))continue;
  if(!sim.world.sameRegion(origin.x,origin.y,x,y)||Math.hypot(x-origin.x,y-origin.y)>sim.config.sightRadius/2)continue;
  if(candidates.every(p=>Math.hypot(x-p.x,y-p.y)>=2))candidates.push({x,y});
 }
 candidates.sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y));
 assert(candidates.length>=2);
 const near=candidates[0]!,far=candidates[1]!;
 assert(Math.hypot(near.x-origin.x,near.y-origin.y)<Math.hypot(far.x-origin.x,far.y-origin.y));
 const first=variant==='sticks-full-alternative'?'sticks':'flint';
 const second=first==='sticks'?'flint':'sticks';
 const nodes=new Map<string,ResourceNode>();
 for(const [kind,point] of [[first,near],[second,far]] as const){
  if(variant==='flint-full-only'&&kind!==first)continue;
  const n=new ResourceNode(kind,point.x,point.y,new RNG(seed+':'+kind+':capacity'),sim.ids);
  n.amount=n.def.maxAmount;
  sim.nodes.push(n);sim.nodesById.set(n.id,n);nodes.set(kind,n);
 }
 const limit=itemCapacityFor(sponsor,sim.config.carry,first);
 assert(limit>=2);
 const packCase=variant==='pack-full'||variant==='pack-fraction';
 const firstCount=variant==='flint-fraction'?limit-0.5:
   variant==='flint-room'||packCase?limit-1:limit;
 sponsor.inventory.add(first,firstCount);
 if(packCase){
  // Inert filler, neither competing material. Prepare legal divisible loads.
  let filler=sponsor.carryCapacity-sponsor.carrying-(variant==='pack-fraction'?0.5:0);
  for(const id of ['thatch','mud']){
   const count=Math.min(filler,itemCapacityFor(sponsor,sim.config.carry,id));
   assert(canTake(sponsor,sim.config.carry,id,count));
   sponsor.inventory.add(id,count);filler-=count;
  }
  assert.equal(filler,0);
  assert.equal(sponsor.carryCapacity-sponsor.carrying,variant==='pack-fraction'?0.5:0);
 }else assert(sponsor.carrying<sponsor.carryCapacity,'Specific material limit, not a full pack');
 assert.equal(canTake(sponsor,sim.config.carry,first,1),variant==='flint-room');
 assert.equal(canTake(sponsor,sim.config.carry,second,1),!packCase);
 if(variant==='flint-fraction'||variant==='pack-fraction')
  assert(canTake(sponsor,sim.config.carry,first,0.5),'A fractional pull is physically possible');
 internal.rebuildHashes();
 for(const n of nodes.values())assert(sim.nodeHash.queryRadius(sponsor.x,sponsor.y,sim.config.sightRadius).includes(n));
 const digest=()=>createHash('sha256').update(stableJson(toCheckpointRecord(sim))).digest('hex');
 const initial=digest(),brain=internal.brain,score=brain.score.bind(brain);
 const previousScores=new Map(lastScores);
 const evidence:{target:string|null;score:number;inventory:number;capacity:number;tick:number;totalRoom:number}[]=[];
 if(observed)brain.score=function(p,ctx,onResearch){
  const r=score(p,ctx,onResearch);
  if(p===sponsor)evidence.push({target:r.found.matNode?.itemId??null,
   score:r.scores.find(row=>row.id==='gather')?.score??0,
   inventory:p.inventory.count(first),capacity:itemCapacityFor(p,sim.config.carry,first),tick:ctx.time.tick,totalRoom:p.carryCapacity-p.carrying});
  return r;
 };
 telemetry.reset();telemetry.enable();
 try{
  sim.step();
  return {initial,final:digest(),telemetry:telemetry.snapshot(),evidence,first,second,limit};
 }finally{
  brain.score=score;telemetry.disable();telemetry.reset();
  lastScores.clear();for(const [id,rows] of previousScores)lastScores.set(id,rows);
 }
}

describe('#198 idle gather respects specific material capacity before choosing a node',()=>{
 for(const seed of SEEDS)for(const variant of VARIANTS){
  it(seed+' / '+variant,()=>{
   const a=trial(seed,variant,false),b=trial(seed,variant,true);
   expect(b.initial).toBe(a.initial);expect(b.final).toBe(a.final);expect(b.telemetry).toEqual(a.telemetry);
   expect(b.evidence.length,'real scorer called').toBeGreaterThan(0);
   const e=b.evidence[0]!;
   if(variant==='pack-full'){
    expect(e.totalRoom).toBe(0);
    expect(e.inventory).toBeLessThan(e.capacity);
    expect(e.score,'no idle gather offer with zero total room').toBe(0);
   }else if(variant==='pack-fraction'||variant==='flint-fraction'){
    expect(variant==='pack-fraction'?e.totalRoom:e.capacity-e.inventory).toBe(0.5);
    expect(e.target).toBe('flint');expect(e.score,'positive divisible room remains usable').toBeGreaterThan(0);
   }else if(variant==='flint-room'){
    expect(e.inventory).toBeLessThan(e.capacity);
    expect(e.target).toBe('flint');expect(e.score).toBeGreaterThan(0);
   }else if(variant==='flint-full-only'){
    expect(e.inventory).toBe(e.capacity);
    expect(e.score,'no idle gather offer for capped material').toBe(0);
   }else{
    expect(e.inventory).toBe(e.capacity);
    expect(e.score).toBeGreaterThan(0);
    expect(e.target,'offer a different material with room instead').toBe(b.second);
   }
  });
 }
});
