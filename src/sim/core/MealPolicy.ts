import { ITEMS, type ItemDef } from '../entities/Item.ts';

/** Physical prerequisites of one detailed meal (#234 V1b).
 * They say nothing about the eater's knowledge, utility, accepted risk,
 * ownership of another person's goods or an uncommitted future debit. */
export function mealDefinition(itemId: string): ItemDef | null {
  const def = ITEMS[itemId];
  return !def || def.nutrition <= 0 ? null : def;
}

/** Inventory's stack contract is positive finite quantities, not whole units.
 * The same test applies to a known pack quantity and the actual debited amount.
 * This is not Inventory.has(itemId), whose default asks for a full unit. */
export function hasMealAmount(amount: number): boolean {
  return Number.isFinite(amount) && amount > 0;
}

/** A meal transaction can accept a fractional portion, never more than one
 * unit at a time. The owner still performs the debit and accounts for its
 * actual result. */
export function validMealPortion(portion: number): boolean {
  return Number.isFinite(portion) && portion > 0 && portion <= 1;
}

export type MealStockStatus = 'admissible' | 'not_edible' | 'no_food';

/** Read only an explicitly supplied known quantity, never another owner's
 * inventory. This is a stock gate, not evidence that consumption took place.
 * Risk and social/knowledge restrictions belong to separate policy gates. */
export function assessMealStock(itemId: string, knownAmount: number): MealStockStatus {
  if (!mealDefinition(itemId)) return 'not_edible';
  return hasMealAmount(knownAmount) ? 'admissible' : 'no_food';
}
