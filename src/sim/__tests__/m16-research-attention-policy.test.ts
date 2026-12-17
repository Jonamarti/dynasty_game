import { describe, expect, it, vi } from 'vitest';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { Brain } from '../ai/Brain.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';
import { workableIdea } from '../knowledge/Tech.ts';
import type { Idea } from '../knowledge/Synthesis.ts';

function idea(tech: Idea['tech'], effort = 0): Idea {
  return { tech, stage: 'conceived', insight: 0, story: 'fixture', conceivedTick: 0,
    effort, discussedWith: [], trials: 0, proof: 0, failedTests: 0, tries: 0 };
}
function fixture() {
  const p = new Person('Researcher', 4, 4, 0, new RNG('attention-policy'));
  p.age = 30 * p.daysPerYear;
  const first = idea('firemaking', 50), second = idea('cordage', 0);
  p.ideas = [first, second];
  p.chronic = {};
  const actions = new ActionSystem() as unknown as {
    doPonder(person: Person, ctx: ActionContext): void;
    doDiscuss(person: Person, ctx: ActionContext): void;
    interruption(...args: unknown[]): string | null;
    approach(...args: unknown[]): Person | null;
    interruptSocialWork(...args: unknown[]): boolean;
  };
  vi.spyOn(actions, 'interruption').mockReturnValue(null);
  const onStopped = vi.fn();
  const ctx = { tick: 100, onStopped, inLibrary: () => false,
    rng: { chance: () => false }, relationships: { opinion: () => 0 } } as unknown as ActionContext;
  return { p, first, second, actions, ctx, onStopped };
}

describe('M16 #153 research attention policy', () => {
  it('prefers less-worked ideas at equal pressure, but not against a stronger motive', () => {
    const { p, first, second } = fixture();
    expect(workableIdea(p)).toBe(second);
    p.chronic.warmth = 0.8;
    expect(workableIdea(p)).toBe(first);
    p.chronic.warmth = 0;
    second.effort = first.effort;
    expect(workableIdea(p)).toBe(first);
    expect(workableIdea(p, 'cordage')).toBe(second);
  });
  it('ignores ineligible ideas rather than wasting research on them', () => {
    const { p, first, second } = fixture();
    second.stage = 'prototyped';
    expect(workableIdea(p)).toBe(first);
    first.insight = 1;
    expect(workableIdea(p)).toBeNull();
    expect(workableIdea(p, 'cordage')).toBeNull();
  });
  it('pins the scored idea before action, even if the preferred idea changes afterwards', () => {
    const { p, first, second, actions, ctx } = fixture();
    const brain = new Brain() as unknown as {
      setup(person: Person, action: string, context: unknown, found: unknown): void;
    };
    brain.setup(p, 'ponder', {}, { researchTech: 'cordage' });
    expect(p.targetTech).toBe('cordage');
    p.chronic.warmth = 1;
    actions.doPonder(p, ctx);
    actions.doPonder(p, ctx);
    expect(second.effort).toBe(1);
    expect(first.effort).toBe(50);
  });
  it('counts failed work on the committed idea and then releases it for the next selection', () => {
    const { p, first, second, actions, ctx, onStopped } = fixture();
    p.action = 'ponder';
    actions.doPonder(p, ctx);
    expect(p.targetTech).toBe('cordage');
    p.actionTimer = 1;
    p.chronic.warmth = 1;
    actions.doPonder(p, ctx);
    expect(second.effort).toBe(1);
    expect(first.effort).toBe(50);
    expect(onStopped).toHaveBeenCalledWith(p, 'ponder', 'nothing_came_of_it');
    expect(p.targetTech).toBeNull();
    expect(workableIdea(p)).toBe(first);
  });
  it('does not redirect a named action when the target disappears', () => {
    const { p, first, actions, ctx, onStopped } = fixture();
    p.action = 'ponder'; p.targetTech = 'cordage'; p.actionTimer = 2;
    p.ideas = [first];
    actions.doPonder(p, ctx);
    expect(first.effort).toBe(50);
    expect(onStopped).toHaveBeenCalledWith(p, 'ponder', 'idea_moved_on');
    expect(p.targetTech).toBeNull();
  });
  it('binds an old untargeted active timer using the legacy tie rule', () => {
    const { p, first, second, actions, ctx } = fixture();
    p.action = 'ponder'; p.actionTimer = 3;
    actions.doPonder(p, ctx);
    expect(p.targetTech).toBe('firemaking');
    expect(first.effort).toBe(51);
    expect(second.effort).toBe(0);
  });
  it('keeps the discussed idea attached to the partner selected for it', () => {
    const { p, first, second, actions, ctx } = fixture();
    const partner = new Person('Colleague', 4, 4, 0, new RNG('attention-partner'));
    partner.age = 30 * partner.daysPerYear;
    partner.skills.forage = 100;
    partner.skills.knap = 0;
    vi.spyOn(actions, 'approach').mockReturnValue(partner);
    vi.spyOn(actions, 'interruptSocialWork').mockReturnValue(false);
    const brain = new Brain() as unknown as {
      setup(person: Person, action: string, context: unknown, found: unknown): void;
    };
    brain.setup(p, 'discuss', { chiefByBand: new Map() }, { researchTech: 'cordage', colleague: partner });
    expect(p.targetPersonId).toBe(partner.id);
    expect(p.targetTech).toBe('cordage');
    p.chronic.warmth = 1;
    actions.doDiscuss(p, ctx);
    expect(p.actionTimer).toBeGreaterThan(0);
    actions.doDiscuss(p, ctx);
    expect(second.effort).toBe(1);
    expect(first.effort).toBe(50);
  });
});
