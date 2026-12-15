/** Organized raid opportunity only; individual capture and defensive restraint stay in Brain. */
import type { Person } from '../entities/Person.ts';
import type { BrainContext } from './Brain.ts';
import { fightingPower } from '../social/Vulnerability.ts';
import { isHeld, RESTRAIN_NERVE } from '../social/Defence.ts';
import { RAID_CAPTURE } from '../social/Captivity.ts';
import { telemetry } from '../core/Telemetry.ts';

type RaidContext = Pick<BrainContext, 'time' | 'relationships'>;
interface RaidScoringServices {
  pressedByNeed: () => boolean;
  pickBest: (candidates: Person[], score: (candidate: Person) => number) => Person | null;
  proximityBonus: (target: Person) => number;
}

export function scoreRaidCapture(person: Person, neighbours: readonly Person[], ctx: RaidContext,
  restrainScore: number, restrainee: Person | null, services: RaidScoringServices,
): { restrainScore: number; restrainee: Person | null } {
  // The second, the raid's: a raider on the people they came for takes
  // whoever the party can overpower between them — see `RAID_CAPTURE`. The same nerve test as
  // holding one's own, counting the raiders standing by. **No rope of
  // their own needed**: whoever can, holds, and whichever of the party has
  // a rope ties (the bind rung above). Measured: gated on the holder's own
  // rope like the other two routes, `lean`'s twelve raids offered it not
  // once.
  if (!person.isChild && person.captiveOf === null && person.raidingBandId !== null &&
    ctx.time.tick < person.raidingUntil && !services.pressedByNeed()) {
    const tick = ctx.time.tick;
    const raided = person.raidingBandId;
    const target = services.pickBest(neighbours.filter(other =>
      other.bandId === raided && !isHeld(other, tick) &&
      ctx.relationships.kinship(person.id, other.id) === 0
    ), other => -person.distanceTo(other));
    if (target) {
      const raiders = neighbours.filter(other =>
        other.raidingBandId === raided && tick < other.raidingUntil &&
        other.distanceTo(target) <= 6).length;
      if (fightingPower(person) * (1 + raiders * 0.5) >= fightingPower(target) * RESTRAIN_NERVE) {
        const score = RAID_CAPTURE * services.proximityBonus(target);
        if (score > restrainScore) {
          restrainScore = score;
          restrainee = target;
          telemetry.count('raid_capture_offered');
        }
      }
    }
  }
  return { restrainScore, restrainee };
}
