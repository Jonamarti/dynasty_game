import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { consumeFood, consumeFoodAtSource } from '../core/Macros.ts';
import { RNG } from '../core/RNG.ts';
import { telemetry } from '../core/Telemetry.ts';
import { Person } from '../entities/Person.ts';
import { fromPersonRecord, toPersonRecord } from '../persistence/EntityRecords.ts';

function eater() {
  const p = new Person('Meal observer', 10, 10, 1, new RNG('meal-evidence'), 40);
  for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
  p.age = 25 * p.daysPerYear;
  p.needs.hunger = 80;
  p.needs.thirst = 20;
  return p;
}

function fixedRoll(value: number) {
  const next = vi.fn(() => value);
  return { next, rng: { next } as unknown as RNG };
}

const value = (item: string, outcome: string, field: string) =>
  telemetry.get('meal_outcome_' + item + '_' + outcome + '_' + field);

describe('M16 #167: observe actual food outcomes without changing experience or choice', () => {
  beforeEach(() => { telemetry.reset(); telemetry.enable(); });
  afterEach(() => { telemetry.disable(); telemetry.reset(); });

  it('counts an asymptomatic raw meat meal as a measured outcome, not safety knowledge', () => {
    const p = eater(), roll = fixedRoll(0.99);
    p.inventory.add('meat', 1);
    expect(consumeFood(p, 'meat', 1, true, roll.rng)).toBe(true);
    expect(roll.next).toHaveBeenCalledTimes(1);
    expect(value('meat', 'no_new_illness', 'events')).toBe(1);
    expect(value('meat', 'no_new_illness', 'pack')).toBe(1);
    expect(value('meat', 'no_new_illness', 'hunger_relief_sum')).toBe(30);
    expect(value('meat', 'no_new_illness', 'hunger_before_sum')).toBe(80);
    expect(p.beliefs.get('sick:meat')).toBeUndefined();
    expect(telemetry.get('risky_meals_meat')).toBe(1);
  });

  it('counts a bad raw meal and actual signed need deltas, preserving historical learning', () => {
    const p = eater(), roll = fixedRoll(0);
    p.inventory.add('meat', 1);
    expect(consumeFood(p, 'meat', 1, true, roll.rng)).toBe(true);
    expect(roll.next).toHaveBeenCalledTimes(1);
    expect(value('meat', 'poisoning_event', 'events')).toBe(1);
    expect(value('meat', 'poisoning_event', 'hunger_relief_sum')).toBe(0);
    expect(value('meat', 'poisoning_event', 'thirst_relief_sum')).toBe(-30);
    expect(value('meat', 'poisoning_event', 'prior_adverse_belief')).toBe(0);
    expect(telemetry.get('poisoned_meat')).toBe(1);
    expect(p.beliefs.get('sick:meat')?.value).toBe(1);
  });

  it('measures recognition and prior belief independently of whether a berry makes someone ill', () => {
    const a = eater(), b = eater(), roll = fixedRoll(0.99);
    a.knownTech.add('plant_lore');
    b.knownTech.delete('plant_lore');
    b.beliefs.learn('sick:toxic_berries', 1, 0.7, 'own', 0);
    for (const p of [a, b]) {
      p.inventory.add('toxic_berries', 1);
      expect(consumeFood(p, 'toxic_berries', 1, true, roll.rng)).toBe(true);
    }
    expect(value('toxic_berries', 'no_new_illness', 'events')).toBe(2);
    expect(value('toxic_berries', 'no_new_illness', 'recognised_poison')).toBe(1);
    expect(value('toxic_berries', 'no_new_illness', 'prior_adverse_belief')).toBe(1);
    expect(a.knownTech.has('plant_lore')).toBe(true);
    expect(telemetry.get('ate_toxic_wise')).toBe(1);
    expect(telemetry.get('ate_toxic_unwise')).toBe(1);
  });

  it('does not confuse pre-existing illness with a fresh poisoning roll', () => {
    const p = eater();
    p.conditions.push({ kind: 'poisoning', severity: 'mild', daysLeft: 1, item: 'meat' });
    p.inventory.add('fish', 2);
    expect(consumeFood(p, 'fish', 1, true, fixedRoll(0.99).rng)).toBe(true);
    expect(value('fish', 'no_new_illness', 'already_poisoned')).toBe(1);
    expect(value('fish', 'poisoning_event', 'events')).toBe(0);
    expect(consumeFood(p, 'fish', 2, true, fixedRoll(0).rng)).toBe(true);
    expect(value('fish', 'poisoning_event', 'already_poisoned')).toBe(1);
    expect(p.conditions).toHaveLength(1);
    expect(p.conditions[0]?.severity).toBe('severe');
  });

  it('counts a fractional debited source portion and its actual need relief', () => {
    const p = eater();
    expect(consumeFoodAtSource(p, 'meat', 1, true, fixedRoll(0.99).rng, false, 0.25)).toBe(true);
    expect(value('meat', 'no_new_illness', 'events')).toBe(1);
    expect(value('meat', 'no_new_illness', 'units')).toBe(0.25);
    expect(value('meat', 'no_new_illness', 'source')).toBe(1);
    expect(value('meat', 'no_new_illness', 'hunger_relief_sum')).toBe(7.5);
    expect(p.inventory.count('meat')).toBe(0);
  });

  it('distinguishes no risk modelled from a risky meal without a disease stream', () => {
    const p = eater(), roll = fixedRoll(0);
    p.inventory.add('meat', 1);
    p.inventory.add('roast_meat', 1);
    expect(consumeFood(p, 'meat')).toBe(true);
    expect(consumeFood(p, 'roast_meat', 1, true, roll.rng)).toBe(true);
    expect(value('meat', 'unassessed', 'events')).toBe(1);
    expect(value('meat', 'no_new_illness', 'events')).toBe(0);
    expect(value('roast_meat', 'no_modelled_risk', 'events')).toBe(1);
    expect(roll.next).not.toHaveBeenCalled();
  });

  it('does not create evidence or draw RNG for rejected or zero intake', () => {
    const p = eater(), roll = fixedRoll(0);
    expect(consumeFood(p, 'meat', 1, true, roll.rng)).toBe(false);
    expect(consumeFoodAtSource(p, 'fish', 1, true, roll.rng, false, 0)).toBe(false);
    expect(consumeFoodAtSource(p, 'nonexistent', 1, true, roll.rng)).toBe(false);
    expect(Object.keys(telemetry.snapshot()).filter(k => k.startsWith('meal_outcome_'))).toEqual([]);
    expect(roll.next).not.toHaveBeenCalled();
  });

  it('leaves the exact actor record and RNG identical with observation off or on', () => {
    const p = eater();
    p.inventory.add('meat', 3);
    const record = JSON.parse(JSON.stringify(toPersonRecord(p, 0)));
    const run = (enabled: boolean) => {
      telemetry.reset();
      if (enabled) telemetry.enable(); else telemetry.disable();
      const actor = fromPersonRecord(JSON.parse(JSON.stringify(record)));
      const rng = new RNG('same-meals');
      for (let tick = 1; tick <= 3; tick++) consumeFood(actor, 'meat', tick, true, rng);
      return { actor: toPersonRecord(actor, 3), rng: rng.snapshot() };
    };
    const off = run(false);
    expect(telemetry.snapshot()).toEqual({});
    const on = run(true);
    expect(on).toEqual(off);
    expect(value('meat', 'no_new_illness', 'events') + value('meat', 'poisoning_event', 'events')).toBe(3);
  });
});
