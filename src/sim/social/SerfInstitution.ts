/** Institutional ownership and its daily upkeep, not physical captivity.
 * Simulation remains the owner of the people, households and actual capture,
 * escape and rescue transitions. No new switch or persisted state. */
import type { Person } from '../entities/Person.ts';
import type { Household } from '../entities/Household.ts';
import type { RelationshipGraph } from './Relationships.ts';
import type { ModuleId } from '../core/SimulationModules.ts';
import { isCaptive } from './Captivity.ts';
import { governs, SERF_REVOLT_QUORUM } from './Polity.ts';
import { trustEachOther } from './Factions.ts';
import { telemetry } from '../core/Telemetry.ts';
import { t } from '../../i18n/i18n.ts';

interface SerfBand {
  id: number;
  chiefId: number | null;
}

interface SerfOwnershipContext {
  peopleById: ReadonlyMap<number, Person>;
  householdsById: ReadonlyMap<number, Household>;
  tick: number;
  disabledModules: readonly ModuleId[] | undefined;
}

interface SerfUpkeepContext {
  people: readonly Person[];
  bands: readonly SerfBand[];
  peopleById: ReadonlyMap<number, Person>;
  householdsById: ReadonlyMap<number, Household>;
  relationships: RelationshipGraph;
  tick: number;
  escape: (person: Person) => void;
}

/** Called only after the actual physical capture transition has taken place. */
export function assignSerfOwnership(
  person: Person, binder: Person, captors: SerfBand, ctx: SerfOwnershipContext
): void {
  // M15 phase 39b: among a people with a law or a crown, an adult captive
  // is not merely held but owned — the serf of the household of whoever
  // tied them, or of the chief's if the binder has none.
  const captorChief = captors.chiefId === null ? null : ctx.peopleById.get(captors.chiefId) ?? null;
  if (!person.isChild && governs(captorChief, ctx.disabledModules)) {
    person.serfOf = binder.householdId ?? captorChief?.householdId ?? null;
    if (person.serfOf !== null) {
      telemetry.count('serf_taken');
      const master = ctx.householdsById.get(person.serfOf);
      person.chronicle.push({
        tick: ctx.tick, ageDays: person.age,
        text: t('was made a serf of the {household}', { household: master?.name ?? '' }), kind: 'suffered',
      });
    }
  }
}

/**
 * Daily, M15 phase 39b. Serfdom is heritable: a serf whose household has
 * died out passes to the household of the captors' chief, as goods do to
 * the crown. And serfs rise: when at least `SERF_REVOLT_QUORUM` serfs of
 * one band trust one another (`trustEachOther`, the plot's own test), they
 * all slip away together, whoever is watching. Deterministic.
 */
export function settleSerfInstitution(ctx: SerfUpkeepContext): void {
  const byBand = new Map<number, Person[]>();
  for (const serf of ctx.people) {
    if (!serf.alive || serf.serfOf === null || !isCaptive(serf)) continue;
    telemetry.count('serf_days');
    const master = ctx.householdsById.get(serf.serfOf);
    if (!master || master.extinct) {
      const band = ctx.bands.find(b => b.id === serf.captiveOf);
      const chief = band?.chiefId == null ? null : ctx.peopleById.get(band.chiefId) ?? null;
      serf.serfOf = chief?.householdId ?? null;
      if (serf.serfOf !== null) telemetry.count('serf_inherited');
    }
    const list = byBand.get(serf.bandId) ?? [];
    list.push(serf);
    byBand.set(serf.bandId, list);
  }
  for (const serfs of byBand.values()) {
    if (serfs.length < SERF_REVOLT_QUORUM) continue;
    const rising = serfs.filter(a => serfs.filter(b => b !== a && trustEachOther(a.id, b.id, ctx.relationships)).length >=
      SERF_REVOLT_QUORUM - 1);
    if (rising.length < SERF_REVOLT_QUORUM) continue;
    telemetry.count('serf_revolt');
    for (const serf of rising) {
      serf.chronicle.push({
        tick: ctx.tick, ageDays: serf.age,
        text: t('rose with the other serfs and broke free'), kind: 'milestone',
      });
      ctx.escape(serf);
    }
  }
}

