import { describe, expect, it } from 'vitest';
import { scoreRaidCapture } from '../ai/RaidCaptureScoring.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { RelationshipGraph } from '../social/Relationships.ts';
import { TimeManager } from '../core/TimeManager.ts';
import { makeConfig } from '../core/Config.ts';
import { RAID_CAPTURE } from '../social/Captivity.ts';

function adult(name: string, band: number, x: number): Person {
  const p = new Person(name, x, 10, band, new RNG(name));
  p.age = 30 * p.daysPerYear;
  return p;
}
function fixture() {
  const person = adult('raider', 0, 10);
  const target = adult('target', 1, 11);
  const ally = adult('ally', 0, 12);
  const previous = adult('previous', 2, 13);
  const relationships = new RelationshipGraph();
  const time = new TimeManager(makeConfig({ seed: 'raid-score' }).time);
  const ctx = { time, relationships };
  person.raidingBandId = 1;
  person.raidingUntil = time.tick + 1;
  target.health = 1;
  const neighbours = [target, ally, previous];
  const score = (existing = 0, urgent = false) => scoreRaidCapture(
    person, neighbours, ctx, existing, existing > 0 ? previous : null, {
      pressedByNeed: () => urgent,
      proximityBonus: () => 1,
      pickBest: (items, value) => items.reduce<Person | null>(
        (best, item) => best === null || value(item) > value(best) ? item : best, null),
    });
  return { person, target, ally, previous, relationships, time, score };
}

describe('organized raid capture scoring boundary', () => {
  it('offers raid capture without rope only during an active raid and when needs permit', () => {
    const { person, target, time, score } = fixture();
    expect(person.inventory.count('rope')).toBe(0);
    expect(score()).toEqual({ restrainScore: RAID_CAPTURE, restrainee: target });
    expect(score(0, true)).toEqual({ restrainScore: 0, restrainee: null });
    person.raidingUntil = time.tick;
    expect(score()).toEqual({ restrainScore: 0, restrainee: null });
    person.raidingUntil = time.tick + 1;
    person.raidingBandId = null;
    expect(score()).toEqual({ restrainScore: 0, restrainee: null });
  });

  it('preserves a stronger or tied individual restraint and rejects kin or held targets', () => {
    const { person, target, previous, relationships, time, score } = fixture();
    for (const existing of [RAID_CAPTURE, RAID_CAPTURE + 1]) {
      expect(score(existing)).toEqual({ restrainScore: existing, restrainee: previous });
    }
    relationships.setKinship(person.id, target.id, 0.5);
    expect(score()).toEqual({ restrainScore: 0, restrainee: null });
    relationships.setKinship(person.id, target.id, 0);
    target.heldBy = previous.id;
    target.heldUntil = time.tick;
    expect(score()).toEqual({ restrainScore: 0, restrainee: null });
  });
});
