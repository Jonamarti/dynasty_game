/** Existing band construction orders, separate from advanced political decisions. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import type { Building } from '../entities/Building.ts';
import type { BandContext } from './BandSystem.ts';
import { earthworkWorkRefusal } from '../core/Earth.ts';
import { techPower } from '../knowledge/Tech.ts';
import { fitForOrders } from './BandOrderEligibility.ts';

type WorkContext = Pick<BandContext, 'buildings' | 'householdsById' | 'command'>;

/**
 * How many people one leader puts on a site in a day, and how many the band
 * manages between them.
 *
 * The chief's two is what `directWork` always did and is left alone, so that
 * the phase-4d measurement moves one thing. A head gets one, and the band
 * ceiling of four means a camp of four houses does not put its entire adult
 * population under order every morning: being led should read as direction,
 * which is this function's own standing note, and four of a dozen adults is
 * direction where twelve of twelve is possession.
 */
const CHIEF_DIRECTS = 2;
const HEAD_DIRECTS = 1;
const BAND_DIRECTS_PER_DAY = 4;

/**
 * The chief puts people on the unfinished work — and, once the band has a
 * shape, so do the heads of its houses.
 *
 * This is where authority stops being a number in a panel. A chief who is
 * liked gets a hut built; one who is merely tolerated is refused to their
 * face and has to do it themselves. Only a couple of people a day each, and
 * only ones with nothing pressing, so being led feels like direction rather
 * than possession.
 *
 * **M9.5 phase 4d: the middle rank has to have somewhere to happen.** The
 * rank term in `standingOver` would otherwise be reachable only by the
 * player: the chief was the one and only order-giver anywhere in the
 * simulation, and a chief is covered by `isChief`, never by rank. A term in
 * an authority table that no NPC can ever exercise is declared-but-inert
 * content wearing a different hat. So a head of a house who understands
 * `chiefdom` directs work too — fewer people than the chief, and always
 * after the chief has had their pick, because the shape is a pyramid and not
 * a committee.
 */
export function directBandWork(band: Band, members: Person[], ctx: WorkContext, chiefId: number | undefined): void {
  if (chiefId === undefined) return;
  const chief = members.find(m => m.id === chiefId);
  if (!chief) return;

  const sites = ctx.buildings.filter(b => b.ownerBandId === band.id && !b.complete &&
    (b.sponsorId === chief.id || b.backers.includes(chief.id)));
  if (sites.length === 0) return;

  let directed = directTo(chief, sites[0]!, members, ctx, CHIEF_DIRECTS);

  // Heads take the *other* site where there is one, and only fall back to
  // the chief's when there is not. Measured, not guessed: sending everybody
  // to one site put `walkers-do-not-grind` on `labour` at 10.0 stuck ticks
  // per thousand against a threshold of 5 — six people converging on one
  // half-built hut jostle each other at the door, which reads on screen as
  // being stuck and is precisely what that check was written to catch.
  // `MAX_SITES` is 2, so a band with work to spare has somewhere else to
  // send them, and a head running their own project is truer to the rank
  // than a head fetching for the chief's.
  let next = sites.length > 1 ? 1 : 0;
  for (const member of members) {
    if (directed >= BAND_DIRECTS_PER_DAY) break;
    if (member.id === chief.id || member.isChild) continue;
    if (techPower(member, 'chiefdom') <= 0) continue;
    const household = member.householdId === null
      ? undefined
      : ctx.householdsById.get(member.householdId);
    if (!household || household.headId !== member.id || household.bandId !== band.id) continue;
    directed += directTo(member, sites[next]!, members, ctx, HEAD_DIRECTS);
    next = (next + 1) % sites.length;
  }
}

/**
 * One person putting up to `limit` idle bandmates on a site. Returns how
 * many orders stuck.
 *
 * Extracted from `directWork` when phase 4d gave it a second caller, rather
 * than copied: the four conditions below are the ones that keep an order
 * from being a death sentence, and two copies of them would have drifted the
 * first time one was adjusted.
 */
function directTo(
  leader: Person, site: Building, members: Person[], ctx: WorkContext, limit: number
): number {
  let directed = 0;
  for (const member of members) {
    if (directed >= limit) break;
    if (!fitForOrders(leader, member)) continue;

    // Ground to be moved is worked with the earth verbs, and only by a hand
    // that has something to move it with: an order nobody can carry out would
    // be refused to the leader's face for no reason of the member's.
    const dig = site.earth !== null && !site.earthDone;
    if (dig && earthworkWorkRefusal(member, site)) continue;
    const action = site.def.earthwork ? site.def.earthwork.kind
      : dig ? 'dig' : site.materialsReady ? 'build' : 'haul';
    if (ctx.command(leader, member, action, { buildingId: site.id })) directed++;
  }
  return directed;
}

