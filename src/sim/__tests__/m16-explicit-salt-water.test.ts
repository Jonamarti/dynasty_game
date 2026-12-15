import { describe, expect, it, vi } from 'vitest';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';

type Drinking = {
  doDrink(person: Person, ctx: ActionContext): void;
  travel(...args: unknown[]): boolean;
};

function arrival(fresh: boolean, salt: boolean, order: 'drink' | null = null, deliberateSalt = false) {
  const person = new Person('Thirsty', 10, 10, 1, new RNG('explicit-salt'));
  person.action = 'drink';
  person.order = order;
  person.targetX = 10;
  person.targetY = 10;
  person.needs.thirst = 30;
  person.health = 90;
  if (deliberateSalt) person.saltDrinkTarget = true;
  const onStopped = vi.fn();
  const ctx = {
    world: {
      isDrinkingWater: (x: number, y: number) => fresh && x === 10 && y === 11,
      isSaltWater: (x: number, y: number) => salt && x === 11 && y === 10,
    },
    buildingsById: new Map(),
    onStopped,
  } as unknown as ActionContext;
  const action = new ActionSystem() as unknown as Drinking;
  // Isolate arrival: exercise the real drinking, source checks and refusal,
  // not movement or the scorer's choice of a distant water target.
  vi.spyOn(action, 'travel').mockReturnValue(true);
  return { person, onStopped, drink: () => action.doDrink(person, ctx) };
}

function expectMissingWater(f: ReturnType<typeof arrival>) {
  f.drink();
  expect(f.person.needs.thirst).toBe(30);
  expect(f.person.health).toBe(90);
  expect(f.onStopped).toHaveBeenCalledWith(f.person, 'drink', 'no_water');
  expect(f.person.action).toBe('idle');
  expect(f.person.order).toBeNull();
}

describe('M16 #165: never substitute saline water for a freshwater target', () => {
  it('refuses an autonomous arrival with only saline water nearby', () => {
    expectMissingWater(arrival(false, true));
  });
  it('refuses a freshwater order when only saline water remains', () => {
    expectMissingWater(arrival(false, true, 'drink'));
  });
  it('drinks fresh water when both types are reachable', () => {
    const f = arrival(true, true);
    f.drink();
    expect(f.person.needs.thirst).toBe(24);
    expect(f.person.health).toBe(90);
    expect(f.onStopped).not.toHaveBeenCalled();
    expect(f.person.action).toBe('drink');
  });
  it.each([false, true])('preserves deliberate saline harm when fresh water is %s', fresh => {
    const f = arrival(fresh, true, 'drink', true);
    f.drink();
    expect(f.person.needs.thirst).toBe(34);
    expect(f.person.health).toBe(89);
    expect(f.onStopped).toHaveBeenCalledWith(f.person, 'drink', 'salt_water');
    expect(f.person.action).toBe('idle');
    expect(f.person.order).toBeNull();
  });
  it('does not replace a missing explicit saline source with freshwater', () => {
    expectMissingWater(arrival(true, false, 'drink', true));
  });
  it('refuses if neither source exists', () => {
    expectMissingWater(arrival(false, false));
  });
  it('preserves freshwater drinking until thirst is satisfied', () => {
    const f = arrival(true, false);
    for (let i = 0; i < 5; i++) f.drink();
    expect(f.person.needs.thirst).toBe(0);
    expect(f.person.health).toBe(90);
    expect(f.person.action).toBe('idle');
    expect(f.onStopped).not.toHaveBeenCalled();
  });
});
