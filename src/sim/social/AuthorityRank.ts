/** Middle-rank authority, separate from ordinary household headship. */
import type { Person } from '../entities/Person.ts';
import type { Household } from '../entities/Household.ts';
import { techPower } from '../knowledge/Tech.ts';

type HouseContext = { householdsById: ReadonlyMap<number, Household> };

/**
 * What heading a house is worth outside it, once `chiefdom` is known.
 *
 * Between `isKin`'s 0.1 and a chief's 0.45, and well under the 0.55 a head
 * carries under their own roof. A middle rank has to be visibly middling: set
 * level with headship and the pyramid would be flat again with two apexes, and
 * set at 0.05 it would be a line in a table that changed nothing anybody could
 * see, which is the other way this project keeps shipping inert content.
 */
const RANK_AUTHORITY = 0.22;

/**
 * Whether `person` is the head of a household that belongs to `bandId`.
 *
 * `Household.bandId` rather than the head's own `bandId`, because the two can
 * differ: `bandId` is not reassigned on marriage, so somebody who married
 * across a band line still carries their birth band — the same gap
 * `kin-outrank-strangers` records in `simcheck`. The house is where the rank
 * lives, so the house is what is asked.
 *
 * Shared with `Rank.ts`, which draws the middle row of the tribe graph's
 * pyramid and has to ask precisely the question authority does — a rank on
 * screen that no order would respect is content that only looks like it does
 * something. Its context is narrowed to the one map it reads, so the rank
 * model need not assemble a whole `AuthorityContext` to ask.
 */
export function headsAHouseIn(
  person: Person,
  bandId: number,
  ctx: HouseContext
): boolean {
  if (person.householdId === null) return false;
  const household = ctx.householdsById.get(person.householdId);
  return household !== undefined &&
    household.headId === person.id &&
    household.bandId === bandId;
}

/** The same middle-rank eligibility for compliance and the visible hierarchy. */
export function hasMiddleRank(person: Person, bandId: number, ctx: HouseContext): boolean {
  return headsAHouseIn(person, bandId, ctx) && techPower(person, 'chiefdom') > 0;
}

/** Amount added at the existing rank slot in the authority calculation. */
export function middleRankAuthority(person: Person): number {
  return RANK_AUTHORITY * techPower(person, 'chiefdom');
}
