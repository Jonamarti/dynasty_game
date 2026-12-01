import { describe, expect, it, vi } from 'vitest';
import { makeConfig } from '../core/Config.ts';
import { capacityFor } from '../core/Carry.ts';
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


describe('M16 #75 B: exact local withdrawals',()=>{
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
