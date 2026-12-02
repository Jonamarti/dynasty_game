import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { makeConfig } from '../core/Config.ts';
import { Simulation } from '../core/Simulation.ts';
import { actionEnabled, normalizeDisabledModules, type ModuleId } from '../core/SimulationModules.ts';
import { telemetry } from '../core/Telemetry.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { ActionSystem, TRADE_TICKS, type ActionContext } from '../systems/ActionSystem.ts';
import { WorldState } from '../world/WorldState.ts';

const SMALL = {
  seed: 'trade-test',
  world: { width: 64, height: 64, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4, predators: 0 },
  population: { bands: 1, peoplePerBand: 2 },
};
const OFF: ModuleId[] = ['localBarter'];
const record = (sim: Simulation) => toCheckpointRecord(sim);

function actors(off: boolean) {
  const sim = new Simulation({ ...SMALL, ...(off ? { disabledModules: OFF } : {}) });
  const [person, other] = sim.livingPeople().filter(p => !p.isChild);
  if (!person || !other) throw Error('trade fixture requires two adults');
  const { brain, actionSystem } = sim as unknown as { brain: Brain; actionSystem: ActionSystem };
  let scoreCtx: BrainContext | undefined;
  let actionCtx: ActionContext | undefined;
  const score = brain.score.bind(brain);
  const execute = actionSystem.execute.bind(actionSystem);
  const scoreSpy = vi.spyOn(brain, 'score').mockImplementation((p, ctx) => {
    if (p === person) scoreCtx = ctx;
    return score(p, ctx);
  });
  const actionSpy = vi.spyOn(actionSystem, 'execute').mockImplementation((p, ctx) => {
    if (p === person) actionCtx = ctx;
    return execute(p, ctx);
  });
  try {
    for (let i = 0; i < sim.config.thinkInterval * 3 && (!scoreCtx || !actionCtx); i++) sim.step();
  } finally { scoreSpy.mockRestore(); actionSpy.mockRestore(); }
  if (!scoreCtx || !actionCtx) throw Error('real simulation contexts not observed');
  for (const p of [person, other]) {
    p.forgetPlans(); p.clearTarget(); p.clearOrder();
    p.action = 'idle'; p.actionTimer = 0; p.socialCooldownUntil = 0;
    p.needs.hunger = p.needs.thirst = p.needs.cold = p.needs.fatigue = p.needs.company = 0;
    for (const [id, quantity] of p.inventory.entries()) p.inventory.remove(id, quantity);
  }
  person.inventory.add('berries', 9);
  other.inventory.add('meal', 9);
  other.x = person.x; other.y = person.y;
  sim.peopleHash.rebuild(sim.people);
  return { sim, person, other, brain, actionSystem, scoreCtx, actionCtx };
}

describe('startup module isolation (detailed laboratory)', () => {
  // Counters are opt-in. Exercise both positive and negative event assertions
  // with telemetry enabled, restoring the caller's prior setting afterwards.
  let telemetryWasEnabled = false;
  beforeEach(() => {
    telemetryWasEnabled = telemetry.isEnabled();
    telemetry.enable();
  });
  afterEach(() => {
    if (!telemetryWasEnabled) telemetry.disable();
  });

  it('canonicalizes the full profile and rejects unknown or duplicate switches', () => {
    expect(makeConfig({ disabledModules: [] })).toEqual(makeConfig());
    expect(Object.hasOwn(makeConfig(), 'disabledModules')).toBe(false);
    expect(normalizeDisabledModules(OFF)).toEqual(OFF);
    expect(Object.isFrozen(normalizeDisabledModules(OFF))).toBe(true);
    for (const invalid of [null, 'localBarter', ['politics'], ['localBarter','localBarter']]) {
      expect(() => normalizeDisabledModules(invalid)).toThrow();
    }
    expect(actionEnabled('trade', OFF)).toBe(false);
    for (const core of ['eat','drink','give','feed','nurse','shelter','sleep','attack','build','store','take']) {
      expect(actionEnabled(core, OFF)).toBe(true);
    }
  });

  it('offers real trade only when enabled while still offering direct food sharing', () => {
    for (const off of [false, true]) {
      const { sim, person, other, brain, scoreCtx } = actors(off);
      // Supply the actual same-band specialist-trade preconditions in this
      // scorer fixture. Do not change the production score or choice weights.
      person.job = 'forager'; other.job = 'hunter';
      person.householdId = sim.households[0]!.id; other.householdId = null;
      person.childIds = []; other.needs.hunger = 30;
      const result = brain.score(person, scoreCtx);
      expect(result.scores.some(r => r.id === 'trade'), 'trade opportunity '+off).toBe(!off);
      expect(result.scores.some(r => r.id === 'give'), 'food sharing stays available').toBe(true);
      if (off) expect(result.found.tradePartner).toBeNull();
    }
  });

  it('refuses explicit and commanded disabled actions before authority RNG', () => {
    const { sim, person, other } = actors(true);
    const before = record(sim).execution;
    expect(sim.order(person, 'trade', { personId: other.id })).toBe(false);
    expect(sim.lastRefusal).toBeTruthy();
    expect(sim.command(other, person, 'trade', { personId: other.id })).toBe(false);
    expect(record(sim).execution).toEqual(before);
    expect(person.action).toBe('idle');
    expect(person.inventory.count('berries')).toBe(9);
    expect(other.inventory.count('meal')).toBe(9);
    // A real direct meal is still possible.
    person.needs.hunger = 50;
    expect(sim.eatItem(person, 'berries')).toBe(true);
    expect(person.inventory.count('berries')).toBe(8);
    expect(person.needs.hunger).toBeLessThan(50);
  });

  it('blocks an already committed action before transfer or trade event, with a reason', () => {
    const { person, other, actionSystem, actionCtx } = actors(true);
    const before = [person.inventory.entries(), other.inventory.entries()];
    const count = telemetry.get('trade_made');
    const events = telemetry.get('event_trade');
    const stopped = vi.fn();
    person.action = 'trade'; person.targetPersonId = other.id; person.actionTimer = 1;
    actionSystem.execute(person, { ...actionCtx, onStopped: stopped });
    expect(stopped).toHaveBeenCalledWith(person, 'trade', 'module_disabled');
    expect(person.action).toBe('idle');
    expect([person.inventory.entries(), other.inventory.entries()]).toEqual(before);
    expect(telemetry.get('trade_made')).toBe(count);
    expect(telemetry.get('event_trade')).toBe(events);
  });

  it('executes the original timed exchange and conserves both stocks when enabled', () => {
    const { sim, person, other, actionSystem, actionCtx } = actors(false);
    const trades = telemetry.get('trade_made');
    expect(sim.order(person, 'trade', { personId: other.id })).toBe(true);
    // Advance the actual action executor at a controlled opportunity. The
    // normal population simulation remains covered by the existing trade suite.
    for (let i = 0; i < TRADE_TICKS + 3 && person.action === 'trade'; i++) {
      actionSystem.execute(person, actionCtx);
    }
    expect(person.action).toBe('idle');
    expect(person.inventory.count('berries')).toBe(7);
    expect(person.inventory.count('meal')).toBe(2);
    expect(other.inventory.count('berries')).toBe(2);
    expect(other.inventory.count('meal')).toBe(7);
    expect(telemetry.get('trade_made') - trades).toBe(1);
  });

  it('keeps the explicit all-enabled profile exactly equivalent to the default', () => {
    const a = new Simulation(SMALL), b = new Simulation({ ...SMALL, disabledModules: [] });
    for (let i = 0; i < 80; i++) { a.step(); b.step(); }
    expect(record(a)).toEqual(record(b));
  });

  it('round-trips the reduced profile and continues deterministically in the same build', () => {
    const a = new Simulation({ ...SMALL, disabledModules: OFF });
    for (let i = 0; i < 80; i++) a.step();
    const checkpoint = JSON.parse(JSON.stringify(record(a)));
    expect(checkpoint.config.disabledModules).toEqual(OFF);
    const b = Simulation.fromCheckpointRecord(checkpoint);
    expect(record(b)).toEqual(record(a));
    for (let i = 0; i < 80; i++) { a.step(); b.step(); }
    expect(record(b)).toEqual(record(a));
    for (const invalid of [[], ['typo'], ['localBarter','localBarter'], null]) {
      expect(() => Simulation.fromCheckpointRecord({ ...checkpoint, config: { ...checkpoint.config, disabledModules: invalid } })).toThrow();
    }
  });

  it('does not silently accept the laboratory profile in the unported world root', () => {
    expect(() => new WorldState({ ...SMALL, disabledModules: OFF })).toThrow(/standalone detailed laboratory/);
  });
});
