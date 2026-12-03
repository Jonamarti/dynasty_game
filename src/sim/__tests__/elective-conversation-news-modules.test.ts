import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { actionEnabled, normalizeDisabledModules, type ModuleId } from '../core/SimulationModules.ts';
import { conversationNewsWeight } from '../ai/ConversationNewsScoring.ts';
import { conversationStoryEligibility } from '../social/ConversationNewsPolicy.ts';
import type { EventType } from '../social/Events.ts';
import { Memory } from '../social/Memory.ts';
import type { Person } from '../entities/Person.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { WorldState } from '../world/WorldState.ts';

const SMALL = {
  seed: 'elective-conversation-news',
  world: { width: 64, height: 64, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4, predators: 0 },
  population: { bands: 1, peoplePerBand: 5, conceptionChance: 0 },
};
const OFF: ModuleId[] = ['electiveConversationNews'];
function actors(sim: Simulation) {
  const [speaker, listener, subject, spouse] = sim.livingPeople();
  if (!speaker || !listener || !subject || !spouse) throw Error('four canonical people required');
  for (const person of [speaker, listener, subject, spouse]) person.memory = new Memory(person.id);
  const record = (type: EventType, target: Person = speaker) => {
    const id = sim.ids.allocate('socialEvent');
    speaker.memory.record({
      id, type, actorId: subject.id, targetId: target.id, x: speaker.x, y: speaker.y,
      tick: sim.time.tick, magnitude: 1, witnesses: 1, victimBandId: target.bandId,
    }, true, 1);
    return id;
  };
  return { speaker, listener, subject, spouse, record };
}
function fixture(off: boolean) {
  const sim = new Simulation({ ...SMALL, ...(off ? { disabledModules: OFF } : {}) });
  return { sim, ...actors(sim) };
}

describe('elective ordinary conversation news module', () => {
  it('keeps talk and separate deliberate judgment independent; preserves the declared protective event types', () => {
    expect(normalizeDisabledModules(['electiveConversationNews', 'directedGossip'])).toEqual(['directedGossip', 'electiveConversationNews']);
    for (const verb of ['talk', 'slander', 'praise', 'give', 'feed', 'teach', 'trade', 'answer_call', 'investigate']) {
      expect(actionEnabled(verb, OFF)).toBe(true);
    }
    const { speaker, record } = fixture(true);
    const retained: EventType[] = ['theft','trespass','sabotage','assault','murder','threaten','abduction','body_found','amends'];
    const elective: EventType[] = ['gift','share_food','help','teach','slander','praise','trade','feast'];
    for (const type of [...retained, ...elective]) record(type);
    expect(speaker.memory.all().filter(conversationStoryEligibility(OFF)!).map(e => e.type)).toEqual(retained);
    expect(conversationStoryEligibility(undefined)).toBeUndefined();
  });

  it('changes only the eligible ordinary news incentive; scans past stronger excluded stories', () => {
    const { speaker, listener, record } = fixture(true);
    record('praise');
    const elective = speaker.memory.all()[0]!;
    elective.salience = 1;
    expect(conversationNewsWeight(speaker)(listener)).toBe(1);
    expect(conversationNewsWeight(speaker, OFF)(listener)).toBe(0);
    record('theft');
    const protective = speaker.memory.all()[1]!;
    protective.salience = 0.6;
    expect(conversationNewsWeight(speaker, OFF)(listener)).toBe(0.6);
    expect(conversationNewsWeight(speaker)(listener)).toBe(1);
  });

  it('retells elective memories only when on, with companionship and practical learning in both profiles', () => {
    for (const off of [false, true]) {
      const { sim, speaker, listener, record } = fixture(off);
      const giftId = record('gift');
      speaker.placeMemory.remember('water', 10, 10, 3, 2, 'seen');
      speaker.beliefs.learn('eat:fish', 50, 0.8, 'own', 1);
      const before = sim.relationships.peek(speaker.id, listener.id)?.familiarity ?? 0;
      sim.social.converse(speaker, listener, sim.time.tick, sim.peopleById, 'chat');
      expect(listener.memory.has(giftId)).toBe(!off);
      expect(listener.placeMemory.records('water')[0]).toMatchObject({ day: 3, source: 'told' });
      expect(listener.beliefs.get('eat:fish')).toMatchObject({ source: 'told' });
      expect(sim.relationships.peek(speaker.id, listener.id)!.familiarity).toBeGreaterThan(before);
      expect(speaker.memory.has(giftId)).toBe(true);
    }
  });

  it('keeps a death report moving through a non-spouse even when an excluded story is more salient', () => {
    const { sim, speaker, listener, subject, spouse, record } = fixture(true);
    const praiseId = record('praise');
    speaker.memory.all()[0]!.salience = 1;
    spouse.spouseId = subject.id;
    subject.alive = false;
    const eventId = sim.social.findBody(speaker, subject, null, subject.x, subject.y, sim.time.tick);
    expect(spouse.spouseId).toBe(subject.id);
    sim.social.converse(speaker, listener, sim.time.tick, sim.peopleById, 'chat');
    expect(listener.memory.has(praiseId)).toBe(false);
    expect(listener.memory.has(eventId)).toBe(true);
    expect(spouse.spouseId).toBe(subject.id);
    sim.social.converse(listener, spouse, sim.time.tick, sim.peopleById, 'chat');
    expect(spouse.memory.has(eventId)).toBe(true);
    expect(spouse.spouseId).toBeNull();
    expect(spouse.memory.all().find(e => e.eventId === eventId)?.confidence).toBe(0.5625);
  });

  it('retains theft news and explicit requested testimony without gating the shared primitive', () => {
    const { sim, speaker, listener, record } = fixture(true);
    const theftId = record('theft');
    const giftId = record('gift');
    sim.social.converse(speaker, listener, sim.time.tick, sim.peopleById, 'chat');
    expect(listener.memory.has(theftId)).toBe(true);
    expect(listener.memory.has(giftId)).toBe(false);
    const story = speaker.memory.all().find(e => e.eventId === giftId)!;
    sim.social.tellStory(speaker, listener, story, sim.peopleById, sim.time.tick);
    expect(listener.memory.has(giftId)).toBe(true);
  });

  it('restores the policy from same-build config without introducing saved social state', () => {
    const original = new Simulation({ ...SMALL, disabledModules: OFF });
    for (let i = 0; i < 40; i++) original.step();
    const checkpoint = JSON.parse(JSON.stringify(toCheckpointRecord(original)));
    expect(checkpoint.config.disabledModules).toEqual(OFF);
    const restored = Simulation.fromCheckpointRecord(checkpoint);
    expect(toCheckpointRecord(restored)).toEqual(toCheckpointRecord(original));
    for (let i = 0; i < 40; i++) { original.step(); restored.step(); }
    expect(toCheckpointRecord(restored)).toEqual(toCheckpointRecord(original));
    const { speaker, listener, record } = actors(restored);
    const giftId = record('gift');
    restored.social.converse(speaker, listener, restored.time.tick, restored.peopleById, 'chat');
    expect(listener.memory.has(giftId)).toBe(false);
    expect(() => new WorldState({ ...SMALL, disabledModules: OFF })).toThrow(/standalone detailed laboratory/);
  });
});
