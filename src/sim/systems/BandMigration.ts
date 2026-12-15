/** Existing local relocation and comarca proposal policy, independent of political institutions. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import { isFoodKind, RESOURCE_KINDS } from '../entities/ResourceNode.ts';
import { approveMigration, canFollowMigration, chooseMigrationReason, knownMigrationDestinations, scoutDirection, type MigrationReason } from '../world/ComarcaMigration.ts';
import { telemetry } from '../core/Telemetry.ts';
import { t } from '../../i18n/i18n.ts';
import type { BandContext } from './BandSystem.ts';

type DestinationContext = Pick<BandContext, 'sameRegion' | 'nodeHash' | 'motivation'>;
type RelocationContext = DestinationContext & Pick<BandContext, 'day' | 'tick' | 'relationships' | 'onInsight'>;
type ComarcaContext = Pick<BandContext, 'migration' | 'relationships'>;
type BandHomes = ReadonlyMap<number, { x: number; y: number }>;

const RELOCATION_FOOD_RADIUS = 36;
const RELOCATION_DEPLETED_SHARE = 0.75;
const RELOCATION_HUNGER_PRESSURE = 0.55;
const RELOCATION_SAFETY_PRESSURE = 0.8;
const RELOCATION_PROPOSE_AT = 0.35;
const RELOCATION_SUPPORT_PRESSURE = 0.22;
const RELOCATION_SUPPORT_WITH_REGARD = 0.14;
const RELOCATION_SUPPORT_REGARD = 12;

/**
 * Move a band only after the food around its present camp has stayed mostly
 * exhausted for a season. A candidate comes from the proposer’s own map,
 * then the spatial hash checks that food is still there; this avoids both
 * omniscient migration and walks toward a stale memory of an empty patch.
 */
export function considerBandRelocation(band: Band, members: Person[], ctx: RelocationContext,
  foodFailureSince: Map<number, number>, bandHomes: BandHomes): void {
  const food = ctx.nodeHash.queryRadius(band.homeX, band.homeY, RELOCATION_FOOD_RADIUS)
    .filter(isFoodKind);
  const depleted = food.filter(node => node.depleted).length;
  telemetry.count('relocation_food_nodes', food.length);
  telemetry.count('relocation_food_depleted', depleted);
  const exhausted = food.length === 0 || depleted / food.length >= RELOCATION_DEPLETED_SHARE;
  const adults = members.filter(person => !person.isChild && person.captiveOf === null);
  const chronicHunger = adults.length
    ? adults.reduce((sum, person) => sum + (person.chronic.hunger ?? 0), 0) / adults.length : 0;
  const chronicSafety = adults.length
    ? adults.reduce((sum, person) => sum + (person.chronic.safety ?? 0), 0) / adults.length : 0;
  // A bad season can leave scattered nodes technically alive while nobody
  // can feed themselves. Sustained chronic hunger or fear is the observable
  // failure in that case; the destination still has to be one this proposer
  // has personally seen and that currently contains food and water.
  const severeNeed = chronicHunger >= RELOCATION_HUNGER_PRESSURE ||
    chronicSafety >= RELOCATION_SAFETY_PRESSURE;
  if (exhausted || severeNeed) telemetry.count('relocation_scarcity_days');
  if (!exhausted && !severeNeed) {
    foodFailureSince.delete(band.id);
    return;
  }
  const since = foodFailureSince.get(band.id) ?? ctx.day;
  foodFailureSince.set(band.id, since);
  if (ctx.day - since < ctx.motivation.relocateAfter) return;

  if (adults.length < 2) return;
  let proposer: Person | null = null;
  let strongest = -Infinity;
  for (const person of adults) {
    const pressure = (person.chronic.hunger ?? 0) * 0.7 + (person.chronic.safety ?? 0) * 0.3;
    if (pressure > strongest) { strongest = pressure; proposer = person; }
  }
  if (!proposer || strongest < RELOCATION_PROPOSE_AT) return;

  const destination = bestKnownFoodPlace(proposer, band, ctx, bandHomes);
  if (!destination) {
    telemetry.count('relocation_no_known_destination');
    proposer.chronicle.push({ tick: ctx.tick, ageDays: proposer.age,
      text: t('wanted to move the camp but knew no better place'), kind: 'suffered' });
    ctx.onInsight(proposer, t('wanted to move the camp but knew no better place'), 'setback');
    foodFailureSince.set(band.id, ctx.day - Math.floor(ctx.motivation.relocateAfter / 2));
    return;
  }

  let votes = 0;
  for (const adult of adults) {
    const pressure = Math.max(adult.chronic.hunger ?? 0, adult.chronic.safety ?? 0);
    const regard = ctx.relationships.opinion(adult.id, proposer.id);
    if (adult.id === proposer.id || pressure >= RELOCATION_SUPPORT_PRESSURE ||
        (pressure >= RELOCATION_SUPPORT_WITH_REGARD && regard >= RELOCATION_SUPPORT_REGARD)) votes++;
  }
  telemetry.count('relocation_votes_yes', votes);
  telemetry.count('relocation_votes_total', adults.length);
  telemetry.count('relocation_proposed');
  telemetry.count(votes * 2 > adults.length ? 'relocation_approved' : 'relocation_rejected');
  if (votes * 2 <= adults.length) {
    proposer.chronicle.push({ tick: ctx.tick, ageDays: proposer.age,
      text: t('proposed moving camp, but the band stayed'), kind: 'suffered' });
    ctx.onInsight(proposer, t('proposed moving camp, but the band stayed'), 'setback');
    foodFailureSince.set(band.id, ctx.day - Math.floor(ctx.motivation.relocateAfter / 2));
    return;
  }

  band.homeX = destination.x;
  band.homeY = destination.y;
  foodFailureSince.delete(band.id);
  telemetry.count('camps_moved');
  proposer.chronicle.push({ tick: ctx.tick, ageDays: proposer.age,
    text: t('led the {band} to a new camp', { band: band.name }), kind: 'did' });
  ctx.onInsight(proposer, t('led the {band} to a new camp', { band: band.name }), 'gain');
  for (const adult of adults) {
    if (adult.id === proposer.id) continue;
    adult.chronicle.push({ tick: ctx.tick, ageDays: adult.age,
      text: t('moved with the {band} to a new camp', { band: band.name }), kind: 'did' });
  }
}

/**
 * Proposes an inter-comarca move only from the band's own pressures and the
 * actor's own world map. Materialisation belongs to the frontier coordinator;
 * this system never edits band membership, camp coordinates or inventories.
 */
export function considerBandComarcaMigration(band: Band, members: Person[], ctx: ComarcaContext,
  chiefByBand: ReadonlyMap<number, number>): void {
  const policy = ctx.migration;
  if (!policy || members.some(person => person.order === 'leave_comarca' || person.order === 'scout' ||
      (person.order === 'propose' && person.targetRecipe === 'migration'))) return;
  const adults = members.filter(person => !person.isChild && person.captiveOf === null);
  if (adults.length === 0) return;

  const averageChronicHunger = adults.reduce((sum, person) => sum + (person.chronic.hunger ?? 0), 0) / adults.length;
  const reasons: MigrationReason[] = [];
  if (!policy.hasFreshWater) reasons.push('no_fresh_water');
  if (averageChronicHunger >= RELOCATION_HUNGER_PRESSURE) reasons.push('sustained_hunger');
  if (policy.hostileStrongerNeighbour(band)) reasons.push('hostile_stronger_neighbour');
  const capacity = policy.capacityRationsPerDay;
  if (capacity !== null && Number.isFinite(capacity) && capacity >= 0 && members.length > capacity) {
    reasons.push('overpopulation');
  }
  if (band.outcast) reasons.push('exile');

  const reason = chooseMigrationReason(reasons);
  if (!reason) return;
  const chiefId = chiefByBand.get(band.id);
  const proposer = adults.find(person => person.id === chiefId && person.order === null) ??
    [...adults].filter(person => person.order === null).sort((a, b) => {
      const pa = Math.max(a.chronic.hunger ?? 0, a.chronic.thirst ?? 0, a.chronic.safety ?? 0);
      const pb = Math.max(b.chronic.hunger ?? 0, b.chronic.thirst ?? 0, b.chronic.safety ?? 0);
      return pb - pa || a.id - b.id;
    })[0];
  if (!proposer) return;

  const canEnter = policy.canEnter ?? (() => true);
  const destinations = knownMigrationDestinations(proposer, policy.origin, policy.frame, canEnter);
  if (destinations.length === 0) {
    policy.onScoutNeeded?.(proposer.id, scoutDirection(policy.origin, policy.frame, canEnter));
    telemetry.count('comarca_migration_needs_scout');
    return;
  }

  const approval = approveMigration(proposer, members, reason, ctx.relationships);
  telemetry.count('comarca_migration_proposed');
  telemetry.count(approval.approved ? 'comarca_migration_approved' : 'comarca_migration_rejected');
  if (!approval.approved) {
    return;
  }

  const supporters = new Set(approval.supporterIds);
  const followerIds = [proposer.id, ...adults
    .filter(person => supporters.has(person.id) && canFollowMigration(proposer, person, ctx.relationships, reason))
    .map(person => person.id)
    .filter(id => id !== proposer.id)];
  const destination = destinations[0]!;
  policy.onProposal({
    reason,
    bandId: band.id,
    actorId: proposer.id,
    direction: destination.direction,
    destination: { cx: destination.cx, cy: destination.cy },
    followerIds,
  });
}
function bestKnownFoodPlace(proposer: Person, band: Band, ctx: DestinationContext,
  bandHomes: BandHomes): { x: number; y: number } | null {
  const waters = proposer.placeMemory.records('water');
  let best: { x: number; y: number; score: number } | null = null;
  for (const kind of RESOURCE_KINDS) {
    for (const place of proposer.placeMemory.records(`resource:${kind}`)) {
      if (place.amount === 0 || !ctx.sameRegion(band.homeX, band.homeY, place.x, place.y)) continue;
      const distance = Math.hypot(place.x - band.homeX, place.y - band.homeY);
      if (distance < 12) continue;
      const food = ctx.nodeHash.queryRadius(place.x, place.y, 4)
        .filter(node => node.kind === kind && isFoodKind(node) && !node.depleted)
        .reduce((sum, node) => sum + node.amount, 0);
      if (food < 2) continue;
      const waterDistance = waters.reduce((near, water) =>
        Math.min(near, Math.hypot(water.x - place.x, water.y - place.y)), Infinity);
      if (waterDistance > ctx.motivation.reachAdult) continue;
      let rivalDistance = Infinity;
      for (const [otherId, home] of bandHomes) {
        if (otherId === band.id) continue;
        rivalDistance = Math.min(rivalDistance, Math.hypot(home.x - place.x, home.y - place.y));
      }
      const score = food + Math.min(ctx.motivation.reachAdult, waterDistance) * -0.1 +
        Math.min(60, rivalDistance) * 0.05 - distance * 0.01;
      if (!best || score > best.score) best = { x: place.x, y: place.y, score };
    }
  }
  return best ? { x: best.x, y: best.y } : null;
}
