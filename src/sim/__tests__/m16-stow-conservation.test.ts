import { describe, expect, it, vi } from 'vitest';
import { makeConfig } from '../core/Config.ts';
import { capacityFor, itemCapacityFor, stow } from '../core/Carry.ts';
import { Person } from '../entities/Person.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { RNG } from '../core/RNG.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';

const carry = makeConfig().carry;
function fixture(pen = false) {
  const person = new Person('Carrier', 10, 10, 1, new RNG('stow-conservation'));
  for (const [id,count] of person.inventory.entries()) person.inventory.remove(id,count);
  const store = new Building(pen ? BUILDINGS.pen! : BUILDINGS.storage_pit!, 10, 10, person.bandId);
  store.complete = true; store.durability = store.def.workTicks;
  person.x=store.centerX; person.y=store.centerY;
  return {person,store,people:new Map([[person.id,person]]),buildings:new Map([[store.id,store]])};
}
function executeTake(f: ReturnType<typeof fixture>, itemId: string | null, count: number | null = null) {
  const {person,store}=f;
  person.action='take'; person.order=itemId===null ? null : 'take';
  person.targetBuildingId=store.id; person.targetItemId=itemId; person.targetItemCount=count;
  const stopped=vi.fn();
  const ctx={carry,buildingsById:f.buildings,peopleById:f.people,tick:1,onStopped:stopped} as unknown as ActionContext;
  (new ActionSystem() as unknown as {doTake(p:Person,c:ActionContext):void}).doTake(person,ctx);
  return stopped;
}

describe('M16 #75: exact quantity accepted and debited',()=>{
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
  });
  it('preserves the successful fitting of a whole container',()=>{
    const {person:p}=fixture();
    expect(stow(p,carry,'bundle',1)).toBe(1);
    expect(p.inventory.count('bundle')).toBe(1);
    expect(p.equipment.shoulder?.item).toBe('bundle');
  });
  it('withdraws a fractional food stack without creating any units',()=>{
    const f=fixture();
    f.store.store.add('berries',0.25);
    expect(executeTake(f,null)).not.toHaveBeenCalled();
    expect(f.person.inventory.count('berries')).toBe(0.25);
    expect(f.store.store.count('berries')).toBe(0);
  });
  it('keeps the rest on the shelf when there is only fractional room',()=>{
    const f=fixture(),p=f.person,cap=capacityFor(p,carry);
    p.inventory.add('berries',cap-0.25);
    f.store.store.add('berries',3);
    const total=p.inventory.count('berries')+f.store.store.count('berries');
    expect(executeTake(f,null)).not.toHaveBeenCalled();
    expect(p.inventory.count('berries')).toBe(cap);
    expect(f.store.store.count('berries')).toBe(2.75);
    expect(p.inventory.count('berries')+f.store.store.count('berries')).toBe(total);
  });
  it('conserves all product stacks during an unspecified pen round',()=>{
    const f=fixture(true);
    f.store.store.add('milk',0.25);
    f.store.store.add('wool',0.5);
    f.store.store.add('meat',2);
    const before=f.store.store.entries();
    expect(executeTake(f,null)).not.toHaveBeenCalled();
    for(const [id,count] of before)
      expect(f.store.store.count(id)+f.person.inventory.count(id)).toBe(count);
    expect(f.person.inventory.count('milk')).toBe(0.25);
    expect(f.person.inventory.count('wool')).toBe(0.5);
    expect(f.person.inventory.count('meat')).toBe(2);
  });
  it('does not debit a named container requested as half a unit',()=>{
    const f=fixture();
    f.store.store.add('bundle',1);
    expect(executeTake(f,'bundle',0.5)).toHaveBeenCalledWith(f.person,'take','hands_full');
    expect(f.store.store.count('bundle')).toBe(1);
    expect(f.person.inventory.count('bundle')).toBe(0);
    expect(f.person.equipment.shoulder).toBeUndefined();
  });
});
