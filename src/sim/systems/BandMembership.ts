/** Existing band membership decisions: punitive exile and ordinary adoption remain distinct. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import { conspiracyAgainst } from '../social/Factions.ts';
import { telemetry } from '../core/Telemetry.ts';
import { t } from '../../i18n/i18n.ts';
import type { BandContext } from './BandSystem.ts';

type ExileContext = Pick<BandContext, 'relationships' | 'tick' | 'onExile'>;
type AdoptionContext = Pick<BandContext, 'relationships' | 'tick' | 'peopleHash' | 'onAdopt' | 'onInsight'>;

/**
 * How large a faction against somebody has to be before the band acts on it.
 *
 * M11 phase 5e replaced the *average* opinion this used to gate on with
 * `conspiracyAgainst`'s faction — the same finding `REBELLION_THRESHOLD`'s
 * comment records for the chief applies here too: a band's average opinion of
 * a member rarely goes anywhere near hostile, because kinship and household
 * bias hold it up, while a handful of people who genuinely detest someone and
 * trust each other is common and is what actually gets somebody cast out.
 */
const EXILE_QUORUM = 4;

/** How far a wandering outcast may be from a band's home and still be taken in. */
const ADOPTION_RADIUS = 30;

/** An outcast is refused if any member's opinion of them sits below this. */
const ADOPTION_THRESHOLD = -10;

/**
 * Casts out anyone a faction of the band has turned against.
 *
 * **M11 phase 5e** replaced an average-opinion threshold with
 * `conspiracyAgainst`, because the average never got there: kinship and
 * household bias hold a band's collective regard for any one member
 * comfortably above hostile even when a few people loathe them, exactly the
 * finding `REBELLION_THRESHOLD`'s comment records for the chief. What makes
 * this interesting is unchanged — it still runs off the same opinions a
 * theft or a slander moves, so the same deed exiles a man from a band whose
 * norms condemn it and costs him nothing among neighbours whose norms do
 * not.
 */
export function considerBandExile(band: Band, members: Person[], ctx: ExileContext,
  chiefByBand: ReadonlyMap<number, number>): void {
  if (members.length < EXILE_QUORUM + 1) return;
  const chiefId = chiefByBand.get(band.id);

  for (const suspect of members) {
    if (suspect.id === chiefId) continue;
    if (suspect.isChild) continue;
    // M11 phase 15d: casting a captive out would be setting them free.
    if (suspect.captiveOf !== null) continue;

    const faction = conspiracyAgainst(suspect.id, members, ctx.relationships);
    // M11 phase 17b, for `factions-form`: a faction exists against somebody
    // today, whether or not it is yet big enough to cast them out.
    if (faction && faction.memberIds.length >= 2) telemetry.count('faction_days');
    if (!faction || faction.memberIds.length < EXILE_QUORUM) continue;

    telemetry.count('exiled');
    suspect.chronicle.push({
      tick: ctx.tick,
      ageDays: suspect.age,
      text: t('was cast out of the {band}', { band: band.name }),
      kind: 'suffered',
    });
    ctx.onExile(suspect, band, faction.memberIds.length);
    return; // One at a time; a purge is a different mechanic.
  }
}

// -------------------------------------------------------------------------
// Adoption
// -------------------------------------------------------------------------

/**
 * A band may take in an outcast found wandering near its camp.
 *
 * The mirror of `considerExile`, and the door back that its comment
 * promises: a person cast out for a deed nobody here witnessed, or judged by
 * norms this band does not share, arrives with a clean slate, because
 * reputation here is derived straight from `Memory` and `RelationshipGraph`
 * rather than from a global criminal record. What actually refuses somebody
 * is a member who genuinely knows and dislikes them — the same grudge
 * `conspiracyAgainst` would use to exile them again the moment they joined.
 */
export function considerBandAdoption(
  band: Band, members: Person[], outcasts: Person[], ctx: AdoptionContext
): void {
  const nearby = ctx.peopleHash.queryRadius(band.homeX, band.homeY, ADOPTION_RADIUS)
    .filter(person => outcasts.includes(person) && !person.isChild);
  if (nearby.length === 0) return;

  for (const candidate of nearby) {
    const refused = members.some(member => {
      const rel = ctx.relationships.peek(member.id, candidate.id);
      return rel !== null && ctx.relationships.opinion(member.id, candidate.id) < ADOPTION_THRESHOLD;
    });
    if (refused) continue;

    telemetry.count('adopted');
    candidate.chronicle.push({
      tick: ctx.tick,
      ageDays: candidate.age,
      text: t('was taken in by the {band}', { band: band.name }),
      kind: 'milestone',
    });
    ctx.onAdopt(candidate, band);
    ctx.onInsight(candidate, t('was welcomed into the {band}', { band: band.name }), 'gain');
    return; // One at a time, the same discipline `considerExile` keeps.
  }
}
