import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import { hydrationOf } from '../core/Macros.ts';

function thirstyActor() {
  const sim = new Simulation({ seed: 'larder-food-contract',
    world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 4 } });
  const person = sim.livingPeople().find(p => !p.isChild)!;
  const brain = (sim as unknown as { brain: Brain }).brain;
  const actions = (sim as unknown as { actionSystem: ActionSystem }).actionSystem;
  const originalScore = brain.score.bind(brain);
  const originalExecute = actions.execute.bind(actions);
  let context: BrainContext | undefined;
  let actionContext: ActionContext | undefined;
  const spy = vi.spyOn(brain, 'score').mockImplementation((p, ctx) => {
    if (p === person) context = ctx;
    return originalScore(p, ctx);
  });
  const executeSpy = vi.spyOn(actions, 'execute').mockImplementation((p, ctx) => {
    if (p === person) actionContext = ctx;
    return originalExecute(p, ctx);
  });
  try {
    for (let i = 0; i < sim.config.thinkInterval * 3 && (!context || !actionContext); i++) sim.step();
  } finally { spy.mockRestore(); executeSpy.mockRestore(); }
  const captured = context as BrainContext | undefined;
  const capturedAction = actionContext as ActionContext | undefined;
  if (!captured || !capturedAction) throw new Error('fixture did not capture actual scorer/executor');
  person.forgetPlans(); person.clearTarget(); person.action = 'idle'; person.actionTimer = 0; person.order = null;
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  person.needs.hunger = person.needs.cold = person.needs.fatigue = 0;
  person.needs.thirst = 95;
  return { person, sim, brain, ctx: captured, actions, actionCtx: capturedAction, score: () => brain.score(person, captured) };
}

describe('M16: plant knowledge also governs autonomous food for thirst', () => {
  it('does not offer known poisonous berries as a water bridge', () => {
    const { person, score } = thirstyActor();
    person.knownTech.add('plant_lore');
    person.inventory.add('toxic_berries', 1);
    const scored = score();
    expect(scored.found.foodToEat).toBeNull();
    expect(scored.scores.some(r => r.id === 'eat')).toBe(false);
  });

  it('prefers safe berries when known poison has equal hydration and comes first', () => {
    const { person, score } = thirstyActor();
    person.knownTech.add('plant_lore');
    person.inventory.add('toxic_berries', 1);
    person.inventory.add('berries', 1);
    const scored = score();
    expect(scored.found.foodToEat).toBe('berries');
    expect(scored.scores.some(r => r.id === 'eat')).toBe(true);
  });

  it('does not grant plant knowledge to a character who has not learned it', () => {
    const { person, score } = thirstyActor();
    person.knownTech.delete('plant_lore');
    person.inventory.add('toxic_berries', 1);
    const scored = score();
    expect(scored.found.foodToEat).toBe('toxic_berries');
    expect(scored.scores.some(r => r.id === 'eat')).toBe(true);
  });

  it('executes a scored safe meal for thirst without consuming known poison', () => {
    const { person, brain, ctx, actions, actionCtx } = thirstyActor();
    person.knownTech.add('plant_lore');
    person.inventory.add('toxic_berries', 1);
    person.inventory.add('berries', 1);
    // Control the offered action family, not the scorer's food selection or
    // the real action's consumption. This is a capability fixture, not a
    // claim that unrestricted autonomy must choose food over water.
    expect(brain.think(person, ctx, new Set(['eat']))).toBe('eat');
    expect(person.targetItemId).toBe('berries');
    const before = person.needs.thirst;
    actions.execute(person, actionCtx);
    expect(person.inventory.count('berries')).toBe(0);
    expect(person.inventory.count('toxic_berries')).toBe(1);
    expect(person.needs.thirst).toBe(before - hydrationOf('berries', ctx.world.waterKind !== undefined));
  });

  it('preserves explicit ingestion of the item chosen by the player', () => {
    const { person, sim } = thirstyActor();
    person.knownTech.add('plant_lore');
    person.inventory.add('toxic_berries', 1);
    expect(sim.eatItem(person, 'toxic_berries')).toBe(true);
    expect(person.inventory.count('toxic_berries')).toBe(0);
  });
});
