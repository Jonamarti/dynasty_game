/** Institutional accounting for already completed same-band food deposits.
 * Physical transfer and the shared food_stored_own counter remain with ActionSystem.
 * Do not call this before the physical transfer has succeeded. */
import type { Person } from '../entities/Person.ts';
import type { Building } from '../entities/Building.ts';
import type { ActionContext } from './ActionSystem.ts';
import { recordContribution } from '../social/Polity.ts';
import { telemetry } from '../core/Telemetry.ts';

type ContributionContext = Pick<ActionContext, 'templeByBand' | 'chiefByBand' | 'householdsById' | 'peopleById'>;

/** Called by noteFoodStored after its same-band ownership guard. */
export function noteTempleContribution(person: Person, store: Building, food: number, ctx: ContributionContext): void {
  if (store.id !== ctx.templeByBand?.get(person.bandId)) return;
  telemetry.count('food_stored_temple', food);
  // `accounting`: the chief's ledger credits the giver's household.
  const chiefId = ctx.chiefByBand.get(person.bandId);
  const household = person.householdId === null ? null : ctx.householdsById.get(person.householdId) ?? null;
  if (recordContribution(household, food, chiefId === undefined ? null : ctx.peopleById.get(chiefId))) {
    telemetry.count('contribution_recorded', food);
  }
}
