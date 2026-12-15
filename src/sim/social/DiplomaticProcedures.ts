/** Government stance and submission effects. Ordinary witnessed deeds and territorial ownership remain separate. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import type { BandRelations } from './BandRelations.ts';
import type { RelationshipGraph } from './Relationships.ts';
import { PEACE_BROKEN_REGARD, PEACE_BROKEN_STANDING, acceptsPeace, governs } from './Polity.ts';
import { moduleEnabled, type ModuleId } from '../core/SimulationModules.ts';
import { telemetry } from '../core/Telemetry.ts';
import { t } from '../../i18n/i18n.ts';

export interface DiplomaticContext {
  readonly disabledModules?: readonly ModuleId[];
  readonly bands: readonly Band[];
  readonly chiefByBand: ReadonlyMap<number, number>;
  readonly peopleById: ReadonlyMap<number, Person>;
  readonly bandRelations: Pick<BandRelations, 'stance' | 'standing' | 'setStance'>;
  readonly day: number;
  readonly tick: number;
  readonly setRefusal: (text: string) => void;
  readonly noteInsight: (person: Person, text: string, kind: 'gain' | 'setback') => void;
}

type PeaceBreakContext = Pick<DiplomaticContext, 'bands' | 'chiefByBand' | 'tick'> & {
  readonly bandRelations: Pick<BandRelations, 'clearStance' | 'add'>;
  readonly relationships: Pick<RelationshipGraph, 'addDeed'>;
};

/**
 * A government declares a war or a peace — M15 phase 39a. The player's
 * chief through the Government section; NPC governments through
 * `BandSystem.considerStance`, which calls this too, so both are refused for
 * the same reasons. Refused, with the reason in `lastRefusal`, unless
 * `chief` leads their band and governs (`Polity.governs`). Peace with a
 * people that is itself a government needs its chief to accept; a people
 * with no government takes a peace offered, having no way to refuse it in
 * form. Declaring the stance two bands already have is a no-op.
 */
export function declareBandStance(chief: Person, otherBandId: number, kind: 'war' | 'peace', ctx: DiplomaticContext): boolean {
  const band = ctx.bands.find(b => b.id === chief.bandId);
  const other = ctx.bands.find(b => b.id === otherBandId);
  if (!band || ctx.chiefByBand.get(band.id) !== chief.id) {
    ctx.setRefusal(t('only the chief can speak for the band'));
    return false;
  }
  if (!governs(chief, ctx.disabledModules)) {
    ctx.setRefusal(t('nobody here has a law or a crown that could bind the band to a war or a peace'));
    return false;
  }
  if (!other || other.outcast || other.id === band.id) return false;
  const current = ctx.bandRelations.stance(band.id, other.id);
  if (current === kind) return true;
  if (kind === 'peace') {
    const theirChiefId = ctx.chiefByBand.get(other.id);
    const theirChief = theirChiefId === undefined ? null : ctx.peopleById.get(theirChiefId) ?? null;
    if (theirChief && governs(theirChief, ctx.disabledModules) && !acceptsPeace(theirChief,
      ctx.bandRelations.standing(band.id, other.id))) {
      ctx.setRefusal(t('the {band} will not hear of peace', { band: other.name }));
      telemetry.count('peace_refused');
      return false;
    }
  }
  ctx.bandRelations.setStance(band.id, other.id, kind, ctx.day);
  telemetry.count(kind === 'war' ? 'war_declared' : 'peace_made');
  const text = kind === 'war'
    ? t('declared war on the {band}', { band: other.name })
    : t('made peace with the {band}', { band: other.name });
  chief.chronicle.push({ tick: ctx.tick, ageDays: chief.age, text, kind: 'milestone' });
  ctx.noteInsight(chief, text, kind === 'war' ? 'setback' : 'gain');
  return true;
}

/**
 * A chief submits their band to an enemy as its tributary — M15 phase 39d.
 * Any chief may, government or none: being beaten needs no law. Only to a
 * band this one is at war with, and only to a government, which is what
 * can hold a tributary. The player's chief through the Government section.
 */
export function submitBandTribute(chief: Person, overlordBandId: number, ctx: DiplomaticContext): boolean {
  if (!moduleEnabled('politicalDues', ctx.disabledModules)) {
    ctx.setRefusal(t('This action belongs to a disabled simulation module'));
    return false;
  }
  const band = ctx.bands.find(b => b.id === chief.bandId);
  const overlord = ctx.bands.find(b => b.id === overlordBandId);
  if (!band || ctx.chiefByBand.get(band.id) !== chief.id) {
    ctx.setRefusal(t('only the chief can speak for the band'));
    return false;
  }
  if (!overlord || overlord.outcast || ctx.bandRelations.stance(band.id, overlord.id) !== 'war') {
    ctx.setRefusal(t('tribute is offered to a people you are at war with'));
    return false;
  }
  const theirChiefId = ctx.chiefByBand.get(overlord.id);
  if (!governs(theirChiefId === undefined ? null : ctx.peopleById.get(theirChiefId), ctx.disabledModules)) {
    ctx.setRefusal(t('the {band} have no government to take a tribute', { band: overlord.name }));
    return false;
  }
  ctx.bandRelations.setStance(band.id, overlord.id, 'tributary', ctx.day, overlord.id);
  telemetry.count('tribute_submitted');
  const text = t('submitted to the {band}, and will pay them tribute', { band: overlord.name });
  chief.chronicle.push({ tick: ctx.tick, ageDays: chief.age, text, kind: 'milestone' });
  ctx.noteInsight(chief, text, 'setback');
  return true;
}

/**
 * A sworn peace broken by `actor`'s deed against `victimBandId` — M15 phase
 * 39a. The peace ends; the two peoples' standing pays once; and everybody
 * who saw it thinks the less of the breaker's chief, who swore it. Nobody
 * else learns of it except by being told.
 */
export function breakBandPeace(actor: Person, victimBandId: number, witnesses: Person[], ctx: PeaceBreakContext): void {
  ctx.bandRelations.clearStance(actor.bandId, victimBandId);
  ctx.bandRelations.add(actor.bandId, victimBandId, -PEACE_BROKEN_STANDING);
  telemetry.count('peace_broken');
  const chiefId = ctx.chiefByBand.get(actor.bandId);
  if (chiefId !== undefined) {
    for (const witness of witnesses) {
      if (witness.id === chiefId) continue;
      ctx.relationships.addDeed(witness.id, chiefId, -PEACE_BROKEN_REGARD, ctx.tick);
    }
  }
  const victims = ctx.bands.find(b => b.id === victimBandId)?.name ?? '';
  actor.chronicle.push({
    tick: ctx.tick, ageDays: actor.age,
    text: t('broke the peace with the {band}', { band: victims }), kind: 'did',
  });
}
