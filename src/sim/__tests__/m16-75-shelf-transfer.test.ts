import { describe, expect, it, vi } from 'vitest';
import { makeConfig } from '../core/Config.ts';
import { capacityFor, itemCapacityFor } from '../core/Carry.ts';
import { telemetry } from '../core/Telemetry.ts';
import { claimDraftTeam, DRAFT_HEADS } from '../systems/Draft.ts';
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
function executeTake(f: ReturnType<typeof fixture>, itemId: string | null, count: number | null = null, carryConfig = carry) {
  const {person,store}=f;
  person.action='take'; person.order=itemId===null ? null : 'take';
  person.targetBuildingId=store.id; person.targetItemId=itemId; person.targetItemCount=count;
  const stopped=vi.fn();
  const ctx={carry:carryConfig,buildingsById:f.buildings,peopleById:f.people,tick:1,onStopped:stopped} as unknown as ActionContext;
  (new ActionSystem() as unknown as {doTake(p:Person,c:ActionContext):void}).doTake(person,ctx);
  return stopped;
}


describe('M16 #75: exact local withdrawals',()=>{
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

describe('M16 #75: withdrawal contracts', () => {
  it('debits only the actual remaining room during late pregnancy', () => {
    const f = fixture(), p = f.person;
    p.pregnant = true;
    p.gestationLeft = 1;
    const cap = capacityFor(p, carry);
    expect(cap).toBeLessThan(p.carryCapacity);
    p.inventory.add('sticks', Math.min(2, itemCapacityFor(p, carry, 'sticks')));
    const room = Math.min(cap - p.carrying, itemCapacityFor(p, carry, 'berries'));
    expect(room).toBeGreaterThan(0);
    f.store.store.add('berries', 10);
    const count = vi.spyOn(telemetry, 'count');
    try {
      expect(executeTake(f, null)).not.toHaveBeenCalled();
      expect(p.inventory.count('berries')).toBe(room);
      expect(f.store.store.count('berries')).toBe(10 - room);
      expect(p.carrying).toBeLessThanOrEqual(cap);
      expect(count).toHaveBeenCalledWith('withdrawn', room);
    } finally { count.mockRestore(); }
  });

  it('preserves the two reserved draft heads and withdraws the real fractional by-product', () => {
    const f = fixture(true);
    const field = new Building(BUILDINGS.field!, 14, 10, f.person.bandId);
    field.complete = true; field.durability = field.def.workTicks;
    const farmer = new Person('Draft worker', field.centerX, field.centerY, f.person.bandId, new RNG('draft-proof'));
    farmer.action = 'sow';
    farmer.targetBuildingId = field.id;
    farmer.targetItemId = 'iron_plough';
    f.people.set(farmer.id, farmer);
    f.buildings.set(field.id, field);
    f.store.store.add('meat', DRAFT_HEADS + 2);
    f.store.store.add('milk', 0.25);
    expect(claimDraftTeam(farmer, f.store, f.people, f.buildings)).toBe(true);
    const count = vi.spyOn(telemetry, 'count');
    try {
      expect(executeTake(f, null)).not.toHaveBeenCalled();
      expect(f.person.inventory.count('meat')).toBe(2);
      expect(f.store.store.count('meat')).toBe(DRAFT_HEADS);
      expect(f.person.inventory.count('milk')).toBe(0.25);
      expect(f.store.store.count('milk')).toBe(0);
      expect(f.store.draftUserId).toBe(farmer.id);
      expect(count).toHaveBeenCalledWith('withdrawn', 2.25);
      expect(count).toHaveBeenCalledWith('herd_culled', 2.25);
    } finally { count.mockRestore(); }
  });

  it('moves a whole garment with its identity and existing wear intact', () => {
    const f = fixture();
    f.store.store.add('hide_loincloth', 1);
    const id = f.store.store.garmentUnitsOf('hide_loincloth')[0]!.unitId;
    expect(f.store.store.setGarmentUnitCondition(id, 0.6, 0)).toBe(true);
    const garment = f.store.store.garmentUnitsOf('hide_loincloth')[0]!;
    expect(executeTake(f, 'hide_loincloth', 1)).not.toHaveBeenCalled();
    expect(f.store.store.count('hide_loincloth')).toBe(0);
    expect(f.person.inventory.garmentUnitsOf('hide_loincloth')).toEqual([garment]);
  });

  it('never expands the legacy shelf withdrawal limit or fits a legacy container', () => {
    const f = fixture(), legacy = makeConfig({ carry: { legacyPack: true } }).carry;
    const cap = f.person.carryCapacity;
    f.person.inventory.add('berries', cap - 0.25);
    f.store.store.add('berries', 3);
    expect(executeTake(f, null, null, legacy)).not.toHaveBeenCalled();
    expect(f.person.carrying).toBe(cap);
    expect(f.store.store.count('berries')).toBe(2.75);
    const g = fixture();
    g.store.store.add('bundle', 1);
    expect(executeTake(g, 'bundle', 1, legacy)).not.toHaveBeenCalled();
    expect(g.person.inventory.count('bundle')).toBe(1);
    expect(g.person.equipment.shoulder).toBeUndefined();
  });

  it('fits a whole withdrawn container only after a real transfer', () => {
    const f = fixture();
    f.store.store.add('bundle', 1);
    expect(executeTake(f, 'bundle', 1)).not.toHaveBeenCalled();
    expect(f.store.store.count('bundle')).toBe(0);
    expect(f.person.inventory.count('bundle')).toBe(1);
    expect(f.person.equipment.shoulder?.item).toBe('bundle');
  });
});
