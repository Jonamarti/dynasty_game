import { describe, expect, it } from 'vitest';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { SocialSystem } from '../social/SocialSystem.ts';
import { RelationshipGraph } from '../social/Relationships.ts';
import { BandRelations } from '../social/BandRelations.ts';
import { WorldNews } from '../social/WorldNews.ts';
import type { SocialEvent } from '../social/Events.ts';
import { toPersonRecord } from '../persistence/EntityRecords.ts';
import { relayTraderTheft } from '../world/TraderNewsRelay.ts';

function fixture() {
  const teller = new Person('Merchant', 4, 4, 0, new RNG('trader-news-teller'));
  const listener = new Person('Customer', 5, 4, 0, new RNG('trader-news-listener'));
  const local = new Person('Local', 6, 4, 0, new RNG('trader-news-local'));
  const archived = new Person('Archived', 40, 40, 0, new RNG('trader-news-archived'));
  const peopleById = new Map<number, Person>([teller, listener, local].map(p => [p.id, p]));
  const social = new SocialSystem(new RelationshipGraph(), new Map(), new BandRelations());
  social.worldPersonById = id => peopleById.get(id) ?? (id === archived.id ? archived : undefined);
  // Archive entities must never be treated as mutable participants of the local simulation.
  social.setMutationGuard(persons => {
    for (const person of persons) {
      if (peopleById.get(person.id) !== person) throw new Error('non-local mutation');
    }
  });
  teller.worldNews = new WorldNews();
  const record = (id: number, actorId: number, type: SocialEvent['type'], magnitude = 1) => {
    const event: SocialEvent = { id, type, actorId, targetId: null, x: 4, y: 4, tick: 40,
      magnitude, witnesses: 1, victimBandId: null, originComarca: { cx: 2, cy: 3 } };
    teller.memory.record(event, true, 1);
    teller.worldNews!.witnessTheft(event, teller.memory, 2, 3);
  };
  return { teller, listener, local, archived, record, owner: { peopleById, social } };
}

describe('parked trader news boundary', () => {
  it('relays one selected theft per call and preserves read-only archive authority and cargo', () => {
    const { teller, listener, local, archived, record, owner } = fixture();
    record(101, archived.id, 'theft');
    record(102, local.id, 'theft');
    record(103, local.id, 'gift');
    teller.inventory.add('gold_nugget', 1);
    listener.inventory.add('tin_ore', 1);
    const archivedBefore = toPersonRecord(archived, 100);
    relayTraderTheft(owner, teller, listener, 100);
    expect(listener.memory.all()).toMatchObject([
      { eventId: 101, firsthand: false, confidence: 0.75, sourceId: teller.id },
    ]);
    expect([...listener.worldNews!.entries()]).toMatchObject([
      { eventId: 101, actorId: archived.id, channel: 'trader', confidence: 0.7, learnedTick: 100 },
    ]);
    expect(owner.peopleById.has(archived.id)).toBe(false);
    expect(toPersonRecord(archived, 100)).toEqual(archivedBefore);
    relayTraderTheft(owner, teller, listener, 101);
    relayTraderTheft(owner, teller, listener, 102);
    expect(listener.memory.all().map(entry => entry.eventId)).toEqual([101, 102]);
    expect([...listener.worldNews!.entries()].map(entry => entry.eventId)).toEqual([101, 102]);
    expect(teller.inventory.count('gold_nugget')).toBe(1);
    expect(listener.inventory.count('tin_ore')).toBe(1);
    expect(owner.social.recent).toHaveLength(0);
  });

  it('does not invent an unavailable subject or switch to a different story', () => {
    const { teller, listener, local, record, owner } = fixture();
    record(201, 987654321, 'theft');
    record(202, local.id, 'theft', 0.2);
    relayTraderTheft(owner, teller, listener, 100);
    expect(listener.memory.all()).toHaveLength(0);
    expect(listener.worldNews?.size ?? 0).toBe(0);
    expect(owner.peopleById.has(987654321)).toBe(false);
    expect(owner.social.recent).toHaveLength(0);
  });
});
