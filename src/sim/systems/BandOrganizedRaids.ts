/** Organized raids only: existing planning and dispatch, not interpersonal combat or property access. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import { isStructure, type Building } from '../entities/Building.ts';
import { averageRenown } from '../entities/Household.ts';
import type { ResourceNode, ResourceKind } from '../entities/ResourceNode.ts';
import { ITEMS } from '../entities/Item.ts';
import { techPower } from '../knowledge/Tech.ts';
import { statusPressure } from '../ai/Status.ts';
import { sensitivity } from '../ai/Temperament.ts';
import { fearOf } from '../social/Fear.ts';
import { warParty } from '../social/Factions.ts';
import { telemetry } from '../core/Telemetry.ts';
import { t } from '../../i18n/i18n.ts';
import type { BandContext } from './BandSystem.ts';

type RaidContext = Pick<BandContext,
  'authority' | 'bandRelations' | 'buildings' | 'command' | 'day' | 'householdsById' |
  'knownRaidDestination' | 'motivation' | 'nodeHash' | 'onInsight' | 'queueRemoteRaid' |
  'relationships' | 'sameRegion' | 'territoryOwnerAt' | 'tick'>;

/** BandSystem retains ownership of its existing persisted cooldown ledger. */
interface RaidState {
  readonly chiefByBand: ReadonlyMap<number, number>;
  readonly raidConsidered: Map<number, number>;
  readonly fitForOrders: (leader: Person, member: Person) => boolean;
  readonly fitToTravel: (person: Person) => boolean;
  readonly bandName: (bandId: number) => string;
  readonly territoryRadius: number;
}

/**
 * How long a raid party goes on reading the victims as people to take, in
 * ticks: a day, which is about how long it takes to walk there, do what it
 * came for and start home. M11 phase 15d.
 */
const RAID_CAPTURE_WINDOW = 240;

/**
 * How badly two peoples must stand before a chief will organise a party
 * against the other, M11 phase 11c.
 *
 * `BandRelations` runs -100 to 100 and decays at 0.998 a day, so a figure
 * this far down is not one bad afternoon: it is a season of intrusions on a
 * pinched camp, or a run of cross-band thefts and beatings, that nothing has
 * since undone. That is the point. A raid is the most consequential thing one
 * band does to another in this simulation, and it should read as the end of a
 * long quarrel rather than as a mood.
 */
const RAID_HOSTILITY = -30;

/**
 * How many people it takes for a raid to be a raid — the chief included.
 *
 * The same brake `EXILE_QUORUM` is, applied to the same failure. `Brain.ts`
 * records what a band looks like without one: a mechanism that fires on a
 * single angry person turns the band into a mincer. Counted on who *could*
 * plausibly be called, not on who actually comes, which is the precedent
 * `considerExile` sets — whether each of them obeys is a separate roll and a
 * separate story.
 */
const RAID_QUORUM = 3;

/** The most a chief will take, so that calling a raid does not empty the camp. */
const RAID_PARTY_MAX = 4;

/**
 * Days between one band's raids.
 *
 * Counted from the day a raid was *considered* rather than the day one
 * happened, so a warlike chief with nobody to call on broods for a week like
 * everybody else instead of trying and failing every single morning.
 */
const RAID_INTERVAL = 8;

/**
 * How far a party will travel, in tiles.
 *
 * Wider than `TERRITORY_RADIUS`, since a raid by definition goes further than
 * the ground a band counts as its own, and set by the walk rather than by
 * taste: **about a day's march**. At the base walking speed of 0.32 tiles a
 * tick, the 240 ticks in a day carry somebody roughly 77 tiles, so this is
 * the furthest a party can be sent and still be said to have gone and come
 * back rather than emigrated.
 *
 * The number was checked against the worlds it has to work in before it was
 * chosen, not after. In `lean` a band's camp sits between 61 and 91 tiles
 * from the nearest thing its worst enemy owns, and in `century` between 30
 * and 40 — so a range set by the thirst budget instead, which came out
 * around 60, admitted a target in `century` and **not one in `lean`**: three
 * hundred deliberations, a hundred and twenty of them with a real enemy
 * chosen, and every single one dropped here. A gate nobody ever passes is
 * indistinguishable from a feature that was never written.
 *
 * Thirst is not what bounds this, which is why the first attempt was wrong.
 * A raider is under an order, and `Simulation.noteStop` sets aside any order
 * broken off for a need: somebody who runs dry two thirds of the way there
 * stops, drinks, and picks the raid back up inside `RESUME_WINDOW`. The walk
 * is the constraint, not the flask.
 */
const RAID_RANGE = 75;

/**
 * The storage a design must hold before a raid counts it as somebody's
 * granary rather than somebody's roof.
 *
 * The same figure `planBuildings` uses to tell a real store from the
 * stockpile, which is bare ground and costs nothing to place.
 */
const RAID_GRANARY = 100;


/**
 * How far past `RAID_HOSTILITY` a grudge has to run before a party goes to
 * burn rather than to rob.
 *
 * You rob the neighbours you merely dislike, and you burn the ones you hate.
 * This is the only thing that decides between the two verbs, and it is
 * deliberately the *raiders' own feeling* rather than anything about the
 * victim: a chief knows how their people feel about the band over the hill
 * without anybody having to tell them, where they emphatically do not know
 * what is in that band's storage pit.
 *
 * Two earlier rules were measured and thrown away, both for the same fault —
 * they were coins that always landed the same way. Gating plunder on the
 * raiders being hungry produced forty-seven deliberations and not one
 * plundering raid, because no scenario in the matrix ever has a band hungry
 * at midnight; gating it on the victim owning a granary produced eleven
 * raids and not one wrecking, because every band owns a granary. A branch
 * that cannot be reached is not a design, it is an unshipped intention.
 */
const RAID_FURY = -70;

/**
 * Below this standing a band will go onto another's ground for what it lacks,
 * M11 phase 14d. Zero: not a grudge, only the absence of good terms. Two
 * peoples who like each other trade (7b); two who do not, take.
 */
const NEED_RAID_STANDING = 0;

/** How far from a remembered cell's centre its patch may be found. */
const MAP_CELL_REACH = 6;

/**
 * What a band cannot do without, and has to have on hand: sticks and flint
 * always, clay for walls, and grain once somebody knows what to do with seed
 * or meal. "Pedernal, barro, madera, grano" — the plan's list.
 */
function neededKinds(members: Person[]): ResourceKind[] {
  const kinds: ResourceKind[] = ['sticks', 'flint', 'clay'];
  if (members.some(m => techPower(m, 'farming') > 0 || techPower(m, 'grinding') > 0)) {
    kinds.push('wild_grain');
  }
  return kinds;
}

/**
 * A chief gathers a party and sends it into a rival band's ground.
 *
 * M11 phase 11c, and the piece the whole of phase 11 was built toward. Note
 * how little of it is new: phase 11a made `fight` something people actually
 * differ at, so a war party is not four farmers; phase 11b made `sabotage` a
 * verb with progress banked on the building; phase 7 made two peoples able
 * to stand badly with each other; phase 4 made property something attention
 * protects rather than permission. This only decides *who goes where*, and
 * every consequence of their arrival is already written.
 *
 * Two things it deliberately does not do. It does not make the raid
 * succeed — a party that walks into a camp with people awake in it commits
 * a witnessed offence, and since M11 phase 15a what stops it is not
 * `ActionSystem.useProperty` refusing at the wall but the owners who saw it
 * (the witness's ladder, phase 15b: warned off, held, tied and taken). And
 * it does not tell the victims anything: a
 * band learns it has been raided by somebody seeing it happen, exactly as
 * everything else in this simulation is learned, so a raid nobody witnesses
 * is a hut that fell down in the night.
 */
export function considerOrganizedRaid(
  band: Band, members: Person[], ctx: RaidContext, outcastBandId: number | undefined, state: RaidState
): void {
  const last = state.raidConsidered.get(band.id);
  if (last !== undefined && ctx.day - last < RAID_INTERVAL) return;

  const chiefId = state.chiefByBand.get(band.id);
  if (chiefId === undefined) return;
  const chief = members.find(member => member.id === chiefId);
  if (!chief || chief.order !== null || !state.fitToTravel(chief)) return;

  // Who does this band hate most, of the bands it could actually reach?
  // Worst standing wins outright rather than nearest or richest: a raid is
  // the discharge of a particular grudge, and picking by opportunity would
  // make it a foraging trip with extra steps.
  let victimId: number | null = null;
  let worst = RAID_HOSTILITY;
  for (const other of ctx.bandRelations.touching(band.id)) {
    if (other === band.id || other === outcastBandId) continue;
    // M15 phase 39a. A sworn peace is not raided by the band that swore it;
    // a declared war is raided without waiting for the grudge to ripen —
    // read here as the worst standing there is.
    const stance = ctx.bandRelations.stance(band.id, other);
    if (stance === 'peace' || stance === 'tributary') continue;
    const standing = stance === 'war' ? -100 : ctx.bandRelations.standing(band.id, other);
    if (standing < worst) {
      worst = standing;
      victimId = other;
    }
  }
  if (victimId === null) {
    considerNeedRaid(band, members, chief, ctx, outcastBandId, state);
    return;
  }
  const instigator = pickRaidInstigator(members, chief, victimId, ctx, state);
  if (!instigator) return;
  const target = raidTarget(band, victimId, worst > RAID_FURY, ctx);
  const remoteDestination = target ? null : ctx.knownRaidDestination?.(instigator, victimId) ?? null;
  if (!target && !remoteDestination) {
    telemetry.count('raid_nothing_in_reach');
    return;
  }

  // From here on the chief has genuinely weighed it, so the brooding clock
  // starts whether or not anybody ends up going. See `RAID_INTERVAL`.
  state.raidConsidered.set(band.id, ctx.day);

  telemetry.count('raid_proposed');
  const approval = raidUrge(chief, members, victimId, ctx) +
    ctx.authority(instigator, chief, 'attack');
  const approved = approval >= ctx.motivation.raidUrge;
  const leader = approved ? chief : instigator;
  telemetry.count(approved ? 'raid_approved' : 'raid_rejected_by_chief');
  const party = warParty(leader, members, ctx.relationships, RAID_PARTY_MAX);
  if (party.length + 1 < RAID_QUORUM) {
    telemetry.count('raid_never_raised');
    return;
  }

  // Rob or burn — see `RAID_FURY`. Plunder needs somewhere to plunder, so a
  // victim whose only buildings are huts is wrecked whatever anybody feels
  // about them. What is *in* the granary is not consulted and must not be:
  // it is a granary from the outside, and `doTake` finds out on arrival,
  // abandoning with `store_empty` if the answer is nothing.
  const plunder = target
    ? worst > RAID_FURY && target.def.storage >= RAID_GRANARY
    : worst > RAID_FURY;
  const verb = plunder ? 'take' : 'sabotage';
  telemetry.count('raid_called');
  telemetry.count(plunder ? 'raid_for_plunder' : 'raid_for_damage');

  let joined = 0;
  const remoteParty = [leader];
  for (const member of party) {
    if (!state.fitForOrders(leader, member)) continue;
    if (remoteDestination
      ? ctx.command(leader, member, 'attack', {}, { consentOnly: true })
      : ctx.command(leader, member, verb, { buildingId: target!.id })) {
      joined++;
      if (remoteDestination) remoteParty.push(member);
      // M11 phase 15d: a raid is where captives come from. For a day, the
      // victims are people to take, not only a store to empty — see
      // `Person.raidingBandId` and `Brain`'s "Taking captives".
      member.raidingBandId = victimId;
      member.raidingUntil = ctx.tick + RAID_CAPTURE_WINDOW;
    }
  }
  leader.raidingBandId = victimId;
  leader.raidingUntil = ctx.tick + RAID_CAPTURE_WINDOW;
  telemetry.count('raid_joined', joined);
  if (joined === 0) telemetry.count('raid_refused_outright');

  if (remoteDestination) {
    if (!ctx.queueRemoteRaid?.({
      leaderId: leader.id,
      partyIds: remoteParty.map(person => person.id),
      victimBandId: victimId,
      destination: remoteDestination,
      plunder,
    })) {
      telemetry.count('raid_remote_dispatch_refused');
      return;
    }
    recordRaid(leader, victimId, joined, plunder, ctx, state);
    return;
  }

  // The chief goes with them, and goes even when nobody answered. Being
  // left to walk into a rival camp alone is the price of calling something
  // your band would not follow you into, and it is the one that makes a
  // chief's standing worth having — `command` has already cost them three
  // regard from every person who said no.
  ctx.command(leader, leader, verb, { buildingId: target!.id });

  recordRaid(leader, victimId, joined, plunder, ctx, state);
}

function recordRaid(leader: Person, victimId: number, joined: number, plunder: boolean, ctx: RaidContext, state: Pick<RaidState, 'bandName'>): void {
  const victim = state.bandName(victimId);
  const behind = joined === 1
    ? t('one man behind him')
    : t('{n} men behind him', { n: joined });
  leader.chronicle.push({
    tick: ctx.tick,
    ageDays: leader.age,
    text: plunder
      ? t('led a raid on the stores of the {band}, {behind}', { band: victim, behind })
      : t('led a raid against the {band}, {behind}', { band: victim, behind }),
    kind: 'did',
  });
  ctx.onInsight(leader, plunder
    ? t('leads a raid on the stores of the {band}', { band: victim })
    : t('leads a raid against the {band}', { band: victim }), 'setback');
}

/** An adult who feels the feud strongly enough may put the raid to the chief. */
function pickRaidInstigator(
  members: Person[], chief: Person, victimId: number, ctx: RaidContext, state: Pick<RaidState, 'fitToTravel'>,
): Person | null {
  let best: Person | null = null;
  let bestUrge = ctx.motivation.raidUrge;
  for (const person of members) {
    if (person.isChild || person.captiveOf !== null || person.order !== null || !state.fitToTravel(person)) continue;
    if (person.id !== chief.id && person.distanceTo(chief) > 24) continue;
    const urge = raidUrge(person, members, victimId, ctx);
    if (urge > bestUrge || (urge === bestUrge && best !== null && person.id < best.id)) {
      best = person;
      bestUrge = urge;
    }
  }
  return best;
}

/** Hostility, a household's unmet need and status ambition compete with fear. */
function raidUrge(person: Person, members: Person[], victimId: number, ctx: RaidContext, needTarget = false): number {
  const hostility = Math.max(0, -ctx.bandRelations.standing(person.bandId, victimId)) / 100;
  const household = person.householdId === null ? null : ctx.householdsById.get(person.householdId) ?? null;
  const householdMembers = household ? members.filter(member => member.householdId === household.id) : [person];
  const hunger = householdMembers.reduce((sum, member) => sum + member.needs.hunger, 0) /
    Math.max(1, householdMembers.length) / 100;
  const status = statusPressure(person, household, averageRenown(person.bandId, ctx.householdsById)) *
    sensitivity(person, 'status');
  const safety = Math.max(fearOf(person), Math.max(0, Math.min(1, -person.mood.security / 100)));
  return hostility + hunger * (needTarget ? 0.5 : 0.25) + status * 0.5 - safety * 0.35;
}

/**
 * What the party is aimed at, or null if the victim has nothing worth the
 * walk on this side of the water.
 *
 * Picked by what a chief could stand on a hill and see: a granary if the
 * victim has one and `rob` says this raid is after goods, and otherwise the
 * dearest thing they own, measured in the `workTicks` that went into it,
 * because what a raid costs its victim is the season they have to spend
 * putting it back up.
 *
 * Nothing here reads a store's contents, and that is the point rather than
 * an economy. A band knows what it has been told and what it has seen, and
 * nobody from this band has been inside that pit — so the party sets out
 * for the barn because it is a barn, and finds out on arrival whether
 * there was anything in it.
 */
function raidTarget(
  band: Band, victimId: number, rob: boolean, ctx: RaidContext
): Building | null {
  let plunder: Building | null = null;
  let plunderWorth = 0;
  let damage: Building | null = null;
  let damageWorth = 0;

  for (const building of ctx.buildings) {
    if (building.ownerBandId !== victimId) continue;
    if (!building.complete || building.ruined) continue;
    // The same category `sabotage` itself accepts, so that a party is never
    // sent at something the verb will refuse on arrival: a standing
    // structure, fields included since M11 phase 17c.
    // Fields included since M11 phase 17c: ruining one tramples the crop.
    if (!isStructure(building.def)) continue;
    const dx = building.centerX - band.homeX;
    const dy = building.centerY - band.homeY;
    if (Math.sqrt(dx * dx + dy * dy) > RAID_RANGE) continue;
    if (!ctx.sameRegion(band.homeX, band.homeY, building.centerX, building.centerY)) continue;

    // Biggest granary, by what it could hold rather than by what it does:
    // capacity is a fact about the building, which anybody can see, and
    // contents are a fact about the band that owns it, which nobody here
    // has been told.
    if (rob && building.def.storage >= RAID_GRANARY && building.def.storage > plunderWorth) {
      plunderWorth = building.def.storage;
      plunder = building;
    }
    if (building.def.workTicks > damageWorth) {
      damageWorth = building.def.workTicks;
      damage = building;
    }
  }
  return plunder ?? damage;
}

/**
 * Need-based raids use the proposing person's place memory. A scout's sight
 * cannot authorize a raid by bandmates who never learned where the resource
 * is; the instigator, party and chief's assent are resolved below.
 */
function considerNeedRaid(
  band: Band, members: Person[], chief: Person, ctx: RaidContext, outcastBandId: number | undefined, state: RaidState
): void {
  /**
   * What a band counts as "at home" when asking whether it has something: the
   * inner half of its ground. The whole `TERRITORY_RADIUS` was measured first
   * and never fired once across the matrix — forty tiles in every direction
   * holds nearly everything on these islands — and the half is also where a
   * frightened band actually works (`RANGE_FLOOR`, phase 14b). Flint a day's
   * round trip away is flint a band does not have.
   */
  const NEAR_GROUND = state.territoryRadius / 2;
  const needed = neededKinds(members);
  let best: { node: ResourceNode; victimId: number; distance: number; instigator: Person } | null = null;
  const leaders = members.filter(person => !person.isChild && person.captiveOf === null &&
    person.order === null && state.fitToTravel(person) &&
    (person.id === chief.id || person.distanceTo(chief) <= 24)).sort((a, b) => a.id - b.id);
  for (const person of leaders) {
    const missing = needed.filter(kind => !person.placeMemory.records('resource:' + kind).some(place =>
      place.amount > 0 && Math.hypot(place.x - band.homeX, place.y - band.homeY) <= NEAR_GROUND));
    for (const other of ctx.bandRelations.touching(band.id)) {
      if (other === band.id || other === outcastBandId) continue;
      if (ctx.bandRelations.standing(band.id, other) >= NEED_RAID_STANDING) continue;
      for (const kind of missing) {
        const place = person.placeMemory.nearest('resource:' + kind, band.homeX, band.homeY,
          record => record.amount > 0 && ctx.territoryOwnerAt(record.x, record.y) === other,
          RAID_RANGE);
        if (!place) continue;
        const distance = Math.hypot(place.x - band.homeX, place.y - band.homeY);
        if ((best && distance >= best.distance) || !ctx.sameRegion(band.homeX, band.homeY, place.x, place.y)) continue;
        const node = ctx.nodeHash.findNearest(place.x, place.y, MAP_CELL_REACH,
          n => n.kind === kind && !n.depleted && ctx.territoryOwnerAt(n.x, n.y) === other);
        if (node && raidUrge(person, members, other, ctx, true) >= ctx.motivation.raidUrge) {
          best = { node, victimId: other, distance, instigator: person };
        }
      }
    }
  }
  if (!best) {
    telemetry.count('raid_for_need_nowhere');
    return;
  }

  state.raidConsidered.set(band.id, ctx.day);
  telemetry.count('raid_proposed');
  const approval = raidUrge(chief, members, best.victimId, ctx, true) +
    ctx.authority(best.instigator, chief, 'gather');
  const leader = approval >= ctx.motivation.raidUrge ? chief : best.instigator;
  telemetry.count(leader === chief ? 'raid_approved' : 'raid_rejected_by_chief');
  const party = warParty(leader, members, ctx.relationships, RAID_PARTY_MAX);
  if (party.length + 1 < RAID_QUORUM) {
    telemetry.count('raid_never_raised');
    return;
  }
  telemetry.count('raid_called');
  telemetry.count('raid_for_need');
  telemetry.count('raid_for_need_' + best.node.kind);
  let joined = 0;
  for (const member of party) {
    if (!state.fitForOrders(leader, member)) continue;
    if (ctx.command(leader, member, 'gather', { nodeId: best.node.id })) joined++;
  }
  telemetry.count('raid_joined', joined);
  ctx.command(leader, leader, 'gather', { nodeId: best.node.id });

  const what = t(ITEMS[best.node.itemId]?.label ?? best.node.itemId).toLowerCase();
  const victim = state.bandName(best.victimId);
  leader.chronicle.push({
    tick: ctx.tick,
    ageDays: leader.age,
    text: t("led a party onto the {band}'s ground for {what}", { band: victim, what }),
    kind: 'did',
  });
  ctx.onInsight(leader, t("leads a party onto the {band}'s ground for {what}", { band: victim, what }),
    'setback');
}
