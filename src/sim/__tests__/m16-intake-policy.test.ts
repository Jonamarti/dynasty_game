import { describe, expect, it, vi } from 'vitest';
import { assessMealStock, hasMealAmount, mealDefinition, validMealPortion } from '../core/MealPolicy.ts';
import { evaluateWaterArrival, operationalWell } from '../core/WaterPolicy.ts';
import { appealOf, bestFoodFor, consumeFood, consumeFoodAtSource } from '../core/Macros.ts';
import { Person } from '../entities/Person.ts';
import { BUILDINGS, Building } from '../entities/Building.ts';
import { RNG } from '../core/RNG.ts';

describe('#234 V1b: the own-pack meal contract and actual debit', () => {
  it('distinguishes physical food, positive fractional stock and an invalid portion', () => {
    expect(assessMealStock('berries', 0.25)).toBe('admissible');
    expect(assessMealStock('berries', 0)).toBe('no_food');
    expect(assessMealStock('acorn', 2)).toBe('not_edible');
    expect(assessMealStock('no_such_item', 2)).toBe('not_edible');
    expect(mealDefinition('toxic_berries')).not.toBeNull(); // physical, not risk acceptance
    for (const amount of [0, -1, NaN, Infinity]) expect(hasMealAmount(amount)).toBe(false);
    for (const portion of [0, -1, NaN, Infinity, 1.01]) expect(validMealPortion(portion)).toBe(false);
    for (const portion of [0.001, 0.25, 1]) expect(validMealPortion(portion)).toBe(true);
  });

  it('reads the known pack without debit or new RNG, and revalidates the actual amount', () => {
    const p = new Person('Meal', 10, 10, 1, new RNG('meal-policy'));
    for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
    p.inventory.add('apple', 0.25);
    p.needs.hunger = 60; p.needs.thirst = 30;
    const version = p.inventory.version;
    expect(assessMealStock('apple', p.inventory.count('apple'))).toBe('admissible');
    expect(bestFoodFor(p)).toBe('apple');
    expect(p.inventory.version).toBe(version);
    expect(p.needs.hunger).toBe(60);
    p.inventory.remove('apple', 0.25); // source changed after the offer
    const rng = new RNG('meal-policy-no-debit'), before = rng.snapshot();
    expect(consumeFood(p, 'apple', 1, true, rng)).toBe(false);
    expect(p.needs.hunger).toBe(60);
    expect(p.needs.thirst).toBe(30);
    expect(rng.snapshot()).toEqual(before);
    expect(consumeFoodAtSource(p, 'apple', 1, true, rng, false, 0.25)).toBe(true);
    expect(p.needs.hunger).toBe(56);
    expect(p.needs.thirst).toBe(28.5);
  });

  it('keeps the existing knowledge veto out of the physical food gate', () => {
    const p = new Person('Knows', 10, 10, 1, new RNG('meal-policy-knowledge'));
    for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
    p.inventory.add('toxic_berries', 1);
    p.knownTech.add('plant_lore');
    expect(assessMealStock('toxic_berries', 1)).toBe('admissible');
    expect(appealOf(p, 'toxic_berries')).toBe(0);
    expect(bestFoodFor(p)).toBeNull();
  });
});

describe('#234 V1b: the water contract at physical arrival', () => {
  it('preserves the rounded radius and never consults salt when requesting fresh', () => {
    const world = {
      isDrinkingWater: vi.fn((x: number, y: number) => x === 12 && y === 10),
      isSaltWater: vi.fn(() => true),
    };
    expect(evaluateWaterArrival('fresh', 10.1, 10.1, world, [])).toEqual({
      scope: 'arrival', status: 'admissible', source: 'shore', reason: null,
    });
    expect(world.isSaltWater).not.toHaveBeenCalled();
    expect(evaluateWaterArrival('fresh', 9, 10, world, []).reason).toBe('no_water');
  });

  it('preserves explicit salt intent, even with fresh water nearby or if salt has gone', () => {
    const world = {
      isDrinkingWater: vi.fn(() => true),
      isSaltWater: vi.fn(() => true),
    };
    expect(evaluateWaterArrival('salt', 10, 10, world, [])).toEqual({
      scope: 'arrival', status: 'risky', source: 'salt', reason: 'salt_water',
    });
    world.isSaltWater.mockReturnValue(false);
    expect(evaluateWaterArrival('salt', 10, 10, world, [])).toEqual({
      scope: 'arrival', status: 'physically_impossible', source: null, reason: 'no_water',
    });
    expect(world.isDrinkingWater).not.toHaveBeenCalled();
  });

  it('checks a shared operational well only after natural water, and revalidates completion, damage and reach', () => {
    const well = new Building(BUILDINGS.well!, 10, 10, 1);
    const world = { isDrinkingWater: vi.fn(() => false), isSaltWater: vi.fn(() => false) };
    const arrival = () => evaluateWaterArrival('fresh', well.centerX, well.centerY, world, [well]);
    expect(operationalWell(well)).toBe(false);
    expect(arrival().reason).toBe('no_water');
    well.complete = true;
    well.durability = well.def.workTicks;
    expect(operationalWell(well)).toBe(true);
    expect(arrival().source).toBe('well');
    expect(evaluateWaterArrival('fresh', 40, 40, world, [well]).reason).toBe('no_water');
    world.isDrinkingWater.mockReturnValue(true);
    expect(arrival().source).toBe('shore');
    world.isDrinkingWater.mockReturnValue(false);
    well.durability = 0;
    expect(operationalWell(well)).toBe(false);
    expect(arrival().reason).toBe('no_water');
  });
});
