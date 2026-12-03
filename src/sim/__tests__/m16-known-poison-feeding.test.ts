import { describe, expect, it, vi } from 'vitest';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { ADULT_YEARS } from '../entities/Person.ts';
import { bestFoodFor } from '../core/Macros.ts';
import { ActionSystem, type ActionContext } from '../systems/ActionSystem.ts';

function fixture(kind: 'child' | 'spouse' | 'gift' = 'child') {
  const sim = new Simulation({
    seed: 'recipient-food-acceptance',
    world: { width: 64, height: 64, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4, predators: 0 },
    population: { bands: 1, peoplePerBand: 5, conceptionChance: 0 },
  });
  const [giver, eater] = sim.livingPeople();
  if (!giver || !eater) throw Error('two canonical people required');
  for (const p of sim.livingPeople()) p.age = Math.max(p.age, ADULT_YEARS * p.daysPerYear);
  const { brain, actionSystem } = sim as unknown as { brain: Brain; actionSystem: ActionSystem };
  let scoreCtx: BrainContext | undefined, actionCtx: ActionContext | undefined;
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
  const actualScoreCtx = scoreCtx, actualActionCtx = actionCtx;
  for (const p of [giver, eater]) {
    p.forgetPlans(); p.clearTarget(); p.clearOrder();
    p.action = 'idle'; p.actionTimer = 0; p.socialCooldownUntil = 0;
    p.needs.hunger = p.needs.thirst = p.needs.cold = p.needs.fatigue = p.needs.company = 0;
    p.knownTech.delete('plant_lore');
    for (const [id, quantity] of p.inventory.entries()) p.inventory.remove(id, quantity);
  }
  eater.x = giver.x; eater.y = giver.y;
  sim.peopleHash.rebuild([giver, eater]);
  if (kind === 'child') {
    giver.childIds = [eater.id];
    eater.motherId = giver.id;
    eater.age = 3 * eater.daysPerYear;
    eater.needs.hunger = 55;
  } else if (kind === 'spouse') {
    giver.spouseId = eater.id; eater.spouseId = giver.id;
    eater.needs.hunger = 85;
  } else {
    eater.needs.hunger = 50;
  }
  giver.inventory.add('toxic_berries', 4);
  // A deliberately attractive poisonous food for the ignorant giver.
  giver.beliefs.learn('eat:toxic_berries', 60, 1, 'own', sim.time.tick);
  giver.beliefs.learn('eat:berries', 10, 1, 'own', sim.time.tick);
  const scores = () => brain.score(giver, actualScoreCtx);
  const commit = () => {
    giver.action = 'give'; giver.targetPersonId = eater.id;
    giver.targetItemId = null; giver.actionTimer = 1;
  };
  const deliver = () => actionSystem.execute(giver, actualActionCtx);
  return { sim, giver, eater, actualActionCtx, scores, commit, deliver };
}

describe('M16 direct meals respect the eater’s own knowledge', () => {
  it.each(['child', 'spouse'] as const)('rejects a known-toxic-only meal for a %s, in the scorer and executor', kind => {
    const { sim, giver, eater, actualActionCtx, scores, commit, deliver } = fixture(kind);
    // Without knowledge this is a genuine feeding opportunity.
    expect(scores().scores.some(row => row.id === 'feed')).toBe(true);
    eater.knownTech.add('plant_lore');
    expect(scores().scores.some(row => row.id === 'feed' || row.id === 'give')).toBe(false);
    const needs = { ...eater.needs };
    const recent = sim.social.recent.length;
    const health = actualActionCtx.healthRng?.snapshot();
    commit(); deliver();
    expect(giver.action).toBe('idle');
    expect(giver.inventory.count('toxic_berries')).toBe(4);
    expect(eater.inventory.count('toxic_berries')).toBe(0);
    expect(eater.needs).toEqual(needs);
    expect(sim.social.recent).toHaveLength(recent);
    expect(actualActionCtx.healthRng?.snapshot()).toEqual(health);
    expect(giver.knownTech.has('plant_lore')).toBe(false);
  });

  it('uses a safe alternative without changing the ignorant giver’s own food preference', () => {
    const { sim, giver, eater, scores, commit, deliver } = fixture();
    eater.knownTech.add('plant_lore');
    giver.inventory.add('berries', 4);
    expect(bestFoodFor(giver)).toBe('toxic_berries');
    expect(scores().scores.some(row => row.id === 'feed')).toBe(true);
    const hunger = eater.needs.hunger;
    commit(); deliver();
    expect(giver.inventory.count('berries')).toBe(2);
    expect(giver.inventory.count('toxic_berries')).toBe(4);
    expect(eater.needs.hunger).toBeLessThan(hunger);
    expect(eater.inventory.count('berries')).toBe(0);
    expect(eater.eatenToday.get('toxic_berries') ?? 0).toBe(0);
    expect(sim.social.recent).toContainEqual(expect.objectContaining({
      type: 'share_food', actorId: giver.id, targetId: eater.id,
    }));
  });

  it('rechecks the eater after commitment if they learn plant lore before delivery', () => {
    const { giver, eater, scores, commit, deliver } = fixture();
    expect(scores().scores.some(row => row.id === 'feed')).toBe(true);
    commit();
    eater.knownTech.add('plant_lore');
    const before = eater.needs.hunger;
    deliver();
    expect(giver.inventory.count('toxic_berries')).toBe(4);
    expect(eater.needs.hunger).toBe(before);
    expect(giver.action).toBe('idle');
  });

  it('does not make two ignorant actors innately aware of poison', () => {
    const { giver, eater, scores, commit, deliver } = fixture();
    expect(scores().scores.some(row => row.id === 'feed')).toBe(true);
    commit(); deliver();
    expect(giver.inventory.count('toxic_berries')).toBe(2);
    expect(eater.eatenToday.get('toxic_berries')).toBe(2);
    expect(eater.needs.hunger).toBeLessThan(55);
  });

  it('does not change the feeding score when the donor already prefers a safe meal', () => {
    const { giver, eater, scores, commit, deliver } = fixture();
    giver.inventory.remove('toxic_berries', 4);
    giver.inventory.add('berries', 4);
    const before = scores().scores.find(row => row.id === 'feed');
    expect(before).toBeDefined();
    eater.knownTech.add('plant_lore');
    expect(scores().scores.find(row => row.id === 'feed')).toEqual(before);
    commit(); deliver();
    expect(giver.inventory.count('berries')).toBe(2);
    expect(eater.needs.hunger).toBeLessThan(55);
  });

  it('preserves physical handover to an adult and explicit player consumption', () => {
    const { sim, giver, eater, commit, deliver } = fixture('gift');
    eater.knownTech.add('plant_lore');
    commit(); deliver();
    expect(giver.inventory.count('toxic_berries')).toBe(2);
    expect(eater.inventory.count('toxic_berries')).toBe(2);
    expect(eater.needs.hunger).toBe(50);
    expect(sim.eatItem(eater, 'toxic_berries')).toBe(true);
    expect(eater.inventory.count('toxic_berries')).toBe(1);
  });

  it('leaves the pre-existing donor refusal decision opportunity unchanged, without forcing a knowledgeable giver to feed poison', () => {
    const { giver, eater, scores, commit, deliver } = fixture();
    giver.knownTech.add('plant_lore');
    expect(bestFoodFor(giver)).toBeNull();
    // The historical scorer uses raw carried nutrition here. Its separate
    // impossible-offer issue is not part of this recipient-side repair.
    expect(scores().scores.some(row => row.id === 'feed')).toBe(true);
    commit(); deliver();
    expect(giver.inventory.count('toxic_berries')).toBe(4);
    expect(eater.needs.hunger).toBe(55);
  });
});
