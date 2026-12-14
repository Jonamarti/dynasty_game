/** The bone-chain measurement (`kills-are-butchered-for-bone`) must count
 * bone/sinew actually transferred from the ground, not only what a hunter
 * carried directly at the kill: since the butcher-capacity repair (#208)
 * the uncarried remainder is deposited at the quarry, and picking it up is
 * how it reaches a needle. `takeFromPile` is the single pickup path, so it
 * now counts picked-up bone/sinew by item alongside the generic total. */
import {afterEach, describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {makeConfig} from '../core/Config.ts';
import {telemetry} from '../core/Telemetry.ts';

function scene() {
  const sim = new Simulation(makeConfig({
    seed: 'bone-pickup-telemetry',
    world: {width: 64, height: 64},
    population: {bands: 1, peoplePerBand: 2},
  }));
  const person = sim.people.find(candidate => candidate.alive && !candidate.isPlayer)!;
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  person.equipment = {};
  person.carryContainerCapacity = 0;
  person.armsTaken = 0;
  sim.dropAt(person.x, person.y, 'bone', 3);
  sim.dropAt(person.x, person.y, 'sinew', 2);
  const pile = sim.piles.find(candidate => candidate.contents.count('bone') > 0)!;
  telemetry.reset();
  telemetry.enable();
  return {sim, person, pile};
}

describe('bone/sinew pickup telemetry', () => {
  afterEach(() => telemetry.disable());

  it('counts a named bone pickup by item, beside the generic total', () => {
    const {sim, person, pile} = scene();
    expect(sim.takeFromPile(person, pile, 'bone', 2)).toBe(2);
    expect(person.inventory.count('bone')).toBe(2);
    const snap = telemetry.snapshot();
    expect(snap.picked_up).toBe(2);
    expect(snap.picked_up_bone).toBe(2);
    expect(snap.picked_up_sinew).toBeUndefined();
  });

  it('counts bulk pickup of the remainder by item', () => {
    const {sim, person, pile} = scene();
    expect(sim.takeFromPile(person, pile)).toBe(5);
    const snap = telemetry.snapshot();
    expect(snap.picked_up_bone).toBe(3);
    expect(snap.picked_up_sinew).toBe(2);
  });

  it('a pickup that moves nothing counts nothing', () => {
    const {sim, person, pile} = scene();
    // Empty only the bone stack; the pile survives with its sinew.
    expect(sim.takeFromPile(person, pile, 'bone', 3)).toBe(3);
    const before = telemetry.snapshot();
    expect(sim.takeFromPile(person, pile, 'bone', 1)).toBe(0);
    expect(telemetry.snapshot()).toEqual(before);
  });
});
