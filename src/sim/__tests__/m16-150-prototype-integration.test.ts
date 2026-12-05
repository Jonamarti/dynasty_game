import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { PROTOTYPE_AT, type Idea } from '../knowledge/Synthesis.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import type { Person } from '../entities/Person.ts';

function idea(tech: Idea['tech']): Idea {
  return { tech, stage: 'researching', insight: PROTOTYPE_AT, story: 'fixture',
    conceivedTick: 0, effort: 10, discussedWith: [], trials: 0, proof: 0, failedTests: 0, tries: 0 };
}
function giveFirst(p: Person) {
  p.inventory.add('sticks', 2);
  p.inventory.add('flint', 1);
}
function fixture(mode: 'second' | 'both' | 'none') {
  const sim = new Simulation({
    seed: 'm16-150-real-prototype',
    world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20,
      gameHerds: 0, predators: 0 },
    population: { bands: 1, peoplePerBand: 6 },
    needs: { hungerRate: 0, thirstRate: 0, fatigueRate: 0, coldRate: 0, spoilRate: 0 },
  });
  const person = sim.livingPeople().find(p => !p.isPlayer && !p.isChild);
  if (!person) throw Error('fixture needs a non-player adult');
  person.forgetPlans(); person.clearTarget(); person.action = 'idle'; person.actionTimer = 0;
  person.pregnant = false;
  person.knownTech.delete('firemaking'); person.knownTech.delete('cordage');
  person.ideas = [idea('firemaking'), idea('cordage')];
  for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
  person.needs.hunger = person.needs.thirst = person.needs.fatigue = person.needs.cold = 0;
  if (mode !== 'none') person.inventory.add('thatch', 3);
  if (mode === 'both') giveFirst(person);
  return { sim, person };
}

// Restrict the action family to isolate prototype capability, not a claim
// about unrestricted preference. Actual Brain.think, setup and execution
// run on a real Simulation.step; no mocked scorer, timers or action executor.
function choosePrototype(sim: Simulation, person: Person) {
  const brain = (sim as unknown as { brain: Brain }).brain;
  const think = brain.think.bind(brain);
  let result: string | null | undefined;
  const spy = vi.spyOn(brain, 'think').mockImplementation((p: Person, ctx: BrainContext) => {
    if (p !== person || result !== undefined) return null;
    result = think(p, ctx, new Set(['prototype']));
    return result;
  });
  try {
    for (let i = 0; i < 80 && result === undefined; i++) sim.step();
  } finally { spy.mockRestore(); }
  if (result === undefined) throw Error('prototype actor never reached think');
  return result;
}

describe('M16 #150 real prototype opportunity and checkpoint continuation', () => {
  it('starts the feasible second device through the real scorer and executor', () => {
    const { sim, person } = fixture('second');
    expect(choosePrototype(sim, person)).toBe('prototype');
    expect(person.action).toBe('prototype');
    expect(person.actionTimer).toBeGreaterThan(0);
    expect(person.targetTech).toBe('cordage');
    expect(person.inventory.count('thatch')).toBe(3);
  });
  it('keeps the existing first feasible opportunity when both devices have supplies', () => {
    const { sim, person } = fixture('both');
    expect(choosePrototype(sim, person)).toBe('prototype');
    expect(person.action).toBe('prototype');
    expect(person.actionTimer).toBeGreaterThan(0);
    expect(person.inventory.count('thatch')).toBe(3);
    expect(person.inventory.count('sticks')).toBe(2);
    expect(person.inventory.count('flint')).toBe(1);
  });
  it('does not offer an impossible prototype when neither device has supplies', () => {
    const { sim, person } = fixture('none');
    expect(choosePrototype(sim, person)).toBeNull();
    expect(person.action).not.toBe('prototype');
    expect(person.actionTimer).toBe(0);
  });
  it('finishes the same second device after same-build save/load and newly available first materials', () => {
    const { sim, person } = fixture('second');
    expect(choosePrototype(sim, person)).toBe('prototype');
    expect(person.targetTech).toBe('cordage');
    // Keep the remaining-work fixture short. The actual completion, input
    // transaction and state continuation are not mocked.
    person.actionTimer = 1;
    giveFirst(person);
    const saved = toCheckpointRecord(sim);
    const restored = Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(saved)));
    const copy = restored.peopleById.get(person.id)!;
    expect(copy.targetTech).toBe('cordage');
    expect(copy.actionTimer).toBe(1);
    expect(toCheckpointRecord(restored)).toEqual(saved);
    for (let i = 0; i < 8 && person.ideas[1]!.stage !== 'prototyped'; i++) {
      sim.step(); restored.step();
      expect(toCheckpointRecord(restored)).toEqual(toCheckpointRecord(sim));
    }
    for (const p of [person, copy]) {
      expect(p.ideas[0]!.stage).toBe('researching');
      expect(p.ideas[1]!.stage).toBe('prototyped');
      expect(p.inventory.count('thatch')).toBe(0);
      expect(p.inventory.count('sticks')).toBe(2);
      expect(p.inventory.count('flint')).toBe(1);
      expect(p.targetTech).toBeNull();
    }
  });
});
