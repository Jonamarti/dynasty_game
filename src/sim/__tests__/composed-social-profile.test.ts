import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import type { ModuleId } from '../core/SimulationModules.ts';
import { ADULT_YEARS } from '../entities/Person.ts';
import { Memory } from '../social/Memory.ts';
import type { EventType } from '../social/Events.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

const SMALL = {
  seed: 'social-profile-composition',
  world: { width: 64, height: 64, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4, predators: 0 },
  population: { bands: 1, peoplePerBand: 5, conceptionChance: 0 },
};
const BOTH: ModuleId[] = ['directedGossip', 'electiveConversationNews'];

function fixture(disabledModules: ModuleId[]) {
  const sim = new Simulation({ ...SMALL, disabledModules });
  const [speaker, listener, subject] = sim.livingPeople();
  if (!speaker || !listener || !subject) throw Error('three canonical people required');
  for (const p of sim.livingPeople()) p.age = Math.max(p.age, ADULT_YEARS * p.daysPerYear);
  const { brain, actionSystem } = sim as unknown as { brain: Brain; actionSystem: ActionSystem };
  let scoreCtx: BrainContext | undefined, actionCtx: ActionContext | undefined;
  const score = brain.score.bind(brain), execute = actionSystem.execute.bind(actionSystem);
  const scoreSpy = vi.spyOn(brain, 'score').mockImplementation((p, ctx) => {
    scoreCtx = ctx;
    return score(p, ctx);
  });
  const actionSpy = vi.spyOn(actionSystem, 'execute').mockImplementation((p, ctx) => {
    actionCtx = ctx;
    return execute(p, ctx);
  });
  try {
    for (let i = 0; i < sim.config.thinkInterval * 3 && (!scoreCtx || !actionCtx); i++) sim.step();
  } finally { scoreSpy.mockRestore(); actionSpy.mockRestore(); }
  if (!scoreCtx || !actionCtx) throw Error('missing real simulation contexts');
  for (const p of [speaker, listener, subject]) {
    p.forgetPlans(); p.clearTarget(); p.clearOrder();
    p.action = 'idle'; p.actionTimer = 0; p.socialCooldownUntil = 0;
    p.needs.hunger = p.needs.thirst = p.needs.cold = p.needs.fatigue = p.needs.company = 0;
    p.memory = new Memory(p.id);
    for (const [id, quantity] of p.inventory.entries()) p.inventory.remove(id, quantity);
  }
  listener.x = speaker.x; listener.y = speaker.y;
  sim.peopleHash.rebuild([speaker, listener]);
  const record = (type: EventType, salience: number) => {
    const id = sim.ids.allocate('socialEvent');
    speaker.memory.record({ id, type, actorId: subject.id, targetId: speaker.id,
      x: speaker.x, y: speaker.y, tick: sim.time.tick, magnitude: 1,
      witnesses: 1, victimBandId: speaker.bandId }, true, 1);
    speaker.memory.all().find(e => e.eventId === id)!.salience = salience;
    return id;
  };
  return { sim, speaker, listener, subject, brain, actionSystem, scoreCtx, actionCtx, record };
}

describe('composition of independent M3 social laboratory switches', () => {
  const profiles: { name: string; disabled: ModuleId[] }[] = [
    { name: 'full', disabled: [] },
    { name: 'directed off', disabled: ['directedGossip'] },
    { name: 'elective off', disabled: ['electiveConversationNews'] },
    { name: 'both off', disabled: BOTH },
  ];

  it.each(profiles)('$name: real score and committed ordinary conversation obey distinct switches', ({ disabled }) => {
    const { sim, speaker, listener, subject, brain, actionSystem, scoreCtx, actionCtx, record } = fixture(disabled);
    const giftId = record('gift', 0.9);
    const theftId = record('theft', 0.6);
    const directed = !disabled.includes('directedGossip');
    const elective = !disabled.includes('electiveConversationNews');
    // Supply elapsed conversation time only during this isolated scoring opportunity.
    // Restore the canonical relationship even if the scorer throws; snapshots
    // and the action executor must never receive a negative last-contact tick.
    const contact = sim.relationships.edge(speaker.id, listener.id);
    const savedContact = contact.lastContact;
    const scored = (() => {
      contact.lastContact = -100000;
      try { return brain.score(speaker, scoreCtx); }
      finally { contact.lastContact = savedContact; }
    })();
    expect(scored.found.companion?.id).toBe(listener.id);
    expect(scored.scores.some(r => r.id === 'talk')).toBe(true);
    for (const verb of ['slander', 'praise']) expect(scored.scores.some(r => r.id === verb)).toBe(directed);
    expect(scored.found.praiseSubjectId).toBe(directed ? subject.id : null);
    expect(scored.found.slanderSubjectId).toBe(directed ? subject.id : null);
    speaker.placeMemory.remember('water', 10, 10, 3, 2, 'seen');
    speaker.beliefs.learn('eat:fish', 50, 0.8, 'own', 1);
    speaker.action = 'talk'; speaker.targetPersonId = listener.id;
    speaker.talkMode = 'chat'; speaker.actionTimer = 1;
    actionSystem.execute(speaker, actionCtx);
    expect(speaker.action).toBe('idle');
    expect(listener.memory.has(giftId)).toBe(elective);
    expect(listener.memory.has(theftId)).toBe(!elective);
    expect(listener.placeMemory.records('water').some(p => p.day === 3 && p.source === 'told')).toBe(true);
    expect(listener.beliefs.get('eat:fish')?.source).toBe('told');
    expect(sim.social.recent.some(e => e.type === 'slander' || e.type === 'praise')).toBe(false);
  });

  it('both off: actual defensive answer and physical food sharing remain effective', () => {
    const { sim, speaker, listener, subject, actionSystem, actionCtx, record } = fixture(BOTH);
    const theftId = record('theft', 0.6);
    speaker.caughtId = subject.id;
    speaker.caughtTick = actionCtx.tick;
    listener.action = 'answer_call'; listener.targetPersonId = speaker.id;
    actionSystem.execute(listener, actionCtx);
    expect(listener.action).toBe('idle');
    expect(listener.caughtId).toBe(subject.id);
    expect(listener.memory.all().find(e => e.eventId === theftId)).toMatchObject({
      firsthand: false, sourceId: speaker.id, confidence: 0.75,
    });

    speaker.inventory.add('berries', 4);
    speaker.action = 'give'; speaker.targetPersonId = listener.id;
    speaker.targetItemId = 'berries'; speaker.actionTimer = 1;
    actionSystem.execute(speaker, actionCtx);
    expect(speaker.action).toBe('idle');
    expect(speaker.inventory.count('berries')).toBe(2);
    expect(listener.inventory.count('berries')).toBe(2);
    expect(sim.social.recent).toContainEqual(expect.objectContaining({
      type: 'share_food', actorId: speaker.id, targetId: listener.id,
    }));
    listener.needs.hunger = 50;
    expect(sim.eatItem(listener, 'berries')).toBe(true);
    expect(listener.inventory.count('berries')).toBe(1);
    expect(listener.needs.hunger).toBeLessThan(50);
  });

  it('both off: same-build checkpoint keeps both switches and deterministic continuation', () => {
    const a = new Simulation({ ...SMALL, disabledModules: BOTH });
    for (let i = 0; i < 80; i++) a.step();
    const checkpoint = JSON.parse(JSON.stringify(toCheckpointRecord(a)));
    expect(checkpoint.config.disabledModules).toEqual(BOTH);
    const b = Simulation.fromCheckpointRecord(checkpoint);
    expect(toCheckpointRecord(b)).toEqual(toCheckpointRecord(a));
    for (let i = 0; i < 80; i++) { a.step(); b.step(); }
    expect(toCheckpointRecord(b)).toEqual(toCheckpointRecord(a));
  });
});
