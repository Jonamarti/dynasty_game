import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';

function thirstyActor() {
  const sim = new Simulation({ seed: 'larder-food-contract',
    world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 4 } });
  const person = sim.livingPeople().find(p => !p.isChild)!;
  const brain = (sim as unknown as { brain: Brain }).brain;
  const originalScore = brain.score.bind(brain);
  let context: BrainContext | undefined;
  const spy = vi.spyOn(brain, 'score').mockImplementation((p, ctx) => {
    if (p === person) context = ctx;
    return originalScore(p, ctx);
  });
  try {
    for (let i = 0; i < sim.config.thinkInterval * 2 && !context; i++) sim.step();
  } finally { spy.mockRestore(); }
  const captured = context as BrainContext | undefined;
  if (!captured) throw new Error('fixture did not score the actor');
  person.forgetPlans(); person.action = 'idle'; person.order = null;
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  person.needs.hunger = person.needs.cold = person.needs.fatigue = 0;
  person.needs.thirst = 95;
  return { person, score: () => brain.score(person, captured) };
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
});
