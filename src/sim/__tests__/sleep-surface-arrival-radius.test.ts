import { expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { telemetry } from '../core/Telemetry.ts';
import { BUILDINGS, type Building } from '../entities/Building.ts';
import type { Person } from '../entities/Person.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { setExperimentalPreciseSleepSurface } from '../systems/ActionSystem.ts';
import { applyHouseWalls, houseInteriorContains } from '../world/HouseInterior.ts';

function fixture(itemId: 'bed'|'bedding' = 'bed', offset = 0.45) {
  const sim = new Simulation({ seed: 'furniture-sleep-contract',
    world: { width: 64, height: 64, predators: 0, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 4 } });
  const person = sim.livingPeople().find(actor => !actor.isChild)!;
  let home: Building | null = null;
  for (let y=4;y<sim.world.height-8&&!home;y++) for (let x=4;x<sim.world.width-8;x++) {
    if (!sim.canPlace(BUILDINGS.mud_hut!,x,y)) continue;
    home=sim.place('mud_hut',x,y,person.bandId);
    if(home) break;
  }
  if(!home||person.householdId===null) throw new Error('test needs a house');
  home.complete=true; home.durability=home.def.workTicks;
  applyHouseWalls(sim.world,home,sim.bands.find(b=>b.id===person.bandId)!,sim.peopleHash,true);
  sim.householdsById.get(person.householdId)!.homeBuildingId=home.id;
  const move=(x:number,y:number)=>{
    sim.peopleHash.remove(person);
    person.x=x;person.y=y;person.targetX=x;person.targetY=y;
    sim.peopleHash.insert(person);
  };
  move(home.centerX,home.centerY);
  person.knownTech.add('carpentry');
  person.inventory.add(itemId,1);
  person.needs.hunger=person.needs.thirst=person.needs.cold=0;
  expect(sim.order(person,'place_furniture',{buildingId:home.id,itemId})).toBe(true);
  for(let i=0;i<5&&person.inventory.count(itemId)>0;i++)sim.step();
  const bed=sim.buildings.find(b=>b.def.id===itemId&&b.hostId===home!.id)!;
  expect(bed).toBeDefined();
  move(bed.centerX+offset,bed.centerY);
  expect(houseInteriorContains(home,person.x,person.y)).toBe(true);
  person.needs.hunger=person.needs.thirst=person.needs.cold=0;
  person.needs.fatigue=80;
  expect(sim.order(person,'sleep',{buildingId:home.id})).toBe(true);
  return {sim,person,home,bed};
}

function tillRest(sim:Simulation,person:Person,bed:Building) {
  telemetry.enable();telemetry.reset();
  try{
    for(let i=0;i<10&&telemetry.get('sleeping_furniture')===0;i++)sim.step();
    expect(telemetry.get('sleeping_furniture')).toBeGreaterThan(0);
    expect(person.distanceTo({x:bed.centerX,y:bed.centerY})).toBeLessThanOrEqual(0.3);
    expect(person.needs.fatigue).toBeLessThan(80);
  }finally{telemetry.disable();telemetry.reset();}
}

it.each([['bed',0.45],['bed',0.55],['bedding',0.45],['bedding',0.55]] as const)(
  'approaches %s from %s before recording real furniture recovery', (item,offset)=>{
    const {sim,person,bed}=fixture(item,offset);
    setExperimentalPreciseSleepSurface(sim.world,true);
    tillRest(sim,person,bed);
  });

it('restores a physical mid-approach exactly when the lab is explicitly reenabled',()=>{
  const {sim,person,bed}=fixture('bed',0.55);
  setExperimentalPreciseSleepSurface(sim.world,true);
  sim.step();
  expect(person.distanceTo({x:bed.centerX,y:bed.centerY})).toBeGreaterThan(0.3);
  const loaded=Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(toCheckpointRecord(sim))));
  setExperimentalPreciseSleepSurface(loaded.world,true);
  tillRest(sim,person,bed);
  tillRest(loaded,loaded.peopleById.get(person.id)!,loaded.buildingsById.get(bed.id)!);
  expect(toCheckpointRecord(loaded)).toEqual(toCheckpointRecord(sim));
});

it('a real attack wakes rather than completes sleep and a missing surface grants no furniture recovery',()=>{
  const {sim,person,bed}=fixture();
  const attacker=sim.livingPeople().find(p=>p.id!==person.id&&!p.isChild)!;
  sim.peopleHash.remove(attacker);
  attacker.x=person.x;attacker.y=person.y;sim.peopleHash.insert(attacker);
  attacker.action='attack';attacker.targetPersonId=person.id;
  person.lastHarmedBy=attacker.id;person.lastHarmedTick=sim.time.tick;
  const second=fixture(); second.bed.durability=0;
  for(const s of [sim,second.sim])setExperimentalPreciseSleepSurface(s.world,true);
  telemetry.enable();telemetry.reset();
  try{
    sim.step();expect(person.action).not.toBe('sleep');
    second.sim.step();
    expect(telemetry.get('sleeping_furniture')).toBe(0);
    expect(person.distanceTo({x:bed.centerX,y:bed.centerY})).toBeGreaterThan(0.3);
  }finally{telemetry.disable();telemetry.reset();}
});
