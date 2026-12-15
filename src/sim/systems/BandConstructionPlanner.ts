/** Band construction planning, extracted without changing scheduling or state ownership. */
import type { Band } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import type { BandContext } from './BandSystem.ts';
import { BUILDINGS, isTrap, isStation, isStationFor, isField, isEarthwork, isHeap, isHerd, isWell, type Building, type BuildingDef } from '../entities/Building.ts';
import { SOW_SEED } from '../entities/Field.ts';
import { EARTH_UNIT, digTool, earthworkWorkRefusal } from '../core/Earth.ts';
import { itemCapacityFor } from '../core/Carry.ts';
import { canWork } from '../knowledge/Ore.ts';
import { knowsPoisonous } from '../core/Macros.ts';
import { CANAL_IRRIGATION_RADIUS, isFieldIrrigated } from '../entities/Irrigation.ts';
import { RECIPES, recipeTechPower } from '../entities/Recipe.ts';
import { techPower, type Tech } from '../knowledge/Tech.ts';
import { moistureClassOf } from '../world/ResourceProfile.ts';
import { telemetry } from '../core/Telemetry.ts';

type ConstructionContext = Pick<BandContext, 'buildings' | 'rng' | 'place' | 'personById' | 'world' | 'buildingHash' | 'freshShoreHash' | 'day' | 'tick' | 'abandonSite' | 'constructionSupply'>;

/** Hostile cross-band deeds that can give a witnessed band a security reason to dig. */
const SECURITY_INCIDENTS = new Set(['theft', 'sabotage', 'assault', 'murder', 'abduction']);
/** The same salience floor used by Memory's existing gossip readers. */
const SECURITY_MEMORY_SALIENCE = 0.15;

/**
 * How full a band's stores must be before another is worth digging.
 *
 * The old rule counted *pits*, not what was in them, so a band with three empty
 * storage pits planned a fourth. An empty pit is proof you do not need another.
 */
const STORE_PRESSURE = 0.6;

/**
 * Days a site can go with no work done and nothing delivered before the band
 * gives up on it.
 *
 * Without this, `underway >= MAX_SITES` deadlocks the planner behind a hut
 * nobody will ever haul timber to: the band is permanently "already building"
 * and never marks out the windbreak it actually needs.
 */
const STALE_SITE_DAYS = 6;

/**
 * How many traps one band will set. M8.1, mechanism 3.
 *
 * Small, and not because traps are expensive. Each one is a walk somebody has to
 * take to empty it, `Brain` scores that walk against foraging on distance, and a
 * ring of eight snares round a camp is a band that spends its day collecting
 * instead of a band that eats better.
 */
const TRAPS_PER_BAND = 3;

/**
 * Plots one band will break. See the field branch in `planBuildings` for why
 * this is a small fixed number rather than one scaled by how many mouths there
 * are: sowing and reaping are two walks a season, and the work is what runs
 * out, not the ground.
 */
const FIELDS_PER_BAND = 2;

/**
 * Pens one band will raise. One, deliberately, unlike traps and fields: a pen
 * is a single herd that grows on its own, and a second pen is a second herd to
 * split a fixed grazing pressure between rather than a second helping of food
 * — the plan's table gives herding one building, not a line of them.
 */
const PENS_PER_BAND = 1;

/**
 * Wells one band will sink. One: it answers "is the shore close?" and a
 * second does not answer it any harder — `Brain.findWater` already picks
 * whichever of the well and the natural shore is nearer, so once a band has
 * one, a second only matters if the band's camp drifts far enough from the
 * first that it stops being the nearer choice, which this project leaves for
 * a band to notice on its own rather than planning for in advance.
 */
const WELLS_PER_BAND = 1;


/** Sites a band will have underway at once. */
const MAX_SITES = 2;

/**
 * How full a band's granaries are, 0-1, from a list already filtered to
 * one band's completed stores.
 *
 * Shared between `planBuildings`, which asks whether another is worth
 * digging, and `considerTerritory`'s reading of how much an intrusion
 * should sting — the same formula rather than two, so the two questions
 * cannot quietly answer differently the day either one is retuned.
 */
function pantryPressureOf(stores: Building[]): number {
  const capacity = stores.reduce((sum, b) => sum + b.def.storage, 0);
  if (capacity === 0) return 0;
  const used = stores.reduce((sum, b) => sum + b.store.total, 0);
  return used / capacity;
}

/**
 * Marks out what the band is short of.
 *
 * Shelter first — cold is what actually kills people here — then somewhere to
 * put a surplus. Deliberately conservative: one site at a time, and only when
 * nothing is already half-built, so a band does not scatter a dozen abandoned
 * foundations across the valley.
 */
export function planBuildings(band: Band, members: Person[], ctx: ConstructionContext,
  chiefByBand: ReadonlyMap<number, number>, siteProgress: Map<number, { mark: number; day: number }>): void {
  const theirs = ctx.buildings.filter(b => b.ownerBandId === band.id);
  for (const site of theirs) {
    if (!site.complete && site.sponsorId === null) {
      site.sponsorId = projectSponsor(site.def.id, members, chiefByBand)?.id ?? null;
    }
  }
  dropStaleSites(theirs, ctx, siteProgress, members);

  const live = ctx.buildings.filter(b => b.ownerBandId === band.id);
  // Ground being moved is not a hut going up: it neither fills the band's
  // two site slots nor counts as a roof (M15 phase 26c).
  const underway = live.filter(b => !b.complete && !isEarthwork(b.def)).length;
  if (underway >= MAX_SITES) return;

  // Small shelters need several copies; upkeep in 14.8 is the natural limit.
  const shelterDemand = members.filter(p => p.alive && p.carriedBy === null).length;
  const roofPlaces = live.filter(b => b.def.places !== undefined && !b.ruined)
    .reduce((sum, b) => sum + (b.def.places ?? 0), 0);

  const stores = live.filter(b => b.complete && b.def.storage >= 100);
  const plannedStores = live.filter(b => !b.complete && b.def.storage >= 100).length;

  // What this band could actually raise.
  //
  // Asked of the band's own members rather than of the world's `knownTech`,
  // because knowledge is held by people: a granary is something *this* band
  // can build when *this* band has somebody who can fire clay, and it stops
  // being one when that person dies. The whole tech pillar would be a lie if
  // a band could build on the strength of a potter three valleys away.
  //
  // Before this, the three ids below were written out by hand, and the effect
  // was that **no band ever planned a granary or a longhouse in the game's
  // history**. Both sat in the build menu, correctly gated behind a real
  // technology, reachable by the player and by nobody else — which made
  // `pottery` a technology whose only declared effect never happened.
  // The cast is safe because `tech.test.ts` fails the build if any
  // `requiresTech` names something that is not a member of `TECHS` — which is
  // the check that was written after the longhouse spent its whole existence
  // gated behind a technology that did not exist.
  const buildable = Object.values(BUILDINGS).filter(def =>
    def.requiresTech === null ||
    members.some(m => techPower(m, def.requiresTech as Tech) > 0));

  let wanted: string | null = null;
  if (roofPlaces < shelterDemand) {
    telemetry.count('shelter_short', shelterDemand - roofPlaces);
    // A mud hut is warmer and holds goods, but it wants felled timber and the
    // better part of a season. A band that is *badly* short of roof — which
    // is what a population growing faster than it builds looks like — throws
    // up the cheapest roof there is instead: a quarter of the work, sticks
    // and thatch only, and the difference between a hard winter and twenty
    // funerals.
    const shelters = buildable.filter(def => def.shelter > 0.3 && def.places !== undefined);
    if (roofPlaces * 2 < shelterDemand) {
      // Generic early-roof contract: the 140-tick open windbreak is
      // cheaper than a lean-to, but is not the first *covered* shelter.
      // Prefer any real roof by capability, not by a hardcoded design id.
      const covered = shelters.filter(def => def.roofed || def.interior);
      wanted = cheapest(covered.length ? covered : shelters)?.id ?? null;
    } else {
      // The best roof they know how to raise — but nothing grander than a mud
      // hut until they have finished one, because a band whose first ever
      // structure is an eighteen-hundred-tick longhouse spends its first
      // winter under an unfinished frame.
      const proven = live.some(b => b.complete && b.def.shelter > 0.3);
      const affordable = shelters.filter(def =>
        proven || def.workTicks <= BUILDINGS.mud_hut!.workTicks);
      wanted = bestBy(affordable, def => def.shelter)?.id ?? null;
    }
  } else if (plannedStores === 0) {
    // `storage >= 100` skips the stockpile, which is bare ground and costs
    // nothing to place; a band that "built" one would never plan a real store.
    const granaries = buildable.filter(def => def.storage >= 100 && def.workTicks > 0);
    if (stores.length === 0) {
      // The first store is the cheap one, always. Being told to keep a season
      // of food in a pit you have not dug yet is worse than the pit.
      wanted = cheapest(granaries)?.id ?? null;
    } else if (pantryPressureOf(stores) > STORE_PRESSURE) {
      // Already storing, and running out of room: now the big one is worth
      // the season it costs.
      //
      // Ranked by what a store actually delivers rather than by what goes
      // into it, which since M8.1 are different numbers. A drying rack and a
      // storage pit hold the same hundred and twenty and the rack gives back
      // three times as much of it, and on a tie between equal capacities the
      // pit won simply by being declared first — so a band that knew how to
      // preserve dug five more pits across a run and never built a rack.
      wanted = bestBy(granaries, def => def.storage * (def.preserves ?? 1))?.id ?? null;
    }
  }

  // --- Traps, the third thing a band can want -----------------------------
  //
  // `planBuildings` wanted exactly two things — a roof and a pit — and both
  // `architecture.md` and `bugs.md` name the consequence: a design that is
  // neither is one no band will ever plan, however well it is gated. That is
  // how the granary and the longhouse spent their existence player-only, and a
  // trap would have been the third case.
  //
  // Third rather than first because shelter and a store are survival and a
  // trap is surplus, and a band that snares hares instead of raising a roof
  // dies in the same winter it ate well in. `TRAPS_PER_BAND` is a small
  // number: traps are cheap, and the ceiling above no longer restrains them.
  //
  // And a trap is planned only when there is nothing else to build at all —
  // not merely when nothing else is *wanted*. A band has two site slots, and
  // the first version of this branch spent them on snares while the storage
  // pit that had already been decided on was still a hole in the ground:
  // storing collapsed from 4,549 ticks to 394 across a run, and three more
  // people starved than in the same world without traps. Surplus waits behind
  // survival, and "survival" includes the pit that is half dug.
  // --- Stations, the fourth thing a band can want -------------------------
  //
  // Ahead of traps and behind shelter and a store, for the same reason the
  // trap branch gives: survival first, and a quern is not survival. Ahead of
  // traps because a station multiplies food a band already has where a trap
  // adds more of it, and the multiplier is worth having before the third
  // snare line — and because one quern serves a band for ever, so it competes
  // for a site slot exactly once.
  //
  // The band must actually have somebody who could make something at it. A
  // quern raised by a band that knows `grinding` but has never held a hazelnut
  // is still a quern, but a station nobody has a recipe for would be the
  // inert-content rule failing in the one table it is hardest to see from.
  if (!wanted && underway === 0 && stores.length > 0) {
    const stations = live.filter(b => isStation(b.def));
    const hasHearth = stations.some(b => isStationFor(b.def, 'hearth'));
    const expectsHearth = members.some(m => m.beliefs.expect('warm:hearth').value >= 0.2);
    if (!hasHearth && expectsHearth && buildable.some(def => def.id === 'hearth')) {
      wanted = 'hearth';
    }
    const missing = buildable.filter(def => isStation(def) &&
      !stations.some(existing => isStationFor(existing.def, def.id) ||
        (def.stationKind !== undefined && isStationFor(existing.def, def.stationKind))) &&
      Object.values(RECIPES).some(recipe => recipe.station !== undefined && isStationFor(def, recipe.station) &&
        members.some(m => recipeTechPower(m, recipe) > 0)));
    // Cheapest first: a band's first workshop should be the one it can finish.
    if (!wanted) wanted = cheapest(missing)?.id ?? null;
  }

  // --- A heap, which is the sixth and only exists for the fifth -----------
  //
  // Ahead of a second field and behind the first, because a band with one
  // plot and a heap keeps that plot for ever while a band with two plots and
  // no heap wears out both. Planned only where there is ground to spread it
  // on: a compost heap in a band that does not farm is the clearest possible
  // case of declared content doing nothing, and it would sit in the build
  // queue ahead of something that mattered.
  if (!wanted && underway === 0 && stores.length > 0) {
    const plots = live.filter(b => isField(b.def));
    const heaps = live.filter(b => isHeap(b.def));
    if (plots.length > 0 && heaps.length === 0) {
      wanted = buildable.find(def => isHeap(def))?.id ?? null;
    }
  }

  // --- Fields, the fifth thing a band can want ----------------------------
  //
  // Ahead of traps and behind everything else, on the same argument the trap
  // branch makes and one more of its own. A plot pays nothing for most of a
  // season and then pays a great deal, so it is the most speculative thing in
  // this list — a band that breaks ground instead of digging a pit eats
  // nothing in the meantime — and it belongs behind survival for that reason
  // alone. Ahead of traps because a harvest is several times a snare line and
  // because grain is the only food in the game that does not spoil, which is
  // what a winter is actually about.
  //
  // Two plots at most. A field is worked twice a season and left alone in
  // between, so a third is a third walk for a band that is already carrying
  // the first two through a winter — and `FIELDS_PER_BAND` is deliberately
  // the same shape as `TRAPS_PER_BAND` rather than scaled by membership,
  // because it is the *work* that is the scarce thing and not the ground.
  if (!wanted && underway === 0 && stores.length > 0) {
    const fields = live.filter(b => isField(b.def));
    if (fields.length < FIELDS_PER_BAND) {
      // Somebody has to be holding seed, or this is a band breaking ground it
      // has nothing to put in. Asked of the band rather than of the world for
      // the reason `buildable` gives: a granary is what *this* band can build.
      const hasSeed = members.some(m => m.inventory.count('grain') >= SOW_SEED);
      if (hasSeed) {
        wanted = buildable.find(def => isField(def) &&
          !fields.some(existing => existing.def.id === def.id && !existing.complete))?.id ?? null;
      }
    }
  }

  // A firsthand hostile deed gives a witnessed band a concrete reason to
  // raise one defensive ditch. Use the retained memory's existing gossip
  // floor and require a currently buildable design; no invented score or
  // probability decides whether the reason exists.
  const hasDitch = live.some(site => (site.def.earthwork?.turnOf ?? site.def.id) === 'ditch');
  const securityWitness = !wanted && underway === 0 && stores.length > 0 && !hasDitch &&
    buildable.some(def => def.id === 'ditch') && members.some(person => !person.isChild && digTool(person))
    ? findSecurityWitness(band, members, ctx)
    : null;
  if (securityWitness && placeSecurityDitch(band, securityWitness, ctx)) return;

  const hasCanal = live.some(site => (site.def.earthwork?.turnOf ?? site.def.id) === 'canal');
  const canProposeCanal = !wanted && underway === 0 && stores.length > 0 && !hasCanal &&
    buildable.some(def => (def.earthwork?.turnOf ?? def.id) === 'canal') &&
    members.some(person => !person.isChild && digTool(person));
  if (canProposeCanal && placeCanalForDryField(band, members, live, ctx)) return;

  if (!wanted && underway === 0 && stores.length > 0) {
    const traps = live.filter(b => isTrap(b.def));
    if (traps.length < TRAPS_PER_BAND) {
      const settable = buildable.filter(def => isTrap(def) &&
        !traps.some(existing => existing.def.id === def.id && !existing.complete));
      // The best catch they know how to set, which is a stable ranking with no
      // draw in it — the planner runs inside the daily pass and a tie broken
      // by an `RNG` here would shift every draw in the world.
      wanted = bestBy(settable, def => def.yields?.perDay ?? 0)?.id ?? null;
    }
  }

  // --- A pen, the seventh thing a band can want ---------------------------
  //
  // Behind traps, on the same argument the trap branch already makes: a pen
  // is surplus, not survival. One at most (`PENS_PER_BAND`), because unlike
  // a trap a pen is a single herd that grows on its own — a second pen
  // splits one grazing pressure into two rather than adding a second supply.
  if (!wanted && underway === 0 && stores.length > 0) {
    const pens = live.filter(b => isHerd(b.def));
    if (pens.length < PENS_PER_BAND) {
      wanted = buildable.find(def => isHerd(def) &&
        !pens.some(existing => existing.def.id === def.id && !existing.complete))?.id ?? null;
    }
  }

  // --- A well, the eighth and last thing a band can want ------------------
  //
  // Last, because it is the least urgent of all of them: `spawnPeople`
  // already sites every band with water in reach, so a well most often
  // shortens a walk a band could already make rather than opening one it
  // could not. Still worth having — `Brain.findWater` picks whichever of a
  // well and the shore is nearer, so a camp that has grown away from the
  // water it was founded on gets a real answer instead of a longer one.
  if (!wanted && underway === 0 && stores.length > 0) {
    const wells = live.filter(b => isWell(b.def));
    if (wells.length < WELLS_PER_BAND) {
      wanted = buildable.find(def => isWell(def) &&
        !wells.some(existing => existing.def.id === def.id && !existing.complete))?.id ?? null;
    }
  }
  if (!wanted) return;

  // A design that has to touch the shore needs a wider search and more tries:
  // `spawnPeople` sites every band with water in reach, but "in reach" is not
  // "eight tiles from the fire", and thirty draws inside a square that mostly
  // is not coastline is how a fish trap would have looked unbuildable to every
  // band in the world while being perfectly placeable by the player.
  //
  // The search widens in rings rather than scattering across the whole square,
  // and for a trap that is the difference between a mechanism and a decoration.
  // Nothing walks to a trap on its own: `Brain` scores collecting from one
  // against foraging, and proximity dominates that scorer, so a fish trap
  // sixteen tiles down the coast fills up and is never emptied again. Measured
  // across ten seeds, scattered siting left traps standing full for fifty
  // trap-days a run with people going hungry beside them, which is the
  // "starving next to a full pit" failure this project has already shipped
  // once.
  // A design that has to stand somewhere particular needs a wider search: the
  // shore for a fish trap, and open ground with something left in it for a
  // plot. Both widen in rings rather than scattering, and for a field that is
  // the difference between a mechanism and a decoration for the same reason
  // the paragraph above gives about traps — nothing walks to a field on its
  // own, `Brain` scores reaping against foraging, and proximity dominates
  // that scorer. A plot eight tiles from the fire gets reaped; a plot twenty
  // tiles away ripens, stands its week and is lost.
  const placement = BUILDINGS[wanted]?.placement;
  const tries = placement ? 80 : 30;
  for (let attempt = 0; attempt < tries; attempt++) {
    const reach = placement ? 5 + Math.floor(attempt / 16) * 4 : 8;
    const x = Math.round(band.homeX + ctx.rng.range(-reach, reach));
    const y = Math.round(band.homeY + ctx.rng.range(-reach, reach));
    const sponsor = projectSponsor(wanted, members, chiefByBand);
    const placed = ctx.place(wanted, x, y, band.id, sponsor?.id ?? null);
    if (placed) {
      telemetry.count('band_planned_' + wanted);
      return;
    }
  }
  // Worth counting rather than passing over in silence: a band that wants a
  // trap it can never site is the only way this branch fails, and the counter
  // is the difference between finding that out and guessing at it.
  telemetry.count('band_could_not_site_' + wanted);
}

/** The lowest-id living adult who remembers a salient, firsthand attack on this band. */
function findSecurityWitness(band: Band, members: Person[], ctx: ConstructionContext): Person | null {
  for (const person of [...members].sort((a, b) => a.id - b.id)) {
    if (!person.alive || person.isChild) continue;
    for (const memory of person.memory.all()) {
      if (!memory.firsthand || memory.victimBandId !== band.id ||
          memory.salience < SECURITY_MEMORY_SALIENCE || !SECURITY_INCIDENTS.has(memory.type)) continue;
      const actor = ctx.personById(memory.actorId);
      if (actor && actor.bandId !== band.id) return person;
    }
  }
  return null;
}

/** Places one defensive ditch in a stable ring around camp without consuming the planner RNG. */
function placeSecurityDitch(band: Band, sponsor: Person, ctx: ConstructionContext): boolean {
  const homeX = Math.round(band.homeX);
  const homeY = Math.round(band.homeY);
  for (let radius = 5; radius <= 8; radius++) {
    for (let y = homeY - radius; y <= homeY + radius; y++) {
      for (let x = homeX - radius; x <= homeX + radius; x++) {
        if (Math.max(Math.abs(x - homeX), Math.abs(y - homeY)) !== radius) continue;
        const site = ctx.place('ditch', x, y, band.id, sponsor.id);
        if (!site) continue;
        telemetry.count('band_planned_defensive_ditch');
        return true;
      }
    }
  }
  telemetry.count('band_could_not_site_defensive_ditch');
  return false;
}

/**
 * Finds a band's driest actively growing field in the existing barren
 * moisture class, then marks a freshwater-fed canal if its fixed line can
 * reach that field. The field's living sponsor is the person who noticed the
 * need; normal proposal/backer and work gates handle the rest.
 */
function placeCanalForDryField(band: Band, members: Person[], live: Building[], ctx: ConstructionContext): boolean {
  const world = ctx.world;
  const buildingHash = ctx.buildingHash;
  const shoreHash = ctx.freshShoreHash;
  if (!world || !buildingHash || !shoreHash) return false;

  let driest: { field: Building; moisture: number } | null = null;
  for (const field of live) {
    if (!field.complete || field.ruined || !isField(field.def) || field.crop?.stage !== 'growing' ||
        isFieldIrrigated(field, world, buildingHash)) continue;
    const fieldSponsor = ctx.personById(field.sponsorId ?? -1);
    if (!fieldSponsor?.alive || fieldSponsor.isChild || fieldSponsor.bandId !== band.id ||
        !members.includes(fieldSponsor)) continue;
    let moisture = 0;
    let tiles = 0;
    for (let dy = 0; dy < field.def.height; dy++) {
      for (let dx = 0; dx < field.def.width; dx++) {
        const x = field.x + dx;
        const y = field.y + dy;
        if (!world.inBounds(x, y)) continue;
        moisture += world.moisture[world.index(x, y)] ?? 0;
        tiles++;
      }
    }
    if (tiles === 0) continue;
    const mean = moisture / tiles;
    // Class zero is already the world generator's named barren/driest class;
    // this reuses that boundary instead of inventing an irrigation threshold.
    if (moistureClassOf(mean) !== 0) continue;
    if (!driest || mean < driest.moisture || (mean === driest.moisture && field.id < driest.field.id)) {
      driest = { field, moisture: mean };
    }
  }
  if (!driest) return false;

  const sponsor = ctx.personById(driest.field.sponsorId ?? -1)!;

  // A 7-tile canal can bring water to an adjacent field within the reader's
  // existing three-tile reach. Query the shore hash around the field rather
  // than scanning the world's water or shore arrays.
  const canalSpan = Math.max(BUILDINGS.canal!.width, BUILDINGS.canal!.height) - 1;
  const radius = canalSpan + CANAL_IRRIGATION_RADIUS +
    Math.hypot(driest.field.def.width, driest.field.def.height);
  const shores = shoreHash.queryRadius(driest.field.centerX, driest.field.centerY, radius)
    .filter(tile => world.isFreshShore(tile.x, tile.y) && world.isWalkable(tile.x, tile.y) &&
      !world.isWater(tile.x, tile.y))
    .sort((a, b) => {
      const da = (a.x - driest!.field.centerX) ** 2 + (a.y - driest!.field.centerY) ** 2;
      const db = (b.x - driest!.field.centerX) ** 2 + (b.y - driest!.field.centerY) ** 2;
      return da - db || a.y - b.y || a.x - b.x;
    });
  const directions = [
    { dx: 1, dy: 0, id: 'canal' }, { dx: -1, dy: 0, id: 'canal' },
    { dx: 0, dy: 1, id: 'canal_ns' }, { dx: 0, dy: -1, id: 'canal_ns' },
  ];
  for (const shore of shores) {
    const ordered = [...directions].sort((a, b) => {
      const towardA = (driest!.field.centerX - shore.x) * a.dx + (driest!.field.centerY - shore.y) * a.dy;
      const towardB = (driest!.field.centerX - shore.x) * b.dx + (driest!.field.centerY - shore.y) * b.dy;
      return towardB - towardA;
    });
    for (const direction of ordered) {
      const def = BUILDINGS[direction.id]!;
      const span = Math.max(def.width, def.height) - 1;
      const anchorX = shore.x + Math.min(0, direction.dx * span);
      const anchorY = shore.y + Math.min(0, direction.dy * span);
      let reachesField = false;
      const tiles: { x: number; y: number }[] = [];
      for (let i = 0; i <= span && !reachesField; i++) {
        const x = shore.x + direction.dx * i;
        const y = shore.y + direction.dy * i;
        tiles.push({ x, y });
        for (let dy = 0; dy < driest.field.def.height && !reachesField; dy++) {
          for (let dx = 0; dx < driest.field.def.width; dx++) {
            const fx = driest.field.x + dx;
            const fy = driest.field.y + dy;
            if ((x - fx) ** 2 + (y - fy) ** 2 <= CANAL_IRRIGATION_RADIUS ** 2) {
              reachesField = true;
              break;
            }
          }
        }
      }
      if (!reachesField || !canalCarriesFreshwater(
        shore, tiles, driest.field, ctx, def
      )) continue;
      const site = ctx.place(direction.id, anchorX, anchorY, band.id, sponsor.id);
      if (!site) continue;
      telemetry.count('band_planned_canal_for_dry_field');
      return true;
    }
  }
  telemetry.count('band_could_not_site_canal_for_dry_field');
  return false;
}

/** Checks the actual cut depth against an adjacent freshwater surface through the field-facing run. */
function canalCarriesFreshwater(
  shore: { x: number; y: number }, tiles: { x: number; y: number }[],
  field: Building, ctx: ConstructionContext, def: BuildingDef
): boolean {
  const world = ctx.world!;
  const depth = (def.earthwork?.depth ?? 0) * EARTH_UNIT;
  const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  let surface: number | null = null;
  for (const [dx, dy] of neighbours) {
    const waterX = shore.x + dx;
    const waterY = shore.y + dy;
    if (!world.isWater(waterX, waterY)) continue;
    // Match floodFrom's fixed first-source rule. A mixed estuary bank whose
    // first adjacent source is salt must not be promised as an irrigation canal.
    if (!world.isFreshWater(waterX, waterY)) return false;
    const index = world.index(waterX, waterY);
    surface = world.waterKind?.[index] === 1 && world.waterSurface
      ? world.waterSurface[index]!
      : world.waterLevel;
    break;
  }
  if (surface === null) return false;
  for (const tile of tiles) {
    if (world.heightAt(tile.x, tile.y) - depth >= surface - 1e-9) break;
    for (let dy = 0; dy < field.def.height; dy++) {
      for (let dx = 0; dx < field.def.width; dx++) {
        const fx = field.x + dx;
        const fy = field.y + dy;
        if ((tile.x - fx) ** 2 + (tile.y - fy) ** 2 <= CANAL_IRRIGATION_RADIUS ** 2) return true;
      }
    }
  }
  return false;
}

/** The least work of a set of designs. Ties go to the first, which is stable. */
function cheapest(designs: BuildingDef[]): BuildingDef | null {
  return bestBy(designs, def => -def.workTicks);
}

/**
 * The person whose current needs best explain why this band wants the design.
 *
 * This is intentionally a stable ranking with no random draw: construction
 * planning runs in the daily pass, and an extra draw here would move the
 * shared forest stream. The richer belief and possession motives can refine
 * this once persuasion reads them; the first sponsor must at least have a
 * legible reason to care about the project.
 */
function projectSponsor(defId: string, members: Person[], chiefByBand: ReadonlyMap<number, number>): Person | null {
  let best: Person | null = null;
  let bestScore = -Infinity;
  for (const person of members) {
    if (person.isChild || !person.alive) continue;
    const score = defId === 'hearth'
      ? person.needs.cold * person.beliefs.expect('warm:hearth').value
      : defId === 'storage_pit' || defId === 'granary' || defId === 'drying_rack'
        ? Math.max(0, 1 - person.inventory.total / 20) * 100
        : defId === 'mud_hut' || defId === 'windbreak' || defId === 'longhouse'
          ? person.needs.cold + Math.max(0, -person.mood.security)
          : person.needs.hunger + person.needs.cold;
    if (score > bestScore || (score === bestScore && person.id < (best?.id ?? Infinity))) {
      best = person;
      bestScore = score;
    }
  }
  const chiefId = chiefByBand.get(members[0]?.bandId ?? -1);
  return best ?? members.find(person => person.id === chiefId) ?? null;
}

/**
 * The highest-ranked design, or null for an empty set.
 *
 * Deliberately free of any random draw: the planner runs inside the daily
 * pass and a tie broken by an RNG here would shift every subsequent draw in
 * the world, which is the seed contract `architecture.md` is built on.
 */
function bestBy(
  designs: BuildingDef[],
  rank: (def: BuildingDef) => number
): BuildingDef | null {
  let best: BuildingDef | null = null;
  let bestRank = -Infinity;
  for (const def of designs) {
    const value = rank(def);
    if (value > bestRank) {
      bestRank = value;
      best = def;
    }
  }
  return best;
}

/**
 * #187/#200: a living, uncarried member with an explicit site target can
 * keep an NPC-origin site active before the next physical delivery. A past
 * sponsor/backer or an unrelated errand is not evidence of live work.
 * Preserve the existing player and valid interrupted-order contract.
 * Autonomous routes do not gain resumable manual orders here.
 */
const SITE_WORK_ACTIONS = new Set(['build', 'haul', 'dig', 'pile', 'gather', 'gather_for_site']);

/**
 * Necessary physical conditions, not another AI scorer or a pathfinder.
 * A named but immediately impossible NPC action must not renew an idle
 * foundation. Keep the executor's actual material and tool predicates.
 */
function canContinueNpcSiteWork(person: Person, site: Building, ctx: ConstructionContext): boolean {
  const needsEarthwork = site.earth !== null && (site.def.earthwork !== undefined || !site.earthDone);
  switch (person.action) {
    case 'build':
      return needsEarthwork ? earthworkWorkRefusal(person, site) === null :
        site.materialsReady || site.wants(person.inventory);
    case 'haul':
      return site.wants(person.inventory);
    case 'dig':
    case 'pile':
      if (!site.earth) return false;
      // A completed storage-pit excavation hands off to ordinary building.
      return needsEarthwork ? earthworkWorkRefusal(person, site) === null :
        site.materialsReady || site.wants(person.inventory);
    case 'gather':
    case 'gather_for_site': {
      const supply = ctx.constructionSupply;
      const node = person.targetNodeId === null ? undefined : supply?.nodeById(person.targetNodeId);
      return !!supply && !!node && !node.depleted && site.stillNeeds(node.itemId) > 0 &&
        canWork(person, node.kind) && !knowsPoisonous(person, node.itemId) &&
        person.carrying < person.carryCapacity &&
        person.inventory.count(node.itemId) < itemCapacityFor(person, supply.carry, node.itemId);
    }
    default:
      return false;
  }
}

function hasSiteWork(site: Building, members: readonly Person[], ctx: ConstructionContext): boolean {
  return members.some(person => {
    if (!person.alive || person.carriedBy !== null || person.bandId !== site.ownerBandId) return false;
    if (person.targetBuildingId === site.id && SITE_WORK_ACTIONS.has(person.action) &&
        (person.isPlayer || canContinueNpcSiteWork(person, site, ctx))) return true;
    // Existing time-bounded interrupted manual orders retain their contract.
    const pending = person.resume;
    return pending !== null && pending.expiresAt >= ctx.tick && pending.buildingId === site.id &&
      SITE_WORK_ACTIONS.has(pending.action);
  });
}

/**
 * Forgets sites nobody is working on.
 *
 * A site counts as moving if work has gone in or materials have arrived. One
 * that has done neither for `STALE_SITE_DAYS` is a foundation in a field, and
 * holding a build slot open for it stops the band from planning anything
 * else.
 */
function dropStaleSites(theirs: Building[], ctx: ConstructionContext,
  siteProgress: Map<number, { mark: number; day: number }>, members: readonly Person[]): void {
  for (const site of theirs) {
    if (site.complete || site.playerPlaced) {
      // A site the player marked out is theirs to cancel (`cancelConstruction`),
      // never the planner's: the player may be away fetching timber for far
      // longer than `STALE_SITE_DAYS`, and a foundation that vanished while
      // they were gone, with no word, read as NPCs cancelling their build.
      siteProgress.delete(site.id);
      continue;
    }
    // Digging is work too: a silo's hollow moves `earth`, not `progress`, and
    // a site whose lifts were not counted would be dropped as stale half dug.
    // (An earthwork mirrors its tiles into `progress`; adding them again only
    // makes the mark move, which is all it has to do.)
    const dug = site.earth?.reduce((sum, tile) => sum + tile.progress, 0) ?? 0;
    const mark = site.progress + site.delivered.total + dug;
    const seen = siteProgress.get(site.id);
    if (!seen || seen.mark !== mark || hasSiteWork(site, members, ctx)) {
      siteProgress.set(site.id, { mark, day: ctx.day });
      continue;
    }
    if (ctx.day - seen.day < STALE_SITE_DAYS) continue;

    siteProgress.delete(site.id);
    telemetry.count('site_abandoned');
    ctx.abandonSite(site);
  }
}

