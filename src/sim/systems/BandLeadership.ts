/** Ordinary band leadership and its shared standing calculation. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import type { BandContext } from './BandSystem.ts';
import { averageRenown } from '../entities/Household.ts';
import { chiefHoneymoon, chiefTermDays } from '../social/Leadership.ts';
import { telemetry } from '../core/Telemetry.ts';
import { t } from '../../i18n/i18n.ts';
import { observeRoyalIncumbent, resolveRoyalSuccession } from './BandPoliticalLeadership.ts';

type StandingContext = Pick<BandContext, 'day' | 'relationships' | 'householdsById'>;
type LeadershipContext = StandingContext & Pick<BandContext, 'disabledModules' | 'tick' | 'personById' | 'onInsight'>;

/**
 * How much one point of renown above a household's own band average is
 * worth in `standingScore`, M11 phase 6e — the "big man" route to the
 * chiefdom, on top of the "well-liked" one `regard` already measures.
 *
 * Deliberately modest against `regard`, which sums an opinion as wide as
 * -100..100 from every other adult in the band: 0.5 means a household 40
 * renown above average — roughly one deed nobody will forget, `Authority
 * .ts`'s own `RENOWN_SPAN` — buys as much as being liked twenty points more
 * by a single bandmate, enough to tip a close election, not enough to buy
 * one outright against a widely resented candidate.
 */
const RENOWN_CHIEF_WEIGHT = 0.5;

/**
 * At an open election, the chief is whoever the band holds in highest regard.
 *
 * Summed rather than averaged, so being widely known matters as much as being
 * well liked — a saint nobody has met does not lead anyone. Children are not
 * eligible; age and headship carry weight, because standing accrues.
 */
export function selectBandChief(band: Band, members: Person[], ctx: LeadershipContext,
  chiefByBand: Map<number, number>, scoreCandidate: (candidate: Person) => number): void {
  const incumbentId = chiefByBand.get(band.id);
  const incumbent = incumbentId === undefined
    ? undefined
    : members.find(member => member.id === incumbentId);

  // Regard moves every day, but leadership should not move with every small
  // fluctuation in it. Death and departure bypass the term because there is
  // nobody left to hold office; a successful challenge does so below.
  //
  // The term is the incumbent's own, not the band's: M9.5 phase 4d makes a
  // chief who understands `chiefdom` hold the office half as long again, and
  // a band that replaces them with somebody who does not goes back to the
  // short term. See `chiefTermDays`.
  // Counted before the term test, so the health report can tell a world
  // with no king from a world whose kings never outlast a term.
  observeRoyalIncumbent(incumbent, ctx.disabledModules);
  if (incumbent && band.chiefSince !== null &&
      ctx.day - band.chiefSince < chiefTermDays(incumbent)) return;

  if (resolveRoyalSuccession(band, members, ctx, chiefByBand, incumbentId, incumbent, scoreCandidate)) return;

  let best: Person | null = null;
  let bestScore = -Infinity;

  for (const candidate of members) {
    // M11 phase 15d: a captive is of the band, not one of its possible heads.
    if (candidate.isChild || candidate.captiveOf !== null) continue;
    const score = scoreCandidate(candidate);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  if (!best) return;
  const previous = incumbentId;
  if (previous === best.id) {
    // Winning a new term starts its clock again. Without this, an incumbent
    // who won once at term end would be reconsidered every day thereafter —
    // the same noisy daily election this pass exists to remove.
    band.chiefSince = ctx.day;
    return;
  }

  chiefByBand.set(band.id, best.id);
  band.chiefId = best.id;
  band.chiefSince = ctx.day;
  telemetry.count('chief_chosen');
  best.chronicle.push({
    tick: ctx.tick,
    ageDays: best.age,
    text: t('became chief of the {band}', { band: band.name }),
    kind: 'milestone',
  });
  ctx.onInsight(best, t('was welcomed as chief of the {band}', { band: band.name }), 'gain');
}

/**
 * How much the band, collectively, regards `candidate`.
 *
 * Shared by `chooseChief`, which asks it of everyone, and
 * `considerRebellion`'s challenge outcome, which asks it of exactly two
 * people — a candidate for chief and the incumbent are the same
 * measurement, and writing the sum out twice is how the two drift apart.
 */
export function bandStandingScore(
  candidate: Person, band: Band, members: Person[], ctx: StandingContext
): number {
  let regard = 0;
  for (const other of members) {
    if (other.id === candidate.id) continue;
    regard += ctx.relationships.opinion(other.id, candidate.id);
  }
  // Forty points is enough to absorb a few days of noisy encounters, not
  // enough to save an incumbent whom the band plainly prefers to replace.
  const welcome = candidate.id === band.chiefId
    ? chiefHoneymoon(band, ctx.day) * 40
    : 0;

  // M11 phase 6e: the "big man" route to leadership, on top of the
  // "well-liked" one `regard` already measures. Only the household's edge
  // *above* its own band's average counts, the same shape `Authority.ts`'s
  // `inequalityTerm` uses for standing over an order, and for the same
  // reason — an egalitarian band, where every household is regarded about
  // the same, gets nothing from this term for anybody.
  const household = candidate.householdId === null
    ? null
    : ctx.householdsById.get(candidate.householdId) ?? null;
  const renownEdge = household
    ? Math.max(0, household.renown - averageRenown(band.id, ctx.householdsById)) * RENOWN_CHIEF_WEIGHT
    : 0;

  return regard + candidate.years * 1.5 + candidate.skills.persuade * 0.8 + welcome + renownEdge;
}
