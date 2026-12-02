/** Mandatory fiscal transport; ordinary resource transfer and action lifecycle remain shared. */
import type { Person } from '../entities/Person.ts';
import type { Building } from '../entities/Building.ts';
import { ITEMS } from '../entities/Item.ts';
import { itemCapacityFor, reconcileCarry } from '../core/Carry.ts';
import { isLarder } from '../social/Feast.ts';
import { telemetry } from '../core/Telemetry.ts';
import type { ActionContext } from './ActionSystem.ts';

type RenderContext = Pick<ActionContext, 'templeByBand' | 'buildingsById' | 'carry' | 'dropAt'>;

interface RenderServices {
  readonly reachBuilding: (requirement: { ok: (building: Building) => boolean; reason: string }) => Building | null;
  readonly abandon: (reason: string) => void;
  readonly finish: () => void;
}

/**
 * Carrying a household's due to the temple — M15 phase 38b, `taxation`.
 *
 * Two legs. The first takes the due: out of the bearer's own hands when the
 * order names no building, or out of the household's home store when it
 * does (as much of `targetItemId` as was asked and as the hands will hold).
 * The second walks it to the temple and puts it in. Walking only, no long
 * work, so no interruption check beyond the walk's own; what is in hand when
 * an interruption comes stays in hand, and is the household's again.
 */
export function executePoliticalRender(person: Person, ctx: RenderContext, services: RenderServices): void {
  if (person.renderTo === null) {
    // A tribute names its overlord's store; a tax goes to the band's own temple.
    const templeId = person.renderInto ?? ctx.templeByBand?.get(person.bandId);
    const temple = templeId === undefined ? null : ctx.buildingsById.get(templeId) ?? null;
    if (!temple || !isLarder(temple)) {
      services.abandon('no_temple');
      return;
    }
    const itemId = person.targetItemId;
    const wanted = person.targetItemCount ?? 1;
    let taken = 0;
    let garmentUnitIds: string[] | undefined;
    if (itemId !== null && person.targetBuildingId === null) {
      taken = Math.min(wanted, person.inventory.count(itemId));
      if (ITEMS[itemId]?.garment) {
        garmentUnitIds = person.inventory.garmentUnitsOf(itemId).slice(0, taken).map(unit => unit.unitId);
      }
    } else if (itemId !== null) {
      const home = services.reachBuilding({ ok: isLarder, reason: 'nothing_to_render' });
      if (!home) return;
      const room = Math.max(0, itemCapacityFor(person, ctx.carry, itemId) - person.inventory.count(itemId));
      const before = ITEMS[itemId]?.garment
        ? new Set(person.inventory.garmentUnitsOf(itemId).map(unit => unit.unitId))
        : null;
      taken = home.store.transferTo(person.inventory, itemId, Math.min(wanted, room));
      if (before) {
        garmentUnitIds = person.inventory.garmentUnitsOf(itemId)
          .filter(unit => !before.has(unit.unitId)).slice(0, taken).map(unit => unit.unitId);
      }
    }
    if (taken <= 0 || itemId === null) {
      services.abandon('nothing_to_render');
      return;
    }
    person.renderGoods = { itemId, count: taken, ...(garmentUnitIds ? { garmentUnitIds } : {}) };
    person.renderTo = temple.id;
    person.targetBuildingId = temple.id;
    return;
  }
  const temple = services.reachBuilding({ ok: isLarder, reason: 'no_temple' });
  if (!temple) return;
  const goods = person.renderGoods;
  const paid = goods
    ? temple.accept(person.inventory, goods.itemId, goods.count, goods.garmentUnitIds)
    : 0;
  if (paid <= 0) {
    services.abandon('store_full');
    return;
  }
  reconcileCarry(person, ctx.carry, ctx.dropAt);
  telemetry.count(person.renderInto !== null ? 'tribute_delivered' : 'tax_collected', paid);
  services.finish();
}
