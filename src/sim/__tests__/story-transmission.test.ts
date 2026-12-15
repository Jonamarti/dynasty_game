import { describe, expect, it } from 'vitest';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { SocialSystem } from '../social/SocialSystem.ts';
import { RelationshipGraph } from '../social/Relationships.ts';
import { BandRelations } from '../social/BandRelations.ts';

function fixture() {
  const teller = new Person('Teller', 4, 4, 0, new RNG('story-teller'));
  const listener = new Person('Listener', 5, 4, 0, new RNG('story-listener'));
  const actor = new Person('Actor', 6, 4, 0, new RNG('story-actor'));
  const relationships = new RelationshipGraph();
  const social = new SocialSystem(relationships, new Map(), new BandRelations());
  const people = new Map<number, Person>([teller, listener, actor].map(p => [p.id, p]));
  const record = (id: number, confidence = 1) => {
    teller.memory.record({
      id, type: 'theft', actorId: actor.id, targetId: teller.id,
      x: 4, y: 4, tick: 40, magnitude: 1, witnesses: 1, victimBandId: teller.bandId,
    }, true, confidence);
    return teller.memory.all().find(entry => entry.eventId === id)!;
  };
  return { teller, listener, actor, social, relationships, people, record };
}

describe('story transmission boundary', () => {
  it('preserves the current greeting story budget without sharing place knowledge or beliefs until chat', () => {
    const { teller, listener, actor, social, people, record } = fixture();
    record(101);
    record(102);
    teller.placeMemory.remember('water', 10, 10, 3, 2, 'seen');
    teller.beliefs.learn('eat:fish', 50, 0.8, 'own', 1);
    // The existing catalogue grants one story to greet, despite older comments.
    social.converse(teller, listener, 100, people, 'greet');
    expect(listener.memory.all()).toMatchObject([{
      eventId: 101, actorId: actor.id, tick: 40, firsthand: false,
      confidence: 0.75, sourceId: teller.id,
    }]);
    expect(listener.placeMemory.records('water')).toHaveLength(0);
    expect(listener.beliefs.get('eat:fish')).toBeUndefined();
    social.converse(teller, listener, 101, people, 'chat');
    expect(listener.memory.all().map(entry => entry.eventId)).toEqual([101, 102]);
    expect(listener.placeMemory.records('water')[0]).toMatchObject({ day: 3, source: 'told' });
    expect(listener.beliefs.get('eat:fish')).toMatchObject({ source: 'told', tick: 101 });
  });

  it('keeps the existing extra tale in deep talk when either party knows storytelling', () => {
    for (const withPractice of [false, true]) {
      const { teller, listener, social, people, record } = fixture();
      teller.knownTech.delete('storytelling');
      listener.knownTech.delete('storytelling');
      if (withPractice) listener.knownTech.add('storytelling');
      for (const id of [201, 202, 203, 204]) record(id);
      social.converse(teller, listener, 100, people, 'deep');
      expect(listener.memory.all().map(entry => entry.eventId)).toEqual(
        withPractice ? [201, 202, 203] : [201, 202]);
    }
  });

  it('guards directed telling, rejects faint stories and never learns the same event twice', () => {
    const { teller, listener, actor, social, people, record, relationships } = fixture();
    const weak = record(301, 0.1);
    const valid = record(302);
    const calls: number[][] = [];
    social.setMutationGuard(persons => { calls.push(persons.map(person => person.id)); });
    social.tellStory(teller, listener, weak, people, 100);
    expect(calls).toEqual([[teller.id, listener.id]]);
    expect(listener.memory.has(301)).toBe(false);
    social.tellStory(teller, listener, valid, people, 101);
    expect(listener.memory.has(302)).toBe(true);
    const opinion = relationships.opinion(listener.id, actor.id);
    social.tellStory(teller, listener, valid, people, 102);
    expect(listener.memory.all().map(entry => entry.eventId)).toEqual([302]);
    expect(relationships.opinion(listener.id, actor.id)).toBe(opinion);
    expect(social.recent).toHaveLength(0);
  });
});
