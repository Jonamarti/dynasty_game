import { describe, expect, it } from 'vitest';
import { storageHouseholdId, surplusTemplePreference, hasTempleRations, institutionalLarderPreference } from '../ai/InstitutionalStorageScoring.ts';
import { Person } from '../entities/Person.ts';
import { Household } from '../entities/Household.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { RNG } from '../core/RNG.ts';
import { RelationshipGraph } from '../social/Relationships.ts';
import { TEMPLE_PULL } from '../social/Polity.ts';

function fixture() {
  const person = new Person('worker', 10, 10, 0, new RNG('storage-worker'));
  const chief = new Person('chief', 11, 10, 0, new RNG('storage-chief'));
  const house = new Household('worker house', person.id, 0, 0);
  const owner = new Household('chief house', chief.id, 0, 0);
  person.householdId = house.id;
  const temple = new Building(BUILDINGS.granary!, 12, 10, 0);
  const ctx = {
    chiefByBand: new Map([[0, chief.id]]),
    templeByBand: new Map([[0, temple.id]]),
    householdsById: new Map([[house.id, house], [owner.id, owner]]),
    peopleById: new Map([[person.id, person], [chief.id, chief]]),
    buildingsById: new Map([[temple.id, temple]]),
    relationships: new RelationshipGraph(),
  };
  return { person, chief, house, owner, temple, ctx };
}

describe('institutional storage scoring boundary', () => {
  it('uses the owner household only when the person has one, without changing household membership', () => {
    const { person, house, owner } = fixture();
    expect(storageHouseholdId(person)).toBe(house.id);
    person.serfOf = owner.id;
    expect(storageHouseholdId(person)).toBe(owner.id);
    expect(person.householdId).toBe(house.id);
    person.serfOf = null;
    person.householdId = null;
    expect(storageHouseholdId(person)).toBeNull();
  });

  it('applies the existing temple pull to food surplus, never to material unload', () => {
    const { person, chief, temple, ctx } = fixture();
    person.traits.loyalty = 0.5;
    chief.knownTech.add('redistribution');
    expect(surplusTemplePreference(person, ctx, false)).toEqual({ templeId: undefined, toTemple: 0 });
    expect(surplusTemplePreference(person, ctx, true)).toEqual({
      templeId: temple.id, toTemple: TEMPLE_PULL * (0.25 + person.traits.loyalty),
    });
    ctx.chiefByBand.clear();
    expect(surplusTemplePreference(person, ctx, true)).toEqual({ templeId: temple.id, toTemple: 0 });
  });

  it('distinguishes a soldier ration destination from actual food and keeps elite membership independent', () => {
    const { person, chief, house, temple, ctx } = fixture();
    person.job = 'forager';
    expect(hasTempleRations(person, ctx)).toBe(false);
    expect(institutionalLarderPreference(person, ctx)).toEqual({ elite: false, ration: undefined });
    person.job = 'soldier';
    expect(institutionalLarderPreference(person, ctx)).toEqual({ elite: false, ration: temple.id });
    expect(hasTempleRations(person, ctx)).toBe(false);
    temple.store.add('dried_meat', 1);
    expect(hasTempleRations(person, ctx)).toBe(true);
    house.headId = chief.id;
    expect(institutionalLarderPreference(person, ctx)).toEqual({ elite: true, ration: temple.id });
    person.job = 'forager';
    expect(hasTempleRations(person, ctx)).toBe(false);
    expect(institutionalLarderPreference(person, ctx)).toEqual({ elite: true, ration: undefined });
  });
});
