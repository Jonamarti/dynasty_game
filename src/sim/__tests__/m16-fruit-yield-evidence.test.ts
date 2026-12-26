import { describe, expect, it, vi } from 'vitest';
import { makeConfig } from '../core/Config.ts';
import { RNG } from '../core/RNG.ts';
import { Person } from '../entities/Person.ts';
import { Tree } from '../entities/Tree.ts';
import { ITEMS } from '../entities/Item.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';

type TreeActions = {
  doPickFruit(person: Person, ctx: ActionContext): void;
  doChop(person: Person, ctx: ActionContext): void;
  travel(...args: unknown[]): boolean;
  prepareTool(...args: unknown[]): boolean;
  interruption(...args: unknown[]): string | null;
};

function fixture(action: 'pick' | 'chop', ticks = 40) {
  const p = new Person('Worker', 10, 10, 1, new RNG('fruit-yield'), 40);
  p.age = 25 * p.daysPerYear;
  for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
  p.needs.hunger = p.needs.thirst = p.needs.fatigue = p.needs.cold = 0;
  const tree = new Tree(action === 'pick' ? 'apple' : 'pine', 10, 10, 20 * p.daysPerYear, p.daysPerYear);
  tree.fruit = action === 'pick' ? 1 : 0;
  p.action = action;
  p.order = action;
  p.actionTicks = ticks;
  p.lastActionTick = 100;
  p.actionTimer = 1;
  p.targetTreeId = tree.id;
  if (action === 'chop') {
    p.knownTech.add('hafting');
    p.inventory.add('handaxe', 1);
  }
  const config = makeConfig();
  const onTreeFelled = vi.fn();
  const ctx = {
    carry: config.carry, motivation: config.motivation, treesById: new Map([[tree.id, tree]]),
    tick: 100, territoryOwnerAt: () => null, onStopped: vi.fn(),
    onTreeFelled, dropAt: vi.fn(), world: {},
  } as unknown as ActionContext;
  // Real action, yield accounting, finish/stop and belief updates. Isolate
  // travel/tool setup/interrupt checks as in m16-fractional-intake.test.ts.
  const a = new ActionSystem() as unknown as TreeActions;
  vi.spyOn(a, 'travel').mockReturnValue(true);
  vi.spyOn(a, 'prepareTool').mockReturnValue(false);
  vi.spyOn(a, 'interruption').mockReturnValue(null);
  return { p, tree, ctx, a, onTreeFelled };
}

describe('M16 #145: fruit yield evidence belongs to picking, not felling', () => {
  it('starts recording a valid fruit trip before arrival', () => {
    const { p, tree, ctx, a } = fixture('pick');
    vi.mocked(a.travel).mockReturnValue(false);
    a.doPickFruit(p, ctx);
    expect(p.yieldKey).toBe('yield:pick');
    expect(tree.fruit).toBe(1);
    expect(p.beliefs.get('yield:pick')).toBeUndefined();
  });

  it('learns the nutrition actually carried at the existing minimum duration', () => {
    const { p, tree, ctx, a } = fixture('pick', 20);
    a.doPickFruit(p, ctx);
    expect(tree.fruit).toBe(0);
    expect(p.inventory.count('apple')).toBe(1);
    expect(p.action).toBe('idle');
    expect(p.yieldKey).toBeNull();
    expect(p.yieldNutrition).toBe(0);
    expect(p.beliefs.get('yield:pick')).toMatchObject({
      source: 'own', tick: 100, value: ITEMS.apple!.nutrition / 20 * 100,
    });
  });

  it('does not alter the existing short-attempt learning threshold', () => {
    const { p, tree, ctx, a } = fixture('pick', 19);
    a.doPickFruit(p, ctx);
    expect(tree.fruit).toBe(0);
    expect(p.inventory.count('apple')).toBe(1);
    expect(p.beliefs.get('yield:pick')).toBeUndefined();
  });

  it('does not start a new fruit-yield measurement for an already empty tree', () => {
    const { p, tree, ctx, a } = fixture('pick');
    tree.fruit = 0;
    a.doPickFruit(p, ctx);
    expect(p.action).toBe('idle');
    expect(a.travel).not.toHaveBeenCalled();
    expect(p.beliefs.get('yield:pick')).toBeUndefined();
  });

  it('completes legal felling without teaching a fictitious fruit yield', () => {
    const { p, tree, ctx, a, onTreeFelled } = fixture('chop');
    tree.chopProgress = 1e6;
    a.doChop(p, ctx);
    expect(tree.standing).toBe(false);
    expect(onTreeFelled).toHaveBeenCalledWith(tree, p);
    expect(p.action).toBe('idle');
    expect(p.beliefs.get('yield:pick')).toBeUndefined();
  });

  it('does not poison an existing fruit belief when felling is interrupted', () => {
    const { p, tree, ctx, a } = fixture('chop');
    p.beliefs.learn('yield:pick', 60, 0.3, 'own', 80);
    const before = { ...p.beliefs.get('yield:pick')! };
    vi.mocked(a.interruption).mockReturnValue('thirst');
    a.doChop(p, ctx);
    expect(tree.standing).toBe(true);
    expect(tree.chopProgress).toBeGreaterThan(0);
    expect(p.action).toBe('idle');
    expect(p.beliefs.get('yield:pick')).toEqual(before);
  });
});
