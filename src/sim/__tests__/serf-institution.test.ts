import { describe, expect, it } from 'vitest';
import { Person } from '../entities/Person.ts';
import { Household } from '../entities/Household.ts';
import { RNG } from '../core/RNG.ts';
import { RelationshipGraph } from '../social/Relationships.ts';
import type { ModuleId } from '../core/SimulationModules.ts';
import { assignSerfOwnership, settleSerfInstitution } from '../social/SerfInstitution.ts';

function fixture() {
  const adult = (name: string) => {
    const person = new Person(name, 4, 4, 1, new RNG(name));
    person.age = 30 * person.daysPerYear;
    return person;
  };
  const chief = adult('chief');
  const binder = adult('binder');
  const crown = new Household('Chief house', chief.id, 1, 0);
  const house = new Household('Binder house', binder.id, 1, 0);
  crown.add(chief.id);
  house.add(binder.id);
  chief.householdId = crown.id;
  binder.householdId = house.id;
  const band = { id: 1, chiefId: chief.id };
  const captives = ['a', 'b', 'c', 'd'].map(name => {
    const p = adult(name);
    p.captiveOf = band.id;
    p.captiveFrom = 2;
    return p;
  });
  const people = [chief, binder, ...captives];
  const peopleById = new Map<number, Person>(people.map(p => [p.id, p]));
  const householdsById = new Map<number, Household>([[house.id, house], [crown.id, crown]]);
  const relationships = new RelationshipGraph();
  const ownership = { peopleById, householdsById, tick: 50, disabledModules: undefined as readonly ModuleId[] | undefined };
  const escaped: number[] = [];
  const upkeep = { people, bands: [band], peopleById, householdsById, relationships,
    tick: 50, escape: (p: Person) => {
      escaped.push(p.id);
      p.captiveOf = null;
      p.serfOf = null;
    } };
  return { chief, binder, crown, house, band, captives, relationships, ownership, upkeep, escaped };
}

describe('institutional serfdom boundary', () => {
  it('requires law or an enabled crown for adult ownership, without changing ordinary captivity', () => {
    const { chief, binder, band, captives, house, ownership } = fixture();
    const [adult, child] = captives;
    child!.age = child!.daysPerYear;
    assignSerfOwnership(adult!, binder, band, ownership);
    expect(adult!.serfOf).toBeNull();
    chief.knownTech.add('kingship');
    ownership.disabledModules = ['royalLeadership'];
    assignSerfOwnership(adult!, binder, band, ownership);
    expect(adult!.serfOf).toBeNull();
    chief.knownTech.add('law_code');
    assignSerfOwnership(adult!, binder, band, ownership);
    assignSerfOwnership(child!, binder, band, ownership);
    expect(adult!.serfOf).toBe(house.id);
    expect(child!.serfOf).toBeNull();
    expect(adult!.captiveOf).toBe(band.id);
    expect(child!.captiveOf).toBe(band.id);
    expect(adult!.captiveFrom).toBe(2);
  });

  it('uses the chief house as fallback and inherits ownership from an extinct house', () => {
    const { chief, binder, band, crown, house, captives, ownership, upkeep, escaped } = fixture();
    chief.knownTech.add('law_code');
    const [inherited, fallback] = captives;
    assignSerfOwnership(inherited!, binder, band, ownership);
    expect(inherited!.serfOf).toBe(house.id);
    house.remove(binder.id);
    binder.householdId = null;
    assignSerfOwnership(fallback!, binder, band, ownership);
    expect(fallback!.serfOf).toBe(crown.id);
    settleSerfInstitution(upkeep);
    expect(inherited!.serfOf).toBe(crown.id);
    expect(escaped).toEqual([]);
  });

  it('calls the canonical escape path only for the trusting serf quorum, in roster order', () => {
    const { captives, house, relationships, upkeep, escaped } = fixture();
    const [a, b, c, ordinary] = captives;
    for (const p of [a!, b!]) p.serfOf = house.id;
    for (const x of captives) for (const y of captives) {
      if (x !== y) relationships.addDeed(x.id, y.id, 60, upkeep.tick);
    }
    settleSerfInstitution(upkeep);
    expect(escaped).toEqual([]);
    c!.serfOf = house.id;
    settleSerfInstitution(upkeep);
    expect(escaped).toEqual([a!.id, b!.id, c!.id]);
    expect(ordinary!.captiveOf).toBe(1);
    expect(ordinary!.serfOf).toBeNull();
  });
});
