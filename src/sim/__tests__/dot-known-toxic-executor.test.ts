import { describe, expect, it, vi } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import { telemetry } from '../core/Telemetry.ts';

function fixture() {
  const sim = new Simulation({
    seed: 'larder-food-contract',
    world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 4 },
  });
  const person = sim.livingPeople().find(p => !p.isChild);
  if (!person) throw new Error('an adult is required');
  const { brain, actionSystem } = sim as unknown as { brain: Brain; actionSystem: ActionSystem };
  let scoreCtx: BrainContext | undefined;
  let actionCtx: ActionContext | undefined;
  const score = brain.score.bind(brain);
  const execute = actionSystem.execute.bind(actionSystem);
  const scoreSpy = vi.spyOn(brain, 'score').mockImplementation((actor, ctx, onResearch) => {
    if (actor === person) scoreCtx = ctx;
    return score(actor, ctx, onResearch);
  });
  const actionSpy = vi.spyOn(actionSystem, 'execute').mockImplementation((actor, ctx) => {
    if (actor === person) actionCtx = ctx;
    return execute(actor, ctx);
  });
  try {
    for (let i = 0; i < sim.config.thinkInterval * 4 && (!scoreCtx || !actionCtx); i++) sim.step();
  } finally {
    scoreSpy.mockRestore();
    actionSpy.mockRestore();
  }
  if (!scoreCtx || !actionCtx) throw new Error('real contexts unavailable');
  person.forgetPlans();
  person.clearTarget();
  person.clearOrder();
  person.action = 'idle';
  person.actionTimer = 0;
  for (const [id, n] of person.inventory.entries()) person.inventory.remove(id, n);
  person.knownTech.delete('plant_lore');
  person.needs.hunger = 0;
  person.needs.thirst = 95;
  person.needs.fatigue = person.needs.cold = 0;
  person.inventory.add('toxic_berries', 2);
  person.inventory.add('berries', 1);
  return { sim, person, brain, actionSystem, scoreCtx, actionCtx };
}

describe('noncritical autonomous meal execution respects known poison', () => {
  it('revalidates a preferred target after learning and consumes the suitable fallback', () => {
    const { person, brain, actionSystem, scoreCtx, actionCtx } = fixture();
    expect(brain.think(person, scoreCtx, new Set(['eat']))).toBe('eat');
    expect(person.targetItemId).toBe('toxic_berries');
    person.knownTech.add('plant_lore');
    person.needs.hunger = 20;
    person.needs.thirst = 35;
    telemetry.reset();
    telemetry.enable();
    try {
      actionSystem.execute(person, actionCtx);
      expect(person.inventory.count('toxic_berries')).toBe(2);
      expect(person.inventory.count('berries')).toBe(0);
      expect(telemetry.get('ate_toxic_wise')).toBe(0);
    } finally {
      telemetry.disable();
      telemetry.reset();
    }
  });

  it('refuses a stale toxic-only target without debiting or consuming health RNG', () => {
    const { person, brain, actionSystem, scoreCtx, actionCtx } = fixture();
    person.inventory.remove('berries', 1);
    expect(brain.think(person, scoreCtx, new Set(['eat']))).toBe('eat');
    person.knownTech.add('plant_lore');
    person.needs.hunger = 10;
    person.needs.thirst = 35;
    const before = actionCtx.healthRng?.snapshot();
    const needs = { ...person.needs };
    actionSystem.execute(person, actionCtx);
    expect(person.inventory.count('toxic_berries')).toBe(2);
    expect(person.needs).toEqual(needs);
    expect(actionCtx.healthRng?.snapshot()).toEqual(before);
    expect(person.action).toBe('idle');
  });

  it.each(['hunger', 'thirst'] as const)('leaves critical %s to the existing emergency path', need => {
    const { person, brain, actionSystem, scoreCtx, actionCtx } = fixture();
    person.inventory.remove('berries', 1);
    expect(brain.think(person, scoreCtx, new Set(['eat']))).toBe('eat');
    person.knownTech.add('plant_lore');
    person.needs.hunger = 10;
    person.needs.thirst = 35;
    person.needs[need] = actionCtx.needs.criticalThreshold;
    actionSystem.execute(person, actionCtx);
    expect(person.inventory.count('toxic_berries')).toBe(1);
  });

  it('preserves explicit inventory consumption', () => {
    const { person, sim } = fixture();
    person.knownTech.add('plant_lore');
    expect(sim.eatItem(person, 'toxic_berries')).toBe(true);
    expect(person.inventory.count('toxic_berries')).toBe(1);
  });
});
