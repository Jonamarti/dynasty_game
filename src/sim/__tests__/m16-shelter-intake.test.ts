import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { SpatialHash } from '../core/SpatialHash.ts';
import { BUILDINGS, Building } from '../entities/Building.ts';
import type { Person } from '../entities/Person.ts';
import type { Animal } from '../entities/Animal.ts';
import type { ItemPile } from '../entities/ItemPile.ts';
import type { ResourceNode } from '../entities/ResourceNode.ts';
import type { Tree } from '../entities/Tree.ts';
import { PlaceMemory } from '../social/PlaceMemory.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';

function fixture(opts:{hunger?:number;thirst?:number;food?:boolean;well?:boolean;distant?:boolean}={}) {
  const sim=new Simulation({seed:'m16-shelter-intake',world:{width:48,height:48,predators:0,gameHerds:0},
    population:{bands:1,peoplePerBand:4}});
  const person=sim.livingPeople().find(p=>!p.isChild)!;
  const {brain,actionSystem:actions}=sim as unknown as {brain:Brain;actionSystem:ActionSystem};
  const realScore=brain.score.bind(brain),realExecute=actions.execute.bind(actions);
  let captured:BrainContext|undefined, capturedActions:ActionContext|undefined;
  const scoreSpy=vi.spyOn(brain,'score').mockImplementation((p,ctx)=>{
    if(p===person)captured=ctx;return realScore(p,ctx);
  });
  const actionSpy=vi.spyOn(actions,'execute').mockImplementation((p,ctx)=>{
    if(p===person)capturedActions=ctx;return realExecute(p,ctx);
  });
  try{for(let i=0;i<sim.config.thinkInterval*3&&(!captured||!capturedActions);i++)sim.step();}
  finally{scoreSpy.mockRestore();actionSpy.mockRestore();}
  if(!captured||!capturedActions)throw Error('fixture did not observe real contexts');
  person.forgetPlans();person.clearTarget();person.action='idle';person.actionTimer=0;
  person.job=null;person.householdId=null;person.spouseId=null;person.childIds=[];
  person.pregnant=false;
  person.placeMemory=new PlaceMemory(sim.world.width,sim.world.height,48);
  person.placeMemory.observe(person.x,person.y,Math.hypot(sim.world.width,sim.world.height),captured.time.day);
  for(const [id,count] of person.inventory.entries())person.inventory.remove(id,count);
  person.needs.hunger=opts.hunger??0;person.needs.thirst=opts.thirst??0;
  person.needs.cold=98;person.needs.fatigue=person.needs.company=0;
  if(opts.food){person.knownTech.add('plant_lore');person.inventory.add('berries',2);}
  const def=BUILDINGS.lean_to!;
  const hut=new Building(def,person.x-def.width/2+.5+(opts.distant?4:0),person.y-def.height/2+.5,person.bandId,sim.ids);
  hut.complete=true;hut.durability=def.workTicks;
  const buildings=[hut];
  if(opts.well){
    const spot=[{x:person.x+3,y:person.y},{x:person.x-3,y:person.y},{x:person.x,y:person.y+3},{x:person.x,y:person.y-3}]
      .find(q=>sim.world.isWalkable(q.x,q.y)&&sim.world.sameRegion(person.x,person.y,q.x,q.y));
    if(!spot)throw Error('fixture no nearby land for well');
    const d=BUILDINGS.well!;
    const b=new Building(d,spot.x-d.width/2+.5,spot.y-d.height/2+.5,person.bandId,sim.ids);
    b.complete=true;b.durability=d.workTicks;buildings.push(b);
  }
  const buildingsById=new Map(buildings.map(b=>[b.id,b])),peopleById=new Map([[person.id,person]]);
  const buildingHash=new SpatialHash<Building>(),peopleHash=new SpatialHash<Person>();
  for(const b of buildings)buildingHash.insert(b);peopleHash.insert(person);
  const shoreHash=new SpatialHash<{x:number;y:number}>();
  const ctx:BrainContext={...captured,buildings,buildingsById,buildingHash,peopleById,peopleHash,
    householdsById:new Map(),chiefByBand:new Map(),homes:new Map(),sabotageCandidatesByBand:new Map(),
    nodeHash:new SpatialHash<ResourceNode>(),treeHash:new SpatialHash<Tree>(),
    animalHash:new SpatialHash<Animal>(),pileHash:new SpatialHash<ItemPile>(),pilesById:new Map(),
    shoreHash,freshShoreHash:shoreHash,dependentHunger:()=>0,starvingSeen:()=>null};
  const actionCtx:ActionContext={...capturedActions,buildingsById,peopleById,peopleHash,buildingHash,householdsById:new Map()};
  return {person,brain,actions,ctx,actionCtx,hut};
}
function hasShelter(f:ReturnType<typeof fixture>){
 return f.brain.score(f.person,f.ctx).scores.some(r=>r.id==='shelter');
}
describe('M16: a cold adult can answer an intake break without reselecting a reached shelter',()=>{
 it('does not reoffer the shelter that just ended for hunger when a real meal is carried',()=>{
  const f=fixture({hunger:60,food:true}),{person,brain,actions,ctx,actionCtx,hut}=f;
  expect(hut.contains(person.x,person.y)).toBe(true);
  person.action='shelter';person.targetBuildingId=hut.id;
  actions.execute(person,actionCtx);
  expect(person.action).toBe('idle');
  expect(person.needs.hunger).toBe(60);
  const r=brain.score(person,ctx);
  expect(r.scores.some(row=>row.id==='eat')).toBe(true);
  console.log('SHELTER_HUNGER '+JSON.stringify({shelter:r.scores.some(row=>row.id==='shelter'),food:r.found.foodToEat}));
  expect(r.scores.some(row=>row.id==='shelter'),'FUTILE_LOCAL_SHELTER_HUNGER').toBe(false);
  const x=person.x,y=person.y;
  expect(brain.think(person,ctx,new Set(['eat','shelter']))).toBe('eat');
  actions.execute(person,actionCtx);
  expect(person.needs.hunger).toBeLessThan(60);
  expect(person.inventory.count('berries')).toBeLessThan(2);
  expect([person.x,person.y]).toEqual([x,y]);
 });
 it('does not reoffer reached shelter when thirst already ends it and a known well scores',()=>{
  const f=fixture({thirst:60,well:true}),r=f.brain.score(f.person,f.ctx);
  expect(r.found.water).not.toBeNull();
  expect(r.scores.some(row=>row.id==='drink')).toBe(true);
  console.log('SHELTER_THIRST '+JSON.stringify({shelter:r.scores.some(row=>row.id==='shelter'),water:r.found.water}));
  expect(r.scores.some(row=>row.id==='shelter'),'FUTILE_LOCAL_SHELTER_THIRST').toBe(false);
  expect(f.brain.think(f.person,f.ctx,new Set(['drink','shelter']))).toBe('drink');
 });
 it('does not take away the only warmth option when no direct intake is scored',()=>{
  expect(hasShelter(fixture({thirst:60}))).toBe(true);
 });
 it('keeps shelter at the existing meal break boundaries',()=>{
  expect(hasShelter(fixture({hunger:55,thirst:45,food:true}))).toBe(true);
 });
 it('keeps the option of travelling to shelter rather than blocking a journey',()=>{
  expect(hasShelter(fixture({hunger:60,food:true,distant:true}))).toBe(true);
 });
 it('does not change the directed player score',()=>{
  const f=fixture({hunger:60,food:true});f.person.isPlayer=true;
  expect(hasShelter(f)).toBe(true);
 });
});
