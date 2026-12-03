import { describe, expect, it } from 'vitest';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { SocialSystem } from '../social/SocialSystem.ts';
import { RelationshipGraph } from '../social/Relationships.ts';
import { BandRelations } from '../social/BandRelations.ts';
import { CAUGHT_MEMORY } from '../social/Defence.ts';
import type { EventType } from '../social/Events.ts';
import { relayCaughtOffender, relayMurderWitness } from '../systems/WitnessTestimony.ts';

function fixture() {
  const caller = new Person('Witness', 4, 4, 0, new RNG('testimony-witness'));
  const helper = new Person('Helper', 5, 4, 0, new RNG('testimony-helper'));
  const offender = new Person('Offender', 6, 4, 0, new RNG('testimony-offender'));
  const dead = new Person('Victim', 7, 4, 0, new RNG('testimony-victim'));
  const other = new Person('Other', 8, 4, 0, new RNG('testimony-other'));
  dead.alive = false;
  const social = new SocialSystem(new RelationshipGraph(), new Map(), new BandRelations());
  const peopleById = new Map<number, Person>([caller, helper, offender, dead, other].map(p => [p.id, p]));
  const ctx = { peopleById, social, tick: 100 };
  const record = (id: number, type: EventType, actor: Person, target: Person, firsthand: boolean) => {
    caller.memory.record({
      id, type, actorId: actor.id, targetId: target.id, x: 4, y: 4,
      tick: 40, magnitude: 1, witnesses: 1, victimBandId: target.bandId,
    }, firsthand, 1);
  };
  return { caller, helper, offender, dead, other, ctx, record };
}

describe('requested witness testimony boundary', () => {
  it('passes the fresh offender lead and only the first matching firsthand intervention story', () => {
    const { caller, helper, offender, other, ctx, record } = fixture();
    caller.caughtId = offender.id;
    caller.caughtTick = ctx.tick - 1;
    record(101, 'theft', other, caller, true);
    record(102, 'theft', offender, caller, false);
    record(103, 'gift', offender, caller, true);
    record(104, 'theft', offender, caller, true);
    record(105, 'sabotage', offender, caller, true);
    relayCaughtOffender(caller, helper, ctx);
    expect(helper.caughtId).toBe(offender.id);
    expect(helper.caughtTick).toBe(ctx.tick);
    expect(helper.memory.all()).toMatchObject([{
      eventId: 104, firsthand: false, confidence: 0.75, sourceId: caller.id,
    }]);
    expect(ctx.social.recent).toHaveLength(0);
  });

  it('keeps the fresh offender lead without inventing evidence, ignores stale and self leads', () => {
    const { caller, helper, offender, ctx } = fixture();
    caller.caughtId = offender.id;
    caller.caughtTick = ctx.tick - CAUGHT_MEMORY - 1;
    relayCaughtOffender(caller, helper, ctx);
    expect(helper.caughtId).toBeNull();
    caller.caughtId = helper.id;
    caller.caughtTick = ctx.tick;
    relayCaughtOffender(caller, helper, ctx);
    expect(helper.caughtId).toBeNull();
    caller.caughtId = offender.id;
    relayCaughtOffender(caller, helper, ctx);
    expect(helper.caughtId).toBe(offender.id);
    expect(helper.caughtTick).toBe(ctx.tick);
    expect(helper.memory.all()).toHaveLength(0);
  });

  it('relays only matching firsthand murder testimony, preserving order and deduplication', () => {
    const { caller, helper, offender, dead, other, ctx, record } = fixture();
    record(201, 'murder', offender, dead, false);
    record(202, 'murder', offender, other, true);
    record(203, 'murder', caller, dead, true);
    record(204, 'theft', offender, dead, true);
    record(205, 'murder', offender, dead, true);
    record(206, 'murder', other, dead, true);
    relayMurderWitness(caller, helper, dead.id, ctx);
    expect(helper.memory.all()).toMatchObject([
      { eventId: 205, firsthand: false, confidence: 0.75, sourceId: caller.id },
      { eventId: 206, firsthand: false, confidence: 0.75, sourceId: caller.id },
    ]);
    relayMurderWitness(caller, helper, dead.id, ctx);
    expect(helper.memory.all().map(entry => entry.eventId)).toEqual([205, 206]);
    expect(ctx.social.recent).toHaveLength(0);
  });
});
