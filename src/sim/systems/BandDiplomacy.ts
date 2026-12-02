/** Existing diplomatic policy, separate from territorial ownership and basic permission rules. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import type { BandContext } from './BandSystem.ts';
import { PEACE_STANDING, TREATY_STANDING, WAR_MIN_DAYS, WAR_NERVE, WAR_STANDING, governs, strengthOf, submits, throwsOff } from '../social/Polity.ts';
import { telemetry } from '../core/Telemetry.ts';
import { moduleEnabled } from '../core/SimulationModules.ts';
import { t } from '../../i18n/i18n.ts';

type StanceContext = Pick<BandContext, 'disabledModules' | 'day' | 'bandRelations' | 'personById' | 'declare'>;
type SubmissionContext = Pick<BandContext, 'disabledModules' | 'day' | 'tick' | 'bandRelations' | 'personById' | 'submit' | 'onInsight'>;
type TerritoryRelationsContext = Pick<BandContext, 'sightings' | 'bandRelations'>;

/**
 * How much one foreign person, seen once, at maximum pantry pressure, costs
 * a band's standing with whichever band that person belongs to.
 *
 * Deliberately smaller than `CROSS_BAND_MARRIAGE` and comparable to a single
 * `CROSS_BAND_DEED_SCALE`-scaled theft: an intrusion is read daily and
 * `BandRelations` decays slowly, so a strangers'-camp-next-door situation
 * that persists compounds into real hostility, while a single passer-by
 * barely registers — which is the property `AGENTS.md` asks any new spawn or
 * scoring pass to earn on its own measurement, not on a first guess.
 */
const TERRITORY_SCALE = 0.3;

/**
 * An NPC government's foreign policy — M15 phase 39a. Deterministic, as this
 * system must be: read off the two peoples' standing, the chief's nerve and
 * how long a war has run, in ascending order of the other band's id.
 *
 * - A chief with the nerve declares war on a people the band stands with
 *   worse than `WAR_STANDING`.
 * - After `WAR_MIN_DAYS`, a chief without it — or any, once standing has
 *   recovered past `PEACE_STANDING` — offers peace; the other side's
 *   government may refuse (`acceptsPeace`).
 * - Two governments on good terms swear a peace (`TREATY_STANDING`).
 * - A sworn peace is kept until somebody breaks it.
 *
 * The player's government decides for itself; nothing here speaks for it.
 */
export function considerDiplomaticStance(band: Band, members: Person[], bands: Band[], ctx: StanceContext,
  chiefByBand: ReadonlyMap<number, number>, considerSubmission: (chief: Person) => void): void {
  const chiefId = chiefByBand.get(band.id);
  const chief = chiefId === undefined ? undefined : members.find(m => m.id === chiefId);
  if (!chief || chief.isPlayer) return;
  // M15 phase 39d. Submitting and throwing off the yoke are any chief's to
  // do, government or none: a band with no law can still be beaten.
  considerSubmission(chief);
  if (!governs(chief, ctx.disabledModules)) return;
  for (const other of ctx.bandRelations.touching(band.id)) {
    const them = bands.find(b => b.id === other);
    if (!them || them.outcast) continue;
    const standing = ctx.bandRelations.standing(band.id, other);
    const record = ctx.bandRelations.stanceRecord(band.id, other);
    // A sworn peace is kept: it ends only when somebody breaks it
    // (`Simulation.breakPeace`). Measured: without this, a chief with the
    // nerve declared war again the day after the peace, and `polity` ran
    // ten wars and nine peaces in a hundred days.
    if (record?.kind === 'tributary' || record?.kind === 'peace') continue;
    if (record?.kind === 'war') {
      telemetry.count('war_days');
      if (ctx.day - record.since < WAR_MIN_DAYS) continue;
      if (chief.traits.aggression < WAR_NERVE || standing >= PEACE_STANDING) ctx.declare(chief, other, 'peace');
      continue;
    }
    if (standing <= WAR_STANDING && chief.traits.aggression >= WAR_NERVE) {
      ctx.declare(chief, other, 'war');
      continue;
    }
    if (record === null && standing >= TREATY_STANDING) {
      const theirChiefId = chiefByBand.get(other);
      const theirs = theirChiefId === undefined ? undefined : ctx.personById(theirChiefId);
      if (governs(theirs, ctx.disabledModules)) ctx.declare(chief, other, 'peace');
    }
  }
}

/**
 * A chief at war with a government much stronger than their own people
 * submits and pays tribute; a tributary that has outgrown its overlord
 * throws the yoke off, which is a declaration of war — M15 phase 39d.
 * Strength is `strengthOf` the living adults on each side, read the same
 * way by both. Deterministic.
 */
export function considerDiplomaticSubmission(band: Band, chief: Person, members: Person[], ctx: SubmissionContext,
  chiefByBand: ReadonlyMap<number, number>, membersOf: (bandId: number) => Person[],
  bandName: (bandId: number) => string, payTribute: (overlord: number) => void): void {
  if (!moduleEnabled('politicalDues', ctx.disabledModules)) return;
  const ours = strengthOf(members.filter(m => !m.isChild && m.captiveOf === null));
  const strengthOfBand = (bandId: number) => strengthOf(
    membersOf(bandId).filter(m => !m.isChild && m.captiveOf === null));
  const overlord = ctx.bandRelations.overlordOf(band.id);
  if (overlord !== null) {
    telemetry.count('tributary_days');
    if (throwsOff(chief, ours, strengthOfBand(overlord))) {
      ctx.bandRelations.setStance(band.id, overlord, 'war', ctx.day);
      telemetry.count('tribute_thrown_off');
      const text = t('refused the {band} its tribute', { band: bandName(overlord) });
      chief.chronicle.push({ tick: ctx.tick, ageDays: chief.age, text, kind: 'milestone' });
      ctx.onInsight(chief, text, 'setback');
    } else {
      payTribute(overlord);
    }
    return;
  }
  for (const other of ctx.bandRelations.touching(band.id)) {
    const record = ctx.bandRelations.stanceRecord(band.id, other);
    if (record?.kind !== 'war') continue;
    const theirChiefId = chiefByBand.get(other);
    const theirs = theirChiefId === undefined ? undefined : ctx.personById(theirChiefId);
    if (!governs(theirs, ctx.disabledModules)) continue;
    if (submits(chief, ours, strengthOfBand(other), ctx.day - record.since)) {
      ctx.submit(chief, other);
      return;
    }
  }
}

/**
 * Foreign faces on a band's ground cost its opinion of their band — scaled
 * by how hungry this band is. M11 phase 7b's fourth engine: "a well-fed
 * band shrugs off an intrusion; a hungry one does not."
 *
 * **M11 phase 14c fixed two defects in it.**
 *
 * - **It was a sensor.** It counted every foreigner within
 *   `TERRITORY_RADIUS` of camp through the people hash, whether or not
 *   anybody from the band was there to see them — against the owner's rule
 *   that nothing is known that was not seen or told. It now reads
 *   `ctx.sightings`, which only a member's own eyes write (`sightIntruders`).
 * - **Its sign was backwards.** The comment above has always said a
 *   *hungry* band resents intruders, and the code multiplied by
 *   `pantryPressureOf`, which is how *full* the stores are: a band with
 *   empty granaries resented nothing, which is exactly the scarcity `lean`
 *   exists to create. The comment was the intent — it is the one the M11
 *   plan quotes — so the code now reads how empty the stores are. The other
 *   rule was measured too; see the changelog.
 *
 * A band with no granary at all still shrugs: there is no pantry to read, and
 * guessing hunger from somewhere else would be a second answer to a
 * question `pantryPressureOf` already owns.
 */
export function considerTerritorialRelations(
  band: Band, members: Person[], ctx: TerritoryRelationsContext, outcastBandId: number | undefined
): void {
  const byBand = new Map<number, number>();
  for (const seen of ctx.sightings.get(band.id)?.values() ?? []) {
    if (seen.bandId === band.id || seen.bandId === outcastBandId) continue;
    byBand.set(seen.bandId, (byBand.get(seen.bandId) ?? 0) + 1);
  }

  if (byBand.size === 0) return;
  const aggression = members.reduce((sum, person) => sum + person.traits.aggression, 0) /
    Math.max(1, members.length);
  // Comfortable neighbours still contest ground when they repeatedly meet;
  // owner decision 0b.16 keeps territorial ambition independent of hunger.
  const scale = TERRITORY_SCALE * (0.5 + aggression);
  for (const [otherBandId, count] of byBand) {
    ctx.bandRelations.add(band.id, otherBandId, -count * scale);
  }
}
