import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import { Simulation } from '../core/Simulation.ts';
import { Animal, type Species } from '../entities/Animal.ts';
import { RNG } from '../core/RNG.ts';
import { telemetry } from '../core/Telemetry.ts';
import { itemCapacityFor } from '../core/Carry.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

function fixture(species:Species='boar',room:number|null=2) {
  telemetry.reset();telemetry.enable();
  const sim=new Simulation({seed:'m16-hunt-conservation',
    world:{width:48,height:48,predators:0,gameHerds:0},population:{bands:1,peoplePerBand:4},
    carry:{autoEquipTools:false,legacyPack:false}});
  const hunter=sim.livingPeople().find(p=>!p.isChild)!;
  expect(hunter).toBeDefined();
  hunter.pregnant=false;
  hunter.knownTech.clear();
  for(const [id,n] of hunter.inventory.entries())hunter.inventory.remove(id,n);
  hunter.equipment={};hunter.carryContainerCapacity=0;hunter.armsTaken=0;
  hunter.needs.hunger=hunter.needs.thirst=hunter.needs.cold=hunter.needs.fatigue=0;
  hunter.clearTarget();hunter.clearOrder();
  hunter.skills.hunt=species==='hare'?0:80;
  if(room!==null)hunter.inventory.add('sticks',hunter.carryCapacity-room);
  const animal=new Animal(species,hunter.x,hunter.y,sim.ids.claimGroupAtOrAfter('herd',1),new RNG('prey'),sim.ids);
  sim.animals.push(animal);sim.animalsById.set(animal.id,animal);sim.animalHash.rebuild(sim.animals);
  hunter.action='hunt';hunter.targetAnimalId=animal.id;
  const rng=new RNG('hunt-roll');
  const roll=vi.spyOn(rng,'chance').mockReturnValue(true);
  const stopped=vi.fn();
  const system=new ActionSystem();
  const context={
    carry:sim.config.carry,needs:sim.config.needs,rng,tick:sim.time.tick,
    animalsById:sim.animalsById,peopleById:sim.peopleById,
    childAwayFromCarer:()=>false,territoryOwnerAt:()=>null,onTerritoryUse:()=>{},
    onStopped:stopped,
    onAnimalKilled:(a:Animal)=>(sim as unknown as {removeAnimal(a:Animal):void}).removeAnimal(a),
    dropAt:sim.dropAt.bind(sim),
  } as unknown as ActionContext;
  const ground=()=>sim.piles.reduce((n,p)=>n+p.contents.count('meat'),0);
  const execute=()=>system.execute(hunter,context);
  function finishKill(){
    // The first hit wounds, the second removes the animal. This tests the
    // real action rather than invoking a synthetic yield helper.
    execute();
    expect(animal.alive).toBe(true);
    expect(ground()).toBe(0);
    execute();
    expect(stopped).not.toHaveBeenCalled();
    expect(animal.alive).toBe(false);
    expect(sim.animalsById.has(animal.id)).toBe(false);
    expect(hunter.action).toBe('idle');
    return telemetry.get('harvest_meat');
  }
  return {sim,hunter,animal,ground,execute,finishKill,roll,stopped};
}
afterEach(()=>{telemetry.disable();telemetry.reset();vi.restoreAllMocks();});
describe('M16 #75: a finite hunt yield remains physically collectible',()=>{
  it('leaves every unit beyond the overall carrying limit at the kill site',()=>{
    const f=fixture(),yielded=f.finishKill(),held=f.hunter.inventory.count('meat');
    expect(held).toBe(2);expect(yielded).toBeGreaterThan(held);
    expect(f.ground()).toBe(yielded-held);
    expect(telemetry.get('hunt_meat_left_at_kill')).toBe(yielded-held);
    expect(telemetry.get('compact_food_nutrition_game')).toBe(30*held);
    expect(f.sim.piles.filter(p=>p.contents.has('meat'))).toHaveLength(1);
    expect(f.sim.piles.every(p=>f.sim.world.inBounds(p.x,p.y))).toBe(true);
    expect(f.roll).toHaveBeenCalledTimes(2);
  });
  it('conserves a fractional remaining carrying slot',()=>{
    const f=fixture('boar',0.5),yielded=f.finishKill();
    expect(f.hunter.inventory.count('meat')).toBe(0.5);
    expect(f.ground()).toBe(yielded-0.5);
    expect(f.hunter.carrying).toBe(f.hunter.carryCapacity);
  });
  it('preserves the full yield that already fits without creating duplicate ground meat',()=>{
    const f=fixture('hare',null),yielded=f.finishKill();
    expect(yielded).toBeGreaterThan(0);
    expect(yielded).toBeLessThanOrEqual(itemCapacityFor(f.hunter,f.sim.config.carry,'meat'));
    expect(f.hunter.inventory.count('meat')).toBe(yielded);
    expect(f.ground()).toBe(0);
    expect(telemetry.get('hunt_meat_left_at_kill')).toBe(0);
  });
  it('does not create food on a miss or on a nonfatal first hit',()=>{
    const f=fixture('hare',null);f.roll.mockReturnValueOnce(false);
    f.execute();expect(f.animal.alive).toBe(true);expect(f.ground()).toBe(0);
    expect(f.hunter.inventory.count('meat')).toBe(0);
    f.execute();expect(f.animal.alive).toBe(true);expect(f.ground()).toBe(0);
    expect(telemetry.get('hunt_killed')).toBe(0);
  });
  it('can save, reload and collect a bounded share of the same pile without duplicating meat',()=>{
    const f=fixture(),yielded=f.finishKill(),held=f.hunter.inventory.count('meat');
    expect(f.ground()).toBe(yielded-held);
    const pile=f.sim.piles.find(p=>p.contents.has('meat'))!;
    expect(pile.ownerId).toBeNull();
    const restored=Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(toCheckpointRecord(f.sim))));
    const p=restored.peopleById.get(f.hunter.id)!;
    const ground=restored.pilesById.get(pile.id)!;
    expect(ground.contents.count('meat')).toBe(yielded-held);
    expect(restored.animalsById.has(f.animal.id)).toBe(false);
    const sticks=p.inventory.count('sticks');p.inventory.remove('sticks',sticks);
    const moved=restored.takeFromPile(p,ground,'meat',1);
    expect(moved).toBe(1);
    expect(p.inventory.count('meat')).toBe(held+1);
    expect(ground.contents.count('meat')+p.inventory.count('meat')).toBe(yielded);
  });
  it('uses the existing spoilable meat stack when active spoilage is applied',()=>{
    const f=fixture(),yielded=f.finishKill(),held=f.hunter.inventory.count('meat');
    const pile=f.sim.piles.find(p=>p.contents.has('meat'))!;
    expect(f.ground()).toBe(yielded-held);
    expect(pile.contents.spoil(1200,()=>1).get('meat')).toBe(yielded-held);
    expect(pile.contents.count('meat')).toBe(0);
    expect(f.hunter.inventory.count('meat')).toBe(held);
  });
});
