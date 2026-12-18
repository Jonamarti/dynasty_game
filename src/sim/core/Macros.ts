/**
 * M11 phase 8, macronutrients. A person's diet, read as a slow-moving balance
 * rather than a per-meal tally — the same argument `Mood.ts` makes for
 * spirits over a raw event log: a single lopsided day is not malnutrition any
 * more than a single bad night is a grudge.
 *
 * `Person.macroBalance` is fed by every meal and decays toward what was
 * actually eaten (8b); `Person.macroTarget` decays toward a mix set by how
 * hard the person has lately been working, reusing `NeedsSystem.exertionOf`
 * (8c); `malnutrition` reads the gap between the two and `NeedsSystem` caps
 * health recovery by it (8d) — degradation, never a fourth lethal need:
 * `LETHAL_NEEDS` stays hunger, thirst and cold, on purpose, and this file
 * never touches it.
 */
import type { Person } from '../entities/Person.ts';
import { ITEMS } from '../entities/Item.ts';
import { assessMealStock, mealDefinition, hasMealAmount, validMealPortion } from './MealPolicy.ts';
import { nutritionFactor } from '../knowledge/Tech.ts';
import { telemetry } from './Telemetry.ts';
import { expectedFood } from '../ai/Beliefs.ts';
import { isRisky, sicken } from '../entities/Body.ts';
import type { RNG } from './RNG.ts';
import { t } from '../../i18n/i18n.ts';
import { captureMealEvidence, recordMealOutcome, type MealOutcome } from './MealOutcomeEvidence.ts';
import { intakeState, physicalTraceFor, type PhysicalEffect, type ActionGateObservation, type PhysicalTraceRecorder } from './PhysicalTrace.ts';

export type Macro = 'fat' | 'protein' | 'carb';
export const MACROS: readonly Macro[] = ['fat', 'protein', 'carb'];
export const VARIETY_WEIGHT = 0.6;
export const CRAVE_SPAN = 0.12;
const cravingCache = new WeakMap<Person, {
  target: [number, number, number]; balance: [number, number, number]; value: Record<Macro, number>
}>();

/** Current shortfall by macro, scaled to the useful 0-1 range. */
export function cravings(person: Person, enabled = true): Record<Macro, number> {
  if (!enabled) return { fat: 0, protein: 0, carb: 0 };
  const target = person.macroTarget;
  const balance = person.macroBalance;
  const previous = cravingCache.get(person);
  if (previous && previous.target[0] === target.fat && previous.target[1] === target.protein &&
    previous.target[2] === target.carb && previous.balance[0] === balance.fat &&
    previous.balance[1] === balance.protein && previous.balance[2] === balance.carb) {
    return previous.value;
  }
  const value = {
    fat: Math.max(0, Math.min(1, (person.macroTarget.fat - person.macroBalance.fat) / CRAVE_SPAN)),
    protein: Math.max(0, Math.min(1, (person.macroTarget.protein - person.macroBalance.protein) / CRAVE_SPAN)),
    carb: Math.max(0, Math.min(1, (person.macroTarget.carb - person.macroBalance.carb) / CRAVE_SPAN)),
  };
  cravingCache.set(person, {
    target: [target.fat, target.protein, target.carb],
    balance: [balance.fat, balance.protein, balance.carb], value,
  });
  return value;
}

/** Whether this person can tell this food is poisonous on sight (21d). */
export function knowsPoisonous(person: Person, itemId: string): boolean {
  return itemId === 'toxic_berries' && person.knownTech.has('plant_lore');
}

/** Nutrition adjusted for the nutrients this person has been missing. */
export function appealOf(
  person: Person, itemId: string, varietyWeight = VARIETY_WEIGHT,
  cravingsEnabled = true, beliefsEnabled = true,
): number {
  const food = mealDefinition(itemId);
  if (!food) return 0;
  const craving = cravings(person, cravingsEnabled);
  const macros = food.macros;
  const pull = macros
    ? MACROS.reduce((sum, macro) => sum + craving[macro] * macros[macro], 0)
    : 0;
  // M15 phase 21d, the first defensive effect of a technology in the tree:
  // somebody with plant lore knows a baneberry from a berry and wants none of
  // it. Exactly nothing, not "less": it is knowledge, not a bad experience.
  if (knowsPoisonous(person, itemId)) return 0;
  const sick = beliefsEnabled ? person.beliefs.get('sick:' + itemId) : undefined;
  // A food that made you ill is worth less to you, in proportion to how sure
  // you are; never to nothing, because a hungry person eats what there is.
  const wary = sick ? 1 - 0.75 * sick.confidence * Math.min(1, sick.value) : 1;
  return (beliefsEnabled ? expectedFood(person, itemId) : food.nutrition) * (1 + varietyWeight * pull) * wary;
}

/** Highest-appeal food; exact ties spend the food that spoils sooner first. */
export function bestFoodFor(
  person: Person, varietyWeight = VARIETY_WEIGHT,
  cravingsEnabled = true, beliefsEnabled = true,
  accepts?: (itemId: string) => boolean,
): string | null {
  let chosen: string | null = null;
  let best = 0;
  for (const [itemId, count] of person.inventory.entries()) {
    if (accepts && !accepts(itemId)) continue;
    // The own-pack stack is known and positive by the inventory contract.
    // The separate appeal rule still owns food knowledge and preferences.
    if (assessMealStock(itemId, count) !== 'admissible') continue;
    const appeal = appealOf(person, itemId, varietyWeight, cravingsEnabled, beliefsEnabled);
    // When two meals answer the same craving equally, spend the less durable
    // one first. Otherwise a preserved batch can sit behind an equal raw
    // ration solely because its stack was inserted later and spoilage has no
    // chance to teach the household why it was worth making.
    const chosenSpoilTicks = chosen ? ITEMS[chosen]?.spoilTicks ?? 0 : Infinity;
    const candidateSpoilTicks = ITEMS[itemId]?.spoilTicks ?? 0;
    if (appeal > best || (chosen !== null && appeal === best && candidateSpoilTicks < chosenSpoilTicks)) {
      chosen = itemId;
      best = appeal;
    }
  }
  return chosen;
}

/**
 * Offer a direct meal from the giver's own preferred foods. The eater may
 * refuse something they recognize as poisonous, even if the giver does not.
 * This is a recipient-side acceptance constraint, not shared plant knowledge.
 */
export function bestFoodToFeed(
  giver: Person, eater: Person, cravingsEnabled = true, beliefsEnabled = true,
): string | null {
  return bestFoodFor(giver, undefined, cravingsEnabled, beliefsEnabled,
    itemId => !knowsPoisonous(eater, itemId));
}

/** A person's rolling diet, three fractions that always sum to 1. */
export class MacroBalance {
  fat = 1 / 3;
  protein = 1 / 3;
  carb = 1 / 3;
}

/**
 * How much of the gap between yesterday's balance and today's actual intake
 * closes in one day. Chosen well above `RelationshipGraph.decay`'s
 * familiarity term (6%) and `MOOD_DECAY_PER_DAY` (8%): a diet is not a
 * relationship or a spirit, it is what you ate, and the plan's "several
 * days" window means today's dinner should already be most of tomorrow's
 * verdict rather than one nudge among a month of them.
 */
const MACRO_DECAY_PER_DAY = 0.35;

/**
 * Eats one unit of `itemId` from `person`'s pack. Returns whether anything
 * was eaten.
 *
 * M11 phase 12a. The only way anybody eats. There used to be two: the AI's
 * `ActionSystem.doEat` and the Kit's *Eat* button, `Simulation.eatItem`, whose
 * own comment promised it gave "the same nourishment" as eating by order.
 * It did, until 8b taught `doEat` to write `macroIntakeToday` and nobody
 * taught the button — a player who only ever ate from the panel had a diet
 * frozen at whatever it was the day they stopped eating by order. The
 * `moveToward` argument: two copies of one idea drift.
 */
export function consumeFood(
  person: Person, itemId: string, tick = 0, cravingsEnabled = true, sickRng?: RNG, continentalWater = false,
): boolean {
  return eatFoodUnit(person, itemId, tick, cravingsEnabled, true, sickRng, continentalWater);
}

/** An already debited portion never enters the pack. One call is one meal
 * event of at most one unit; callers pass the exact amount removed.
 */
export function consumeFoodAtSource(
  person: Person, itemId: string, tick = 0, cravingsEnabled = true, sickRng?: RNG, continentalWater = false,
  portion = 1, provider?: Person,
): boolean {
  return eatFoodUnit(person, itemId, tick, cravingsEnabled, false, sickRng, continentalWater, portion, provider);
}

/**
 * Hydration food the simulation may count for this world. Milk is the new
 * M14 phase 12c fallback, but enabling it on old classic worlds would change
 * the scorer and seeded dairy cohorts; pre-existing fruit hydration stays as
 * it was in both world modes.
 */
export function hydrationOf(itemId: string, continentalWater = false): number {
  if (itemId === 'milk' && !continentalWater) return 0;
  return ITEMS[itemId]?.hydration ?? 0;
}

/** The words for the chronicle, as literal `t` calls so the i18n scan sees each. */
function illnessText(itemId: string): string {
  if (itemId === 'meat') return t('was taken ill after a meal of raw meat');
  if (itemId === 'fish') return t('was taken ill after a meal of raw fish');
  return t('was taken ill after a bad meal');
}

/**
 * Phase 22. Rolls the unit just eaten against the eater and, if it makes them
 * ill, does everything illness does at the moment it starts: the meal comes
 * back up (hunger returns by what it gave, thirst climbs), the person learns
 * `sick:<item>` first-hand, and the chronicle says so. The belief is what
 * lets a people learn what not to eat: it travels by being seen and told like
 * any other (`SocialSystem.shareBeliefs`) and `appealOf` reads it.
 *
 * `sickRng` is optional so a caller with no `healthRng` (a unit test) eats
 * without risk; every real path passes it, and nothing is drawn for a safe food.
 */
function fallIll(person: Person, itemId: string, eaten: number, tick: number, sickRng: RNG | undefined): MealOutcome {
  if (!isRisky(itemId)) return 'no_modelled_risk';
  if (!sickRng) return 'unassessed';
  telemetry.count('risky_meals_' + itemId);
  const ill = sicken(person.conditions, itemId, sickRng);
  if (!ill) return 'no_new_illness';
  telemetry.count('poisoned_' + itemId);
  telemetry.count('poison_grade_' + ill.severity);
  person.needs.hunger = Math.min(100, person.needs.hunger + eaten);
  person.needs.thirst = Math.min(100, person.needs.thirst + 10 * (1 + ['mild', 'moderate', 'severe'].indexOf(ill.severity)));
  person.beliefs.learn('sick:' + itemId, 1, 0.7, 'own', tick);
  person.chronicle.push({ tick, ageDays: person.age, kind: 'suffered', text: illnessText(itemId) });
  return 'poisoning_event';
}

type MealGateReason = Extract<ActionGateObservation, { scope: 'meal_transaction' }>['reason'];
function observeMealGate(
  recipientTrace: PhysicalTraceRecorder | undefined, providerTrace: PhysicalTraceRecorder | undefined,
  person: Person, provider: Person | undefined, fromPack: boolean, itemId: string, tick: number,
  portion: number, acceptedAmount: number, reason: MealGateReason,
): void {
  if (!recipientTrace && !providerTrace) return;
  const event: ActionGateObservation = { tick, actorId: fromPack ? person.id : provider?.id ?? null,
    subjectId: person.id, action: 'eat', phase: 'act', scope: 'meal_transaction', itemId,
    status: reason === null ? 'admissible' : reason === 'invalid_portion' ? 'rule_refused' : 'physically_impossible',
    reason, source: fromPack ? 'pack' : 'predebited',
    requestedPortion: Number.isFinite(portion) ? portion : null, acceptedAmount };
  recipientTrace?.recordGate(event);
  providerTrace?.recordGate(event);
}

function eatFoodUnit(
  person: Person, itemId: string, tick: number, cravingsEnabled: boolean, fromPack: boolean,
  sickRng?: RNG, continentalWater = false, portion = 1, provider?: Person,
): boolean {
  const recipientTrace = physicalTraceFor(person);
  const providerTrace = provider && provider !== person ? physicalTraceFor(provider) : undefined;
  const def = mealDefinition(itemId);
  if (!def) {
    observeMealGate(recipientTrace, providerTrace, person, provider, fromPack, itemId, tick, portion, 0, 'not_edible');
    return false;
  }
  // M15 11c: forage already removed this unit from the bush/tree. Requiring
  // another unit in inventory destroyed the harvest without relieving hunger.
  // Check before telemetry too, or a failed meal masquerades as a real one.
  if (!validMealPortion(portion)) {
    observeMealGate(recipientTrace, providerTrace, person, provider, fromPack, itemId, tick, portion, 0, 'invalid_portion');
    return false;
  }
  const amount = fromPack ? person.inventory.remove(itemId, portion) : portion;
  if (!hasMealAmount(amount)) {
    observeMealGate(recipientTrace, providerTrace, person, provider, fromPack, itemId, tick, portion, 0, 'no_food');
    return false;
  }
  observeMealGate(recipientTrace, providerTrace, person, provider, fromPack, itemId, tick, portion, amount, null);
  const intakeBefore = recipientTrace || providerTrace ? intakeState(person) : null;
  // Observe only actual debited meals, before learning or physiological relief.
  const evidence = telemetry.isEnabled()
    ? captureMealEvidence(person, itemId, amount, fromPack, knowsPoisonous(person, itemId))
    : null;
  // These historic counters count events, not item units. The diet ledger
  // and all physiological relief below account for the actual portion.
  telemetry.count('ate_' + itemId);
  if (person.knownTech.has('cooking') && (itemId === 'meat' || itemId === 'fish' ||
      itemId === 'roast_meat' || itemId === 'roast_fish')) {
    telemetry.count('ate_cooking_' + itemId);
  }
  const craving = cravings(person, cravingsEnabled);
  const wantsProtein = craving.protein > 0.5;
  const calmProtein = craving.protein < 0.1;
  // Eating is the direct evidence for the personal payoff of this food.
  person.beliefs.learn('eat:' + itemId, def.nutrition * nutritionFactor(person, itemId),
    0.3 * (1.5 - person.traits.tradition), 'own', tick);
  if (wantsProtein) {
    telemetry.count('eat_craving_protein');
    if ((def.macros?.protein ?? 0) >= 0.3) telemetry.count('eat_craving_protein_rich');
  }
  if (calmProtein) {
    telemetry.count('eat_calm_protein');
    if ((def.macros?.protein ?? 0) >= 0.3) telemetry.count('eat_calm_protein_rich');
  }
  // Cooking makes food go further. It is the plainest possible payoff for
  // knowing something, and it compounds: a band that cooks needs a third less
  // forage than one that does not, and can therefore support more people on
  // the same ground.
  const eaten = def.nutrition * nutritionFactor(person, itemId) * amount;
  // M13 phase 0 cohort observer: pooled nutrition from genuinely protein-rich
  // food, recorded at the same point as consumed nutrition without touching the sim.
  telemetry.count('diet_nutrition_total', eaten);
  if ((def.macros?.protein ?? 0) >= 0.3) telemetry.count('diet_nutrition_protein', eaten);
  person.needs.hunger = Math.max(0, person.needs.hunger - eaten);
  const hydration = hydrationOf(itemId, continentalWater) * amount;
  if (hydration > 0) {
    const relieved = Math.min(person.needs.thirst, hydration);
    person.needs.thirst -= relieved;
    telemetry.count('fruit_thirst_relief', relieved);
  }
  // M11 phase 8b: fold what was actually eaten into today's ledger, in the
  // same units `decayMacroBalance` will normalise into fractions. Cooking's
  // bonus counts here too — a band that cooks eats more of whatever it ate.
  if (def.macros) {
    person.macroIntakeToday.fat += eaten * def.macros.fat;
    person.macroIntakeToday.protein += eaten * def.macros.protein;
    person.macroIntakeToday.carb += eaten * def.macros.carb;
  }
  person.eatenToday.set(itemId, (person.eatenToday.get(itemId) ?? 0) + amount);
  telemetry.count('eat');
  // Per-item, on the same `completed_<id>`/`crafted_<id>` idiom the rest of
  // the health report uses — added for `milk`, which has no other way to
  // show that a byproduct nobody has ever needed to name before is actually
  // being eaten rather than only accruing.
  telemetry.count('eaten_' + itemId);
  if (itemId === 'toxic_berries') {
    // For `the-wise-avoid-baneberries`: nobody with plant lore should ever be
    // here, so this is the counter that would catch the gate being removed.
    telemetry.count(person.knownTech.has('plant_lore') ? 'ate_toxic_wise' : 'ate_toxic_unwise');
  }
  // Keep the existing risk per eating event and RNG contract. A fractional
  // dose-response model would be a separate design change (M16 #76).
  const outcome = fallIll(person, itemId, eaten, tick, sickRng);
  if (evidence) recordMealOutcome(evidence, outcome, person);
  if (intakeBefore) {
    const event: PhysicalEffect = { kind: 'meal', tick,
      actorId: fromPack ? person.id : provider?.id ?? null, subjectId: person.id,
      recipientAction: person.action, providerAction: fromPack ? person.action : provider?.action ?? null,
      source: fromPack ? 'pack' : 'predebited', item: itemId, amount, outcome,
      before: intakeBefore, after: intakeState(person), nominalNutrition: eaten, nominalHydration: hydration };
    recipientTrace?.record(event);
    providerTrace?.record(event);
  }
  return true;
}

/**
 * Ages one person's macro balance by a day, called from `Simulation`'s daily
 * block beside `decayMood`. Reads and clears `person.macroIntakeToday`, the
 * accumulator `consumeFood` fills as nutrition-weighted grams of each
 * macro consumed since the last daily tick. Clears `eatenToday` with it.
 *
 * A day nobody ate anything leaves the balance exactly where it was rather
 * than dragging it toward zero — going hungry is `needs.hunger`'s story to
 * tell, not a reason to also report a diet of nothing.
 */
export function decayMacroBalance(person: Person): void {
  const intake = person.macroIntakeToday;
  const total = intake.fat + intake.protein + intake.carb;
  if (total > 0) {
    for (const macro of MACROS) {
      const eatenFraction = intake[macro] / total;
      person.macroBalance[macro] += (eatenFraction - person.macroBalance[macro]) * MACRO_DECAY_PER_DAY;
    }
    intake.fat = 0;
    intake.protein = 0;
    intake.carb = 0;
  }
  person.eatenToday.clear();
  telemetry.count('macro_fat_sum', person.macroBalance.fat);
  telemetry.count('macro_protein_sum', person.macroBalance.protein);
  telemetry.count('macro_carb_sum', person.macroBalance.carb);
  telemetry.count('macro_samples');
}

/**
 * The mix a rested person's body wants, at `recentExertion === EXERTION_REST`
 * (`NeedsSystem`'s `sleep`, the gentlest entry in its table).
 *
 * Ordinary human dietary guidance, not this game's invention: roughly half
 * energy from carbohydrate at rest, with protein and fat splitting the rest.
 */
const REST_TARGET: MacroBalance = { fat: 0.28, protein: 0.17, carb: 0.55 };

/**
 * The mix hard, sustained physical labour wants, at `recentExertion ===
 * EXERTION_HARD` (`chop`/`attack`'s 1.5, the top of `NeedsSystem`'s table).
 *
 * Protein rises the most — muscle broken down by real work has to be rebuilt
 * — carbohydrate gives up the most ground, and fat holds roughly steady:
 * fat is stored energy the body draws on either way, not a lever exertion
 * pulls directly.
 */
const WORK_TARGET: MacroBalance = { fat: 0.27, protein: 0.28, carb: 0.45 };

/** `NeedsSystem.EXERTION`'s own floor and ceiling — `sleep` and `chop`/`attack`. */
const EXERTION_REST = 0.4;
const EXERTION_HARD = 1.5;

/** How much of the gap to today's average exertion closes in one day. */
const EXERTION_DECAY_PER_DAY = 0.35;

/** Interpolates the rest and work targets by where `exertion` falls between them. */
export function macroTargetFor(exertion: number): MacroBalance {
  const t = Math.max(0, Math.min(1, (exertion - EXERTION_REST) / (EXERTION_HARD - EXERTION_REST)));
  return {
    fat: REST_TARGET.fat + (WORK_TARGET.fat - REST_TARGET.fat) * t,
    protein: REST_TARGET.protein + (WORK_TARGET.protein - REST_TARGET.protein) * t,
    carb: REST_TARGET.carb + (WORK_TARGET.carb - REST_TARGET.carb) * t,
  };
}

/**
 * Ages one person's `recentExertion` and `macroTarget` by a day, called
 * alongside `decayMacroBalance`. Reads and clears `person.exertionToday`,
 * the per-tick ledger `NeedsSystem.update` fills with the same `exertionOf`
 * reading that already scales thirst — no second table.
 *
 * A day with no ticks recorded (nobody is ever not simulated, but a fresh
 * arrival mid-day might see `ticks === 0`) leaves `recentExertion` alone.
 */
export function decayMacroTarget(person: Person): void {
  const ledger = person.exertionToday;
  if (ledger.ticks > 0) {
    const today = ledger.total / ledger.ticks;
    person.recentExertion += (today - person.recentExertion) * EXERTION_DECAY_PER_DAY;
    ledger.total = 0;
    ledger.ticks = 0;
  }
  person.macroTarget = macroTargetFor(person.recentExertion);
  telemetry.count('macro_exertion_sum', person.recentExertion);
}

/**
 * How far `macroBalance` sits from `macroTarget`, 0 (matched) to 1 (fully
 * disjoint — everything eaten is the one macro the target wants none of).
 * Total variation distance between the two fraction sets: sum of the
 * absolute gaps, halved so the range lands on 0-1 instead of 0-2.
 *
 * No smoothing here on top of `macroBalance`'s own — that average is already
 * a multi-day trend by construction (35%/day toward what was eaten), so a
 * second smoothing pass would only blur what 8b already bought.
 */
export function malnutrition(person: Person): number {
  let gap = 0;
  for (const macro of MACROS) gap += Math.abs(person.macroBalance[macro] - person.macroTarget[macro]);
  return gap / 2;
}

/**
 * How many points below 100 the health ceiling falls at `malnutrition === 1`.
 * Interpolated linearly from 0. Modest on purpose — see `NeedsSystem`'s use
 * of this for the declared cost this was measured against.
 */
export const MALNUTRITION_HEALTH_CEILING_DROP = 20;

/** How much of `recoveryRate` is lost at `malnutrition === 1`. */
export const MALNUTRITION_RECOVERY_PENALTY = 0.6;
