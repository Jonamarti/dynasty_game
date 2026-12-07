import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { evaluateFoodAlternatives, observeFoodDecision, type FoodDecisionTargets } from '../ai/FoodDecisionEvidence.ts';
import { Brain, type BrainContext } from '../ai/Brain.ts';
import { Simulation } from '../core/Simulation.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { telemetry } from '../core/Telemetry.ts';

function actor() {
  const p = new Person('Risk audit', 10, 10, 1, new RNG('risk-audit'), 40);
  for (const [id, count] of p.inventory.entries()) p.inventory.remove(id, count);
  p.age = 25 * p.daysPerYear;
  p.needs.hunger = 20;
  p.needs.thirst = 95;
  p.knownTech.add('plant_lore');
  p.inventory.add('toxic_berries', 1);
  return p;
}
function targets(extra: Partial<FoodDecisionTargets> = {}): FoodDecisionTargets {
  return { foodToEat: 'toxic_berries', water: null, foodNode: null, fruitTree: null,
    pickupPile: null, pickupItem: null, larderTarget: null, pantryUnload: false,
    storeTarget: null, storeItemId: null, recipe: null, quarry: null, fieldTarget: null,
    waterQuestionPeer: null, explorePoint: null, waterExplorePoint: null, ...extra };
}
const eat = { id: 'eat', score: 2 };
const row = (id: string, score = 1) => ({ id, score });

describe('M16 #167: actual food decision alternatives (shadow)', () => {
  beforeEach(() => { telemetry.reset(); telemetry.enable(); });
  afterEach(() => { telemetry.disable(); telemetry.reset(); });

  it('distinguishes no warning from physically modelled risk and excludes the selected stack', () => {
    const p = actor();
    p.inventory.add('meat', 1);
    p.inventory.add('berries', 0.5);
    const evidence = evaluateFoodAlternatives(p, targets(), [eat], [eat], [eat], false)!;
    expect(evidence.knowledge).toBe('recognised_poison');
    expect(evidence.pack).toEqual([
      { item: 'meat', amount: 1, answersHunger: true, answersThirst: false, knowledge: 'no_warning', modelledRisk: true },
      { item: 'berries', amount: 0.5, answersHunger: true, answersThirst: true, knowledge: 'no_warning', modelledRisk: false },
    ]);
    p.beliefs.learn('sick:meat', 1, 0.7, 'own', 1);
    expect(evaluateFoodAlternatives(p, targets(), [eat], [eat], [eat], false)!.pack[0]?.knowledge).toBe('adverse_belief');
  });

  it('does not count dry calories as hydration or classic milk as a water alternative', () => {
    const p = actor();
    p.inventory.add('hazelnut', 1);
    p.inventory.add('milk', 1);
    const classic = evaluateFoodAlternatives(p, targets(), [eat], [eat], [eat], false)!;
    const continental = evaluateFoodAlternatives(p, targets(), [eat], [eat], [eat], true)!;
    expect(classic.pack.some(a => a.answersThirst)).toBe(false);
    expect(continental.pack.filter(a => a.answersThirst).map(a => a.item)).toEqual(['milk']);
  });

  it('keeps target, score, allowed filter and commitment pool separate', () => {
    const p = actor(), drink = row('drink', 3), forage = row('forage'), take = row('take');
    const f = targets({ water: { x: 15, y: 10 }, foodNode: { itemId: 'berries' }, larderTarget: {} });
    const e = evaluateFoodAlternatives(p, f, [eat, drink, forage, take], [eat, drink], [drink], false)!;
    expect(e.eatAllowed).toBe(true);
    expect(e.eatInDecisionPool).toBe(false);
    expect(e.routes).toEqual([
      { action: 'drink', route: 'water', score: 3, allowed: true, inDecisionPool: true },
      { action: 'forage', route: 'forage', score: 1, allowed: false, inDecisionPool: false },
      { action: 'take', route: 'larder', score: 1, allowed: false, inDecisionPool: false },
    ]);
    expect(evaluateFoodAlternatives(p, targets(), [eat, drink], [eat, drink], [eat], false)!.routes).toEqual([]);
  });

  it('counts only food-producing craft and food pickup offers, not a tool or a decorative target', () => {
    const p = actor(), craft = row('craft'), pickup = row('pickup');
    const scores = [eat, craft, pickup];
    expect(evaluateFoodAlternatives(p, targets({ recipe: 'roast_meat', pickupPile: {}, pickupItem: 'stick' }),
      scores, scores, scores, false)!.routes.map(r => r.route)).toEqual(['food_preparation']);
    expect(evaluateFoodAlternatives(p, targets({ recipe: 'torch', pickupPile: {}, pickupItem: 'berries' }),
      scores, scores, scores, false)!.routes.map(r => r.route)).toEqual(['ground_food']);
  });

  it('rejects absent food, non-positive scores and an unwarned non-risky meal', () => {
    const p = actor();
    expect(evaluateFoodAlternatives(p, targets(), [row('eat', 0)], [], [], false)).toBeNull();
    p.inventory.remove('toxic_berries', 1);
    expect(evaluateFoodAlternatives(p, targets(), [eat], [eat], [eat], false)).toBeNull();
    p.inventory.add('berries', 1);
    expect(evaluateFoodAlternatives(p, targets({ foodToEat: 'berries' }), [eat], [eat], [eat], false)).toBeNull();
  });

  it('records a decision, not an ingestion, and is silent when telemetry is disabled', () => {
    const p = actor(), f = targets({ water: { x: 15, y: 10 } }), drink = row('drink', 3);
    const prefix = 'food_decision_toxic_berries_recognised_poison_';
    p.inventory.add('berries', 1);
    observeFoodDecision(p, f, [eat, drink], [eat], [eat], 'eat', false, true);
    expect(telemetry.get(prefix + 'chose_eat')).toBe(1);
    expect(telemetry.get(prefix + 'chose_eat_pack_thirst_no_modelled_risk')).toBe(1);
    expect(telemetry.get(prefix + 'chose_eat_offered_water')).toBe(1);
    expect(telemetry.get(prefix + 'chose_eat_allowed_water')).toBe(0);
    expect(telemetry.get(prefix + 'restricted')).toBe(1);
    expect(p.inventory.count('toxic_berries')).toBe(1);
    expect(telemetry.get('ate_toxic_wise')).toBe(0);
    telemetry.disable();
    observeFoodDecision(p, f, [eat, drink], [eat, drink], [drink], 'drink', false, false);
    expect(telemetry.get(prefix + 'other_action')).toBe(0);
  });

  it('observes actual restricted think, without changing the historical risky target', () => {
    const sim = new Simulation({ seed: 'larder-food-contract',
      world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
      population: { bands: 1, peoplePerBand: 4 } });
    const person = sim.livingPeople().find(p => !p.isChild)!;
    const brain = (sim as unknown as { brain: Brain }).brain;
    const original = brain.score.bind(brain);
    let context: BrainContext | undefined;
    const spy = vi.spyOn(brain, 'score').mockImplementation((p, ctx, onResearch) => {
      if (p === person) context = ctx;
      return original(p, ctx, onResearch);
    });
    try {
      for (let i = 0; i < sim.config.thinkInterval * 3 && !context; i++) sim.step();
    } finally { spy.mockRestore(); }
    const ctx = context as BrainContext | undefined;
    if (!ctx) throw new Error('fixture did not capture actual scorer');
    person.forgetPlans(); person.clearTarget(); person.action = 'idle'; person.actionTimer = 0; person.order = null;
    for (const [id, count] of person.inventory.entries()) person.inventory.remove(id, count);
    person.needs.hunger = person.needs.cold = person.needs.fatigue = 0;
    person.needs.thirst = 95;
    person.knownTech.add('plant_lore');
    person.inventory.add('toxic_berries', 1);
    person.inventory.add('berries', 1);
    telemetry.reset();
    expect(brain.think(person, ctx, new Set(['eat']))).toBe('eat');
    expect(person.targetItemId).toBe('toxic_berries');
    const prefix = 'food_decision_toxic_berries_recognised_poison_';
    expect(telemetry.get(prefix + 'chose_eat')).toBe(1);
    expect(telemetry.get(prefix + 'chose_eat_pack_thirst_no_modelled_risk')).toBe(1);
    expect(telemetry.get(prefix + 'restricted')).toBe(1);
    expect(person.inventory.count('toxic_berries')).toBe(1);
  });
});
