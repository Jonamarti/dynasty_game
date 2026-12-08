import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { capacityFor, itemCapacityFor } from '../core/Carry.ts';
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

function fixture(fullHands = true, food = 'berries') {
  const sim = new Simulation({
    seed: 'm16-full-hands-pantry',
    world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 4 },
  });
  const person = sim.livingPeople().find(p => !p.isChild)!;
  const brain = (sim as unknown as { brain: Brain }).brain;
  const originalScore = brain.score.bind(brain);
  let captured: BrainContext | undefined;
  const spy = vi.spyOn(brain, 'score').mockImplementation((p, ctx) => {
    if (p === person) captured = ctx;
    return originalScore(p, ctx);
  });
  try {
    for (let i = 0; i < sim.config.thinkInterval * 2 && !captured; i++) sim.step();
  } finally { spy.mockRestore(); }
  if (!captured) throw Error('fixture did not score the adult');
  person.forgetPlans(); person.clearTarget(); person.action = 'idle'; person.actionTimer = 0;
  person.job = null; person.householdId = null; person.spouseId = null; person.childIds = [];
  person.pregnant = false;
  person.placeMemory = new PlaceMemory(sim.world.width, sim.world.height, 48);
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  person.needs.hunger = 80;
  person.needs.thirst = person.needs.cold = person.needs.fatigue = person.needs.company = 0;
  person.knownTech.add('plant_lore');
  const def = BUILDINGS.storage_pit!;
  const store = new Building(def, person.x - def.width/2 + 0.5, person.y - def.height/2 + 0.5, person.bandId, sim.ids);
  store.complete = true; store.durability = def.workTicks;
  store.store.add(food, 12);
  const buildings = new Map([[store.id, store]]), people = new Map([[person.id, person]]);
  const buildingHash = new SpatialHash<Building>(), peopleHash = new SpatialHash<Person>();
  buildingHash.insert(store); peopleHash.insert(person);
  // A controlled knowledge/search fixture: no local or remembered natural food,
  // no hunting or loose food, and exactly one reachable store. The brain, its
  // real need pressures, commitment selection and actions are not mocked.
  const ctx: BrainContext = {
    ...captured, buildings: [store], buildingsById: buildings, buildingHash,
    peopleById: people, peopleHash, householdsById: new Map(), chiefByBand: new Map(),
    homes: new Map(), sabotageCandidatesByBand: new Map(),
    nodeHash: new SpatialHash<ResourceNode>(), treeHash: new SpatialHash<Tree>(),
    animalHash: new SpatialHash<Animal>(), pileHash: new SpatialHash<ItemPile>(), pilesById: new Map(),
    dependentHunger: () => 0, starvingSeen: () => null,
  };
  const cap = capacityFor(person, sim.config.carry);
  expect(cap).toBe(person.carryCapacity);
  if (fullHands) {
    for (const id of ['sticks', 'flint', 'thatch', 'mud', 'earth']) {
      const room = cap - person.carrying;
      if (room <= 0) break;
      person.inventory.add(id, Math.min(room, itemCapacityFor(person, sim.config.carry, id)));
    }
    expect(person.carrying).toBe(cap);
  }
  expect(store.contains(person.x, person.y)).toBe(true);
  expect(ctx.world.sameRegion(person.x, person.y, store.centerX, store.centerY)).toBe(true);
  const stopped = vi.fn();
  const actionCtx = { carry: sim.config.carry, buildingsById: buildings, peopleById: people,
    tick: ctx.time.tick, onStopped: stopped } as unknown as ActionContext;
  const actions = new ActionSystem();
  return { person, store, brain, ctx, actions, actionCtx, cap, stopped };
}

describe('M16: food access from the only known pantry with occupied hands', () => {
  it('autonomously makes room for food and then withdraws it', () => {
    const f = fixture();
    const { person, store, brain, ctx, actions, actionCtx, stopped, cap } = f;
    const before = person.inventory.entries();
    const first = brain.think(person, ctx); // unfiltered: real commitment selection
    const target = person.targetBuildingId;
    const item = person.targetItemId;
    const drive = person.commitment?.drive;
    if (first === 'take' || first === 'store') actions.execute(person, actionCtx);
    const observed = { choice: first, target, item, carrying: person.carrying,
      stopped: stopped.mock.calls.map(row => row[2]) };
    console.log('PANTRY_FIRST ' + JSON.stringify(observed));
    expect(first, JSON.stringify(observed)).toBe('store');
    expect(drive).toBe('hunger');
    expect(target).toBe(store.id);
    expect(item).not.toBeNull();
    expect(stopped).not.toHaveBeenCalled();
    expect(person.carrying).toBeLessThan(cap);
    expect(store.store.count('berries')).toBe(12);
    for (const [id, count] of before)
      expect(person.inventory.count(id) + store.store.count(id)).toBe(count);

    const next = brain.think(person, ctx);
    expect(next).toBe('take');
    expect(person.targetBuildingId).toBe(store.id);
    actions.execute(person, actionCtx);
    expect(stopped).not.toHaveBeenCalled();
    expect(person.inventory.count('berries')).toBeGreaterThan(0);
    expect(person.inventory.count('berries') + store.store.count('berries')).toBe(12);
    expect(person.carrying).toBeLessThanOrEqual(cap);
  });

  it('goes directly to the pantry when the actor already has room', () => {
    const { person, store, brain, ctx, actions, actionCtx, stopped } = fixture(false);
    expect(brain.think(person, ctx)).toBe('take');
    expect(person.targetBuildingId).toBe(store.id);
    actions.execute(person, actionCtx);
    expect(stopped).not.toHaveBeenCalled();
    expect(person.inventory.count('berries')).toBeGreaterThan(0);
    expect(person.inventory.count('berries') + store.store.count('berries')).toBe(12);
  });

  it('does not offer a futile preparatory deposit into a full pantry', () => {
    const { person, store, brain, ctx } = fixture();
    store.store.add('sticks', store.storageFree);
    expect(store.storageFree).toBe(0);
    const score = brain.score(person, ctx);
    expect(score.scores.some(r => r.id === 'store')).toBe(false);
  });

  it('does not unload useful materials to make room for known poisonous food alone', () => {
    const { person, brain, ctx } = fixture(true, 'toxic_berries');
    const score = brain.score(person, ctx);
    expect(score.scores.some(r => r.id === 'store')).toBe(false);
  });
});

describe('M16 #67: a stale food errand does not become a material withdrawal', () => {
  function plannedFoodTrip() {
    const f = fixture(false);
    expect(f.brain.think(f.person, f.ctx)).toBe('take');
    expect(f.person.targetBuildingId).toBe(f.store.id);
    expect(f.person.targetItemId).toBeNull();
    expect(f.person.order).toBeNull();
    return f;
  }

  it('refuses material-only stock after food disappears from the chosen pantry', () => {
    const { person, store, actions, actionCtx, stopped } = plannedFoodTrip();
    store.store.remove('berries', 12);
    store.store.add('sticks', 3);
    actions.execute(person, actionCtx);
    expect(stopped).toHaveBeenCalledWith(person, 'take', 'no_food');
    expect(person.inventory.count('sticks')).toBe(0);
    expect(store.store.count('sticks')).toBe(3);
    expect(person.action).toBe('idle');
  });

  it('still takes food newly delivered during the trip', () => {
    const { person, store, actions, actionCtx, stopped } = plannedFoodTrip();
    store.store.remove('berries', 12);
    store.store.add('sticks', 3);
    store.store.add('fish', 1);
    actions.execute(person, actionCtx);
    expect(stopped).not.toHaveBeenCalled();
    expect(person.inventory.count('fish')).toBe(1);
    expect(store.store.count('fish')).toBe(0);
    expect(store.store.count('sticks')).toBe(3);
  });

  it('preserves the empty-store refusal when all stock disappears', () => {
    const { person, store, actions, actionCtx, stopped } = plannedFoodTrip();
    store.store.remove('berries', 12);
    actions.execute(person, actionCtx);
    expect(stopped).toHaveBeenCalledWith(person, 'take', 'store_empty');
    expect(person.inventory.total).toBe(0);
  });

  it('preserves a player-ordered unnamed material withdrawal', () => {
    const { person, store, actions, actionCtx, stopped } = plannedFoodTrip();
    store.store.remove('berries', 12);
    store.store.add('sticks', 1);
    person.order = 'take';
    actions.execute(person, actionCtx);
    expect(stopped).not.toHaveBeenCalled();
    expect(person.inventory.count('sticks')).toBe(1);
    expect(store.store.count('sticks')).toBe(0);
  });

  it('preserves a named fat errand even when no other food is present', () => {
    const { person, store, actions, actionCtx, stopped } = plannedFoodTrip();
    store.store.remove('berries', 12);
    store.store.add('fat', 1);
    store.store.add('sticks', 3);
    person.targetItemId = 'fat';
    person.targetItemCount = 1;
    actions.execute(person, actionCtx);
    expect(stopped).not.toHaveBeenCalled();
    expect(person.inventory.count('fat')).toBe(1);
    expect(store.store.count('fat')).toBe(0);
    expect(store.store.count('sticks')).toBe(3);
  });
});
