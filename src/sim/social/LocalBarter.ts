/** Physical exchange for the existing local trade action.
 * Keep the original quantities, rollback and tech pricing unchanged; action
 * timing, ownership policy and social event emission stay in ActionSystem.
 * Capacity/valuation changes are separate mechanics fixes, not refactoring.
 */
import type { Person } from '../entities/Person.ts';
import { ITEMS } from '../entities/Item.ts';
import { techPower } from '../knowledge/Tech.ts';

export function exchangeLocalFood(person: Person, other: Person): number | null {
  const myFood = person.inventory.bestFood();
  const theirFood = other.inventory.bestFood();
  if (!myFood || !theirFood) return null;
  const myUnits = Math.max(1, Math.min(2, Math.floor(person.inventory.count(myFood) / 3)));
  // M15 phase 36 (fase 18b): without `trade`, nobody is weighing the two
  // sides against each other — the old behaviour, two counts picked
  // independently of what either heap is worth. Knowing it balances the
  // swap by `ItemDef.baseValue` instead, which is the whole effect the
  // node declares.
  let theirUnits: number;
  if (techPower(person, 'trade') > 0) {
    const theirCap = Math.max(1, Math.floor(other.inventory.count(theirFood) / 3));
    const myValue = myUnits * (ITEMS[myFood]?.baseValue ?? 1);
    const theirValuePerUnit = ITEMS[theirFood]?.baseValue ?? 1;
    const fairUnits = Math.max(1, Math.round(myValue / theirValuePerUnit));
    theirUnits = Math.min(theirCap, fairUnits);
  } else {
    theirUnits = Math.max(1, Math.min(2, Math.floor(other.inventory.count(theirFood) / 3)));
  }
  const givenByMe = person.inventory.remove(myFood, myUnits);
  const givenByThem = other.inventory.remove(theirFood, theirUnits);
  if (givenByMe === 0 || givenByThem === 0) {
    // Put back whatever the failing side already gave, so a trade that
    // cannot complete on both legs leaves neither party out of pocket.
    if (givenByMe > 0) person.inventory.add(myFood, givenByMe);
    if (givenByThem > 0) other.inventory.add(theirFood, givenByThem);
    return null;
  }
  other.inventory.add(myFood, givenByMe);
  person.inventory.add(theirFood, givenByThem);

  const value =
    (ITEMS[myFood]?.nutrition ?? 0) * givenByMe + (ITEMS[theirFood]?.nutrition ?? 0) * givenByThem;
  return value;
}
