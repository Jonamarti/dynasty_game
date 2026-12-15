/** Passive evidence at the actual meal boundary; never an AI input. */
import type { Person } from '../entities/Person.ts';
import { telemetry } from './Telemetry.ts';

export type MealOutcome = 'no_modelled_risk' | 'unassessed' | 'no_new_illness' | 'poisoning_event';

interface MealEvidence {
  readonly itemId: string;
  readonly amount: number;
  readonly fromPack: boolean;
  readonly hunger: number;
  readonly thirst: number;
  readonly recognisesPoison: boolean;
  readonly priorAdverseBelief: boolean;
  readonly alreadyPoisoned: boolean;
}

/** Capture knowledge before the meal itself can change it. No causal claim
 * about the choice: source does not identify a donor, order or emergency. */
export function captureMealEvidence(person: Person, itemId: string, amount: number,
  fromPack: boolean, recognisesPoison: boolean): MealEvidence {
  const prior = person.beliefs.get('sick:' + itemId);
  return {
    itemId, amount, fromPack,
    hunger: person.needs.hunger,
    thirst: person.needs.thirst,
    recognisesPoison,
    priorAdverseBelief: prior !== undefined && prior.confidence > 0 && prior.value > 0,
    alreadyPoisoned: person.conditions.some(c => c.kind === 'poisoning'),
  };
}

/** Deltas are signed immediate effects on needs, not lifetime nutrition or
 * proof that an asymptomatic meal is safe. A roll can worsen existing illness. */
export function recordMealOutcome(before: MealEvidence, outcome: MealOutcome, person: Person): void {
  if (!telemetry.isEnabled()) return;
  const key = 'meal_outcome_' + before.itemId + '_' + outcome;
  telemetry.count(key + '_events');
  telemetry.count(key + '_units', before.amount);
  telemetry.count(key + (before.fromPack ? '_pack' : '_source'));
  telemetry.count(key + '_hunger_before_sum', before.hunger);
  telemetry.count(key + '_thirst_before_sum', before.thirst);
  telemetry.count(key + '_hunger_relief_sum', before.hunger - person.needs.hunger);
  telemetry.count(key + '_thirst_relief_sum', before.thirst - person.needs.thirst);
  if (before.recognisesPoison) telemetry.count(key + '_recognised_poison');
  if (before.priorAdverseBelief) telemetry.count(key + '_prior_adverse_belief');
  if (before.alreadyPoisoned) telemetry.count(key + '_already_poisoned');
}
