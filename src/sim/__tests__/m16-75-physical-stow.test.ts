import { describe, expect, it } from 'vitest';
import { makeConfig } from '../core/Config.ts';
import { capacityFor, stow } from '../core/Carry.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';

const carry = makeConfig().carry;
function fixture() {
  const person = new Person('Carrier', 10, 10, 1, new RNG('stow-conservation'));
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  return {person};
}
describe('M16 #75: whole physical items', () => {
  it('does not fit or create a fraction of a physical container',()=>{
    const {person:p}=fixture(), before=capacityFor(p,carry);
    expect(stow(p,carry,'bundle',0.5)).toBe(0);
    expect(p.inventory.count('bundle')).toBe(0);
    expect(p.equipment.shoulder).toBeUndefined();
    expect(capacityFor(p,carry)).toBe(before);
  });
  it('rolls back a newly fitted container when no whole unit fits',()=>{
    const {person:p}=fixture();
    p.inventory.add('sticks',100); // oversized pre-existing load
    const before=capacityFor(p,carry);
    expect(stow(p,carry,'bundle',1)).toBe(0);
    expect(p.inventory.count('bundle')).toBe(0);
    expect(p.equipment.shoulder).toBeUndefined();
    expect(capacityFor(p,carry)).toBe(before);
    expect(p.carryContainerCapacity).toBe(0);
  });
  it('preserves the successful fitting of a whole container',()=>{
    const {person:p}=fixture();
    expect(stow(p,carry,'bundle',1)).toBe(1);
    expect(p.inventory.count('bundle')).toBe(1);
    expect(p.equipment.shoulder?.item).toBe('bundle');
  });
  it('does not create a garment from a fractional offer', () => {
    const { person: p } = fixture();
    expect(stow(p, carry, 'hide_loincloth', 0.5)).toBe(0);
    expect(p.inventory.count('hide_loincloth')).toBe(0);
    expect(p.inventory.garmentUnitsOf('hide_loincloth')).toHaveLength(0);
  });
  it('bounds a multi-container offer and preserves an already fitted shoulder', () => {
    const { person: p } = fixture();
    expect(stow(p, carry, 'bundle', 3)).toBe(1);
    expect(p.inventory.count('bundle')).toBe(1);
    const fitted = p.equipment.shoulder;
    const before = p.carryContainerCapacity;
    expect(stow(p, carry, 'bundle', 1)).toBe(0);
    expect(p.equipment.shoulder).toBe(fitted);
    expect(p.carryContainerCapacity).toBe(before);
  });
  it('keeps physical items integral in the legacy pack without fitting equipment', () => {
    const { person: p } = fixture();
    const legacy = makeConfig({ carry: { legacyPack: true } }).carry;
    expect(stow(p, legacy, 'bundle', 0.5)).toBe(0);
    expect(stow(p, legacy, 'hide_loincloth', 0.5)).toBe(0);
    expect(stow(p, legacy, 'bundle', 1.5)).toBe(1);
    expect(stow(p, legacy, 'hide_loincloth', 1.5)).toBe(1);
    expect(p.inventory.count('bundle')).toBe(1);
    expect(p.inventory.garmentUnitsOf('hide_loincloth')).toHaveLength(1);
    expect(p.equipment.shoulder).toBeUndefined();
  });
});
