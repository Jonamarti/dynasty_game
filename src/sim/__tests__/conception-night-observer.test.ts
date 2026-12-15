import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { SpatialHash } from '../core/SpatialHash.ts';
import { IdSpace } from '../core/IdSpace.ts';
import { RNG } from '../core/RNG.ts';
import { Person } from '../entities/Person.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { gestationDays, type LifeContext } from '../systems/LifeSystem.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { stableJson } from '../../../tools/checkpoint-fingerprint.ts';
import {
  sampleConceptionRoofs, hasObservedSharedRoof, stepWithConceptionObservation,
} from '../../../tools/conception-night-observer.ts';

function fixture(kind = 'mud_hut') {
  const ids = new IdSpace();
  const roof = new Building(BUILDINGS[kind]!, 10, 10, 1, ids);
  roof.complete = true;
  roof.durability = roof.def.workTicks;
  const people: Person[] = [];
  const peopleHash = new SpatialHash<Person>();
  const buildingsById = new Map([[roof.id, roof]]);
  const makePerson = (name: string) => {
    const p = new Person(name, roof.centerX, roof.centerY, 1, new RNG(name), 120, ids);
    p.age = 25 * p.daysPerYear;
    p.action = 'sleep'; p.targetBuildingId = roof.id;
    p.shelterArrivalBuildingId = roof.id; p.shelterArrivalTick = people.length;
    people.push(p);
    return p;
  };
  const mother = makePerson('mother'), father = makePerson('father');
  mother.spouseId = father.id; father.spouseId = mother.id;
  const read = () => {
    peopleHash.rebuild(people);
    return sampleConceptionRoofs({
      people, peopleHash, buildingsById,
      buildingAt: (x, y) => roof.contains(x, y) ? roof : null,
    });
  };
  return { roof, people, makePerson, mother, father, read };
}

describe('independent detailed conception roof measurement', () => {
  it('samples two admitted sleepers on the actual room floor', () => {
    const { roof, mother, father, read } = fixture();
    expect(read()).toEqual(new Map([[mother.id, roof.id], [father.id, roof.id]]));
  });

  it('accepts private rest without a sleep target and a sleeping third occupant', () => {
    const { roof, mother, father, makePerson, read } = fixture();
    const child = makePerson('sleeping-child');
    mother.action = father.action = 'rest';
    mother.targetBuildingId = father.targetBuildingId = null;
    expect(read()).toEqual(new Map([[mother.id, roof.id], [father.id, roof.id], [child.id, roof.id]]));
  });

  it('does not veto an asleep spouse when the other rests, but rejects an awake outsider for rest', () => {
    const { roof, mother, father, makePerson, read } = fixture();
    mother.action = 'rest'; mother.targetBuildingId = null;
    expect(read().get(mother.id)).toBe(roof.id);
    const outsider = makePerson('awake-outsider'); outsider.action = 'talk';
    const sample = read();
    expect(sample.has(mother.id)).toBe(false);
    expect(sample.get(father.id)).toBe(roof.id);
  });

  it('rejects a target on a house wall instead of using the old generous margin', () => {
    const { roof, mother, father, read } = fixture();
    mother.x = roof.x;
    expect(roof.contains(mother.x, mother.y, 1)).toBe(true);
    expect(read().has(mother.id)).toBe(false);
    expect(read().get(father.id)).toBe(roof.id);
  });

  it('rejects a lean-to target just outside its covered floor', () => {
    const { roof, mother, father, read } = fixture('lean_to');
    mother.x = roof.x - 0.75;
    expect(roof.contains(mother.x, mother.y, 1)).toBe(true);
    expect(read().has(mother.id)).toBe(false);
    expect(read().get(father.id)).toBe(roof.id);
  });

  it('rejects the later entrant when the roof is full', () => {
    const { roof, mother, father, makePerson, read } = fixture('lean_to');
    const guest = makePerson('first-arrival');
    guest.shelterArrivalTick = 0;
    mother.shelterArrivalTick = 1; father.shelterArrivalTick = 2;
    expect(read()).toEqual(new Map([[mother.id, roof.id], [guest.id, roof.id]]));
  });

  it('rejects incomplete or ruined shelters even when both targets match', () => {
    const { roof, read } = fixture();
    roof.complete = false;
    expect(read().size).toBe(0);
    roof.complete = true; roof.durability = 0;
    expect(read().size).toBe(0);
  });

  it('requires both parents on one observed roof in the current sample', () => {
    const roofs = new Map([[1, 7], [2, 7], [3, 8]]);
    const sample = { tick: 240, roofs };
    expect(hasObservedSharedRoof(sample, 240, 1, 2)).toBe(true);
    expect(hasObservedSharedRoof(sample, 240, 1, 3)).toBe(false);
    expect(hasObservedSharedRoof(sample, 240, 1, null)).toBe(false);
    expect(hasObservedSharedRoof(sample, 240, 1, 4)).toBe(false);
    expect(hasObservedSharedRoof(sample, 480, 1, 2)).toBe(false);
    expect(hasObservedSharedRoof(null, 240, 1, 2)).toBe(false);
  });

  it('preserves the full checkpoint across a real observed midnight step', () => {
    const config = { seed: 'm16-conception-observer-parity',
      world: { width: 48, height: 48 }, population: { bands: 1, peoplePerBand: 6 } };
    const control = new Simulation(config), observed = new Simulation(config);
    control.time.tick = control.config.time.ticksPerDay - 1;
    observed.time.tick = observed.config.time.ticksPerDay - 1;
    const watch = { total: 0, roofless: 0 };
    control.step();
    stepWithConceptionObservation(observed, watch);
    expect(stableJson(toCheckpointRecord(observed))).toBe(stableJson(toCheckpointRecord(control)));
    expect(Object.hasOwn(observed, 'shareTheHearth')).toBe(false);
    const internal = observed as unknown as { lifeSystem: object };
    expect(Object.hasOwn(internal.lifeSystem, 'tryConceive')).toBe(false);
  });

  it('observes a deliberately injected invalid conception at the real daily call, not a pre-existing pregnancy', () => {
    const sim = new Simulation({ seed: 'm16-conception-observer-fault',
      world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
      population: { bands: 1, peoplePerBand: 2 } });
    const mother = sim.people.find(p => p.sex === 'female')!;
    const father = sim.people.find(p => p.sex === 'male')!;
    for (const p of [mother, father]) {
      p.age = 25 * p.daysPerYear; p.health = 100;
      p.needs.hunger = p.needs.thirst = p.needs.cold = p.needs.fatigue = 0;
      p.action = 'idle'; p.targetBuildingId = null;
    }
    mother.spouseId = father.id; father.spouseId = mother.id;
    mother.pregnant = false;
    const life = (sim as unknown as { lifeSystem: {
      tryConceive(p: Person, ctx: LifeContext): void;
    } }).lifeSystem;
    const original = life.tryConceive;
    // Fault injection tests the observer, not the real fertility mechanism:
    // an invalid successful conception must be visible even when the gate is broken.
    const fault = function(this: typeof life, p: Person, ctx: LifeContext): void {
      if (p !== mother) { original.call(this, p, ctx); return; }
      p.pregnant = true; p.pregnantBy = father.id; p.gestationLeft = gestationDays(p);
    };
    life.tryConceive = fault;
    sim.time.tick = sim.config.time.ticksPerDay - 1;
    const watch = { total: 0, roofless: 0 };
    stepWithConceptionObservation(sim, watch);
    expect(watch).toEqual({ total: 1, roofless: 1 });
    expect(life.tryConceive).toBe(fault);
    // Already pregnant: the next daily call advances pregnancy, not conception.
    sim.time.tick = 2 * sim.config.time.ticksPerDay - 1;
    stepWithConceptionObservation(sim, watch);
    expect(watch).toEqual({ total: 1, roofless: 1 });
  });
});
