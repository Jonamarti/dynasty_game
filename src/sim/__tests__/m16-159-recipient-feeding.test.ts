import { describe, expect, it, vi } from 'vitest';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { makeConfig } from '../core/Config.ts';
import { bestFoodFor, consumeFood } from '../core/Macros.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';

function actor(name: string) {
  const p = new Person(name, 10, 10, 1, new RNG(name), 40);
  for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
  p.age = 25 * p.daysPerYear;
  p.needs.hunger = 60; p.needs.thirst = 20;
  p.knownTech.delete('plant_lore');
  return p;
}
function fixture(child = true) {
  const donor = actor('Feeder'), receiver = actor('Receiver');
  if (child) {
    donor.childIds = [receiver.id];
    receiver.motherId = donor.id;
    receiver.age = 3 * receiver.daysPerYear;
  }
  donor.action = 'give'; donor.targetPersonId = receiver.id; donor.actionTimer = 1;
  const config = makeConfig(), people = [donor, receiver];
  const next = vi.fn(() => 0.99), emit = vi.fn(), stopped = vi.fn();
  const ctx = { carry: config.carry, childhood: config.childhood,
    motivation: { ...config.motivation, cravings: false, beliefChoice: false },
    sightRadius: config.sightRadius, world: {}, tick: 1, day: 0,
    healthRng: { next },
    peopleById: new Map(people.map(p => [p.id, p])),
    peopleHash: { queryRadius: () => people },
    householdsById: new Map(), buildingsById: new Map(), chiefByBand: new Map(),
    territoryOwnerAt: () => null, onStopped: stopped,
    relationships: { kinship: () => 0, opinion: () => 0 }, social: { emit }
  } as unknown as ActionContext;
  const actions = new ActionSystem() as unknown as {
    doGive(p: Person, c: ActionContext): void;
    travel(...args: unknown[]): boolean;
  };
  vi.spyOn(actions, 'travel').mockReturnValue(true);
  return { donor, receiver, run: () => actions.doGive(donor, ctx), next, emit, stopped };
}

describe('M16 #159: knowledge at a direct feeding encounter', () => {
  it('refuses a recognised poison before stock debit or physiological effects', () => {
    const f = fixture();
    f.receiver.knownTech.add('plant_lore');
    f.donor.inventory.add('toxic_berries', 3);
    f.run();
    expect(f.donor.inventory.count('toxic_berries')).toBe(3);
    expect(f.receiver.needs.hunger).toBe(60);
    expect(f.receiver.eatenToday.size).toBe(0);
    expect(f.next).not.toHaveBeenCalled();
    expect(f.emit).not.toHaveBeenCalled();
    expect(f.stopped).toHaveBeenCalledWith(f.donor, 'give', 'nothing_to_give');
    expect(f.donor.knownTech.has('plant_lore')).toBe(false);
  });
  it('chooses the acceptable alternative and preserves a fractional ration', () => {
    const f = fixture();
    f.receiver.knownTech.add('plant_lore');
    f.donor.inventory.add('toxic_berries', 3);
    f.donor.inventory.add('berries', 0.25);
    expect(bestFoodFor(f.donor, undefined, false, false)).toBe('toxic_berries');
    f.run();
    expect(f.donor.inventory.count('toxic_berries')).toBe(3);
    expect(f.donor.inventory.count('berries')).toBe(0);
    expect(f.receiver.eatenToday.get('berries')).toBe(0.25);
    expect(f.receiver.eatenToday.has('toxic_berries')).toBe(false);
    expect(f.receiver.needs.hunger).toBeCloseTo(56.5);
    expect(f.emit).toHaveBeenCalledWith('share_food', f.donor, f.receiver, expect.any(Number), 1, expect.anything(), expect.any(Number));
    expect(f.donor.knownTech.has('plant_lore')).toBe(false);
  });
  it('respects a starving adult spouse just as a dependent child', () => {
    const f = fixture(false);
    f.donor.spouseId = f.receiver.id; f.receiver.spouseId = f.donor.id;
    f.receiver.needs.hunger = 80;
    f.receiver.knownTech.add('plant_lore');
    f.donor.inventory.add('toxic_berries', 2);
    f.run();
    expect(f.donor.inventory.count('toxic_berries')).toBe(2);
    expect(f.receiver.needs.hunger).toBe(80);
    expect(f.receiver.eatenToday.size).toBe(0);
    expect(f.next).not.toHaveBeenCalled();
  });
  it('preserves exposure when neither person recognises the plant', () => {
    const f = fixture();
    f.donor.inventory.add('toxic_berries', 2);
    f.run();
    expect(f.donor.inventory.count('toxic_berries')).toBe(1);
    expect(f.receiver.eatenToday.get('toxic_berries')).toBe(1);
    expect(f.next).toHaveBeenCalledTimes(1);
    expect(f.receiver.needs.hunger).toBe(46);
  });
  it('does not make a knowledgeable feeder offer a poison to an unknowing child', () => {
    const f = fixture();
    f.donor.knownTech.add('plant_lore');
    f.donor.inventory.add('toxic_berries', 2);
    f.run();
    expect(f.donor.inventory.count('toxic_berries')).toBe(2);
    expect(f.receiver.eatenToday.size).toBe(0);
    expect(f.next).not.toHaveBeenCalled();
  });
  it('leaves a non-feeding handover into the recipient pack unchanged', () => {
    const f = fixture(false);
    f.receiver.knownTech.add('plant_lore');
    f.donor.inventory.add('toxic_berries', 2);
    f.run();
    expect(f.donor.inventory.count('toxic_berries')).toBe(1);
    expect(f.receiver.inventory.count('toxic_berries')).toBe(1);
    expect(f.receiver.eatenToday.size).toBe(0);
    expect(f.receiver.needs.hunger).toBe(60);
    expect(f.next).not.toHaveBeenCalled();
  });
  it('does not prohibit explicit consumption by an informed person', () => {
    const p = actor('Voluntary eater');
    p.knownTech.add('plant_lore');
    p.inventory.add('toxic_berries', 1);
    expect(consumeFood(p, 'toxic_berries')).toBe(true);
    expect(p.inventory.count('toxic_berries')).toBe(0);
    expect(p.eatenToday.get('toxic_berries')).toBe(1);
  });
});
