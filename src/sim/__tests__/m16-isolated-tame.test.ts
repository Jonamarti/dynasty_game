/** #182/#200 T1: taming is a supplied-opportunity capability, not "someone
 * tamed something in a world run" (`animals-are-tamed` offered 0–9 meals in
 * candidate worlds and the check flipped on encounter rates). A person who
 * knows `taming`, skilled at hunting, with spare food beside a placid wild
 * animal (temperament prepared to 0, so the model's own meal count is
 * 4 at techPower 1) must autonomously choose `tame`, feed the animal meal
 * by meal — food debited per meal — and end with it tamed by them. The
 * animal is prepared already fed once by this person (`fedBy` seeded, meals
 * = 1): the first approach of a never-fed animal is a pursuit problem
 * (covered by hunt fixtures), and feeding once is what makes an animal
 * safe to approach at all, as `animal-observations.test.ts` documents.
 * Controls: without the technique, and without spare food, no tame choice
 * is ever made and no meal is offered. The animal is kept within reach by
 * the fixture; pursuit itself is covered by hunt fixtures, not this one. */
import assert from 'node:assert/strict';
import {describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {Animal} from '../entities/Animal.ts';
import {RNG} from '../core/RNG.ts';
import {techPower} from '../knowledge/Tech.ts';
import {Brain, type BrainContext} from '../ai/Brain.ts';
import type {Person} from '../entities/Person.ts';
import type {Building} from '../entities/Building.ts';

type Variant = 'placid-fed' | 'laden-fed' | 'no-technique' | 'no-food';

function trial(variant: Variant) {
  const sim = new Simulation({
    seed: 'm16-tame-t1',
    world: {width: 64, height: 64, predators: 0, gameHerds: 0, edgeReserve: 0, edgeEntryChance: 0,
      wildGrainPatches: 0, berryBushes: 0, flintOutcrops: 0, deadwood: 0, reedBeds: 0, clayBanks: 0,
      fishingSpots: 0, treeDensity: 0, regrowthRate: 0},
    population: {bands: 1, peoplePerBand: 2, conceptionChance: 0, startingTech: []},
    needs: {hungerRate: 0, thirstRate: 0, fatigueRate: 0, circadianAmplitude: 0,
      coldRate: 0, companyRate: 0, spoilRate: 0},
    motivation: {nightSleep: false},
  });
  const members = sim.livingPeople();
  assert.equal(members.length, 2);
  const [person, bystander] = members as [Person, Person];
  // No founding camp in the scene: a laden person would otherwise unload
  // berries into its store over a long fixture, hiding the feeding debit.
  const internal = sim as unknown as {
    removeAnimal(a: Simulation['animals'][number], counter: string): void;
    removeBuilding(b: Building): void;
    removeTree(t: Simulation['trees'][number]): void;
    removePile(p: Simulation['piles'][number]): void;
    rebuildHashes(): void;
  };
  for (const a of [...sim.animals]) internal.removeAnimal(a, 'lab_fixture_removed_transport_animal');
  for (const b of [...sim.buildings]) internal.removeBuilding(b);
  for (const t of [...sim.trees]) internal.removeTree(t);
  for (const p of [...sim.piles]) internal.removePile(p);
  sim.nodes = [];
  sim.nodesById.clear();
  internal.rebuildHashes();

  for (const p of members) {
    p.age = 25 * p.daysPerYear;
    p.pregnant = false;
    p.forgetPlans();
    p.clearTarget();
    p.action = 'idle';
    p.actionTimer = 0;
    p.workedTicks = 0;
    p.job = null;
    for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
    p.equipment = {};
    p.carryContainerCapacity = 0;
    p.armsTaken = 0;
    p.health = 100;
    p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = p.needs.company = 0;
    p.mood.security = 100;
    p.knownTech.clear();
    assert(p.alive && !p.isChild && !p.isPlayer && p.order === null);
  }
  // Dry tile beside the person for the animal, from real terrain.
  const px = Math.floor(person.x), py = Math.floor(person.y);
  assert(sim.world.isWalkable(px, py) && !sim.world.isWater(px, py));
  const animalSpot = [[px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]]
    .find(([x, y]) => sim.world.inBounds(x, y) && sim.world.isWalkable(x, y) && !sim.world.isWater(x, y) &&
      sim.world.sameRegion(px, py, x, y));
  assert(animalSpot, 'a dry tile beside the person');

  const animal = new Animal('deer', animalSpot[0]!, animalSpot[1]!, 9876, new RNG('m16-tame-t1'), sim.ids);
  animal.temperament = 0;
  if (variant === 'placid-fed' || variant === 'laden-fed') {
    animal.fedBy.add(person.id);
    animal.meals = 1;
  }
  sim.animals.push(animal);
  sim.animalsById.set(animal.id, animal);
  sim.animalHash.insert(animal);

  if (variant !== 'no-technique') person.knownTech.add('taming');
  assert.equal(techPower(person, 'taming') > 0, variant !== 'no-technique');
  person.skills.hunt = 90;
  // 9 berries: spare nutrition over the giving reserve (9*14=126 > 90, and
  // still > 90 after two meals are fed), pack not full.
  // 30 berries: carrying 30 >= capacity 10, so the person is laden.
  if (variant === 'placid-fed' || variant === 'no-technique') person.inventory.add('berries', 9);
  if (variant === 'laden-fed') person.inventory.add('berries', 30);
  // The bystander can neither tame (no technique) nor offer food.
  const farTile = sim.world.findWalkableNear(Math.max(2, px - 12), py);
  if (farTile) {
    bystander.x = farTile.x;
    bystander.y = farTile.y;
  }
  sim.peopleHash.rebuild(sim.people);
  sim.animalHash.rebuild(sim.animals);

  const foodBefore = person.inventory.count('berries');
  const ladenBefore = person.isLaden;
  let tameTicks = 0;
  let tameOrdered = false;
  // Observe the choice where it is made: a feeding `doTame` finishes inside
  // the tick it lands, so post-step `action` alone would miss every meal
  // delivered from arm's reach.
  const brain = (sim as unknown as {brain: Brain}).brain;
  const think = brain.think.bind(brain);
  brain.think = function (p: Person, ctx: BrainContext, allowed?: ReadonlySet<string>) {
    const chosen = think(p, ctx, allowed);
    if (p === person && chosen === 'tame' && p.targetAnimalId === animal.id) {
      tameTicks++;
      if (p.order !== null) tameOrdered = true;
    }
    return chosen;
  };
  try {
    const maxTicks = variant === 'placid-fed' || variant === 'laden-fed' ? 1200 : 240;
    for (let i = 0; i < maxTicks && animal.tamedBy !== person.id; i++) {
      if (Math.hypot(animal.x - person.x, animal.y - person.y) > 2) {
        animal.x = animalSpot[0]!;
        animal.y = animalSpot[1]!;
        sim.animalHash.rebuild(sim.animals);
      }
      person.needs.hunger = person.needs.thirst = person.needs.fatigue =
        person.needs.cold = person.needs.company = 0;
      person.mood.security = 100;
      sim.step();
    }
  } finally {
    brain.think = think;
  }
  return {person, animal, foodBefore, ladenBefore, tameTicks, tameOrdered};
}

describe('M16 T1 taming a supplied wild animal', () => {
  it('a skilled person with spare food feeds a placid animal until it is theirs', () => {
    const r = trial('placid-fed');
    expect(r.tameTicks, `tame choices=${r.tameTicks} meals=${r.animal.meals} berriesLeft=${r.person.inventory.count('berries')}`).toBeGreaterThan(0);
    expect(r.tameOrdered).toBe(false);
    expect(r.animal.meals).toBeGreaterThanOrEqual(4);
    expect(r.animal.tamedBy).toBe(r.person.id);
    // One meal was prepared before the loop; every further meal debits one berry.
    expect(r.person.inventory.count('berries')).toBe(r.foodBefore - (r.animal.meals - 1));
    expect(r.animal.fedBy.has(r.person.id)).toBe(true);
  });

  it('a laden person can still feed a supplied animal from their pack', () => {
    const r = trial('laden-fed');
    expect(r.ladenBefore).toBe(true);
    expect(r.tameTicks).toBeGreaterThan(0);
    expect(r.animal.meals).toBeGreaterThanOrEqual(4);
    expect(r.animal.tamedBy).toBe(r.person.id);
    expect(r.animal.fedBy.has(r.person.id)).toBe(true);
    // No exact final berry count here: a laden person legitimately sheds
    // excess load during a long fixture, so pack contents are not the
    // feeding evidence — meals and the tamed bond are (exact debit is
    // asserted in the unladen case above).
  });

  it('without the technique no meal is offered', () => {
    const r = trial('no-technique');
    expect(r.tameTicks).toBe(0);
    expect(r.animal.meals).toBe(0);
    expect(r.animal.tamedBy).toBeNull();
  });

  it('without spare food the technique is never used', () => {
    const r = trial('no-food');
    expect(r.tameTicks).toBe(0);
    expect(r.animal.meals).toBe(0);
    expect(r.animal.tamedBy).toBeNull();
  });
});
