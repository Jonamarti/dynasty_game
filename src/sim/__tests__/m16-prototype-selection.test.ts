import { describe, expect, it, vi } from 'vitest';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { prototypeIdea, prototypeMaterialsReady } from '../knowledge/Tech.ts';
import { PROTOTYPE_AT, type Idea } from '../knowledge/Synthesis.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';

function idea(tech: Idea['tech']): Idea {
  return { tech, stage: 'researching', insight: PROTOTYPE_AT, story: 'fixture',
    conceivedTick: 0, effort: 10, discussedWith: [], trials: 0, proof: 0, failedTests: 0, tries: 0 };
}
function fixture() {
  const p = new Person('Researcher', 4, 4, 0, new RNG('prototype-choice'));
  p.age = 30 * p.daysPerYear;
  for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
  p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = 0;
  const first = idea('firemaking'), second = idea('cordage');
  p.ideas = [first, second];
  p.inventory.add('thatch', 3);
  p.action = 'prototype';
  const actions = new ActionSystem() as unknown as {
    doPrototype(person: Person, ctx: ActionContext): void;
    interruption(...args: unknown[]): string | null;
  };
  vi.spyOn(actions, 'interruption').mockReturnValue(null);
  const onStopped = vi.fn();
  const onInsight = vi.fn();
  const ctx = { tick: 100, onStopped, onInsight } as unknown as ActionContext;
  function giveFirstMaterials() { p.inventory.add('sticks', 2); p.inventory.add('flint', 1); }
  return { p, first, second, actions, ctx, onStopped, onInsight, giveFirstMaterials };
}

describe('M16 #150 shared prototype selection', () => {
  it('chooses a feasible second device, but preserves order among feasible devices', () => {
    const { p, first, second, giveFirstMaterials } = fixture();
    expect(prototypeMaterialsReady(p, first)).toBe(false);
    expect(prototypeMaterialsReady(p, second)).toBe(true);
    expect(prototypeIdea(p)).toBe(second);
    giveFirstMaterials();
    expect(prototypeIdea(p)).toBe(first);
  });
  it('keeps the first eligible device for a truthful refusal when neither is feasible', () => {
    const { p, first } = fixture();
    p.inventory.remove('thatch', 3);
    expect(prototypeIdea(p)).toBe(first);
    expect(prototypeMaterialsReady(p, first)).toBe(false);
  });
  it('ignores practices, already prototyped devices and insufficient insight', () => {
    const { p, first, second, giveFirstMaterials } = fixture();
    giveFirstMaterials();
    const practice = idea('plant_lore');
    first.stage = 'prototyped';
    p.ideas = [practice, first, second];
    expect(prototypeIdea(p)).toBe(second);
    second.insight = PROTOTYPE_AT - 0.01;
    expect(prototypeIdea(p)).toBeNull();
    expect(prototypeIdea(p, 'plant_lore')).toBeNull();
  });
  it('constructs the selected second device, even when the first becomes feasible during work', () => {
    const { p, first, second, actions, ctx, onInsight, giveFirstMaterials } = fixture();
    actions.doPrototype(p, ctx);
    expect(p.targetTech).toBe('cordage');
    expect(p.actionTimer).toBeGreaterThan(0);
    giveFirstMaterials();
    p.actionTimer = 1;
    actions.doPrototype(p, ctx);
    expect(second.stage).toBe('prototyped');
    expect(first.stage).toBe('researching');
    expect(p.inventory.count('thatch')).toBe(0);
    expect(p.inventory.count('sticks')).toBe(2);
    expect(p.inventory.count('flint')).toBe(1);
    expect(p.targetTech).toBeNull();
    expect(onInsight).toHaveBeenCalledTimes(1);
  });
  it('refuses an explicitly named unavailable device rather than spending the second device materials', () => {
    const { p, first, second, actions, ctx, onStopped } = fixture();
    p.targetTech = 'firemaking';
    expect(prototypeIdea(p, p.targetTech)).toBe(first);
    actions.doPrototype(p, ctx);
    expect(onStopped).toHaveBeenCalledWith(p, 'prototype', 'lack_materials');
    expect(second.stage).toBe('researching');
    expect(p.inventory.count('thatch')).toBe(3);
  });
  it('does not redirect a committed timer if its selected materials disappear', () => {
    const { p, first, second, actions, ctx, onStopped, giveFirstMaterials } = fixture();
    actions.doPrototype(p, ctx);
    expect(p.targetTech).toBe('cordage');
    p.inventory.remove('thatch', 1);
    giveFirstMaterials();
    p.actionTimer = 1;
    actions.doPrototype(p, ctx);
    expect(onStopped).toHaveBeenCalledWith(p, 'prototype', 'lack_materials');
    expect(first.stage).toBe('researching');
    expect(second.stage).toBe('researching');
    expect(p.inventory.count('sticks')).toBe(2);
    expect(p.inventory.count('flint')).toBe(1);
  });
  it('does not transfer a legacy untargeted in-flight timer to another device', () => {
    const { p, second, actions, ctx, onStopped } = fixture();
    p.actionTimer = 1;
    expect(p.targetTech).toBeNull();
    actions.doPrototype(p, ctx);
    expect(onStopped).toHaveBeenCalledWith(p, 'prototype', 'lack_materials');
    expect(second.stage).toBe('researching');
    expect(p.inventory.count('thatch')).toBe(3);
  });
});
