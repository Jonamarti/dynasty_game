import { describe, expect, it } from 'vitest';
import { makeConfig } from '../core/Config.ts';
import { capacityFor, itemCapacityFor, stow } from '../core/Carry.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';

const carry = makeConfig().carry;
function fixture() {
  const person = new Person('Carrier', 10, 10, 1, new RNG('stow-conservation'));
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  return {person};
}
describe('M16 #75: divisible stack capacity', () => {
  it('limits the whole batch by the item-specific capacity',()=>{
    const {person:p}=fixture(), limit=itemCapacityFor(p,carry,'sticks');
    expect(limit).toBeLessThan(capacityFor(p,carry));
    expect(stow(p,carry,'sticks',limit+4)).toBe(limit);
    expect(p.inventory.count('sticks')).toBe(limit);
  });
  it('counts earlier accepted units against overall capacity',()=>{
    const {person:p}=fixture();
    p.inventory.add('sticks',itemCapacityFor(p,carry,'sticks'));
    const room=capacityFor(p,carry)-p.carrying;
    expect(stow(p,carry,'berries',10)).toBe(room);
    expect(p.carrying).toBe(capacityFor(p,carry));
  });
  it('does not round a fractional stack up to an entire unit',()=>{
    const {person:p}=fixture();
    expect(stow(p,carry,'berries',0.25)).toBe(0.25);
    expect(p.inventory.count('berries')).toBe(0.25);
  });
  it('uses the remaining fractional room instead of losing it',()=>{
    const {person:p}=fixture();
    p.inventory.add('berries',capacityFor(p,carry)-0.25);
    expect(stow(p,carry,'berries',2)).toBe(0.25);
    expect(p.carrying).toBe(capacityFor(p,carry));
    const version=p.inventory.version;
    expect(stow(p,carry,'berries',1)).toBe(0);
    expect(p.inventory.version).toBe(version);
  });
});

describe('M16 #75: capacity policy controls', () => {
  it('does not expand the historical legacy stow limit', () => {
    const { person: p } = fixture();
    const legacy = makeConfig({ carry: { legacyPack: true } }).carry;
    const cap = p.carryCapacity;
    p.inventory.add('berries', cap - 0.25);
    expect(stow(p, legacy, 'berries', 3)).toBe(0.25);
    expect(p.carrying).toBe(cap);
  });
  it('respects the actual smaller carrying capacity late in pregnancy', () => {
    const { person: p } = fixture();
    p.pregnant = true;
    p.gestationLeft = 1;
    const cap = capacityFor(p, carry);
    expect(cap).toBeLessThan(p.carryCapacity);
    expect(stow(p, carry, 'berries', cap + 4)).toBe(
      Math.min(cap, itemCapacityFor(p, carry, 'berries')));
    expect(p.carrying).toBeLessThanOrEqual(cap);
  });
});
