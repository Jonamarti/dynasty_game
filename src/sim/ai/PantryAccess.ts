/** A directed deposit can be the first leg of the existing hunger errand.
 * Keep this isolated from the broader larder food choice and arrival policies.
 */
import type { Person } from '../entities/Person.ts';
import { isTrap, isHerd, isHeap, type Building } from '../entities/Building.ts';
import type { CarryConfig } from '../core/Config.ts';
import { ITEMS } from '../entities/Item.ts';
import { capacityFor, itemCapacityFor } from '../core/Carry.ts';
import { knowsPoisonous } from '../core/Macros.ts';

export interface PantryUnload {
  itemId: string;
  count: number;
}

/** The scorer has already selected a reachable pantry using its usual ranking. */
export function planPantryUnload(person: Person, carry: CarryConfig, pantry: Building): PantryUnload | null {
  if (person.isPlayer || person.isChild || pantry.ownerBandId !== person.bandId ||
      !pantry.complete || pantry.ruined || pantry.def.storage <= 0 ||
      isTrap(pantry.def) || isHerd(pantry.def) || isHeap(pantry.def)) return null;
  const cap = person.carryCapacity;
  // Do not widen this independent repair into the mismatched gestation caps
  // under investigation in #75. Use the existing full-hands boundary.
  if (person.carrying < cap || capacityFor(person, carry) < cap) return null;
  const food = pantry.store.bestFood();
  if (!food || knowsPoisonous(person, food) || pantry.store.count(food) < 1 ||
      itemCapacityFor(person, carry, food) - person.inventory.count(food) < 1) return null;
  const required = person.carrying - cap + 1;
  if (pantry.storageFree < required) return null;
  const equipped = new Set(Object.values(person.equipment).filter(Boolean).map(item => item!.item));
  const candidates = person.inventory.entries()
    .filter(([id, count]) => {
      const def = ITEMS[id];
      return !!def && def.nutrition === 0 && def.class !== 'food' &&
        !def.garment && !def.container && !def.weapon && !def.furniture && !equipped.has(id) &&
        Math.floor(Math.min(count, pantry.storageFree)) >= required;
    })
    .sort(([a, ac], [b, bc]) => bc - ac ||
      (ITEMS[a]?.baseValue ?? 0) - (ITEMS[b]?.baseValue ?? 0));
  const choice = candidates[0];
  return choice ? { itemId: choice[0], count: Math.floor(Math.min(choice[1], pantry.storageFree)) } : null;
}
