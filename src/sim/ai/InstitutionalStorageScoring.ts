/** Existing institutional preferences only. Physical storage, ownership permission,
 * food selection, distance ranking and need scores remain with their current callers. */
import type { Person } from '../entities/Person.ts';
import type { BrainContext } from './Brain.ts';
import { templePull } from '../social/Polity.ts';

type TempleContext = Pick<BrainContext, 'templeByBand'>;
type ChiefContext = TempleContext & Pick<BrainContext, 'chiefByBand' | 'peopleById'>;

/** M15 phase 39b: work is directed to the owning household when present. */
export function storageHouseholdId(person: Person): number | null {
  return person.serfOf ?? person.householdId;
}

/** M15 phase 38b: only a surplus food deposit competes with the home pull. */
export function surplusTemplePreference(person: Person, ctx: ChiefContext, surplusFood: boolean):
  { templeId: number | undefined; toTemple: number } {
  const templeId = surplusFood ? ctx.templeByBand?.get(person.bandId) : undefined;
  const chiefId = ctx.chiefByBand.get(person.bandId);
  const chief = chiefId === undefined ? null : ctx.peopleById?.get(chiefId) ?? null;
  const toTemple = templeId !== undefined && chief ? templePull(person, chief) : 0;
  return { templeId, toTemple };
}

function rationTemple(person: Person, ctx: TempleContext): number | undefined {
  return person.job === 'soldier' ? ctx.templeByBand?.get(person.bandId) : undefined;
}

/** The occupation reduces autonomous food getting only when there is food. */
export function hasTempleRations(person: Person, ctx: TempleContext & Pick<BrainContext, 'buildingsById'>): boolean {
  const ration = rationTemple(person, ctx);
  return ration !== undefined &&
    (ctx.buildingsById.get(ration)?.store.bestFood() ?? null) !== null;
}

type LarderContext = ChiefContext & Pick<BrainContext, 'householdsById' | 'relationships'>;

export function institutionalLarderPreference(person: Person, ctx: LarderContext):
  { elite: boolean; ration: number | undefined } {
  const household = person.householdId === null
    ? null : ctx.householdsById.get(person.householdId) ?? null;
  const chiefId = ctx.chiefByBand.get(person.bandId);
  const chief = chiefId === undefined ? null : ctx.peopleById?.get(chiefId) ?? null;
  const elite = household !== null && chief !== null &&
    (household.headId === chief.id ||
      ctx.relationships.opinion(person.id, chief.id) >= 25);
  return { elite, ration: rationTemple(person, ctx) };
}
