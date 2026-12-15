import { describe, expect, it, vi } from 'vitest';
import { executeGossipAbout } from '../systems/DirectedGossipAction.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { SpatialHash } from '../core/SpatialHash.ts';
import { SocialSystem } from '../social/SocialSystem.ts';
import { RelationshipGraph } from '../social/Relationships.ts';
import { BandRelations } from '../social/BandRelations.ts';

function fixture() {
  const teller = new Person('Teller', 4, 4, 0, new RNG('directed-teller'));
  const listener = new Person('Listener', 5, 4, 0, new RNG('directed-listener'));
  const subject = new Person('Subject', 40, 40, 0, new RNG('directed-subject'));
  const social = new SocialSystem(new RelationshipGraph(), new Map(), new BandRelations());
  const peopleById = new Map<number, Person>([teller, listener, subject].map(p => [p.id, p]));
  const peopleHash = new SpatialHash<Person>(8);
  peopleHash.rebuild(peopleById.values());
  const ctx = { peopleById, peopleHash, social, tick: 100, sightRadius: 12 };
  const services = {
    approach: vi.fn<() => Person | null>(() => listener),
    interruption: vi.fn<() => string | null>(() => null),
    stop: vi.fn<(reason: string, prefix: string) => void>(),
    abandon: vi.fn<(reason: string) => void>(),
    finishSocial: vi.fn<() => void>(),
    socialCooldown: 220,
  };
  teller.targetSubjectId = subject.id;
  const record = (id: number, type: 'theft' | 'gift') => {
    teller.memory.record({ id, type, actorId: subject.id, targetId: teller.id,
      x: 4, y: 4, tick: 40, magnitude: 1, witnesses: 1, victimBandId: teller.bandId }, true, 1);
  };
  return { teller, listener, subject, ctx, services, record };
}

describe('directed gossip action boundary', () => {
  it.each([['bad', 'theft', 'slander'], ['good', 'gift', 'praise']] as const)(
    'tells real %s memories only at completion and leaves a distant subject uninformed',
    (sign, deed, eventType) => {
      const { teller, listener, subject, ctx, services, record } = fixture();
      record(101, deed);
      executeGossipAbout(teller, ctx, sign, services);
      expect(teller.actionTimer).toBe(14);
      expect(listener.memory.has(101)).toBe(false);
      for (let i = 0; i < 13; i++) executeGossipAbout(teller, ctx, sign, services);
      expect(teller.actionTimer).toBe(1);
      expect(ctx.social.recent).toHaveLength(0);
      executeGossipAbout(teller, ctx, sign, services);
      expect(listener.memory.all()).toContainEqual(expect.objectContaining({
        eventId: 101, firsthand: false, confidence: 0.75, sourceId: teller.id,
      }));
      expect(ctx.social.recent).toHaveLength(1);
      const event = ctx.social.recent[0]!;
      expect(event).toMatchObject({ type: eventType, actorId: teller.id, targetId: subject.id });
      expect(subject.memory.has(event.id)).toBe(false);
      expect(listener.socialCooldownUntil).toBe(ctx.tick + services.socialCooldown);
      expect(services.finishSocial).toHaveBeenCalledTimes(1);
    }
  );

  it('uses the shared interruption service and rechecks the story and subject at completion', () => {
    const { teller, listener, subject, ctx, services, record } = fixture();
    record(101, 'theft');
    executeGossipAbout(teller, ctx, 'bad', services);
    services.interruption.mockReturnValue('under_attack');
    executeGossipAbout(teller, ctx, 'bad', services);
    expect(services.stop).toHaveBeenCalledWith('under_attack', 'gossiped_');
    expect(ctx.social.recent).toHaveLength(0);
    services.interruption.mockReturnValue(null);
    const story = teller.memory.all().find(entry => entry.eventId === 101)!;
    ctx.social.tellStory(teller, listener, story, ctx.peopleById, ctx.tick);
    teller.actionTimer = 1;
    executeGossipAbout(teller, ctx, 'bad', services);
    expect(services.abandon).toHaveBeenCalledWith('nothing_to_tell');
    subject.alive = false;
    teller.actionTimer = 1;
    executeGossipAbout(teller, ctx, 'bad', services);
    expect(services.abandon).toHaveBeenCalledWith('subject_gone');
    expect(services.finishSocial).not.toHaveBeenCalled();
    expect(ctx.social.recent).toHaveLength(0);
  });
});
