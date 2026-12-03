import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { actionEnabled, normalizeDisabledModules, type ModuleId } from '../core/SimulationModules.ts';
import { ADULT_YEARS } from '../entities/Person.ts';
import { Memory } from '../social/Memory.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import { WorldState } from '../world/WorldState.ts';

const SMALL = {
  seed: 'directed-gossip-module',
  world: { width: 64, height: 64, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4, predators: 0 },
  population: { bands: 1, peoplePerBand: 5, conceptionChance: 0 },
};
const OFF: ModuleId[] = ['directedGossip'];

function fixture(off: boolean) {
  const sim = new Simulation({ ...SMALL, ...(off ? { disabledModules: OFF } : {}) });
  const [person, listener, subject] = sim.livingPeople();
  if (!person || !listener || !subject) throw Error('three people required');
  for (const p of sim.livingPeople()) p.age = Math.max(p.age, ADULT_YEARS * p.daysPerYear);
  const { brain, actionSystem } = sim as unknown as { brain: Brain; actionSystem: ActionSystem };
  let scoreCtx: BrainContext | undefined;
  let actionCtx: ActionContext | undefined;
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
  for (const p of [person, listener, subject]) {
    p.forgetPlans(); p.clearTarget(); p.clearOrder();
    p.action = 'idle'; p.actionTimer = 0; p.socialCooldownUntil = 0;
    p.needs.hunger = p.needs.thirst = p.needs.cold = p.needs.fatigue = p.needs.company = 0;
    p.memory = new Memory(p.id);
  }
  listener.x = person.x; listener.y = person.y;
  // Only the intended reachable listener participates in this supplied opportunity.
  // The subject is still a living canonical person, but is not present at the contact.
  sim.peopleHash.rebuild([person, listener]);
  const record = (id: number, type: 'theft' | 'gift') => person.memory.record({
    id, type, actorId: subject.id, targetId: person.id, x: person.x, y: person.y,
    tick: sim.time.tick, magnitude: 1, witnesses: 1, victimBandId: person.bandId,
  }, true, 1);
  const theftId = sim.ids.allocate('socialEvent'), giftId = sim.ids.allocate('socialEvent');
  record(theftId, 'theft'); record(giftId, 'gift');
  return { sim, person, listener, subject, brain, actionSystem, scoreCtx, actionCtx, theftId, giftId };
}

describe('directed gossip startup module', () => {
  it('owns only the two deliberate judgement verbs and composes with existing modules', () => {
    expect(normalizeDisabledModules(['directedGossip', 'localBarter'])).toEqual(['localBarter', 'directedGossip']);
    for (const action of ['slander', 'praise']) expect(actionEnabled(action, OFF)).toBe(false);
    for (const action of ['talk', 'answer_call', 'investigate', 'warn', 'teach', 'give', 'feed', 'nurse', 'eat', 'drink', 'trade']) {
      expect(actionEnabled(action, OFF)).toBe(true);
    }
  });

  it('offers real autonomous praise and slander only with the module on; talk stays available', () => {
    for (const off of [false, true]) {
      const { sim, person, subject, listener, brain, scoreCtx } = fixture(off);
      // Supply elapsed conversation time only during this isolated scoring opportunity.
      // Restore the canonical relationship even if the scorer throws; snapshots
      // and the action executor must never receive a negative last-contact tick.
      const contact = sim.relationships.edge(person.id, listener.id);
      const savedContact = contact.lastContact;
      const result = (() => {
        contact.lastContact = -100000;
        try { return brain.score(person, scoreCtx); }
        finally { contact.lastContact = savedContact; }
      })();
      expect(result.found.companion?.id).toBe(listener.id);
      expect(result.scores.some(r => r.id === 'talk')).toBe(true);
      for (const verb of ['slander', 'praise']) expect(result.scores.some(r => r.id === verb)).toBe(!off);
      expect(result.found.slanderSubjectId).toBe(off ? null : subject.id);
      expect(result.found.praiseSubjectId).toBe(off ? null : subject.id);
    }
  });

  it('refuses disabled orders and commands before authority RNG or committed state changes', () => {
    const { sim, person, listener } = fixture(true);
    const before = toCheckpointRecord(sim);
    expect(before.ids.next.socialEvent).toBeGreaterThan(Math.max(...person.memory.all().map(entry => entry.eventId)));
    for (const verb of ['slander', 'praise']) {
      expect(sim.order(person, verb, { personId: listener.id })).toBe(false);
      expect(sim.lastRefusal).toBeTruthy();
      expect(sim.command(listener, person, verb, { personId: listener.id })).toBe(false);
      expect(sim.lastRefusal).toBeTruthy();
      expect(person.action).toBe('idle');
    }
    const after = toCheckpointRecord(sim);
    expect(after.execution).toEqual(before.execution);
    expect(after.ids).toEqual(before.ids);
    expect(after.roster).toEqual(before.roster);
  });

  it.each(['slander', 'praise'] as const)(
    'executes committed %s only when enabled, with no transfer or deed when off',
    (verb) => {
      for (const off of [false, true]) {
        const { sim, person, listener, subject, actionSystem, actionCtx, theftId, giftId } = fixture(off);
        const eventId = verb === 'slander' ? theftId : giftId;
        const before = sim.social.recent.length;
        const stopped = vi.fn();
        person.action = verb; person.targetPersonId = listener.id; person.targetSubjectId = subject.id;
        person.actionTimer = 1;
        actionSystem.execute(person, { ...actionCtx, onStopped: stopped });
        expect(person.action).toBe('idle');
        expect(listener.memory.has(eventId)).toBe(!off);
        if (off) {
          expect(stopped).toHaveBeenCalledWith(person, verb, 'module_disabled');
          expect(sim.social.recent).toHaveLength(before);
        } else {
          expect(sim.social.recent.slice(before)).toContainEqual(expect.objectContaining({
            type: verb, actorId: person.id, targetId: subject.id,
          }));
        }
      }
    },
  );

  it('preserves ordinary conversation, practical learning and real death news with the module off', () => {
    const { sim, person, listener, subject, actionCtx, theftId } = fixture(true);
    person.placeMemory.remember('water', 10, 10, 3, 2, 'seen');
    person.beliefs.learn('eat:fish', 50, 0.8, 'own', 1);
    sim.social.converse(person, listener, actionCtx.tick, sim.peopleById, 'chat');
    expect(listener.memory.has(theftId)).toBe(true);
    expect(listener.placeMemory.records('water')[0]).toMatchObject({ day: 3, source: 'told' });
    expect(listener.beliefs.get('eat:fish')).toMatchObject({ source: 'told' });
    listener.spouseId = subject.id;
    subject.alive = false;
    const eventId = sim.social.findBody(person, subject, null, subject.x, subject.y, actionCtx.tick);
    expect(listener.spouseId).toBe(subject.id);
    sim.social.converse(person, listener, actionCtx.tick + 1, sim.peopleById, 'chat');
    // Both earlier and newly learned facts remain eligible in ordinary talk.
    // If the gift was selected, the next existing story slot can relay death.
    sim.social.converse(person, listener, actionCtx.tick + 2, sim.peopleById, 'chat');
    expect(listener.memory.has(eventId)).toBe(true);
    expect(listener.spouseId).toBeNull();
  });

  it('keeps canonical default and reduced-profile checkpoint continuation; rejects world-root ablation', () => {
    const sim = new Simulation({ ...SMALL, disabledModules: OFF });
    for (let i = 0; i < 40; i++) sim.step();
    const checkpoint = JSON.parse(JSON.stringify(toCheckpointRecord(sim)));
    expect(checkpoint.config.disabledModules).toEqual(OFF);
    const restored = Simulation.fromCheckpointRecord(checkpoint);
    expect(toCheckpointRecord(restored)).toEqual(toCheckpointRecord(sim));
    for (let i = 0; i < 40; i++) { sim.step(); restored.step(); }
    expect(toCheckpointRecord(restored)).toEqual(toCheckpointRecord(sim));
    expect(() => new WorldState({ ...SMALL, disabledModules: OFF })).toThrow(/standalone detailed laboratory/);
  });
});
