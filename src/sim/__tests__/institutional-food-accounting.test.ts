import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { noteTempleContribution } from '../systems/InstitutionalFoodAccounting.ts';
import { Person } from '../entities/Person.ts';
import { Household } from '../entities/Household.ts';
import { Building, BUILDINGS } from '../entities/Building.ts';
import { RNG } from '../core/RNG.ts';
import { telemetry } from '../core/Telemetry.ts';
import { CONTRIBUTION_RENOWN } from '../social/Polity.ts';

function fixture() {
  const person = new Person('giver', 10, 10, 0, new RNG('account-giver'));
  const chief = new Person('chief', 11, 10, 0, new RNG('account-chief'));
  const house = new Household('giver house', person.id, 0, 0);
  person.householdId = house.id;
  const temple = new Building(BUILDINGS.granary!, 12, 10, 0);
  const ordinary = new Building(BUILDINGS.granary!, 15, 10, 0);
  const ctx = {
    chiefByBand: new Map([[0, chief.id]]),
    templeByBand: new Map([[0, temple.id]]),
    householdsById: new Map([[house.id, house]]),
    peopleById: new Map([[person.id, person], [chief.id, chief]]),
  };
  return { person, chief, house, temple, ordinary, ctx };
}

describe('institutional food accounting boundary', () => {
  let wasEnabled = false;
  beforeEach(() => { wasEnabled = telemetry.isEnabled(); telemetry.enable(); });
  afterEach(() => { if (!wasEnabled) telemetry.disable(); });

  it('ignores ordinary storage and counts a temple delivery even without accounting', () => {
    const { person, house, temple, ordinary, ctx } = fixture();
    const before = [telemetry.get('food_stored_temple'), telemetry.get('contribution_recorded')];
    const renown = house.renown;
    noteTempleContribution(person, ordinary, 3, ctx);
    expect([telemetry.get('food_stored_temple'), telemetry.get('contribution_recorded')]).toEqual(before);
    noteTempleContribution(person, temple, 3, ctx);
    expect(telemetry.get('food_stored_temple') - before[0]!).toBe(3);
    expect(telemetry.get('contribution_recorded') - before[1]!).toBe(0);
    expect(house.contributed).toBe(0);
    expect(house.renown).toBe(renown);
  });

  it('credits the actual giver household only with an accounting chief and no additional physical transfer', () => {
    const { person, chief, house, temple, ctx } = fixture();
    const before = telemetry.get('contribution_recorded');
    const renown = house.renown;
    chief.knownTech.add('accounting');
    temple.store.add('dried_meat', 4);
    noteTempleContribution(person, temple, 4, ctx);
    expect(house.contributed).toBe(4);
    expect(house.renown).toBe(renown + 4 * CONTRIBUTION_RENOWN);
    expect(telemetry.get('contribution_recorded') - before).toBe(4);
    expect(temple.store.count('dried_meat')).toBe(4);
    person.householdId = null;
    noteTempleContribution(person, temple, 2, ctx);
    expect(house.contributed).toBe(4);
    expect(telemetry.get('contribution_recorded') - before).toBe(4);
  });
});
