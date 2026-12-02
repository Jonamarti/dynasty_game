import { describe, expect, it } from 'vitest';
import { scoreInstitutionalJustice } from '../ai/InstitutionalJusticeScoring.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { RelationshipGraph } from '../social/Relationships.ts';
import { COMPLAIN, COMPLAIN_AFTER, PARLEY, type Case } from '../social/Justice.ts';
import { incur } from '../social/Amends.ts';

function adult(name: string, bandId: number, x = 10): Person {
  const person = new Person(name, x, 10, bandId, new RNG(name));
  person.age = 30 * person.daysPerYear;
  return person;
}

function fixture() {
  const person = adult('complainant', 0);
  const chief = adult('chief', 0);
  const envoy = adult('envoy', 1);
  const foreignChief = adult('foreign-chief', 1, 15);
  const relationships = new RelationshipGraph();
  const chiefByBand = new Map([[0, chief.id], [1, foreignChief.id]]);
  const neighbours = [chief, envoy, foreignChief];
  const rows: { id: string; score: number }[] = [];
  const score = (tick: number, urgent = false) => {
    rows.length = 0;
    return scoreInstitutionalJustice(person, neighbours, { chiefByBand, relationships }, tick, 0.5, {
      add: (id, value) => { rows.push({ id, score: value }); },
      pressedByNeed: () => urgent,
      proximityBonus: () => 1,
      pickBest: (items, value) => items.reduce<Person | null>(
        (best, item) => best === null || value(item) > value(best) ? item : best, null),
    });
  };
  return { person, chief, envoy, foreignChief, relationships, rows, score };
}

describe('institutional justice scoring boundary', () => {
  it('uses the existing grievance age, opinion and need gates', () => {
    const { person, chief, envoy, relationships, rows, score } = fixture();
    incur(envoy, person, 'theft', 4, 0);
    relationships.addDeed(person.id, envoy.id, -50, 0);
    person.traits.tradition = 0.5;
    expect(score(COMPLAIN_AFTER - 1).complainTo).toBeNull();
    expect(rows).toEqual([]);
    expect(score(COMPLAIN_AFTER, true).complainTo).toBeNull();
    expect(rows).toEqual([]);
    expect(score(COMPLAIN_AFTER).complainTo).toBe(chief);
    const rankle = Math.min(1, Math.max(0, -relationships.opinion(person.id, envoy.id) / 50));
    expect(rows).toEqual([{ id: 'complain', score: COMPLAIN * (rankle * (0.4 + person.traits.tradition)) }]);
    person.grievances[0]!.lodged = true;
    expect(score(COMPLAIN_AFTER).complainTo).toBeNull();
    expect(rows).toEqual([]);
  });

  it('offers carried demands before parley and prefers the accused band chief', () => {
    const { person, chief, envoy, foreignChief, rows, score } = fixture();
    const told: Case = { plaintiffId: person.id, plaintiffBandId: 0, accusedId: envoy.id, accusedBandId: 1, kind: 'theft', tick: 0 };
    person.carriedDemand = told;
    person.docket.push(told);
    person.traits.loyalty = 0.5;
    person.traits.tradition = 0.5;
    expect(score(0)).toEqual({ complainTo: chief, parleyWith: foreignChief });
    expect(rows).toEqual([
      { id: 'complain', score: COMPLAIN * (0.6 + person.traits.loyalty * 0.6) },
      { id: 'parley', score: PARLEY * (0.4 + person.traits.tradition) * (1 + 0.5 * 0.6) },
    ]);
    expect(score(0, true)).toEqual({ complainTo: null, parleyWith: null });
    expect(rows).toEqual([]);
  });
});
