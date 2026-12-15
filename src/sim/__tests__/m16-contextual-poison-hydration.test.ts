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

describe('M16 #167: recognised poison is a contextual hydration gamble', () => {
  it('does not offer known poisonous berries for non-critical thirst', () => {
    const { person, score, ctx } = thirstyActor();
    person.needs.thirst = ctx.needs.criticalThreshold - 1;
    person.knownTech.add('plant_lore');
    person.inventory.add('toxic_berries', 1);
    const scored = score();
    expect(scored.found.foodToEat).toBeNull();
    expect(scored.scores.some(r => r.id === 'eat')).toBe(false);
  });

  it('does not score an impossible hydration meal when hunger keeps the food target null', () => {
    // Exact farmers A/B witness: the old scorer offered eat with no item to
    // consume, despite recognised poison and an available water target.
    const { person, brain, score } = thirstyActor();
    const water = vi.spyOn(brain as unknown as { findWater: () => {x:number;y:number} | null }, 'findWater')
      .mockReturnValue({ x: person.x, y: person.y });
    try {
      person.needs.hunger = 39.23;
      person.needs.thirst = 35.06728756881565;
      person.knownTech.add('plant_lore');
      person.inventory.add('toxic_berries', 3);
      const scored = score();
      expect(scored.found.water).not.toBeNull();
      expect(scored.found.foodToEat).toBeNull();
      expect(scored.scores.some(r => r.id === 'eat')).toBe(false);
      expect(scored.scores.some(r => r.id === 'drink')).toBe(true);
    } finally { water.mockRestore(); }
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

  it('allows the last-resort hydration gamble at the damage threshold with no found water', () => {
    const { person, brain, ctx, score } = thirstyActor();
    const water = vi.spyOn(brain as unknown as { findWater: () => {x:number;y:number} | null }, 'findWater').mockReturnValue(null);
    try {
      person.needs.thirst = ctx.needs.criticalThreshold;
      person.knownTech.add('plant_lore');
      person.inventory.add('toxic_berries', 1);
      expect(score().found.foodToEat).toBe('toxic_berries');
      expect(score().scores.some(row => row.id === 'eat')).toBe(true);
      person.needs.thirst -= 1;
      expect(score().found.foodToEat).toBeNull();
    } finally { water.mockRestore(); }
  });

  it('prefers an actual found water target over the known poison gamble', () => {
    const { person, brain, score } = thirstyActor();
    const water = vi.spyOn(brain as unknown as { findWater: () => {x:number;y:number} | null }, 'findWater')
      .mockReturnValue({ x: person.x, y: person.y });
    try {
      person.knownTech.add('plant_lore');
      person.inventory.add('toxic_berries', 1);
      const scored = score();
      expect(scored.found.foodToEat).toBeNull();
      expect(scored.scores.some(row => row.id === 'drink')).toBe(true);
    } finally { water.mockRestore(); }
  });

  it('does not compound an existing poisoning with a recognised poison hydration gamble', () => {
    const { person, brain, score } = thirstyActor();
    const water = vi.spyOn(brain as unknown as { findWater: () => null }, 'findWater').mockReturnValue(null);
    try {
      person.knownTech.add('plant_lore');
      person.inventory.add('toxic_berries', 1);
      person.conditions.push({ kind: 'poisoning', severity: 'mild', daysLeft: 1, item: 'meat' });
      expect(score().found.foodToEat).toBeNull();
    } finally { water.mockRestore(); }
  });

  it('preserves explicit ingestion of the item chosen by the player', () => {
    const { person, sim } = thirstyActor();
    person.knownTech.add('plant_lore');
    person.inventory.add('toxic_berries', 1);
    expect(sim.eatItem(person, 'toxic_berries')).toBe(true);
    expect(person.inventory.count('toxic_berries')).toBe(0);
  });
});
