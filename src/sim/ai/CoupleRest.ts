/** M16 #175 A1. Prefer a family destination, not a forced family action.
 * The scorer still owns eligibility and all competing actions. No RNG. */
import type { Person } from '../entities/Person.ts';
import type { Building } from '../entities/Building.ts';
import type { SpatialHash } from '../core/SpatialHash.ts';
import type { RelationshipGraph } from '../social/Relationships.ts';
import { isUnderRoof } from '../systems/LifeSystem.ts';
import { hasRoomFor } from './Occupancy.ts';
import { DREAD_FLEE_AT } from '../social/Fear.ts';

interface CoupleRestPreference {
  readonly strength: number;
  readonly homeId: number | null;
  readonly visiblePartner: Person | null;
}

/** Small destination-quality bonuses, in the existing roof score units
 * (shelter * 40, distance * -1). At most 12 in ideal circumstances.
 * Not a demographic parameter. */
const HOME_BONUS = 4;
const PARTNER_BONUS = 8;

export function coupleRestPreference(person: Person, people: ReadonlyMap<number, Person>,
  visible: readonly Person[], relationships: RelationshipGraph, homeId: number | null,
  eveningCalm: number): CoupleRestPreference | null {
  if (!person.alive || person.isChild || person.order || person.spouseId === null ||
      eveningCalm <= 0 || person.needs.thirst > 45 || person.needs.hunger > 50) return null;
  const partner = people.get(person.spouseId);
  if (!partner?.alive || partner.isChild || partner.spouseId !== person.id) return null;
  const regard = relationships.opinion(person.id, partner.id);
  const dread = relationships.peek(person.id, partner.id)?.dread ?? 0;
  if (regard <= 0 || dread >= DREAD_FLEE_AT) return null;
  const strength = Math.min(1, eveningCalm) * regard / 100 *
    (1 - dread / 100) * (0.5 + 0.5 * person.traits.loyalty);
  const sharedHome = person.householdId !== null && person.householdId === partner.householdId ? homeId : null;
  // A registered family tie/home does not reveal the spouse's current position,
  // needs or plans. Only a neighbour already perceived can supply that cue.
  const seen = visible.find(other => other.id === partner.id) ?? null;
  return { strength, homeId: sharedHome, visiblePartner: seen };
}

/** Called only for a refuge that already passed the actor's usual eligibility
 * filter. Actual partner arrival (not sleep target alone) is required. */
export function coupleRoofBonus(preference: CoupleRestPreference | null, roof: Building,
  people: SpatialHash<Person>): number {
  if (!preference || !roof.complete || roof.ruined ||
      roof.def.places === undefined || roof.def.shelter <= 0.2) return 0;
  const spouse = preference.visiblePartner;
  const together = spouse !== null && spouse.alive && spouse.carriedBy === null &&
    (spouse.action === 'rest' || (spouse.action === 'sleep' && spouse.targetBuildingId === roof.id)) &&
    isUnderRoof(roof, spouse.x, spouse.y) && hasRoomFor(roof, spouse, people);
  return preference.strength * ((roof.id === preference.homeId ? HOME_BONUS : 0) +
    (together ? PARTNER_BONUS : 0));
}
