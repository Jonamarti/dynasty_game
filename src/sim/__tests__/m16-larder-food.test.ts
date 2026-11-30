import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { withdrawableLarderFood } from '../ai/LarderFood.ts';
import { Simulation } from '../core/Simulation.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { makeConfig } from '../core/Config.ts';
import { canTake, capacityFor, itemCapacityFor } from '../core/Carry.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import { availableDraftHeads, claimDraftTeam } from '../systems/Draft.ts';

function fixture() {
  const person = new Person('food', 10, 10, 1, new RNG('larder'));
  const config = makeConfig();
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id,count);
  const store = new Building(BUILDINGS.storage_pit!, 10, 10, 1);
  store.complete = true;
  store.durability = store.def.workTicks;
  const buildings = new Map([[store.id, store]]);
  const people = new Map([[person.id, person]]);
  const food = (s = store) => withdrawableLarderFood(person, s, config.carry, people, buildings);
  return { person, config, store, buildings, people, food };
}

describe('M16: withdrawable food, not merely a stocked larder', () => {
  it('skips an unsafe food only when the actor knows it is poisonous', () => {
    const f = fixture();
    f.store.store.add('toxic_berries', 3);
    f.person.knownTech.delete('plant_lore');
    expect(f.food()).toBe('toxic_berries');
    f.person.knownTech.add('plant_lore');
    expect(f.food()).toBeNull();
    f.store.store.add('berries', 3);
    expect(f.food()).toBe('berries');
  });

  it('does not send a person with full hands to collect food', () => {
    const f = fixture();
    f.store.store.add('berries', 6);
    f.person.inventory.add('sticks', Math.max(f.person.carryCapacity, capacityFor(f.person, f.config.carry)));
    expect(f.food()).toBeNull();
    expect(f.store.store.count('berries')).toBe(6);
  });

  it('uses the next viable stack when the highest nutrition stack cannot fit', () => {
    const f = fixture(), p = f.person;
    const cap = itemCapacityFor(p, f.config.carry, 'apple');
    p.inventory.add('apple', cap);
    f.store.store.add('apple', 6);
    f.store.store.add('berries', 6);
    expect(canTake(p, f.config.carry, 'apple', 1)).toBe(false);
    expect(canTake(p, f.config.carry, 'berries', 1)).toBe(true);
    expect(f.food()).toBe('berries');
  });

  it('rejects unfinished and ruined buildings and nonfood stocks', () => {
    const f = fixture();
    f.store.store.add('sticks', 6);
    expect(f.food()).toBeNull();
    f.store.store.add('berries', 3);
    f.store.complete = false;
    expect(f.food()).toBeNull();
    f.store.complete = true; f.store.durability = 0;
    expect(f.food()).toBeNull();
  });


  it('does not count the two heads leased for a real draft team as edible stock', () => {
    const f = fixture();
    const farmer = new Person('farmer', 12, 10, f.person.bandId, new RNG('draft-larder'));
    const pen = new Building(BUILDINGS.pen!, 10, 10, f.person.bandId);
    const field = new Building(BUILDINGS.field!, 14, 10, f.person.bandId);
    for (const b of [pen, field]) {
      b.complete = true;
      b.durability = b.def.workTicks;
      f.buildings.set(b.id, b);
    }
    f.people.set(farmer.id, farmer);
    pen.store.add('meat', 2);
    farmer.action = 'sow';
    farmer.targetItemId = 'iron_plough';
    farmer.targetBuildingId = field.id;
    expect(claimDraftTeam(farmer, pen, f.people, f.buildings)).toBe(true);
    expect(availableDraftHeads(pen, f.people, f.buildings)).toBe(0);
    expect(f.food(pen)).toBeNull();
    pen.store.add('milk', 1);
    expect(f.food(pen)).toBe('milk');
    pen.store.add('meat', 1);
    expect(f.food(pen)).toBe('meat');
    expect(pen.store.count('meat')).toBe(3);
  });

  function executeTake(f: ReturnType<typeof fixture>, itemId: string | null, explicit = false) {
    const p = f.person;
    p.x = f.store.centerX; p.y = f.store.centerY;
    p.action = 'take';
    p.order = explicit ? 'take' : null;
    p.targetBuildingId = f.store.id;
    p.targetItemId = itemId;
    p.targetItemCount = itemId === null ? null : 1;
    const stopped = vi.fn();
    const ctx = { carry: f.config.carry, buildingsById: f.buildings,
      peopleById: f.people, tick: 1, onStopped: stopped } as unknown as ActionContext;
    (new ActionSystem() as unknown as { doTake(person: Person, ctx: ActionContext): void })
      .doTake(p, ctx);
    return stopped;
  }

  it('does not substitute materials when all food is gone on arrival', () => {
    const f = fixture();
    f.store.store.add('berries', 3);
    f.store.store.add('sticks', 4);
    expect(f.food()).toBe('berries');
    f.store.store.remove('berries', 3);
    const stopped = executeTake(f, null);
    expect(stopped).toHaveBeenCalledWith(f.person, 'take', 'no_food');
    expect(f.store.store.count('sticks')).toBe(4);
    expect(f.person.inventory.count('sticks')).toBe(0);
  });

  it('refreshes the best viable food when a new stack arrives during the trip', () => {
    const f = fixture();
    f.store.store.add('berries', 3);
    f.store.store.add('sticks', 4);
    expect(f.food()).toBe('berries');
    f.store.store.add('fish', 1);
    expect(executeTake(f, null)).not.toHaveBeenCalled();
    expect(f.person.inventory.count('fish')).toBe(1);
    expect(f.person.inventory.count('berries')).toBe(0);
    expect(f.store.store.count('berries')).toBe(3);
    expect(f.store.store.count('fish')).toBe(0);
    expect(f.store.store.count('sticks')).toBe(4);
  });

  it('rechecks capacity at arrival and selects the next viable food stack', () => {
    const f = fixture(), p = f.person;
    f.store.store.add('apple', 6);
    f.store.store.add('berries', 1);
    expect(f.food()).toBe('apple');
    p.inventory.add('apple', itemCapacityFor(p, f.config.carry, 'apple'));
    expect(canTake(p, f.config.carry, 'berries', 1)).toBe(true);
    expect(executeTake(f, null)).not.toHaveBeenCalled();
    expect(p.inventory.count('berries')).toBe(1);
    expect(f.store.store.count('apple')).toBe(6);
    expect(f.store.store.count('berries')).toBe(0);
  });

  it('rechecks full hands after the trip without removing any stock', () => {
    const f = fixture();
    f.store.store.add('berries', 3);
    expect(f.food()).toBe('berries');
    f.person.inventory.add('sticks', Math.max(f.person.carryCapacity, capacityFor(f.person, f.config.carry)));
    expect(executeTake(f, null)).toHaveBeenCalledWith(f.person, 'take', 'hands_full');
    expect(f.store.store.count('berries')).toBe(3);
    expect(f.person.inventory.count('berries')).toBe(0);
  });

  it('keeps named lamp errands exact and never substitutes another item', () => {
    const f = fixture();
    f.store.store.add('fat', 1);
    f.store.store.add('fish', 2);
    expect(executeTake(f, 'fat')).not.toHaveBeenCalled();
    expect(f.person.inventory.count('fat')).toBe(1);
    expect(f.store.store.count('fish')).toBe(2);
    expect(executeTake(f, 'fat')).toHaveBeenCalledWith(f.person, 'take', 'take_item_gone');
    expect(f.store.store.count('fish')).toBe(2);
  });

  it('preserves the material fallback of an unspecified explicit withdrawal', () => {
    const f = fixture();
    f.store.store.add('sticks', 1);
    expect(executeTake(f, null, true)).not.toHaveBeenCalled();
    expect(f.person.inventory.count('sticks')).toBe(1);
    expect(f.store.store.count('sticks')).toBe(0);
  });

  it('rechecks known poison on arrival while preserving explicit item orders', () => {
    const f = fixture();
    f.store.store.add('toxic_berries', 3);
    f.person.knownTech.add('plant_lore');
    const stopped = executeTake(f, null);
    expect(stopped).toHaveBeenCalledWith(f.person, 'take', 'no_food');
    expect(f.store.store.count('toxic_berries')).toBe(3);
    expect(executeTake(f, 'toxic_berries', true)).not.toHaveBeenCalled();
    expect(f.person.inventory.count('toxic_berries')).toBe(1);
    expect(f.store.store.count('toxic_berries')).toBe(2);
  });

  it('abandons an autonomous withdrawal when the store is ruined on the way', () => {
    const f = fixture();
    f.store.store.add('berries', 3);
    f.store.durability = 0;
    const stopped = executeTake(f, null);
    expect(stopped).toHaveBeenCalledWith(f.person, 'take', 'store_empty');
    expect(f.store.store.count('berries')).toBe(3);
    expect(f.person.inventory.count('berries')).toBe(0);
  });

  it('does not confuse edible fat with lamp fuel when scoring a real larder trip', () => {
    const sim = new Simulation({ seed: 'larder-food-contract',
      world: { width:48, height:48, predators:0, gameHerds:0 },
      population: { bands:1, peoplePerBand:4 } });
    const person = sim.livingPeople().find(p => !p.isChild)!;
    const brain = (sim as unknown as { brain:Brain }).brain;
    const originalScore = brain.score.bind(brain);
    let context: BrainContext | undefined;
    const spy = vi.spyOn(brain, 'score').mockImplementation((p, ctx) => {
      if (p === person) context = ctx;
      return originalScore(p, ctx);
    });
    try {
      for (let i=0; i<sim.config.thinkInterval*2 && !context; i++) sim.step();
    } finally { spy.mockRestore(); }
    const captured = context as BrainContext | undefined;
    if (!captured) throw new Error('fixture did not score the actor');
    person.forgetPlans(); person.action='idle'; person.order=null;
    for (const [id,count] of person.inventory.entries()) person.inventory.remove(id,count);
    person.needs.hunger=80; person.needs.thirst=person.needs.cold=person.needs.fatigue=0;
    person.knownTech.add('plant_lore');
    const store = new Building(BUILDINGS.storage_pit!,person.x-0.5,person.y-0.5,person.bandId,sim.ids);
    store.complete=true; store.durability=store.def.workTicks;
    store.store.add('toxic_berries',6); store.store.add('fat',6);
    const ctx:BrainContext={...captured, buildings:[store],
      buildingsById:new Map([...captured.buildingsById,[store.id,store]])};
    expect(canTake(person,sim.config.carry,'fat',1)).toBe(true);
    const scored=brain.score(person,ctx);
    expect(scored.found.larderTarget).toBe(store);
    expect(scored.found.lampFatStore).toBeNull();
    expect(scored.found.takeItemId).toBeNull(); // food errand, not a named lamp trip
    expect(scored.scores.some(r=>r.id==='take')).toBe(true);
    (brain as unknown as { setup(p:Person,a:string,c:BrainContext,f:typeof scored.found):void })
      .setup(person,'take',ctx,scored.found);
    expect(person.targetBuildingId).toBe(store.id);
    expect(person.targetItemId).toBeNull(); // re-evaluate the food at arrival
    store.store.remove('fat',6);
    person.forgetPlans(); person.action='idle';
    const unavailable=brain.score(person,ctx);
    expect(unavailable.found.larderTarget).toBeNull();
    expect(unavailable.scores.some(r=>r.id==='take')).toBe(false);

    const pen = new Building(BUILDINGS.pen!, person.x, person.y, person.bandId, sim.ids);
    const field = new Building(BUILDINGS.field!, person.x + 4, person.y, person.bandId, sim.ids);
    for (const b of [pen, field]) { b.complete = true; b.durability = b.def.workTicks; }
    const farmer = new Person('draft-worker', field.centerX, field.centerY, person.bandId,
      new RNG('draft-score'), sim.time.daysPerYear, sim.ids);
    farmer.action = 'sow'; farmer.targetItemId = 'iron_plough'; farmer.targetBuildingId = field.id;
    pen.store.add('meat', 2);
    const penContext: BrainContext = { ...ctx, buildings: [pen, field],
      buildingsById: new Map([...ctx.buildingsById, [pen.id, pen], [field.id, field]]),
      peopleById: new Map([...ctx.peopleById, [farmer.id, farmer]]) };
    expect(claimDraftTeam(farmer, pen, penContext.peopleById, penContext.buildingsById)).toBe(true);
    const reserved = brain.score(person, penContext);
    expect(reserved.found.larderTarget).toBeNull();
    expect(reserved.scores.some(r=>r.id==='take')).toBe(false);
    pen.store.add('milk', 3);
    const alternative = brain.score(person, penContext);
    expect(alternative.found.larderTarget).toBe(pen);
    expect(alternative.found.takeItemId).toBeNull(); // multi-product pen round
  });
});
