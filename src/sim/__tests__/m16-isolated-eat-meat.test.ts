/** #182/#200 T1: the meat chain as one supplied opportunity — a hungry,
 * skilled spear hunter beside a deer must kill it autonomously, carry meat
 * from the kill, and eat that meat (hunger falls, pack debit matches) with
 * no orders. This replaces the world-sample version (`people-eat-meat`
 * flipped on "no meat entered the world" in trajectories where nobody
 * happened to kill). It does not assert carcass conservation of the
 * uncarried remainder — that is #203/PR #210's contract, kept separate.
 * Control: the same hunter with no prey gains no meat and stays hungry. */
import assert from 'node:assert/strict';
import {describe, expect, it} from 'vitest';
import {Simulation} from '../core/Simulation.ts';
import {Animal} from '../entities/Animal.ts';
import {RNG} from '../core/RNG.ts';
import {MODULE_IDS} from '../core/SimulationModules.ts';
import type {Building} from '../entities/Building.ts';
import type {Person} from '../entities/Person.ts';

function trial(seed: string, withPrey: boolean) {
  const sim = new Simulation({seed,
    world: {width: 64, height: 64, predators: 0, gameHerds: 0, edgeReserve: 0, edgeEntryChance: 0,
      wildGrainPatches: 0, berryBushes: 0, flintOutcrops: 0, deadwood: 0, reedBeds: 0, clayBanks: 0,
      fishingSpots: 0, treeDensity: 0, regrowthRate: 0},
    population: {bands: 1, peoplePerBand: 2, conceptionChance: 0, startingTech: ['spear']},
    needs: {hungerRate: 0, thirstRate: 0, fatigueRate: 0, circadianAmplitude: 0,
      coldRate: 0, companyRate: 0, spoilRate: 0},
    motivation: {nightSleep: false}, disabledModules: [...MODULE_IDS]});
  const internal = sim as unknown as {
    refreshEra(): void; rebuildHashes(): void;
    removeAnimal(a: Simulation['animals'][number], counter: string): void;
    removeBuilding(b: Building): void;
    removeTree(t: Simulation['trees'][number]): void;
    removePile(p: Simulation['piles'][number]): void;
  };
  const members = sim.livingPeople();
  assert.equal(members.length, 2);
  const [hunter, bystander] = members as [Person, Person];
  for (const a of [...sim.animals]) internal.removeAnimal(a, 'lab_fixture_removed_transport_animal');
  for (const b of [...sim.buildings]) internal.removeBuilding(b);
  for (const t of [...sim.trees]) internal.removeTree(t);
  for (const p of [...sim.piles]) internal.removePile(p);
  sim.nodes = [];
  sim.nodesById.clear();

  const origin = {x: Math.floor(hunter.x), y: Math.floor(hunter.y)};
  const spots: {x: number; y: number}[] = [];
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const x = origin.x + dx, y = origin.y + dy;
    const d = Math.hypot(x - hunter.x, y - hunter.y);
    if (d < 1.1 || d > 3 || !sim.world.inBounds(x, y) || !sim.world.isWalkable(x, y) ||
        sim.world.isWater(x, y)) continue;
    if (sim.world.sameRegion(hunter.x, hunter.y, x, y)) spots.push({x, y});
  }
  spots.sort((a, b) => Math.hypot(a.x - hunter.x, a.y - hunter.y) - Math.hypot(b.x - hunter.x, b.y - hunter.y) ||
    a.y - b.y || a.x - b.x);
  const spot = spots[0];
  assert(spot, 'a connected dry prey opportunity beside the hunter');
  const farTile = sim.world.findWalkableNear(2, 2) ?? {x: hunter.x, y: hunter.y};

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
    p.skills.hunt = 90;
    p.skills.track = 80;
    assert(p.alive && !p.isChild && !p.isPlayer && p.order === null);
  }
  hunter.needs.hunger = 80;
  hunter.inventory.add('spear', 1);
  bystander.x = farTile.x;
  bystander.y = farTile.y;

  let deer: Animal | null = null;
  if (withPrey) {
    deer = new Animal('deer', spot.x, spot.y, sim.ids.claimGroupId('herd', 1),
      new RNG(seed + ':isolated-deer'), sim.ids);
    sim.animals.push(deer);
    sim.animalsById.set(deer.id, deer);
  }
  internal.refreshEra();
  internal.rebuildHashes();
  if (deer) assert(sim.animalHash.queryRadius(hunter.x, hunter.y, sim.config.sightRadius).includes(deer));

  const hungerBefore = hunter.needs.hunger;
  let maxMeat = 0;
  let ordered = false;
  let killTick: number | null = null;
  for (let i = 0; i < 600; i++) {
    if (Math.hypot(bystander.x - hunter.x, bystander.y - hunter.y) < 20) {
      bystander.x = farTile.x;
      bystander.y = farTile.y;
    }
    hunter.needs.thirst = hunter.needs.fatigue = hunter.needs.cold = hunter.needs.company = 0;
    sim.step();
    if (hunter.order !== null) ordered = true;
    maxMeat = Math.max(maxMeat, hunter.inventory.count('meat'));
    if (deer && !deer.alive && killTick === null) killTick = sim.time.tick;
    if (!withPrey && i >= 119) break;
    if (withPrey && killTick !== null && hunter.needs.hunger < hungerBefore) break;
  }
  return {hunter, deer, hungerBefore, maxMeat, ordered, killTick};
}

describe('M16 T1 hunt, carry and eat meat', () => {
  for (const seed of ['m16-eatmeat-t1', 'm16-eatmeat-t1-b'] as const) {
    it(`${seed}: a hungry skilled hunter kills beside prey, carries meat and eats it`, () => {
      const r = trial(seed, true);
      expect(r.ordered).toBe(false);
      expect(r.killTick).not.toBeNull();
      expect(r.maxMeat).toBeGreaterThan(0);
      expect(r.hunter.needs.hunger).toBeLessThan(r.hungerBefore);
      expect(r.hunter.inventory.count('meat')).toBeLessThan(r.maxMeat);
    });
  }

  it('the same hunter with no prey gains no meat and stays hungry', () => {
    const r = trial('m16-eatmeat-t1', false);
    expect(r.ordered).toBe(false);
    expect(r.maxMeat).toBe(0);
    expect(r.hunter.needs.hunger).toBe(r.hungerBefore);
  });
});
