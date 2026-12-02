/** Existing royal succession and political challenges, separate from ordinary elections. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import type { BandContext } from './BandSystem.ts';
import { COUP_INTERVAL, COUP_QUORUM, fightOf, loyalistsOf, heirOf, reignsForLife } from '../social/Polity.ts';
import { conspiracyAgainst } from '../social/Factions.ts';
import { telemetry } from '../core/Telemetry.ts';
import { moduleEnabled, type ModuleId } from '../core/SimulationModules.ts';
import { t } from '../../i18n/i18n.ts';

type RoyalContext = Pick<BandContext, 'disabledModules' | 'day' | 'tick' | 'relationships' | 'householdsById' | 'personById' | 'onInsight'>;
type CoupContext = Pick<BandContext, 'disabledModules' | 'day' | 'tick' | 'relationships' | 'onInsight' | 'onExile'>;
type RebellionContext = Pick<BandContext, 'day' | 'tick' | 'relationships' | 'rng' | 'leaveBand' | 'onInsight'>;

/**
 * The most aggrieved member's opinion of the chief, below which they are
 * willing to act on it.
 *
 * Deliberately read off the *worst* opinion rather than the band's average,
 * and that is a finding rather than a starting choice: `chooseChief` elects
 * whoever the band regards most and re-elects daily, so a chief's average
 * regard measured across a two-year run never once went negative — a chief
 * who lost the band's favour was simply replaced by `chooseChief` before
 * resentment could accumulate against them collectively. One person hating a
 * generally well-liked chief is common by comparison; the same measurement
 * ranged from -22.8 to comfortably positive across that run. `EXILE_QUORUM`
 * still gates the check, but on whether the measurement means anything —
 * enough of the band has to know the chief at all — not on whether everyone
 * shares the grievance.
 */
const REBELLION_THRESHOLD = -8;

/** At least this many people must hold an opinion of the chief for it to count. */
const REBELLION_QUORUM = 3;

/** Preserve the royal-days counter before the ordinary term check. */
export function observeRoyalIncumbent(incumbent: Person | undefined, disabledModules?: readonly ModuleId[]): void {
  if (incumbent && reignsForLife(incumbent, disabledModules)) telemetry.count('king_days');
}

/** True means the existing royal policy settles leadership without an ordinary election. */
export function resolveRoyalSuccession(band: Band, members: Person[], ctx: RoyalContext,
  chiefByBand: Map<number, number>, incumbentId: number | undefined, incumbent: Person | undefined,
  scoreCandidate: (candidate: Person) => number): boolean {
  if (!moduleEnabled('royalLeadership', ctx.disabledModules)) return false;
  // M15 phase 38b, `kingship`. A king's term does not run out; and when a
  // king dies or leaves, the office goes to their heir before the band has
  // any say. Only the challenge (`considerRebellion`) can unseat one.
  if (incumbent && reignsForLife(incumbent, ctx.disabledModules)) {
    telemetry.count('king_reigns_days');
    return true;
  }
  if (!incumbent && incumbentId !== undefined) {
    const late = ctx.personById(incumbentId);
    const heir = late && reignsForLife(late, ctx.disabledModules) ? heirOf(late, members, ctx.householdsById) : null;
    if (late && heir) {
      // M15 phase 39c: a disputed succession. A faction that would move
      // against the heir puts its own claimant up, and the band's regard
      // settles it — the same measure an election uses.
      const rival = conspiracyAgainst(heir.id, members.filter(m => m.captiveOf === null), ctx.relationships);
      if (rival && rival.memberIds.length >= COUP_QUORUM) {
        const claimant = members.find(m => m.id === rival.instigatorId);
        telemetry.count('succession_disputed');
        if (claimant && scoreCandidate(claimant) >
          scoreCandidate(heir)) {
          chiefByBand.set(band.id, claimant.id);
          band.chiefId = claimant.id;
          band.chiefSince = ctx.day;
          telemetry.count('chief_chosen');
          telemetry.count('succession_usurped');
          const text = t('took the rule of the {band} from {name}, the heir', { band: band.name, name: heir.name });
          claimant.chronicle.push({ tick: ctx.tick, ageDays: claimant.age, text, kind: 'milestone' });
          heir.chronicle.push({
            tick: ctx.tick, ageDays: heir.age,
            text: t('was passed over for the rule by {name}', { name: claimant.name }), kind: 'suffered',
          });
          ctx.onInsight(claimant, text, 'gain');
          return true;
        }
      }
      chiefByBand.set(band.id, heir.id);
      band.chiefId = heir.id;
      band.chiefSince = ctx.day;
      telemetry.count('chief_chosen');
      telemetry.count('crown_inherited');
      heir.chronicle.push({
        tick: ctx.tick, ageDays: heir.age,
        text: t('inherited the rule of the {band} from {name}', { band: band.name, name: late.name }),
        kind: 'milestone',
      });
      ctx.onInsight(heir, t('inherits the rule of the {band}', { band: band.name }), 'gain');
      return true;
    }
  }
  return false;
}

/**
 * A conspiracy against the king — M15 phase 39c, and `conspiracyAgainst`'s
 * second reader after exile. Every `COUP_INTERVAL` days, if a faction of at
 * least `COUP_QUORUM` would move against a king, it moves: if the plotters'
 * strength in a fight is greater than the king's and his loyalists'
 * (`loyalistsOf`: his soldiers and his own house), the instigator takes the
 * rule; if not, the plot is broken and its instigator is cast out.
 *
 * Only a king: a chief whose term runs out is replaced by the band's choice
 * (`chooseChief`) and challenged by `considerRebellion`, and a plot is what
 * a crown that does not run out invites. Deterministic — the plot and the
 * fight are read off opinions, traits and skill, never rolled — because this
 * system's `rng` is the forest's.
 */
export function considerPoliticalCoup(band: Band, members: Person[], ctx: CoupContext,
  chiefByBand: Map<number, number>, coupConsidered: Map<number, number>): void {
  const chiefId = chiefByBand.get(band.id);
  const king = chiefId === undefined ? undefined : members.find(m => m.id === chiefId);
  if (!king || king.isPlayer || !reignsForLife(king, ctx.disabledModules)) return;
  const last = coupConsidered.get(band.id);
  if (last !== undefined && ctx.day - last < COUP_INTERVAL) return;
  coupConsidered.set(band.id, ctx.day);

  const free = members.filter(m => m.captiveOf === null);
  const faction = conspiracyAgainst(king.id, free, ctx.relationships);
  if (!faction || faction.memberIds.length < COUP_QUORUM) return;
  const plotters = members.filter(m => faction.memberIds.includes(m.id));
  const instigator = plotters.find(m => m.id === faction.instigatorId);
  if (!instigator || instigator.isPlayer) return;
  telemetry.count('coup_attempted');
  const loyal = [king, ...loyalistsOf(king, members, new Set(faction.memberIds))];

  if (fightOf(plotters) > fightOf(loyal)) {
    chiefByBand.set(band.id, instigator.id);
    band.chiefId = instigator.id;
    band.chiefSince = ctx.day;
    telemetry.count('chief_chosen');
    telemetry.count('coup_won');
    const text = t('seized the rule of the {band} from {name}', { band: band.name, name: king.name });
    instigator.chronicle.push({ tick: ctx.tick, ageDays: instigator.age, text, kind: 'milestone' });
    king.chronicle.push({
      tick: ctx.tick, ageDays: king.age,
      text: t('was overthrown by {name}', { name: instigator.name }), kind: 'suffered',
    });
    ctx.onInsight(instigator, text, 'gain');
  } else {
    telemetry.count('coup_failed');
    instigator.chronicle.push({
      tick: ctx.tick, ageDays: instigator.age,
      text: t('plotted against {name}, and was found out', { name: king.name }), kind: 'did',
    });
    ctx.onInsight(instigator, t('plotted against {name}, and was found out', { name: king.name }), 'setback');
    ctx.onExile(instigator, band, faction.memberIds.length);
  }
}

// -------------------------------------------------------------------------
// Rebellion
// -------------------------------------------------------------------------

/**
 * Whether anyone in the band resents the chief enough to act on it.
 *
 * Reuses `considerExile`'s shape — a quorum of people with an opinion at
 * all, measured against a threshold — but not its statistic. Exile asks for
 * the *average* opinion of a suspect, and that question has an answer here
 * too, but the answer is always comfortably positive: see
 * `REBELLION_THRESHOLD`'s comment for why a chief's average regard is the
 * wrong thing to gate on. This asks instead whether the single most
 * aggrieved member hates the chief enough, and even then crossing the
 * threshold does not itself cause anything — `defiance` below is what makes
 * this rare rather than a formality.
 */
export function considerPoliticalRebellion(band: Band, members: Person[], ctx: RebellionContext,
  chiefByBand: Map<number, number>, scoreCandidate: (candidate: Person) => number): void {
  if (members.length < REBELLION_QUORUM + 1) return;
  const chiefId = chiefByBand.get(band.id);
  if (chiefId === undefined) return;
  const chief = members.find(m => m.id === chiefId);
  if (!chief) return;

  let voices = 0;
  let worst: Person | null = null;
  let worstOpinion = Infinity;
  for (const member of members) {
    // M11 phase 15d: a captive's hatred of the chief who holds them is not
    // a voice in the band's politics — it is what `escape` is for.
    if (member.id === chiefId || member.isChild || member.captiveOf !== null) continue;
    const opinion = ctx.relationships.peek(member.id, chiefId)
      ? ctx.relationships.opinion(member.id, chiefId)
      : null;
    if (opinion === null) continue;
    voices++;
    if (opinion < worstOpinion) {
      worstOpinion = opinion;
      worst = member;
    }
  }
  if (voices < REBELLION_QUORUM || !worst) return;
  if (worstOpinion > REBELLION_THRESHOLD) return;

  const grievance = Math.max(0, -worstOpinion) / 100;
  const defiance = grievance * (1 - worst.traits.loyalty);
  if (ctx.rng.next() > defiance) return;

  // Three rising outcomes. Public refusal is the common, cheap one; leaving
  // is rarer and costs the band a member; challenging for the chiefdom
  // outright is the rarest and the only one that can actually change who
  // leads.
  const roll = ctx.rng.next();
  if (roll < 0.5) refuseChief(worst, chief, ctx);
  else if (roll < 0.85) leaveOverChief(worst, band, chief, ctx);
  else challengeChief(worst, chief, band, ctx, chiefByBand, scoreCandidate);
}

/** Public defiance: no mechanical change beyond how it sours the record. */
function refuseChief(rebel: Person, chief: Person, ctx: RebellionContext): void {
  telemetry.count('rebellion_refused');
  rebel.chronicle.push({
    tick: ctx.tick,
    ageDays: rebel.age,
    text: t('openly refused to answer to {name} any longer', { name: chief.name }),
    kind: 'did',
  });
  // Louder than an ordinary refused order: this is a stand taken in front of
  // the whole band, not one request declined in private.
  ctx.relationships.addDeed(rebel.id, chief.id, -6, ctx.tick);
  ctx.onInsight(rebel, t('defied {name} openly', { name: chief.name }), 'setback');
}

/** Rather than go on answering to a chief they cannot stand, they leave. */
function leaveOverChief(rebel: Person, band: Band, chief: Person, ctx: RebellionContext): void {
  telemetry.count('rebellion_left');
  rebel.chronicle.push({
    tick: ctx.tick,
    ageDays: rebel.age,
    text: t('left the {band} rather than answer to {name}', { band: band.name, name: chief.name }),
    kind: 'did',
  });
  ctx.leaveBand(rebel);
  ctx.onInsight(rebel, t('left rather than answer to {name}', { name: chief.name }), 'setback');
}

/**
 * A public bid for the chiefdom, decided by the same regard `chooseChief`
 * would use if it ran again today.
 *
 * Not a fight: a challenge that only ever came down to `fight` skill would
 * make persuasion and years of standing worthless the moment somebody
 * younger and stronger showed up, and the chief who has held a band's
 * loyalty for a decade would lose it to whoever can hit hardest.
 */
function challengeChief(
  rebel: Person, chief: Person, band: Band, ctx: RebellionContext,
  chiefByBand: Map<number, number>, scoreCandidate: (candidate: Person) => number
): void {
  const challengerScore = scoreCandidate(rebel);
  const chiefScore = scoreCandidate(chief);

  if (challengerScore > chiefScore) {
    chiefByBand.set(band.id, rebel.id);
    band.chiefId = rebel.id;
    band.chiefSince = ctx.day;
    telemetry.count('chief_chosen');
    telemetry.count('rebellion_challenge_won');
    rebel.chronicle.push({
      tick: ctx.tick, ageDays: rebel.age,
      text: t('challenged {name} for the chiefdom and won', { name: chief.name }),
      kind: 'milestone',
    });
    chief.chronicle.push({
      tick: ctx.tick, ageDays: chief.age,
      text: t('was deposed by {name}', { name: rebel.name }),
      kind: 'suffered',
    });
    ctx.onInsight(rebel, t("became chief in {name}'s place", { name: chief.name }), 'gain');
  } else {
    telemetry.count('rebellion_challenge_lost');
    rebel.chronicle.push({
      tick: ctx.tick, ageDays: rebel.age,
      text: t('challenged {name} for the chiefdom and lost', { name: chief.name }),
      kind: 'did',
    });
    // Losing a public bid for leadership costs standing beyond an ordinary
    // refusal: everyone just watched it happen.
    ctx.relationships.addDeed(rebel.id, chief.id, -8, ctx.tick);
    ctx.onInsight(rebel, t('lost a bid to replace {name}', { name: chief.name }), 'setback');
  }
}
