/**
 * Existing institutional justice procedures (complaints, demands and verdicts).
 * The simulation retains canonical mutation APIs, queued cases and the clock.
 * Direct interpersonal amends, grievances and witnessed deeds stay outside.
 */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import type { Household } from '../entities/Household.ts';
import type { SpatialHash } from '../core/SpatialHash.ts';
import type { RelationshipGraph } from './Relationships.ts';
import type { BandRelations } from './BandRelations.ts';
import type { SocialSystem } from './SocialSystem.ts';
import { DEED_WEIGHT } from './Events.ts';
import { debtTo, offerFor, OFFER_AT_LEAST, DEBT_DAYS } from './Amends.ts';
import { judgeOwn, answerDemand, DISMISSED_GRUDGE, SHAME_RENOWN, REFUSED_STANDING, type Case, judgesByLaw, verdictGrudge } from './Justice.ts';
import { keepsAccounts } from './Polity.ts';
import { telemetry } from '../core/Telemetry.ts';
import { t } from '../../i18n/i18n.ts';

export interface JusticeContext {
  readonly peopleById: Map<number, Person>;
  readonly people: readonly Person[];
  readonly bands: readonly Band[];
  readonly householdsById: ReadonlyMap<number, Household>;
  readonly peopleHash: Pick<SpatialHash<Person>, 'queryRadius'>;
  readonly relationships: RelationshipGraph;
  readonly bandRelations: Pick<BandRelations, 'standing' | 'add'>;
  readonly chiefByBand: ReadonlyMap<number, number>;
  readonly social: Pick<SocialSystem, 'tellStory'>;
  readonly pendingVerdicts: Case[];
  readonly tick: number;
  readonly ticksPerDay: number;
  readonly sightRadius: number;
  readonly command: (chief: Person, accused: Person, action: 'make_amends', target: { personId: number }) => boolean;
  readonly exile: (person: Person, band: Band, size: number) => void;
  readonly noteInsight: (person: Person, text: string, kind: 'setback') => void;
  readonly setRefusal: (text: string) => void;
}

type TestimonyContext = Pick<JusticeContext, 'peopleById' | 'social' | 'tick'>;
type ShameContext = TestimonyContext & Pick<JusticeContext, 'peopleHash' | 'sightRadius' | 'householdsById' | 'relationships'>;
type DecisionContext = ShameContext & Pick<JusticeContext, 'command' | 'noteInsight'>;
type HearingContext = DecisionContext & Pick<JusticeContext, 'bands' | 'bandRelations' | 'pendingVerdicts'>;
type EnvoyContext = HearingContext & Pick<JusticeContext, 'chiefByBand'>;
type DocketContext = Pick<JusticeContext, 'tick' | 'ticksPerDay' | 'chiefByBand' | 'peopleById' | 'people'>;
type QueueContext = Pick<JusticeContext, 'peopleById' | 'chiefByBand' | 'pendingVerdicts' | 'noteInsight'>;
type ResolveContext = DecisionContext & QueueContext & Pick<JusticeContext, 'bands' | 'people' | 'exile' | 'setRefusal'>;

// -------------------------------------------------------------------------
// Justice — M12 phase 2b, `social/Justice.ts`
// -------------------------------------------------------------------------

/**
 * `teller` has put `told` to `chief`, who judges it. Returns what came of it,
 * as the stop reason the teller is shown.
 *
 * Three cases, by who the accused belongs to. One of the chief's own
 * people wronged one of theirs: `judgeOwn`. One of the chief's own wronged
 * a stranger, and the stranger's chief sent word: `answerDemand`. Somebody
 * of another people wronged one of the chief's: nothing the chief can order
 * — it goes on their docket, to be put to that people (`parley`).
 */
export function hearBandComplaint(teller: Person, chief: Person, told: Case, ctx: HearingContext): string {
  const accused = ctx.peopleById.get(told.accusedId);
  const plaintiff = ctx.peopleById.get(told.plaintiffId);
  if (!accused || !accused.alive || !plaintiff || !plaintiff.alive) return 'case_gone';
  // Heard, not seen: the story of it passes to the chief the way any story
  // does, so what the chief thinks of the accused moves as hearsay moves it.
  tellTheWrong(teller, chief, accused, plaintiff, ctx);
  // M15 phase 38b: a chief who keeps accounts writes the wrong down, and a
  // written debt does not lapse with the year (`pruneDebts`).
  if (keepsAccounts(chief)) {
    const owed = debtTo(accused, plaintiff.id);
    const grievance = plaintiff.grievances.find(g => g.againstId === accused.id);
    if (owed && !owed.recorded) telemetry.count('debt_recorded');
    if (owed) owed.recorded = true;
    if (grievance) grievance.recorded = true;
  }

  if (accused.bandId !== chief.bandId) {
    if (!chief.docket.some(c => c.accusedId === told.accusedId && c.plaintiffId === told.plaintiffId)) {
      chief.docket.push(told);
    }
    telemetry.count('case_taken_up');
    return 'chief_takes_it_up';
  }

  const debt = debtTo(accused, plaintiff.id);
  if (!debt) return 'case_settled';
  const canPay = offerFor(accused, debt).value >= debt.worth * OFFER_AT_LEAST;
  const foreign = plaintiff.bandId !== chief.bandId;
  if (foreign) {
    const band = ctx.bands.find(b => b.id === chief.bandId);
    const verdict = answerDemand(chief, accused, band?.strangerRegard ?? 0.5,
      ctx.bandRelations.standing(chief.bandId, plaintiff.bandId), ctx.relationships, canPay);
    telemetry.count('demand_' + verdict);
    if (verdict === 'refuse') {
      ctx.bandRelations.add(chief.bandId, plaintiff.bandId, -REFUSED_STANDING);
      const text = t('{chief} refused what another people asked for {name}', { chief: chief.name, name: plaintiff.name });
      chief.chronicle.push({ tick: ctx.tick, ageDays: chief.age, text, kind: 'did' });
      return 'demand_refused';
    }
    return verdict === 'order' ? orderAmends(chief, accused, plaintiff, ctx) : shame(chief, accused, plaintiff, ctx);
  }

  // The player's chief is the one judge the simulation must not replace.
  // Keep the case after the testimony has reached the chief; the UI can now
  // offer the four legal outcomes instead of silently choosing for the player.
  if (chief.isPlayer) {
    if (!ctx.pendingVerdicts.some(existing => existing.accusedId === told.accusedId &&
      existing.plaintiffId === told.plaintiffId)) ctx.pendingVerdicts.push(told);
    ctx.noteInsight(chief, t('A case awaits your verdict'), 'setback');
    telemetry.count('verdict_waiting_for_player');
    return 'verdict_waiting_for_player';
  }

  const verdict = judgeOwn(chief, plaintiff, accused, ctx.relationships, canPay);
  telemetry.count('verdict_' + verdict);
  if (judgesByLaw(chief)) telemetry.count('verdict_by_law');
  if (verdict === 'dismiss') {
    ctx.relationships.addDeed(plaintiff.id, chief.id, -DISMISSED_GRUDGE, ctx.tick);
    const text = t('{chief} would not hear {name} against {accused}',
      { chief: chief.name, name: plaintiff.name, accused: accused.name });
    plaintiff.chronicle.push({ tick: ctx.tick, ageDays: plaintiff.age, text, kind: 'suffered' });
    return 'chief_dismissed';
  }
  return verdict === 'order' ? orderAmends(chief, accused, plaintiff, ctx) : shame(chief, accused, plaintiff, ctx);
}

/**
 * A chief puts a case to `envoy`, one of the accused's people. Their chief
 * answers on the spot; anybody else carries it home, and it waits on their
 * telling (`complain`) — the owner's rule, and why a demand made to a
 * herdsman at the edge of the woods may never reach anybody.
 */
export function putBandCaseToEnvoy(chief: Person, envoy: Person, told: Case, ctx: EnvoyContext): string {
  const accused = ctx.peopleById.get(told.accusedId);
  const plaintiff = ctx.peopleById.get(told.plaintiffId);
  if (!accused || !accused.alive || !plaintiff || !plaintiff.alive) return 'case_gone';
  tellTheWrong(chief, envoy, accused, plaintiff, ctx);
  if (ctx.chiefByBand.get(envoy.bandId) === envoy.id) {
    telemetry.count('parley_with_chief');
    const outcome = hearBandComplaint(chief, envoy, told, ctx);
    return outcome === 'demand_refused' ? 'demand_refused' : 'demand_answered';
  }
  envoy.carriedDemand = told;
  telemetry.count('demand_carried');
  return 'demand_carried';
}

/** The chief orders amends made. Refused, it is shamed instead. */
function orderAmends(chief: Person, accused: Person, plaintiff: Person, ctx: DecisionContext): string {
  // The player is told, not moved: an order from a chief is the player's to
  // obey or not, and `command` would take their character out of their hands.
  if (accused.isPlayer) {
    const text = t('{chief} ordered {name} to make amends to {other}',
      { chief: chief.name, name: accused.name, other: plaintiff.name });
    accused.chronicle.push({ tick: ctx.tick, ageDays: accused.age, text, kind: 'suffered' });
    ctx.noteInsight(accused, text, 'setback');
    telemetry.count('amends_ordered');
    return 'chief_ordered_amends';
  }
  if (ctx.command(chief, accused, 'make_amends', { personId: plaintiff.id })) {
    const text = t('{chief} ordered {name} to make amends to {other}',
      { chief: chief.name, name: accused.name, other: plaintiff.name });
    accused.chronicle.push({ tick: ctx.tick, ageDays: accused.age, text, kind: 'suffered' });
    telemetry.count('amends_ordered');
    return 'chief_ordered_amends';
  }
  telemetry.count('amends_order_defied');
  return shame(chief, accused, plaintiff, ctx);
}

/**
 * A public shaming: the chief tells the wrong to everybody of the band in
 * sight — hearsay, so it moves each of them as a story does — and the
 * accused's household loses renown for it. No blow, no goods: what is taken
 * is standing, which is what a household in a stratifying band has to lose.
 */
function shame(chief: Person, accused: Person, plaintiff: Person, ctx: ShameContext): string {
  for (const listener of ctx.peopleHash.queryRadius(chief.x, chief.y, ctx.sightRadius)) {
    if (!listener.alive || listener.id === chief.id || listener.bandId !== chief.bandId) continue;
    tellTheWrong(chief, listener, accused, plaintiff, ctx);
  }
  const household = accused.householdId === null ? null : ctx.householdsById.get(accused.householdId);
  if (household) household.renown -= SHAME_RENOWN;
  ctx.relationships.addDeed(accused.id, chief.id, -verdictGrudge(chief), ctx.tick);
  const text = t('{chief} shamed {name} before the band', { chief: chief.name, name: accused.name });
  accused.chronicle.push({ tick: ctx.tick, ageDays: accused.age, text, kind: 'suffered' });
  chief.chronicle.push({ tick: ctx.tick, ageDays: chief.age, text, kind: 'did' });
  telemetry.count('shamed');
  return 'chief_shamed_them';
}

/** Passes on `teller`'s own memory of what `accused` did to `plaintiff`, if they still have it. */
function tellTheWrong(teller: Person, listener: Person, accused: Person, plaintiff: Person, ctx: TestimonyContext): void {
  let story = null;
  for (const memory of teller.memory.all()) {
    if (memory.actorId !== accused.id || memory.targetId !== plaintiff.id) continue;
    if (DEED_WEIGHT[memory.type] >= 0) continue;
    if (!story || memory.salience > story.salience) story = memory;
  }
  if (story) ctx.social.tellStory(teller, listener, story, ctx.peopleById, ctx.tick);
}

/**
 * Daily, M12 phase 2b: a chief's own grievance against a stranger goes on
 * their own docket with no walk to anybody — they are who it would be
 * taken to — and cases nobody has put to the other people in a year go.
 */
export function maintainBandDockets(ctx: DocketContext): void {
  const stale = DEBT_DAYS * ctx.ticksPerDay;
  for (const [bandId, chiefId] of ctx.chiefByBand) {
    const chief = ctx.peopleById.get(chiefId);
    if (!chief || !chief.alive) continue;
    for (const grievance of chief.grievances) {
      if (grievance.lodged || grievance.againstBandId === bandId) continue;
      grievance.lodged = true;
      chief.docket.push({
        plaintiffId: chief.id, plaintiffBandId: bandId,
        accusedId: grievance.againstId, accusedBandId: grievance.againstBandId,
        kind: grievance.kind, tick: grievance.tick,
      });
    }
  }
  for (const person of ctx.people) {
    // M15 phase 38b: a chief who keeps accounts keeps the docket too.
    const written = keepsAccounts(person) && ctx.chiefByBand.get(person.bandId) === person.id;
    if (person.docket.length > 0 && !written) {
      person.docket = person.docket.filter(c => ctx.tick - c.tick <= stale);
    }
    if (person.carriedDemand && ctx.tick - person.carriedDemand.tick > stale) person.carriedDemand = null;
  }
}

/** A queued local case can outlive either party or their membership. */
function verdictCaseAvailable(told: Case, ctx: Pick<JusticeContext, 'peopleById'>): boolean {
  const accused = ctx.peopleById.get(told.accusedId);
  const plaintiff = ctx.peopleById.get(told.plaintiffId);
  return !!accused?.alive && !!plaintiff?.alive &&
    told.accusedBandId === told.plaintiffBandId &&
    accused.bandId === told.accusedBandId && plaintiff.bandId === told.plaintiffBandId;
}

/**
 * The overlay must not get stuck on a dead party, or offer powers to a
 * deposed chief. Validate here as well as on click: a case may change while
 * the player reads it. Other bands' cases stay available for their chief.
 */
export function pendingBandVerdictFor(chief: Person, ctx: QueueContext): Case | null {
  if (!chief.isPlayer || !chief.alive ||
    ctx.chiefByBand.get(chief.bandId) !== chief.id) return null;
  for (let i = 0; i < ctx.pendingVerdicts.length;) {
    const told = ctx.pendingVerdicts[i]!;
    if (!verdictCaseAvailable(told, ctx)) {
      ctx.pendingVerdicts.splice(i, 1);
      if (told.plaintiffBandId === chief.bandId) {
        ctx.noteInsight(chief, t('The case was closed: a party died or left the band'), 'setback');
      }
    } else i++;
  }
  return ctx.pendingVerdicts.find(told => told.plaintiffBandId === chief.bandId) ?? null;
}

/** Resolves a local case explicitly chosen by the player-chief. */
export function resolveBandVerdict(chief: Person, told: Case, verdict: 'order' | 'shame' | 'dismiss' | 'exile', ctx: ResolveContext): boolean {
  if (!chief.isPlayer || !chief.alive || ctx.chiefByBand.get(chief.bandId) !== chief.id ||
    told.plaintiffBandId !== chief.bandId || told.accusedBandId !== chief.bandId) {
    ctx.setRefusal(t('Only the current chief can judge this case'));
    return false;
  }
  const index = ctx.pendingVerdicts.findIndex(caseFile =>
    caseFile.accusedId === told.accusedId && caseFile.plaintiffId === told.plaintiffId &&
    caseFile.tick === told.tick && caseFile.kind === told.kind &&
    caseFile.plaintiffBandId === told.plaintiffBandId && caseFile.accusedBandId === told.accusedBandId);
  if (index < 0 || !verdictCaseAvailable(ctx.pendingVerdicts[index]!, ctx)) {
    ctx.setRefusal(t('This case is no longer available for judgment'));
    return false;
  }
  const accused = ctx.peopleById.get(told.accusedId);
  const plaintiff = ctx.peopleById.get(told.plaintiffId);
  if (!accused || !plaintiff || !accused.alive || !plaintiff.alive) return false;
  ctx.pendingVerdicts.splice(index, 1);
  if (verdict === 'order') orderAmends(chief, accused, plaintiff, ctx);
  else if (verdict === 'shame') shame(chief, accused, plaintiff, ctx);
  else if (verdict === 'exile') {
    const band = ctx.bands.find(candidate => candidate.id === chief.bandId);
    if (!band) return false;
    const size = ctx.people.filter(person => person.alive && person.bandId === band.id).length;
    ctx.exile(accused, band, size);
    telemetry.count('verdict_exile');
  } else {
    ctx.relationships.addDeed(plaintiff.id, chief.id, -DISMISSED_GRUDGE, ctx.tick);
    telemetry.count('verdict_dismiss');
  }
  telemetry.count('verdict_chosen_by_player');
  return true;
}
