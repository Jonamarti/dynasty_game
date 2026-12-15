import { describe, expect, it } from 'vitest';
import { pickupFixture, pileAt } from './m16-pickup-fixture.ts';

function adult(seed: string) {
  const { sim, person } = pickupFixture(seed);
  person.age = 25 * person.daysPerYear;
  person.pregnant = false;
  person.transportCapacity = 0;
  expect(person.carryCapacity).toBe(10);
  return { sim, person };
}

describe('M16 #80: a mixed pile uses each free carrying unit once', () => {
  for (const first of ['sticks', 'berries'] as const) {
    it('fills ten units in pile order, starting with ' + first, () => {
      const { sim, person } = adult('mixed-' + first);
      const second = first === 'sticks' ? 'berries' : 'sticks';
      const pile = pileAt(sim, person.x, person.y, [[first, 6], [second, 6]]);
      expect(sim.takeFromPile(person, pile)).toBe(10);
      expect(person.inventory.count(first)).toBe(6);
      expect(person.inventory.count(second)).toBe(4);
      expect(pile.contents.count(first)).toBe(0);
      expect(pile.contents.count(second)).toBe(2);
      expect(person.carrying + pile.contents.total).toBe(12);
      expect(sim.pilesById.get(pile.id)).toBe(pile);
    });
  }

  it('uses the remaining room with a pre-existing load', () => {
    const { sim, person } = adult('mixed-preloaded');
    person.inventory.add('apple', 2);
    const pile = pileAt(sim, person.x, person.y, [['sticks', 4], ['berries', 5]]);
    expect(sim.takeFromPile(person, pile)).toBe(8);
    expect(person.inventory.count('apple')).toBe(2);
    expect(person.inventory.count('sticks')).toBe(4);
    expect(person.inventory.count('berries')).toBe(4);
    expect(pile.contents.count('berries')).toBe(1);
    expect(person.carrying + pile.contents.total).toBe(11);
  });

  it('respects fractional bulk and exhausts a pile when it fits', () => {
    const { sim, person } = adult('mixed-fraction');
    const pile = pileAt(sim, person.x, person.y, [['sticks', 4.5], ['berries', 5.5]]);
    expect(sim.takeFromPile(person, pile)).toBe(10);
    expect(person.inventory.count('sticks')).toBe(4.5);
    expect(person.inventory.count('berries')).toBe(5.5);
    expect(pile.contents.total).toBe(0);
    expect(sim.pilesById.has(pile.id)).toBe(false);
  });

  it('preserves the per-item limit and leaves named pickup unchanged', () => {
    const { sim, person } = adult('mixed-targeted');
    const pile = pileAt(sim, person.x, person.y, [['sticks', 9], ['berries', 6]]);
    expect(sim.takeFromPile(person, pile, 'sticks', 9)).toBe(6);
    expect(pile.contents.count('sticks')).toBe(3);
    expect(sim.takeFromPile(person, pile)).toBe(4);
    expect(person.inventory.count('sticks')).toBe(6);
    expect(person.inventory.count('berries')).toBe(4);
    expect(person.carrying + pile.contents.total).toBe(15);
  });
});
