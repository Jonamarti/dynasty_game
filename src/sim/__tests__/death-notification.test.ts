import { describe, expect, it } from 'vitest';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { SocialSystem } from '../social/SocialSystem.ts';
import { RelationshipGraph } from '../social/Relationships.ts';
import { BandRelations } from '../social/BandRelations.ts';
import { SpatialHash } from '../core/SpatialHash.ts';

function fixture() {
  const people = ['Spouse', 'Deceased', 'Finder', 'Messenger', 'Other'].map((name, i) =>
    new Person(name, 4 + i, 4, 0, new RNG('death-notice-' + name)));
  const [spouse, deceased, finder, messenger, other] = people as [Person, Person, Person, Person, Person];
  spouse.spouseId = deceased.id;
  deceased.spouseId = spouse.id;
  const social = new SocialSystem(new RelationshipGraph(), new Map(), new BandRelations());
  return { spouse, deceased, finder, messenger, other, social, people,
    peopleById: new Map<number, Person>(people.map(p => [p.id, p])) };
}

describe('family death notification boundary', () => {
  it('does not make the spouse widowed until a real body-found report reaches them through an intermediary', () => {
    const { spouse, deceased, finder, messenger, social, peopleById } = fixture();
    deceased.alive = false;
    const eventId = social.findBody(finder, deceased, null, deceased.x, deceased.y, 40);
    expect(spouse.spouseId).toBe(deceased.id);
    expect(spouse.memory.has(eventId)).toBe(false);
    social.converse(finder, messenger, 41, peopleById, 'chat');
    expect(messenger.memory.all()).toMatchObject([
      { eventId, type: 'body_found', actorId: deceased.id, firsthand: false, confidence: 0.75, sourceId: finder.id },
    ]);
    expect(spouse.spouseId).toBe(deceased.id);
    social.converse(messenger, spouse, 42, peopleById, 'chat');
    expect(spouse.spouseId).toBeNull();
    expect(spouse.memory.all()).toMatchObject([
      { eventId, type: 'body_found', actorId: deceased.id, firsthand: false, confidence: 0.5625, sourceId: messenger.id },
    ]);
  });

  it('distinguishes the victim of a killing from the actor and preserves firsthand and unrelated-death behavior', () => {
    const { spouse, deceased, finder, other, social, people, peopleById } = fixture();
    spouse.spouseId = deceased.id;
    spouse.x = 40; spouse.y = 40;
    const hash = new SpatialHash<Person>(8);
    hash.rebuild(people);
    other.alive = false;
    const unrelated = social.findBody(finder, other, null, other.x, other.y, 39);
    social.converse(finder, spouse, 40, peopleById, 'chat');
    expect(spouse.memory.has(unrelated)).toBe(true);
    expect(spouse.spouseId).toBe(deceased.id);
    deceased.alive = false;
    const killer = people.find(p => p !== spouse && p !== deceased && p !== finder && p !== other)!;
    const murder = social.emit('murder', killer, deceased, 1, 41, hash, 12);
    expect(finder.memory.has(murder.id)).toBe(true);
    expect(spouse.memory.has(murder.id)).toBe(false);
    expect(spouse.spouseId).toBe(deceased.id);
    const story = finder.memory.all().find(entry => entry.eventId === murder.id)!;
    social.tellStory(finder, spouse, story, peopleById, 42);
    expect(spouse.spouseId).toBeNull();
    expect(spouse.memory.all().find(entry => entry.eventId === murder.id)).toMatchObject({
      actorId: killer.id, targetId: deceased.id, firsthand: false,
    });
    const direct = fixture();
    direct.deceased.alive = false;
    const found = direct.social.findBody(direct.spouse, direct.deceased, null, 4, 4, 40);
    expect(direct.spouse.spouseId).toBeNull();
    expect(direct.spouse.memory.all().find(entry => entry.eventId === found)?.firsthand).toBe(true);
  });

  it('does not apply an unadmitted faint report or clear a subsequent partner on duplicate old news', () => {
    const { spouse, deceased, finder, messenger, other, social, peopleById } = fixture();
    deceased.alive = false;
    const eventId = social.findBody(finder, deceased, null, deceased.x, deceased.y, 40);
    const story = finder.memory.all().find(entry => entry.eventId === eventId)!;
    social.tellStory(finder, spouse, { ...story, confidence: 0.1 }, peopleById, 41);
    expect(spouse.memory.has(eventId)).toBe(false);
    expect(spouse.spouseId).toBe(deceased.id);
    social.tellStory(finder, spouse, story, peopleById, 42);
    expect(spouse.spouseId).toBeNull();
    spouse.spouseId = other.id;
    social.tellStory(finder, spouse, story, peopleById, 43);
    expect(spouse.spouseId).toBe(other.id);
    expect(spouse.memory.all().map(entry => entry.eventId)).toEqual([eventId]);
    expect(messenger.memory.has(eventId)).toBe(false);
  });
});
