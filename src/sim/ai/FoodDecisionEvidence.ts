/** M16 #167: read-only comparison of the food target against actual offers.
 * Not a decision rule: no hidden-stock search, reranking, or extra RNG. */
import type { Person } from '../entities/Person.ts';
import { ITEMS } from '../entities/Item.ts';
import { RECIPES } from '../entities/Recipe.ts';
import { isRisky } from '../entities/Body.ts';
import { hydrationOf, knowsPoisonous } from '../core/Macros.ts';
import { telemetry } from '../core/Telemetry.ts';

type Score = { readonly id: string; readonly score: number };
type Position = { readonly x: number; readonly y: number };
export interface FoodDecisionTargets {
  readonly foodToEat: string | null;
  readonly water: Position | null;
  readonly foodNode: { readonly itemId: string } | null;
  readonly fruitTree: { readonly def: { readonly fruitItem?: string } } | null;
  readonly pickupPile: object | null;
  readonly pickupItem: string | null;
  readonly larderTarget: object | null;
  readonly pantryUnload: boolean;
  readonly storeTarget: object | null;
  readonly storeItemId: string | null;
  readonly recipe: string | null;
  readonly quarry: object | null;
  readonly fieldTarget: object | null;
  readonly waterQuestionPeer: object | null;
  readonly explorePoint: Position | null;
  readonly waterExplorePoint: Position | null;
}

type Knowledge = 'recognised_poison' | 'adverse_belief' | 'no_warning';
function foodKnowledge(person: Person, item: string): Knowledge {
  if (knowsPoisonous(person, item)) return 'recognised_poison';
  const belief = person.beliefs.get('sick:' + item);
  return belief && belief.confidence > 0 && belief.value > 0 ? 'adverse_belief' : 'no_warning';
}

export interface PackAlternative {
  readonly item: string;
  readonly amount: number;
  readonly answersHunger: boolean;
  readonly answersThirst: boolean;
  readonly knowledge: Knowledge;
  /** Diagnostic only: this is NOT information available to the actor. */
  readonly modelledRisk: boolean;
}

export interface RouteOffer {
  readonly action: string;
  readonly route: string;
  readonly score: number;
  readonly allowed: boolean;
  readonly inDecisionPool: boolean;
}

export interface FoodDecisionEvidence {
  readonly item: string;
  readonly knowledge: Knowledge;
  readonly modelledRisk: boolean;
  readonly pack: readonly PackAlternative[];
  readonly routes: readonly RouteOffer[];
  readonly eatAllowed: boolean;
  readonly eatInDecisionPool: boolean;
}

/** Inspect only the already scored candidates and the actor's own inventory.
 * A route offer is not evidence that travel, withdrawal or work will finish. */
export function evaluateFoodAlternatives(person: Person, found: FoodDecisionTargets,
  scores: readonly Score[], allowedPool: readonly Score[], decisionPool: readonly Score[],
  continentalWater: boolean): FoodDecisionEvidence | null {
  const item = found.foodToEat;
  if (item === null || person.inventory.count(item) <= 0 ||
      !scores.some(row => row.id === 'eat' && row.score > 0)) return null;
  const knowledge = foodKnowledge(person, item);
  const modelledRisk = isRisky(item);
  if (!modelledRisk && knowledge === 'no_warning') return null;
  const pack: PackAlternative[] = [];
  for (const [id, amount] of person.inventory.entries()) {
    if (id === item || amount <= 0 || (ITEMS[id]?.nutrition ?? 0) <= 0) continue;
    pack.push({
      item: id, amount, answersHunger: true,
      answersThirst: hydrationOf(id, continentalWater) > 0,
      knowledge: foodKnowledge(person, id), modelledRisk: isRisky(id),
    });
  }
  const offered = (pool: readonly Score[], action: string): boolean =>
    pool.some(row => row.id === action && row.score > 0);
  const routes: RouteOffer[] = [];
  function route(action: string, label: string, target: boolean): void {
    if (!target) return;
    const row = scores.find(s => s.id === action && s.score > 0);
    if (!row) return;
    routes.push({ action, route: label, score: row.score,
      allowed: offered(allowedPool, action), inDecisionPool: offered(decisionPool, action) });
  }
  route('drink', 'water', found.water !== null);
  route('forage', 'forage', found.foodNode !== null);
  route('pick', 'fruit', found.fruitTree !== null);
  route('pickup', 'ground_food', found.pickupPile !== null && found.pickupItem !== null &&
    (ITEMS[found.pickupItem]?.nutrition ?? 0) > 0);
  route('take', 'larder', found.larderTarget !== null);
  route('store', 'pantry_preparation', found.pantryUnload && found.storeTarget !== null && found.storeItemId !== null);
  route('hunt', 'hunt', found.quarry !== null);
  route('reap', 'reap', found.fieldTarget !== null);
  const recipe = found.recipe === null ? undefined : RECIPES[found.recipe];
  route('craft', 'food_preparation', recipe !== undefined &&
    Object.keys(recipe.output).some(id => (ITEMS[id]?.nutrition ?? 0) > 0));
  route('ask_water', 'water_question', found.waterQuestionPeer !== null);
  route('explore', 'water_search', found.waterExplorePoint !== null);
  route('explore', 'food_or_general_search', found.waterExplorePoint === null && found.explorePoint !== null);
  return { item, knowledge, modelledRisk, pack, routes,
    eatAllowed: offered(allowedPool, 'eat'), eatInDecisionPool: offered(decisionPool, 'eat') };
}

/** Count an actual think (not HUD score calls). Candidate food identity is
 * observed before setup; this is not a meal event or a claim about intent. */
export function observeFoodDecision(person: Person, found: FoodDecisionTargets,
  scores: readonly Score[], allowedPool: readonly Score[], decisionPool: readonly Score[],
  chosen: string | null, continentalWater: boolean, restricted: boolean): void {
  if (!telemetry.isEnabled()) return;
  const evidence = evaluateFoodAlternatives(person, found, scores, allowedPool, decisionPool, continentalWater);
  if (!evidence) return;
  const prefix = 'food_decision_' + evidence.item + '_' + evidence.knowledge + '_';
  telemetry.count(prefix + 'opportunities');
  if (evidence.modelledRisk) telemetry.count(prefix + 'modelled_risk');
  if (person.isPlayer) telemetry.count(prefix + 'player_autonomy');
  if (restricted) telemetry.count(prefix + 'restricted');
  if (evidence.eatAllowed) telemetry.count(prefix + 'eat_allowed');
  if (evidence.eatInDecisionPool) telemetry.count(prefix + 'eat_in_decision_pool');
  const result = chosen === 'eat' ? 'chose_eat' : chosen === null ? 'no_action' : 'other_action';
  telemetry.count(prefix + result);
  const key = prefix + result + '_';
  telemetry.count(key + 'hunger_sum', person.needs.hunger);
  telemetry.count(key + 'thirst_sum', person.needs.thirst);
  telemetry.count(key + 'health_sum', person.health);
  if (person.conditions.some(c => c.kind === 'poisoning')) telemetry.count(key + 'already_poisoned');
  // No warning does not mean safe. Both diagnostic classifications are kept.
  for (const [label, accept] of [
    ['no_warning', (a: PackAlternative) => a.knowledge === 'no_warning'],
    ['no_modelled_risk', (a: PackAlternative) => !a.modelledRisk],
  ] as const) {
    if (evidence.pack.some(a => a.answersHunger && accept(a))) telemetry.count(key + 'pack_hunger_' + label);
    if (evidence.pack.some(a => a.answersThirst && accept(a))) telemetry.count(key + 'pack_thirst_' + label);
  }
  for (const offer of evidence.routes) {
    telemetry.count(key + 'offered_' + offer.route);
    if (offer.allowed) telemetry.count(key + 'allowed_' + offer.route);
    if (offer.inDecisionPool) telemetry.count(key + 'decision_pool_' + offer.route);
  }
}
