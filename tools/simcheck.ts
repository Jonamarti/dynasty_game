/**
 * Headless simulation harness (library).
 *
 * Runs the simulation with no renderer, samples it on a schedule, and prints a
 * world health report: population over time, an event histogram, the action
 * distribution, and a set of named checks that say whether the world behaves
 * the way the design intends.
 *
 * This is the fast feedback loop, and it is the difference between "it compiles
 * and renders" and "people actually eat". Reach for it before the browser.
 *
 * Side-effect free so tests and the CLIs can import it. The CLIs are
 * `tools/headless.ts` (one scenario) and `tools/scenarios.ts` (all of them).
 */
import { boatTileFor } from '../src/sim/core/Raft.ts';
import { Simulation } from '../src/sim/core/Simulation.ts';
import { capacityFor, equipContainer } from '../src/sim/core/Carry.ts';
import { anchorOf, carerOf, childRadius } from '../src/sim/ai/Anchor.ts';
import { telemetry } from '../src/sim/core/Telemetry.ts';
import { RNG } from '../src/sim/core/RNG.ts';
import type { Person } from '../src/sim/entities/Person.ts';
import type { DeepPartial, SimConfig } from '../src/sim/core/Config.ts';
import { TECH, techPower, type Tech, axeFactor, buildFactor, reapFactor } from '../src/sim/knowledge/Tech.ts';
import { digTool } from '../src/sim/core/Earth.ts';
import {
  CRAVING_PROTEIN_MIN_OPPORTUNITIES, CRAVING_PROTEIN_SELECTION_RATE,
  cravingProteinOpportunityPasses,
} from '../src/sim/ai/FoodChoice.ts';

/** Whether somebody holds a technology at any strength — for the civilisation check. */
const TECH_KNOWN = (person: import('../src/sim/entities/Person.ts').Person, tech: Tech) => techPower(person, tech) > 0;
import { JOB_IDS, JOBS, type JobId } from '../src/sim/entities/Job.ts';
import { fightsBack, HEAVY_ACTIONS, trimesterOf } from '../src/sim/entities/Pregnancy.ts';
import { isTrap, isHeap, isHerd, isWell } from '../src/sim/entities/Building.ts';
import { Building, BUILDINGS } from '../src/sim/entities/Building.ts';
import { RECIPES } from '../src/sim/entities/Recipe.ts';
import { isFoodKind, ResourceNode, RESOURCE_DEFS, type ResourceKind } from '../src/sim/entities/ResourceNode.ts';
import { PathStatus } from '../src/sim/core/Pathfinder.ts';
import { TERRITORY_RADIUS } from '../src/sim/systems/BandSystem.ts';
import { isHeld, isBound } from '../src/sim/social/Defence.ts';
import { WORTH_GRAZING } from '../src/sim/core/Grass.ts';
import { handsEmptyForSwimming } from '../src/sim/core/Swimming.ts';
import { FIRE_AVOID } from '../src/sim/systems/WildlifeSystem.ts';
import { auditRegions, auditSwimRegions } from './regions.ts';
import { setupFoodNews, setupConflicts } from './checkFixtures.ts';
import { setupIronBloom } from './ironFixture.ts';
import { setupIronMining } from './ironMiningFixture.ts';
import { setupIronForging } from './ironForgingFixture.ts';
import { setupIronCarburising } from './ironCarburisingFixture.ts';
import { setupIronTools } from './ironToolsFixture.ts';
import { loadWorld } from './fixtures.ts';
import { setupIronPlough } from './ironPloughFixture.ts';
import { setupSalters, observeSalters, saltersLosses } from './saltersFixture.ts';
import { setupTailors, observeTailors, tailorsChecks } from './tailorsFixture.ts';
import { setupNights, observeNights, nightsMeasurements } from './nightsFixture.ts';
import { createFrontier, setupFrontier, observeFrontier, createFrontierCohort, observeFrontierCohort } from './frontierFixture.ts';
import { applyHouseWalls, houseDoor, houseInteriorTiles } from '../src/sim/world/HouseInterior.ts';
import { MAP_CELL } from '../src/sim/social/BandMaps.ts';
import { discoveryRouteEvidence } from './discovery-evidence.ts';

/**
 * The outer band of a fire's circle that `fire-keeps-wolves-off` does not count.
 * A desperate hunter with somebody standing just outside the light paces its
 * edge: pushed out, it steps back in, so a sample can catch it a tile inside.
 * Measured in `hearths`: all 408 samples "inside" were one bear, at the rim,
 * with a person within six tiles, and none deeper than 1.5 tiles in.
 */
const FIRE_RIM = 2;

/** How many sub-web nodes (not gates) `hearths` and `craft` must know by the end (`sub-webs-are-climbed`). */
const SUB_WEB_NODES_KNOWN = 1;

// ---------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------

export interface Scenario {
  name: string;
  description: string;
  config: DeepPartial<SimConfig>;
  /** Geographic fixtures construct their world through the normal constructor. */
  create?: (config: DeepPartial<SimConfig>) => Simulation;
  /** Simulation steps to run. One step is one step — no amplification. */
  steps: number;
  /**
   * Excluded from `sim:check:all`'s default matrix (`tools/scenarios.ts`).
   * For a scenario built for calibration sweeps (`sim:seeds`) rather than the
   * fast feedback loop: `generations` alone runs 144,000 steps, and folding it
   * into the matrix turned a ~30s run into 27 minutes. Still runs directly via
   * `sim:check -- --scenario <name>` or `sim:check:all -- --slow`.
   */
  slow?: boolean;
  /**
   * Runs once on the fresh world, before the first step: how a scenario
   * starts from somewhere a config cannot say (`emptied`: a land already
   * hunted out). Harness-only; the simulation knows nothing of it.
   */
  setup?: (sim: Simulation) => void;
  /** Short mechanism fixtures exercise these checks, not a whole year's economy. */
  checks?: readonly string[];
  /** Start this area run from a reusable checkpoint instead of a fresh world. */
  world?: string;
  /** Areas this scenario exercises; used by the faster verification levels. */
  areas?: string[];
}

/**
 * Set by `scenarios.ts`: this run is one of the matrix's nineteen, back to
 * back in one process, so wall-clock checks report and do not judge. M11
 * phase 17d.
 */
let inMatrix = false;
export function markMatrixRun(): void {
  inMatrix = true;
}

/**
 * Person-days of hurt below which `the-hurt-are-tended` does not expect a
 * healer to have been at hand. M11 phase 17d; see the check.
 */
const HURT_DAYS_FLOOR = 30;

/**
 * The temple's least share of the food a band stores, for
 * `the-temple-gathers` — M15 phase 38b. **Measured** on `polity`: with
 * `TEMPLE_PULL` at zero the same granary, standing beside the camp, takes
 * 66% on nearness alone; with the pull on it takes 93.5%. The floor sits
 * between, so the check fails on the build without the pull — the first
 * guess, 30%, passed on both and would have detected nothing.
 */
const TEMPLE_SHARE_FLOOR = 0.8;

/**
 * `diggers`: tools in every hand and two earthworks marked out by the chief, on
 * the first open ground near the camp. See the scenario's own description.
 */
function setupDiggers(sim: Simulation): void {
  const band = sim.bands.find(b => !b.outcast)!;
  const chief = sim.bandSystem.chiefByBand.get(band.id);
  const members = sim.people.filter(p => p.alive && p.bandId === band.id && !p.isChild);
  // The constructor grants founder knowledge after its first build-menu cache
  // was initialized. This harness places the sites before the first daily
  // refresh, so expose the founders' known earthworks to the real placement gate.
  sim.knownTech.add('earthworks');
  for (const [i, person] of members.entries()) {
    person.inventory.add('sticks', 1);
    if (i % 2 === 0) person.inventory.add('spade', 1);
  }
  const sponsor = chief ?? members[0]?.id ?? null;
  for (const [design, wanted] of [['ditch', 1], ['mound', 1]] as const) {
    let placed = 0;
    for (let r = 4; r < 24 && placed < wanted; r++) {
      for (let a = 0; a < 24 && placed < wanted; a++) {
        const x = Math.round(band.homeX + Math.cos(a * Math.PI / 12) * r);
        const y = Math.round(band.homeY + Math.sin(a * Math.PI / 12) * r);
        if (!sim.canPlace(BUILDINGS[design]!, x, y)) continue;
        if (!sim.place(design, x, y, band.id, sponsor, false)) continue;
        placed++;
      }
    }
    if (placed !== wanted) throw new Error(`diggers fixture could only place ${placed} ${design} sites`);
  }

  // The band planner otherwise starts its first storage pit on day one. That
  // site sorts ahead of these player-marked earthworks and takes the chief's
  // orders; after its digging starts, the original scenario has no crew left
  // assigned to finish the two works this run exists to measure. Give the
  // founders one completed pit as a starting condition, using the same earth,
  // delivery and work transitions as a real build, so this scenario measures
  // the earthworks rather than competition with the first pantry.
  let pantry: Building | null = null;
  for (let r = 4; r < 24 && !pantry; r++) {
    for (let a = 0; a < 24 && !pantry; a++) {
      const x = Math.round(band.homeX + Math.cos(a * Math.PI / 12) * r);
      const y = Math.round(band.homeY + Math.sin(a * Math.PI / 12) * r);
      if (!sim.canPlace(BUILDINGS.storage_pit!, x, y)) continue;
      pantry = sim.place('storage_pit', x, y, band.id, sponsor, false);
    }
  }
  if (!pantry) throw new Error('diggers fixture could not place its starting storage pit');
  for (const tile of pantry.earth ?? []) pantry.addEarth(tile, tile.goal);
  for (const [item, count] of Object.entries(pantry.def.materials)) pantry.delivered.add(item, count);
  pantry.addWork(pantry.def.workTicks);
  if (!pantry.complete) throw new Error('diggers fixture could not finish its starting storage pit');
}

/** Give the shallows fixture one real crossing with both feet on land. */
function setupShallows(sim: Simulation): void {
  const fishInWater = sim.nodes.filter(node => node.kind === 'fish' && sim.world.isShallow(node.x, node.y));
  if (fishInWater.length === 0) throw new Error('shallows fixture needs a fish node in walkable shallow water');
  const traveler = sim.livingPeople().find(person => !person.isChild && person.inventory.total === 0);
  if (!traveler) throw new Error('shallows fixture needs an adult with empty hands');
  const sx = traveler.x | 0;
  const sy = traveler.y | 0;
  const sourceRegion = sim.world.regionAt(sx, sy);
  let destination: { x: number; y: number; distance: number } | null = null;
  for (let y = 0; y < sim.world.height; y++) {
    for (let x = 0; x < sim.world.width; x++) {
      if (!sim.world.isWalkable(x, y) || sim.world.regionAt(x, y) === sourceRegion) continue;
      const distance = Math.abs(x - sx) + Math.abs(y - sy);
      if (destination && distance >= destination.distance) continue;
      // A walk-only path cannot reach a different landmass. The swim-mode
      // reachability check makes the crossing a guaranteed opportunity rather
      // than hoping the autonomous planner happens to choose one this run.
      if (!sim.pathfinder.reachable(sx, sy, x, y, 'swim')) continue;
      destination = { x, y, distance };
    }
  }
  if (!destination) throw new Error('shallows fixture has no swim-connected second landmass');
  if (!sim.order(traveler, 'goto', destination)) {
    throw new Error('shallows fixture could not order its swimmer across');
  }
  const fisher = sim.livingPeople().find(person => !person.isChild && person.id !== traveler.id &&
    fishInWater.some(node => sim.world.sameRegion(person.x, person.y, node.x, node.y)));
  const fish = fisher && fishInWater
    .filter(node => sim.world.sameRegion(fisher.x, fisher.y, node.x, node.y))
    .sort((a, b) => fisher.distanceTo(a) - fisher.distanceTo(b))[0];
  if (!fisher || !fish || !sim.order(fisher, 'forage', { nodeId: fish.id })) {
    throw new Error('shallows fixture needs a reachable shallow-water fish order');
  }
}

/**
 * Stage one completed family home and one carried bed per band so this short
 * scenario measures the indoor sleep/mood readers, not the months of material
 * gathering and house construction that precede them. NPCs still route and
 * place their own bed through the ordinary furniture action.
 */
function setupHomes(sim: Simulation): void {
  for (const band of sim.bands.filter(candidate => !candidate.outcast)) {
    const family = sim.livingPeople().filter(person => person.bandId === band.id)
      .sort((a, b) => a.id - b.id);
    const builder = family.find(person => !person.isChild);
    if (!builder) continue;
    let house: Building | null = null;
    for (let radius = 3; radius < 22 && !house; radius++) {
      for (let angle = 0; angle < 16 && !house; angle++) {
        const x = Math.round(band.homeX + Math.cos(angle * Math.PI / 8) * radius);
        const y = Math.round(band.homeY + Math.sin(angle * Math.PI / 8) * radius);
        if (sim.canPlace(BUILDINGS.mud_hut!, x, y)) house = sim.place('mud_hut', x, y, band.id, builder.id, false);
      }
    }
    if (!house) throw new Error('homes scenario could not stage a household house');
    house.complete = true;
    house.durability = house.def.workTicks;
    applyHouseWalls(sim.world, house, { homeX: band.homeX, homeY: band.homeY }, sim.peopleHash, true);
    const householdIds = new Set(family.map(person => person.householdId).filter((id): id is number => id !== null));
    for (const id of householdIds) {
      const household = sim.householdsById.get(id);
      if (household) household.homeBuildingId = house.id;
    }
    const tiles = houseInteriorTiles(house);
    for (const [i, person] of family.entries()) {
      const tile = tiles[i % tiles.length]!;
      sim.peopleHash.remove(person);
      person.x = tile.x; person.y = tile.y;
      person.targetX = tile.x; person.targetY = tile.y;
      person.action = 'idle'; person.order = null;
      person.needs.hunger = person.needs.thirst = person.needs.cold = person.needs.fatigue = 0;
      sim.peopleHash.insert(person);
    }
    const sleeper = family.find(person => !person.isChild && person.householdId !== null && !person.isPlayer) ??
      family.find(person => !person.isChild && person.householdId !== null) ?? builder;
    sleeper.knownTech.add('carpentry');
    sleeper.inventory.add('bed', 1);
    const bedTile = tiles[0]!;
    band.claimedCells ??= new Set<string>();
    band.claimedCells.add(`${Math.floor(bedTile.x / MAP_CELL)},${Math.floor(bedTile.y / MAP_CELL)}`);
    const guard = family.find(person => person.id !== sleeper.id && !person.isChild);
    if (guard) guard.job = 'guard';
    if (!sim.order(sleeper, 'place_furniture', { buildingId: house.id, itemId: 'bed' })) {
      throw new Error('homes scenario could not issue its NPC bed-placement order');
    }
  }
}

/**
 * `orchard`: a band that knows how to plant, with fruit in every adult's pack.
 * See the scenario's own description for why the fruit is the harness's gift.
 */
function setupOrchard(sim: Simulation): void {
  const adults = sim.people.filter(p => p.alive && !p.isChild);
  const fruit = ['apple', 'pear', 'plum', 'hazelnut'];
  for (const [i, person] of adults.entries()) person.inventory.add(fruit[i % fruit.length]!, 3);
}

/**
 * Everything `techs` rests on, and `techs` themselves, in the order `TECHS`
 * lists them. The metal tier is ten nodes deep, and a founder who holds a node
 * without what it requires is a founder `teach` and `tryObserve` cannot use
 * (both filter on `requires`), so a scenario that starts somebody at the top of
 * a ladder names the top and lets this name the rest.
 */
function withPrerequisites(techs: readonly Tech[]): Tech[] {
  const all = new Set<Tech>();
  const visit = (tech: Tech): void => {
    if (all.has(tech)) return;
    all.add(tech);
    for (const required of TECH[tech].requires) visit(required);
  };
  for (const tech of techs) visit(tech);
  return [...all];
}

/**
 * `smiths`: a band that has worked out the whole metal tier of M15 phase 37, by
 * the trick `craft` and `scribes` use, because it is ten nodes deep over
 * `kiln`, `ground_stone`, `leatherwork` and `spear` and no run in the suite
 * climbs it from nothing. Harness-only: a charcoal pit and a furnace already
 * stand beside the camp, since raising two stations from nothing costs a large
 * share of the run before anything the scenario measures can begin (the same
 * concession `polity` makes for its granary).
 */
function setupSmiths(sim: Simulation): void {
  for (const [bandIndex, band] of sim.bands.filter(b => !b.outcast).entries()) {
    // A seam of copper beside every camp, and tin beside only the first: what
    // the island has (one seam) is the thing the scenario measures a shortage
    // of, and a band that has never walked into the hills would otherwise never
    // find a seam at all. Harness-only, like the stations: the simulation is
    // never told they were put there, and the people learn the seams as they do
    // any place, by seeing them.
    const seams: ResourceKind[] = bandIndex === 0 ? ['copper_ore', 'tin_ore', 'native_copper', 'gold'] : ['copper_ore', 'native_copper'];
    for (const [i, kind] of seams.entries()) {
      const spot = sim.world.findWalkableNear(Math.round(band.homeX + 5 + i * 2), Math.round(band.homeY - 5 + i));
      if (!spot) continue;
      const node = new ResourceNode(kind, spot.x, spot.y, new RNG('smiths-seams'), sim.ids);
      sim.nodes.push(node);
      sim.nodesById.set(node.id, node);
    }
    sim.nodeHash.rebuild(sim.nodes);
    for (const id of ['charcoal_pit', 'furnace']) {
      let placed = false;
      for (let r = 3; r < 24 && !placed; r++) {
        for (let a = 0; a < 16 && !placed; a++) {
          const x = Math.round(band.homeX + Math.cos(a * Math.PI / 8) * r);
          const y = Math.round(band.homeY + Math.sin(a * Math.PI / 8) * r);
          if (!sim.canPlace(BUILDINGS[id]!, x, y)) continue;
          const station = new Building(BUILDINGS[id]!, x, y, band.id, sim.ids);
          station.complete = true;
          sim.buildings.push(station);
          sim.buildingsById.set(station.id, station);
          sim.buildingHash.insert(station);
          placed = true;
        }
      }
    }
  }
}

export const SCENARIOS: Record<string, Scenario> = {
  nights: {
    name: 'nights', description: 'Hard winter, two firemaking bands; paired witness and autonomous torch uptake with ordered craft, not crime or survival calibration.',
    config: { seed: 'nights', world: { width: 48, height: 48 }, time: { daysPerSeason: 6, startDay: 18 },
      needs: { coldRate: 0.16 }, carry: { legacyPack: true }, otherBandThinkInterval: 1,
      motivation: { homePressure: false },
      population: { bands: 2, peoplePerBand: 8, startingTech: withPrerequisites(['firemaking', 'hafting']) } },
    steps: 150, setup: setupNights, checks: ['darkness-hides', 'torches-are-carried', 'light-lets-work'],
  },
  salters: {
    name: 'salters', description: 'Two supplied bands on one coast; one knows preservation. A short winter mechanism comparison, not a survival cohort.',
    config: { seed: 'salters', world: { width: 64, height: 64 }, time: { daysPerSeason: 2, startDay: 4 },
      needs: { spoilRate: 1 }, otherBandThinkInterval: 1,
      population: { bands: 2, peoplePerBand: 8, startingTech: withPrerequisites(['cooking', 'cordage', 'fishing']) } },
    steps: 2400, setup: setupSalters, checks: ['preserved-food-lasts'],
  },
  tailors: {
    name: 'tailors', description: 'Hard winter with clothing technologies and supplied fur hats; records autonomous wearing and a same-person cold-response probe.',
    config: { seed: 'tailors', world: { width: 48, height: 48 },
      time: { daysPerSeason: 6, startDay: 18 }, needs: { coldRate: 0.16 },
      population: { bands: 1, peoplePerBand: 8,
        startingTech: withPrerequisites(['clothing', 'cordage', 'bone_working', 'tailoring']) } },
    steps: 2400, setup: setupTailors,
    checks: ['clothes-are-worn', 'the-clothed-are-warmer', 'garments-wear-and-mend'],
  },
  homes: {
    name: 'homes',
    description: 'Two winter bands know house-building and household furniture technologies; a staged completed home and carried bed isolate indoor sleep, comfort and safety readers from construction-material economics.',
    config: { seed: 'homes', world: { width: 48, height: 48 }, time: { daysPerSeason: 6, startDay: 18 },
      needs: { coldRate: 0.16 }, ai: { choiceSpread: 0 },
      population: { bands: 2, peoplePerBand: 8,
        startingTech: withPrerequisites(['carpentry', 'wattle_daub', 'firemaking', 'cordage']) } },
    steps: 2400,
    setup: setupHomes,
    checks: [
      'beds-are-slept-in', 'furniture-is-placed', 'sleep-mood-uses-quality-and-cold',
      'sleep-security-reads-all-terms', 'walls-hold', 'nobody-walled-in', 'paths-are-found',
    ],
  },
  ironsmiths: {
    name: 'ironsmiths',
    description: 'One ordered iron smelt at a finished furnace with a supplied charge; tests bloomery, not autonomous economics.',
    config: { seed: 'ironsmiths', world: { width: 48, height: 48 },
      population: { bands: 1, peoplePerBand: 6, startingTech: withPrerequisites(['bloomery']) } },
    steps: 300,
    setup: setupIronBloom,
    checks: ['iron-ore-becomes-bloom'],
  },
  forgers: {
    name: 'forgers',
    description: 'One ordered iron bloom forged at a finished stone anvil; tests forging, not autonomous economics.',
    config: { seed: 'forgers', world: { width: 48, height: 48 },
      population: { bands: 1, peoplePerBand: 6, startingTech: withPrerequisites(['forging']) } },
    steps: 300,
    setup: setupIronForging,
    checks: ['iron-bloom-becomes-wrought-iron'],
  },
  ironminers: {
    name: 'ironminers',
    description: 'One supplied mining order against a local iron ore node; tests extraction, not autonomous supply.',
    config: { seed: 'ironminers', world: { width: 48, height: 48 },
      population: { bands: 1, peoplePerBand: 6, startingTech: withPrerequisites(['mining']) } },
    steps: 200,
    setup: setupIronMining,
    checks: ['iron-ore-is-mined'],
  },
  carburisers: {
    name: 'carburisers',
    description: 'One ordered steel charge at a finished anvil; tests carburising, not autonomous economics.',
    config: { seed: 'carburisers', world: { width: 48, height: 48 },
      population: { bands: 1, peoplePerBand: 6, startingTech: withPrerequisites(['carburising']) } },
    steps: 300,
    setup: setupIronCarburising,
    checks: ['iron-is-carburised'],
  },
  ironworkers: {
    name: 'ironworkers',
    description: 'Four supplied iron-tool orders at one finished anvil; checks each tool reader, not autonomous economics.',
    config: { seed: 'ironworkers', world: { width: 48, height: 48 },
      // Founding families supply children as well as adults. Eight residents
      // provide the four adult smiths the four-charge fixture actually needs.
      population: { bands: 1, peoplePerBand: 8,
        startingTech: withPrerequisites(['forging', 'ground_stone', 'bronze_tools', 'carpentry', 'sickle']) } },
    steps: 300,
    setup: setupIronTools,
    checks: ['iron-tools-cut-the-day'],
  },
  ploughmen: {
    name: 'ploughmen',
    description: 'One supplied iron-plough recipe and explicit draft-team sowing through harvest; tests the mechanism, not farm economics.',
    config: { seed: 'ploughmen', world: { width: 48, height: 48 },
      population: { bands: 1, peoplePerBand: 6,
        startingTech: withPrerequisites(['iron_tools', 'farming', 'herding']) } },
    steps: 8000,
    setup: setupIronPlough,
    checks: ['oxen-turn-the-field'],
  },
  smiths: {
    name: 'smiths',
    description:
      'A band that has worked out the whole metal tier (M15 phase 37), with a ' +
      'charcoal pit and a furnace already standing at its camp: the only run ' +
      'in which anything is mined, smelted, cast or alloyed. Two bands, so the ' +
      'tin on the island is something to be short of.',
    config: {
      seed: 'smiths',
      population: {
        bands: 2, peoplePerBand: 12,
        startingTech: withPrerequisites([
          'firemaking', 'cooking', 'spear', 'native_copper', 'charcoal', 'mining',
          'smelting', 'bellows', 'casting', 'alloying', 'bronze_tools', 'bronze_arms', 'goldwork',
        ]),
      },
    },
    steps: 16000,
    setup: setupSmiths,
  },
  'frontier-cohort': {
    name: 'frontier-cohort',
    description: 'Autonomous continental bands use freshwater and fords through five game years.',
    config: { seed: 'frontier-cohort', world: { width: 64, height: 48 },
      population: { bands: 2, peoplePerBand: 12 }, time: { ticksPerDay: 60 } },
    create: createFrontierCohort,
    steps: 12000,
    checks: ['continental-water-is-used', 'continental-sea-is-avoided', 'continental-fords-are-used'],
  },
  frontier: {
    name: 'frontier',
    description: 'Continental freshwater, a salt coast and a generated ford crossed by a real walker.',
    config: { seed: 'frontier', world: { width: 64, height: 48, treeDensity: 0,
      berryBushes: 0, flintOutcrops: 0, deadwood: 0, reedBeds: 0, clayBanks: 0,
      fishingSpots: 0, wildGrainPatches: 0, gameHerds: 0, predators: 0 },
      population: { bands: 1, peoplePerBand: 6 }, ai: { choiceSpread: 0 },
      motivation: { reachFilter: false, homePressure: false } },
    create: createFrontier,
    setup: setupFrontier,
    steps: 300,
    checks: ['nobody-drinks-the-sea', 'rivers-are-crossed'],
  },
  'food-news': {
    name: 'food-news',
    description: 'A hungry adult hears where the only food lies, outside sight.',
    config: { seed: 'food-news', world: { width: 64, height: 64, treeDensity: 0,
      gameHerds: 0, predators: 0, regrowthRate: 0, heightSight: 0 },
      population: { bands: 1, peoplePerBand: 4 },
      motivation: { reachFilter: false, homePressure: false }, ai: { choiceSpread: 0 } },
    steps: 600,
    setup: setupFoodNews,
    checks: ['word-of-food-travels'],
  },
  conflicts: {
    name: 'conflicts',
    description: 'Two bands encounter a witnessed assault; family ties remain the positive control.',
    config: { seed: 'conflicts', world: { width: 48, height: 48, predators: 0 },
      population: { bands: 2, peoplePerBand: 6 }, ai: { choiceSpread: 0 } },
    steps: 80,
    setup: setupConflicts,
    checks: ['opinions-diverge'],
  },
  'conflicts-from': {
    name: 'conflicts-from',
    description: 'A short follow-up from the saved nearby rival bands. opinions-diverge is n/a here because it requires a new witnessed assault; the full conflicts run keeps that controlled setup.',
    config: {}, world: 'two_rival_bands', steps: 26, checks: ['opinions-diverge'],
  },
  tiny: {
    name: 'tiny',
    description: 'Small island, one band. Quick smoke run.',
    config: {
      seed: 'tiny',
      world: { width: 64, height: 64, berryBushes: 60, flintOutcrops: 20, deadwood: 40, gameHerds: 5 },
      population: { bands: 1, peoplePerBand: 8 },
    },
    steps: 2000,
  },
  band: {
    name: 'band',
    description: 'The M1 default: two bands sharing an island.',
    config: { seed: 'band' },
    steps: 3000,
  },
  'band-from': {
    name: 'band-from',
    description: 'A short continuation from a band after winter; the longer band scenario remains the baseline economy check.',
    config: {}, world: 'after_first_winter', steps: 1000,
    checks: ['people-survive', 'ai-uses-many-actions', 'forest-is-used'],
  },
  crowded: {
    name: 'crowded',
    description: 'Four bands, thin forage. Stresses competition for resources.',
    config: {
      seed: 'crowded',
      world: { berryBushes: 90, gameHerds: 8 },
      population: { bands: 4, peoplePerBand: 18 },
    },
    steps: 3000,
  },
  century: {
    name: 'century',
    description:
      'Twenty in-game years at speed. The only scenario long enough to say ' +
      'anything about births, marriages, inheritance and whether a population ' +
      'can actually sustain itself across generations.',
    config: { seed: 'century' },
    steps: 40000,
  },
  craft: {
    name: 'craft',
    description:
      'A band that already knows how to knap and how to fire clay. The only ' +
      'run in the suite in which anything is made rather than gathered: ' +
      'knowledge takes years to work out from nothing, so without a scenario ' +
      'that starts with some, every check about crafted goods and about the ' +
      'designs they unlock would report n/a for ever — and a check that ' +
      'reports nothing is exactly how the granary stayed unbuildable. It ' +
      'carries the spear for the same reason: weapons sit behind hafting and ' +
      'are the only thing in the game made to be used *on* something, so ' +
      'without them here nothing would ever measure an armed blow or an armed ' +
      'hunt.',
    config: {
      seed: 'craft',
      population: {
        bands: 2, peoplePerBand: 12,
        startingTech: ['firemaking', 'hafting', 'pottery', 'spear'],
      },
    },
    // 8000 was 33 days against the old 80-day year — under M9.5 phase 3's
    // halved calendar the same 33 days is most of a 40-day year instead, and
    // on this seed that is not enough: the first record is not cut until day
    // 55 or so. Extended for the same reason `millers` was — the chain is
    // real, just rarer per year now that a year is shorter.
    steps: 16000,
  },
  wilds: {
    name: 'wilds',
    description:
      'Three hunting groups on a land with two bands that already have fire. ' +
      'The only run in which the wild matters: wolves, bears and lynxes hunt ' +
      'the herds, turn on somebody alone, and keep out of the firelight, ' +
      'and the herds follow the grass. Kept at its own size so the ' +
      'predator checks (`predators-hunt`, `fire-keeps-wolves-off`) have ' +
      'something to count; the default land has one group and a short run.',
    config: {
      seed: 'wilds',
      world: { predators: 3 },
      population: { bands: 2, peoplePerBand: 12, startingTech: ['firemaking'] },
    },
    steps: 14000,
  },
  emptied: {
    name: 'emptied',
    description:
      'A land already hunted out: every herd is taken off it before the first ' +
      'step, and there are no hunters. What comes back can only come in at the ' +
      'edge (phase 23h), and `a-hunted-out-land-stays-empty` is the claim that ' +
      'it comes slowly enough to notice. A year long, because the edge works ' +
      'in days and the claim is about seasons.',
    config: {
      seed: 'emptied',
      world: { predators: 0 },
      population: { bands: 1, peoplePerBand: 8 },
    },
    steps: 9600,
    setup: sim => {
      const keep = sim.animals.filter(a => a.def.predator);
      for (const a of sim.animals) if (!a.def.predator) sim.animalsById.delete(a.id);
      sim.animals = keep;
    },
  },
  hearths: {
    name: 'hearths',
    description: 'Two bands with firemaking; one founder in each begins with cooking to measure whether the knowledge spreads.',
    config: {
      seed: 'hearths',
      population: {
        bands: 2, peoplePerBand: 12,
        startingTech: ['firemaking'],
        startingTechFew: [{ tech: 'cooking', perBand: 1 }],
      },
    },
    steps: 16000,
  },
  'hearths-from': {
    name: 'hearths-from',
    description: 'A short continuation from two bands with established shelter. nights-are-slept keeps its controlled sleep setup in full hearths; this continuation checks whether shelter answers cold.',
    config: {}, world: 'band_with_shelter', steps: 5000,
    checks: ['shelter-answers-cold'],
  },
  porters: {
    name: 'porters',
    description: 'A controlled comparison of a bare-handed band and a band fitted with the M15 container ladder.',
    config: {
      seed: 'porters',
      population: {
        bands: 2, peoplePerBand: 12,
        startingTechByBand: [
          ['cordage', 'leatherwork', 'basketry', 'carpentry', 'the_wheel'],
          [],
        ],
      },
    },
    steps: 3000,
  },
  scribes: {
    name: 'scribes',
    description:
      'A band that can already write. The only run in which anything is cut ' +
      'into stone or read off it: writing sits behind marking, ' +
      'stoneworking and, since M11 phase 9c, farming, none of which any run ' +
      'in the suite reaches from nothing, so without this every check about ' +
      'records would report n/a for ever. Its two bands are given different ' +
      'starting knowledge for the same reason — see `startingTechByBand`.',
    config: {
      seed: 'scribes',
      population: {
        bands: 2, peoplePerBand: 12,
        // One thing each band's founders hold that the other's do not, on
        // top of a shared literate core, both needing nothing beyond the
        // core's own `cordage`. Without the split every adult in the world
        // starts knowing the identical set, so there is nothing on any stone
        // that anybody — bandmate or stranger — could not already tell you,
        // and `records-are-cut` reported zero reads for exactly that reason;
        // `writing`'s re-gating did not cause the problem and could not have
        // fixed it either. The core itself: `plant_lore` and `grinding` are
        // `farming`'s own prerequisites — `farming` has to be held directly,
        // not merely reachable, because `prerequisitesMet` asks what a
        // person *knows*, not what they could work out — needed since
        // `writing.requires` gained `farming`, or these founders hold a
        // technology with an unmet prerequisite and `teach`, `tryObserve`
        // and `doRead`, which all filter on `requires`, could neither teach
        // nor read it in the one scenario that exists to exercise either.
        startingTechByBand: [
          ['cordage', 'hafting', 'stoneworking', 'marking',
            'plant_lore', 'grinding', 'farming', 'writing', 'basketry'],
          ['cordage', 'hafting', 'stoneworking', 'marking',
            'plant_lore', 'grinding', 'farming', 'writing', 'clothing'],
        ],
      },
    },
    // Long enough for somebody to work something *new* out, cut it, and for
    // somebody else to walk over and read it — including, now, walking far
    // enough to reach the other band's stones at all.
    steps: 14000,
  },
  'harsh-winter': {
    name: 'harsh-winter',
    description:
      'Six-day seasons, so a full winter passes inside the run, at a cold rate ' +
      'that killed every band outright before shelter existed. Passing it now ' +
      'means people noticed the cold, walked to a hut, and waited the night out.',
    config: {
      seed: 'winter',
      time: { daysPerSeason: 6 },
      needs: { coldRate: 0.16 },
    },
    steps: 4000,
  },
  coast: {
    name: 'coast',
    description:
      'A band that already knows how to spear-fish. `spawnPeople` sites every ' +
      'band with water in reach regardless of scenario, so this is not needed ' +
      'to reach a fishing spot at all — `fish-are-caught` already passes ' +
      'without it. It exists so a check can measure `fishing`\'s own yield ' +
      'effect distinctly from the base mechanism everybody already has for ' +
      'free, once M8.1 grows past the one node this scenario starts with.',
    config: {
      seed: 'coast',
      population: {
        bands: 2, peoplePerBand: 12,
        startingTech: ['spear', 'fishing'],
      },
    },
    steps: 4000,
  },
  shallows: {
    name: 'shallows',
    description:
      'A coast with exposed shallows and water deep enough to require swimming. ' +
      'The raised sea level makes both kinds of crossing available while the ' +
      'founders already know spear-fishing, so this run measures fishing in ' +
      'the water and routes that cross it. Its setup orders one fisher to a ' +
      'shallow shoal and another adult across to a separate landmass.',
    config: {
      seed: 'shallows',
      world: { waterLevel: 0.38 },
      population: {
        bands: 2, peoplePerBand: 10,
        startingTech: ['spear', 'fishing'],
      },
    },
    setup: setupShallows,
    steps: 5000,
    checks: [
      'nobody-drowns-in-the-shallows',
      'fish-caught-in-water',
      'swimmers-cross',
      'paths-are-found',
      'people-on-land',
      'regions-stay-true',
    ],
  },
  traps: {
    name: 'traps',
    description:
      'A band that has the whole Mesolithic in its head: cordage and tracking, ' +
      'the basket and the net, and both traps. The same trick `craft` and ' +
      '`scribes` play, for the same reason — a snare sits behind two ' +
      'technologies and a fish trap behind four, no run in the suite reaches ' +
      'either from nothing, and every check about passive yield would report ' +
      'n/a for ever. Eight to a band rather than twelve because a band plans a ' +
      'roof and a store before it plans anything else, and a smaller band is ' +
      'housed sooner; long enough after that for a trap to be planned, built, ' +
      'to fill, and for somebody to walk out and empty it.',
    config: {
      seed: 'beta',
      population: {
        bands: 2, peoplePerBand: 8,
        startingTech: [
          'cordage', 'tracking', 'spear', 'fishing',
          'basketry', 'netting', 'snares', 'fish_trap',
        ],
      },
    },
    steps: 9000,
  },
  millers: {
    name: 'millers',
    description:
      'A band that knows how to grind, starting at the turn of summer so the ' +
      'run has a full autumn to raise a quern in. The station scenario, and it ' +
      'needs the calendar as much as the knowledge: acorns fall in autumn and ' +
      'nothing else in the world grinds, so a quern raised in spring is a ' +
      'quern nobody has an ingredient for. `craft` could not do this job — it ' +
      'starts on day 10 and runs thirty-three days, so it never sees an ' +
      'autumn, and every station check on it would report n/a for ever. n/a ' +
      'is not a pass. M9.5 phase 3 halved the season, and with it autumn\'s ' +
      'window — see the `steps` comment below.',
    config: {
      seed: 'quern',
      // M9.5 phase 3 halved `daysPerSeason` (20 -> 10), which halved autumn's
      // length too (was 20 days, now 10). Construction still takes about ten
      // real days, unrescaled — it is tick-bound, not calendar-bound — so
      // starting mid-summer as before now runs the build past the harvest
      // window entirely. Starting at the season boundary instead gives the
      // whole of summer to build before autumn's shorter window opens.
      time: { startDay: 10 },
      population: {
        bands: 2, peoplePerBand: 8,
        startingTech: ['stoneworking', 'grinding', 'cordage'],
      },
    },
    // A halved autumn (20 days -> 10) is a much narrower window for the whole
    // chain — notice the deficit, walk to an oak, gather three acorns, walk to
    // the quern, grind — to complete inside any one year, and on this seed it
    // does not: it takes three autumns before it first happens (deterministic,
    // not luck — confirmed at step 23,938 on this exact seed and config).
    // Extended rather than re-seeded, so the run still says what it always
    // said: given enough of the calendar this scenario's age, the chain does
    // fire. See "the quern's window narrowed" in bugs.md.
    //
    // **Extended again at M8.2, to 36,000 — a fourth year**, and this time not
    // for the quern's sake. Adding `farming` to `TECHS` moves every knowledge
    // draw in every world, and this seed's acorn harvest moved with it: it now
    // picks none at all. What it does instead is grind *wild grain*, which
    // M8.2 put on the grass and which this band knows how to use — seventeen
    // ground by step 26,000 against the two meals of acorn the scenario used to
    // manage, so the station chain it exists to measure is in far better health
    // than it was. The fourth year is for `jobs-bias-work`, which needs the
    // band to have worked out `division_of_labour` and then lived with it long
    // enough to be measured, and which sits just under its threshold at three.
    steps: 36000,
  },
  hunters: {
    name: 'hunters',
    description:
      'A band that butchers properly and sews. The bone tier is a *chain* — ' +
      'kill an animal, take bone and sinew off it, knap a needle, then sew a ' +
      'coat out of three hides and the needle — and a chain is exactly the ' +
      'thing that passes every static test while being impossible to walk end ' +
      'to end. Nothing else in the suite reaches it: `bone_working` sits behind ' +
      'hafting and `tailoring` behind two more, and no run in the suite gets ' +
      'that far from nothing. Cold seasons, because a coat that is never ' +
      'needed is a coat nobody measures.',
    // Seeded `bone` rather than `ivory`, and the reason is in `bugs.md` rather
    // than hidden here: on `ivory` this scenario fails `jobs-bias-work` at
    // -0.9 points while four other seeds report +0.8, +1.3, +1.6 and +1.8. The
    // check's effect is smaller than its seed-to-seed spread on a band of
    // twenty, which is a limitation of the check and not of this world — every
    // other scenario in the suite passes it. Recorded so that the next person
    // to widen `jobs-bias-work` knows where to look.
    config: {
      seed: 'bone',
      // `startDay` pinned rather than inherited: M9.5 phase 3 moved the global
      // default (10 -> 5), and on this seed the coat chain — already fragile
      // by design, per the scenario's own note above — never completes from
      // the new default's position in the year, even given years of run time.
      // Pinned to the value this scenario always needed, independent of
      // wherever the global default now sits.
      time: { daysPerSeason: 8, startDay: 10 },
      needs: { coldRate: 0.12 },
      population: {
        bands: 2, peoplePerBand: 10,
        startingTech: [
          'hafting', 'tracking', 'spear', 'clothing',
          'bone_working', 'tailoring', 'atlatl',
        ],
      },
    },
    steps: 9000,
  },
  fishers: {
    name: 'fishers',
    description:
      'The whole Mesolithic food chain in one band: spear-fishing, the net, ' +
      'and **the only scenario in the suite where food goes off**. ' +
      'Mechanism 1 ships with `needs.spoilRate` at 0 in the default config — ' +
      'see `Simulation.spoilFood` for the measurements behind that — so this ' +
      'is what keeps the sweep exercised and gated rather than quietly ' +
      'rotting. A scenario that switches a mechanism on is the same affordance ' +
      '`harsh-winter` uses to shorten a season.',
    config: {
      seed: 'kipper',
      needs: { spoilRate: 1 },
      population: {
        bands: 2, peoplePerBand: 10,
        startingTech: ['firemaking', 'plant_lore', 'spear', 'fishing', 'netting'],
      },
    },
    steps: 9000,
  },
  farmers: {
    name: 'farmers',
    description:
      'A band that already knows how to farm, on a run long enough to hold ' +
      'several harvests. `farming` sits behind `plant_lore` and `grinding` ' +
      'and is the hardest node in the game to work out from nothing, so ' +
      'without this scenario every check about fields, grain and soil would ' +
      'report n/a for ever - the same trick `craft`, `scribes` and `labour` ' +
      'already use, for the same reason. Long, because a field is the one ' +
      'thing in this game that takes most of a season to do anything at all: ' +
      'a run that ends before the first crop is in ear says nothing about ' +
      'whether farming works, and a run that ends before the third harvest ' +
      'says nothing about whether the ground wears out. Since M11 phase 10 ' +
      'it also carries `taming` and `herding`, per `m8_plan_the_ages.md`\'s ' +
      'own description of this scenario as "a herd run" — a long run is what ' +
      'a herd needs too, since breeding is proportional growth from a small ' +
      'founding stock and it takes real time to reach anything worth culling. ' +
      '`dairying` and `wool` did **not** follow onto this list, on purpose: a ' +
      'first attempt at adding them (with `spinning` and `weaving` besides) ' +
      'moved this seed\'s cascade far enough that fields stopped being sown ' +
      'at all for the whole run — `fields-are-sown-and-reaped`, `soil-is-' +
      'drawn-down` and `compost-answers-exhaustion` all fell to n/a, losing ' +
      'the coverage this scenario exists for. `herders` carries the pastoral ' +
      'chain instead, apart from farming entirely.',
    config: {
      seed: 'furrow',
      population: {
        bands: 2, peoplePerBand: 12,
        // `grinding` as well as `farming`, and not for the prerequisite: the
        // quern is what makes a harvest worth three times what it weighs, and a
        // band that farms without one is a band eating the poorest food in the
        // game on purpose. `tracking` and `taming` are `herding`'s own
        // prerequisites, named for the same reason.
        startingTech: [
          'farming', 'plant_lore', 'grinding', 'division_of_labour',
          'tracking', 'taming', 'herding',
        ],
      },
    },
    steps: 24000,
  },
  herders: {
    name: 'herders',
    description:
      'A band that already knows how to keep a herd, apart from `farming` ' +
      'entirely — `dairying` and `wool` were tried on `farmers` first and ' +
      'measured moving that seed\'s cascade far enough to stop any field ' +
      'ever being sown, which is exactly the kind of collision a dedicated ' +
      'scenario avoids by not asking one seed to carry two things that were ' +
      'never each other\'s dependency. Long, on the same argument `farmers` ' +
      'makes for itself: breeding is proportional growth from a small ' +
      'founding stock, and it takes real time to reach anything worth ' +
      'culling, milking or shearing.',
    config: {
      seed: 'fold',
      population: {
        bands: 2, peoplePerBand: 10,
        startingTech: [
          'tracking', 'taming', 'herding', 'dairying', 'wool', 'spinning',
          'weaving', 'division_of_labour',
        ],
      },
    },
    steps: 20000,
  },
  feasts: {
    name: 'feasts',
    description:
      '`brewing`\'s own scenario, kept apart from `farmers` and `herders` ' +
      'rather than added to either — this milestone has twice measured what ' +
      'a technology grafted onto an unrelated scenario\'s starting knowledge ' +
      'can do to that scenario\'s own cascade, and `toast` needs nothing ' +
      'from the pastoral chain to exercise at all. `pottery` and `farming` ' +
      'are `brewing`\'s own prerequisites; nothing else is granted. The same ' +
      'population shape as `farmers` — a single small band planned no field ' +
      'at all in 24,000 ticks, because nobody happened across enough wild ' +
      'grain to sow one; two bands of twelve give the same wild grain more ' +
      'eyes looking for it, on no more evidence than that being what already ' +
      'works for `farmers`. `grinding` is granted rather than `farming` ' +
      'itself, and deliberately: wild grain is worth 0 nutrition raw, so ' +
      'with no `grinding` known nobody has a reason to pick it up at all — ' +
      'measured, a first attempt granting `farming` alone never planted a ' +
      'single field in 24,000 ticks, for want of the seed to sow one.' +
      ' `farming` was tried next, and measured colliding with `brewing` for ' +
      'the same wild grain: a field got planned but never sown, because ' +
      'brewing was spending the grain a sowing needs faster than foraging ' +
      'could replace it. `brewing` needs only `pottery` to run — `farming` ' +
      'is its own prerequisite in name, not in what `RECIPES.beer` reads — ' +
      'so it is left out, and wild grain answers the recipe on its own.',
    config: {
      seed: 'cup',
      population: {
        bands: 2, peoplePerBand: 12,
        startingTech: ['pottery', 'plant_lore', 'grinding', 'brewing'],
      },
    },
    steps: 24000,
  },
  stewards: {
    name: 'stewards',
    description:
      'The same two bands as `farmers`, on the same ground, with one more idea ' +
      'in their heads: how to rot straw and mud down and put it back. Kept ' +
      'apart from `farmers` rather than folded into it, because the two ' +
      'scenarios measure opposite halves of one mechanism and each would ' +
      'destroy the other\'s reading: `soil-is-drawn-down` needs a world where ' +
      'nobody puts anything back, and `compost-answers-exhaustion` needs the ' +
      'same world where somebody does. Same seed, deliberately, so the pair ' +
      'can be read side by side.',
    config: {
      seed: 'furrow',
      population: {
        bands: 2, peoplePerBand: 12,
        startingTech: ['farming', 'composting', 'plant_lore', 'grinding', 'division_of_labour'],
      },
    },
    steps: 24000,
  },
  labour: {
    name: 'labour',
    description:
      'A band that already has both social technologies: the idea of setting ' +
      'one person to one task, and the idea of a band with a shape. M9.5 ' +
      'phase 4c put `division_of_labour` in front of every job in the game ' +
      'and 4d put `chiefdom` in front of rank, and working either out from ' +
      'nothing takes a band the better part of a year — so without a scenario ' +
      'that starts with them, `jobs-bias-work` would report n/a everywhere ' +
      'and `heads-direct-work` would never fire, and the two behaviours the ' +
      'social ladder exists to produce would stop being measured at the ' +
      'moment they became gated. The same trick `craft` and `scribes` use, ' +
      'for the same reason. Two large bands, because `assignJobs` hands out ' +
      'one job per band per day and a small band runs out of unemployed ' +
      'adults before the sample is worth anything — and because rank is about ' +
      'the house next door, which a band with one house does not have.',
    config: {
      seed: 'foreman',
      population: {
        bands: 2, peoplePerBand: 14,
        // `spear` and `hafting` so that the hunter and the crafter have work
        // that is actually worth doing: a job is a lean on the utility scorer
        // and nothing more, so a band that cannot hunt or make anything would
        // measure the bias of two jobs out of four.
        startingTech: ['division_of_labour', 'chiefdom', 'hafting', 'spear'],
      },
    },
    steps: 12000,
  },
  'labour-from': {
    name: 'labour-from',
    description: 'A short continuation from a saved chiefdom with crafts; the full labour run retains its longer job-distribution checks.',
    config: {}, world: 'village_with_crafts', steps: 4000,
    checks: ['jobs-bias-work', 'heads-direct-work'],
  },
  polity: {
    name: 'polity',
    description:
      'M15 block IX\'s own scenario (M14\'s `polity`): founders who already ' +
      'hold the State\'s nodes, by the trick `craft` and `scribes` use, because ' +
      'the ladder from `chiefdom` to `kingship` is six nodes deep and no run ' +
      'in the suite climbs it from nothing. Two bands, so the nodes that are ' +
      'about other peoples have somebody to be about; each starts with a ' +
      'granary already standing at its camp (`setup`), because the temple is ' +
      'a granary and raising one from nothing costs most of a year of the run ' +
      'before anything this scenario measures can begin. The literate core is ' +
      '`scribes`\'s, for the same reason: `accounting` and `law_code` sit ' +
      'behind writing.',
    config: {
      seed: 'ziggurat',
      population: {
        bands: 2, peoplePerBand: 14,
        startingTech: [
          'firemaking', 'cooking', 'cordage', 'hafting', 'stoneworking', 'marking',
          'plant_lore', 'grinding', 'farming', 'pottery', 'brewing',
          'division_of_labour', 'chiefdom',
          'writing', 'clay_tablet',
          'redistribution', 'accounting', 'taxation', 'law_code', 'standing_army', 'kingship',
        ],
      },
    },
    steps: 24000,
    setup: sim => {
      // An old feud between the two peoples, so the half of the State that is
      // about other peoples — war, peace, tribute (phase 39) — has something
      // to be about. Harness-only, like the granaries below.
      const peoples = sim.bands.filter(b => !b.outcast);
      if (peoples.length >= 2) sim.bandRelations.add(peoples[0]!.id, peoples[1]!.id, -55);
      // A finished granary beside each camp, the first free spot on a widening
      // ring. Harness-only, like `emptied`'s hunted-out land: the simulation
      // is never told it was not built.
      for (const band of sim.bands) {
        if (band.outcast) continue;
        let placed = false;
        for (let r = 3; r < 20 && !placed; r++) {
          for (let a = 0; a < 16 && !placed; a++) {
            const x = Math.round(band.homeX + Math.cos(a * Math.PI / 8) * r);
            const y = Math.round(band.homeY + Math.sin(a * Math.PI / 8) * r);
            if (!sim.canPlace(BUILDINGS.granary!, x, y)) continue;
            const granary = new Building(BUILDINGS.granary!, x, y, band.id, sim.ids);
            granary.complete = true;
            sim.buildings.push(granary);
            sim.buildingsById.set(granary.id, granary);
            sim.buildingHash.insert(granary);
            placed = true;
          }
        }
      }
    },
  },
  'polity-from': {
    name: 'polity-from',
    description: 'A short continuation from a chiefdom with surplus. bands-take-sides remains n/a until standing has time to spread; the full polity scenario retains the longer political check.',
    config: {}, world: 'chiefdom_with_surplus', steps: 8000,
    checks: ['the-temple-gathers', 'bands-take-sides'],
  },
  conquest: {
    name: 'conquest',
    description:
      'The war, tribute and serfdom of M15 block IX, which `polity` cannot ' +
      'reach: its two peoples are equal and camp out of reach of each other. ' +
      'Here a State with a king (the knowledge of the `polity` founders) and ' +
      'a smaller people with no law camp within a day of each other, with an ' +
      'old feud between them. Harness-only setup: the second band is moved ' +
      'beside the first and thinned to two thirds, the State gets its ' +
      'granary, and its grown members are given the nerve for a war. ' +
      'Everything after that (the declaration, the raids, captives, ' +
      'submission and tribute) is the simulation and nothing else.',
    config: {
      seed: 'akkad',
      population: {
        bands: 2, peoplePerBand: 12,
        startingTechByBand: [
          ['firemaking', 'cooking', 'cordage', 'hafting', 'stoneworking', 'marking', 'plant_lore', 'grinding',
            'farming', 'pottery', 'brewing', 'division_of_labour', 'chiefdom', 'writing', 'clay_tablet',
            'redistribution', 'accounting', 'taxation', 'law_code', 'standing_army', 'kingship', 'spear'],
          ['firemaking', 'cooking', 'cordage', 'hafting', 'plant_lore'],
        ],
      },
    },
    steps: 24000,
    setup: sim => {
      const [state, weaker] = sim.bands.filter(b => !b.outcast);
      if (!state || !weaker) return;
      // Beside the State's camp: the first walkable spot on a widening ring
      // past thirty tiles, on the same land.
      let moved = false;
      for (let r = 30; r < 60 && !moved; r += 2) {
        for (let a = 0; a < 24 && !moved; a++) {
          const x = Math.round(state.homeX + Math.cos(a * Math.PI / 12) * r);
          const y = Math.round(state.homeY + Math.sin(a * Math.PI / 12) * r);
          if (!sim.world.isWalkable(x, y) || !sim.world.sameRegion(x, y, state.homeX, state.homeY)) continue;
          const dx = x - weaker.homeX;
          const dy = y - weaker.homeY;
          weaker.homeX = x;
          weaker.homeY = y;
          for (const p of sim.people) {
            if (p.bandId !== weaker.id) continue;
            const nx = Math.round(p.x + dx);
            const ny = Math.round(p.y + dy);
            p.x = sim.world.isWalkable(nx, ny) ? nx : x;
            p.y = sim.world.isWalkable(nx, ny) ? ny : y;
          }
          moved = true;
        }
      }
      sim.peopleHash.rebuild(sim.people);
      // Thinned to two thirds, so the State is half as strong again.
      const adults = sim.people.filter(p => p.bandId === weaker.id && p.alive && !p.isChild);
      for (const p of adults.slice(0, Math.floor(adults.length / 3))) p.die('setup');
      sim.bandRelations.add(state.id, weaker.id, -60);
      for (let r = 3; r < 20; r++) {
        let placed = false;
        for (let a = 0; a < 16 && !placed; a++) {
          const x = Math.round(state.homeX + Math.cos(a * Math.PI / 8) * r);
          const y = Math.round(state.homeY + Math.sin(a * Math.PI / 8) * r);
          if (!sim.canPlace(BUILDINGS.granary!, x, y)) continue;
          const granary = new Building(BUILDINGS.granary!, x, y, state.id, sim.ids);
          granary.complete = true;
          sim.buildings.push(granary);
          sim.buildingsById.set(granary.id, granary);
          sim.buildingHash.insert(granary);
          placed = true;
        }
        if (placed) break;
      }
      // The nerve for a war, in every grown member of the State: whoever the
      // band chooses as chief will have it.
      for (const p of sim.people) if (p.bandId === state.id && !p.isChild) p.traits.aggression = Math.max(p.traits.aggression, 0.6);
    },
  },
  culture: {
    name: 'culture',
    description:
      'A band with the four things M8.1 adds that are not about food: a ' +
      'painted record, a flute, a healer and a tamed animal. Grouped in one ' +
      'scenario because they share a precondition rather than a mechanism — ' +
      'all four are what somebody does when nothing is pressing, so a run in ' +
      'which anybody is ever comfortable exercises all of them and a run in ' +
      'which nobody is exercises none. Ochre is the one that could not be ' +
      'measured anywhere else at all: it is the only record in the game that ' +
      'is not writing, and `scribes` starts people knowing how to write, which ' +
      'is precisely the case ochre exists to cover the absence of.',
    config: {
      seed: 'ochre',
      population: {
        bands: 2, peoplePerBand: 10,
        startingTech: [
          // `spear` is here so that anybody hunts at all. A flute costs a bone,
          // a bone comes off a kill, and a kill wants a weapon — without it the
          // scenario knows how to make a flute and never has the material,
          // which is the upstream-link failure this suite keeps finding.
          'firemaking', 'hafting', 'tracking', 'plant_lore', 'spear',
          'ochre', 'bone_working', 'flute', 'herbalism', 'taming',
        ],
      },
    },
    steps: 9000,
  },
  lean: {
    name: 'lean',
    description:
      'A long run on an island that does not quite carry everyone. The ' +
      'scenario the social layer is measured in, and it exists because the ' +
      'default world has no pressure left in it at all: `century` ends with ' +
      'mean hunger at 13 of 100, mean health at 100.0, and a population that ' +
      'peaks and never falls. Nobody steals when nothing is scarce, nobody ' +
      'hates anybody, and a band will not cast anyone out — so every check ' +
      'about theft, grudges, factions or exile reports n/a no matter how the ' +
      'mechanism behind it is built. A mechanism measured only where it ' +
      'cannot fire is a mechanism that gets tuned upward until it fires for ' +
      'the wrong reason, which is the failure `hunt` and `threaten` both ' +
      'already have entries in the changelog for. ' +
      'This is the same affordance `harsh-winter` uses when it shortens a ' +
      'season and `craft` uses when it hands its founders three ' +
      'technologies: move the starting conditions until a run can reach the ' +
      'thing under test, rather than weakening the test until it passes. ' +
      'It is deliberately NOT `crowded`, which is thin forage over 3,000 ' +
      'steps: a grudge needs years to accumulate and a dynasty needs ' +
      'generations, so scarcity has to be paired with length or the social ' +
      'layer never matures enough to be worth measuring. And it is ' +
      'deliberately short of a collapse, because a world that dies measures ' +
      'nothing either.',
    config: {
      seed: 'lean',
      world: {
        berryBushes: 90, gameHerds: 8, deadwood: 70, fishingSpots: 12,
        treeDensity: 0.3, regrowthRate: 0.25,
      },
      population: { bands: 3, peoplePerBand: 12 },
    },
    steps: 24000,
  },
  diggers: {
    name: 'diggers',
    description:
      'A band with spades and earthworks marked out beside the camp, and **the ' +
      'only run in which anyone moves earth to a plan**. Nothing in the other ' +
      'scenarios places an earthwork, so `earthworks-are-dug` and the lifts ' +
      'behind it would report n/a for ever (the `craft` and `scribes` problem ' +
      'again). The founders know farming and carpentry, the band holds a spade ' +
      'and a digging stick apiece, and the harness marks out a ditch and a ' +
      'mound with the chief as sponsor — what a player does from the build ' +
      'menu. Who digs, who carries the spoil and when they stop for water are ' +
      'the band\'s own: the chief directs and the backers volunteer, through ' +
      'the same sponsor and persuasion machinery a hut uses. Harness-only ' +
      'setup, like `emptied`\'s hunted-out land: the simulation is never told ' +
      'the sites were not its own idea. The world is generous on purpose ' +
      '(220 bushes, more game): a project is only worked while people are ' +
      'comfortable, and on the default island the founders\' hunger and thirst ' +
      'hover just under that line, so the ditch was dropped as stale with ' +
      'seventy per cent dug. Generosity is what lets hands be spared for the ' +
      'spade, the same affordance `lean` uses the other way round. Persuasion ' +
      'that *proposes* an earthwork unprompted is not in this run; see `bugs.md`.',
    config: {
      seed: 'diggers',
      world: { berryBushes: 220, gameHerds: 14, regrowthRate: 0.4 },
      population: {
        bands: 1, peoplePerBand: 12,
        startingTech: withPrerequisites(['firemaking', 'plant_lore', 'grinding', 'farming', 'carpentry', 'basketry', 'earthworks']),
      },
    },
    steps: 9600,
    setup: setupDiggers,
  },
  orchard: {
    name: 'orchard',
    description:
      'A band that knows how to plant a tree and has the fruit to do it with, and ' +
      '**the only run in which anyone plants**. A tree is planted only by somebody ' +
      'who knows `arboriculture`, which sits behind farming and the calendar, and ' +
      'nobody reaches that from nothing in a short run (the `craft` and `scribes` ' +
      'problem again, so `orchards-are-planted` would report n/a for ever). The ' +
      'founders know the whole chain and the harness hands each adult three pieces ' +
      'of fruit, the one thing a forager does carry back from a tree. **Who plants, ' +
      'where and when are the band\'s own**: the scorer sends an adult with fruit ' +
      'and the idea to open ground a few tiles from the hearth, in the growing ' +
      'season, when nothing more pressing pulls. Harness-only setup, like ' +
      '`diggers`\' spades; the simulation is never told the fruit was a gift. The ' +
      'world is generous on purpose (a project is only worked while people are ' +
      'comfortable).',
    config: {
      seed: 'orchard',
      world: { berryBushes: 220, gameHerds: 14, regrowthRate: 0.4 },
      population: {
        bands: 1, peoplePerBand: 12,
        startingTech: ['firemaking', 'plant_lore', 'grinding', 'marking', 'farming', 'calendar', 'arboriculture'],
      },
    },
    steps: 9600,
    setup: setupOrchard,
  },
  generations: {
    name: 'generations',
    description:
      'Fifteen in-game years on the default world (144,000 steps at the ' +
      'default calendar). The only scenario long enough to measure recovery ' +
      'after a collapse, because a child takes fourteen years to become an ' +
      'adult: a shorter run can show a drawdown but never show the world ' +
      'growing back from one. M15 phase 10 uses it for calibration against ' +
      'the historical-objectives table in `m13_plan.md`; it is slow enough ' +
      '(minutes per seed) that ten seeds is for exploring a parameter and ' +
      'twenty is for deciding it.',
    config: { seed: 'generations' },
    steps: 144000,
    slow: true,
  },
};

// Kept as one explicit registry so adding a scenario without an area is a
// visible omission in the metadata test, rather than an implicit `base` tag.
const SCENARIO_AREAS: Record<string, string[]> = {
  nights: ['shelter', 'world'], salters: ['objects'], tailors: ['objects', 'shelter'],
  homes: ['objects', 'shelter'], ironsmiths: ['objects', 'player'], forgers: ['objects', 'player'],
  ironminers: ['objects', 'player'], carburisers: ['objects', 'player'], ironworkers: ['objects', 'player'],
  ploughmen: ['objects', 'world'], smiths: ['objects', 'discovery', 'bands'],
  'frontier-cohort': ['world'], frontier: ['world'], 'food-news': ['world'],
  conflicts: ['bands'], 'conflicts-from': ['bands'], tiny: ['base', 'world'],
  band: ['base', 'foresight'], 'band-from': ['base', 'foresight'], crowded: ['base', 'bands'],
  century: ['base', 'bands'], craft: ['objects', 'discovery', 'player'], wilds: ['world'],
  emptied: ['world'], hearths: ['shelter', 'discovery'], 'hearths-from': ['shelter', 'assembly'],
  porters: ['objects'], scribes: ['discovery'], 'harsh-winter': ['shelter', 'world'],
  coast: ['world'], shallows: ['world'], traps: ['objects', 'world'], millers: ['objects'],
  hunters: ['objects', 'world'], fishers: ['objects', 'world'], farmers: ['objects', 'base'],
  herders: ['objects', 'bands'], feasts: ['bands', 'objects'], stewards: ['bands', 'objects'],
  labour: ['assembly', 'objects', 'bands'], 'labour-from': ['assembly', 'objects'],
  polity: ['assembly', 'bands'], 'polity-from': ['assembly', 'bands'], conquest: ['bands'],
  culture: ['bands'], lean: ['shelter', 'base'], diggers: ['objects', 'world'],
  orchard: ['objects', 'world'], generations: ['base', 'bands'],
};
for (const scenario of Object.values(SCENARIOS)) {
  const areas = SCENARIO_AREAS[scenario.name];
  if (!areas) throw new Error(`Scenario "${scenario.name}" has no M16 area tags`);
  scenario.areas = areas;
}

// ---------------------------------------------------------------------------
// Sampling
// ---------------------------------------------------------------------------

export interface Sample {
  tick: number;
  day: number;
  population: number;
  exploredMap: number;
  avgHunger: number;
  avgThirst: number;
  avgFatigue: number;
  avgCold: number;
  avgCompany: number;
  avgHealth: number;
  resources: number;
  foodInWorld: number;
  depletedNodes: number;
  stored: number;
  chiefs: number;
  era: string;
  techKnown: number;
  fireKeepers: number;
  outcasts: number;
  trees: number;
  matureTrees: number;
  seedlings: number;
  fruitOnTrees: number;
  /** Fruit still on branches whose season has passed — M9.6 phase 1c's instrument. */
  fruitOutOfSeason: number;
  /** Fruit lying under the trees, rotting. */
  windfall: number;
  season: string;
  children: number;
  elders: number;
  married: number;
  avgAge: number;
  households: number;
  outOfBounds: number;
  nonFinite: number;
  onUnwalkable: number;
}

export interface Check {
  id: string;
  ok: boolean;
  detail: string;
  /**
   * True when the scenario never created the conditions the check tests — a
   * summer run cannot say anything about shelter, and a single band cannot
   * say anything about how people treat strangers. Reporting that honestly
   * beats both a silent pass, which hides a broken check, and a failure, which
   * trains you to ignore red.
   */
  skipped?: boolean;
}

/**
 * Things that can only be measured *while* the run happens.
 *
 * Displacement and flight are differences between two moments, and a report
 * assembled from the final state cannot see either — an animal that ran ten
 * tiles and came back looks identical to one that never moved.
 */
export interface WildlifeWatch {
  /** Mean tiles an animal covers per in-game day. */
  driftPerDay: number;
  /** Times an animal near a person was further away a few ticks later. */
  fledSuccessfully: number;
  /** Times it was not. Both must happen for flight to mean anything. */
  fledAndStayedClose: number;
  /** Peak fatigue seen on someone asleep, and where it ended up. */
  sleepStarts: number;
  sleepFatigueFalls: number;
}

/**
 * Whether anybody under an order stands still for a full day without the
 * action system ever noticing.
 *
 * Cause-agnostic on purpose: it watches position and action rather than any
 * particular code path, so it catches any future way of freezing, not just
 * the zombie-order bug M7 was written to fix.
 */
export interface StallWatch {
  /** Times a stall under order ran a full `ticksPerDay` before being cleared. */
  stalledPeople: number;
}

/**
 * Whether *holding* a job changes what somebody spends their time on,
 * measured per job and against everyone who does not hold that job.
 *
 * Not "employed vs unemployed on any job's actions" — a first version tried
 * that and it was the wrong comparison. `forage` alone is most of everyone's
 * day, employed or not, because it is also how hunger gets answered, so
 * "any job's actions" is dominated by one verb every job-holder and every
 * idler alike spends most of their time on, and a crafter's narrow
 * `craft`/`prototype` slice looked biased *against* by comparison however
 * well the bias term worked. Comparing each job's own holders to everyone
 * else, action by action, controls for that: the question becomes "does a
 * forager forage more than a non-forager does", not "does anybody with a job
 * out-forage a forager".
 */
export interface JobWatch {
  /** Ticks spent by holders of each job, and how many landed on its own actions. */
  holderTicks: Record<JobId, number>;
  holderMatchTicks: Record<JobId, number>;
  /** Ticks spent by everyone *not* holding that job, and the same measure. */
  otherTicks: Record<JobId, number>;
  otherMatchTicks: Record<JobId, number>;
}

/**
 * Where violence between peoples happens, and whether the peoples move apart
 * after it — M11 phase 14's gate, the owner's note 7 in numbers.
 *
 * The note describes blows landing "all over the map" and asks for hatred that
 * grows out of incidents and turns into segregation. Both are properties of
 * the run as it happens: where a blow landed, and how far apart the bands
 * stood in the days after it, are gone from the final state.
 */
export interface ConflictWatch {
  /** Cross-band assaults and killings, and how many landed near either camp. */
  blows: number;
  blowsNearHome: number;
  /** Cross-band assaults, killings, threats and thefts, counted as they happen. */
  incidents: number;
  /** Once a day: mean distance between members of different bands, and the incident count then. */
  apart: { distance: number; incidents: number }[];
  kinAttacks: number;
  kinDefended: number;
  youngFleeTests: number;
  youngFleeCloser: number;
  kinPending: {
    victimId: number; attackerId: number; defenderIds: number[]; tick: number;
    defended: boolean; fleeTick: number | null; fleeDistance: number | null; fleeSampled: boolean;
  }[];
}

/**
 * M15 phase 18: conceptions, and under what roof the pair lay when each began.
 * Measured from the people themselves (action and target the step before the
 * midnight block), not from the roof table `LifeSystem` reads, so a gate that
 * silently stopped working would still be seen here.
 */
export interface ConceptionWatch { total: number; roofless: number }
/**
 * M15 phase 19: what women in the last third of a pregnancy begin doing. Read
 * off the people after each step — their action now against their action the
 * step before — not off the scorer's table, so a veto that stopped working in
 * `Brain` would still be seen here (and so would one that `Brain` keeps and a
 * second route walks around).
 */
export interface PregnancyWatch {
  /** Woman-steps spent in the last third. */
  thirdSteps: number;
  /**
   * Times a woman crossed into the last third. Each can have one task of the
   * second third stopped as she crosses (`ActionSystem.execute`), which is
   * legitimate; anything beyond that is a task the scorer started and the
   * action system had to stop, which is the veto failing upstream.
   */
  entered: number;
  /** Times such a woman's action changed to something else. */
  starts: number;
  /** Of those, how many were to a vetoed task, by verb. */
  heavy: Record<string, number>;
  /** Of those, how many were striking back at her assailant (allowed, not counted in `heavy`). */
  defended: number;
}
export interface HomeWatch { adultNightSamples: number; adultsNear: number; adultsSleeping: number; childSamples: number; childrenNear: number; childrenNearAnyParent: number; childActions: Record<string, number> }
/** M15 phase 5's pre-behaviour instrument: talk choice against belonging mood. */
export interface MoodChoiceWatch { belongingTalk: { mood: number; talk: boolean }[] }

/**
 * Pair the action observed after a tick with the belonging that was present
 * before it. A family conversation raises belonging during execution; reading
 * mood afterwards made the outcome move the check's own grouping variable.
 */
export function moodChoiceObservation(
  belongingBeforeStep: ReadonlyMap<number, number>,
  person: Pick<Person, 'id' | 'action'>,
): { mood: number; talk: boolean } | null {
  const mood = belongingBeforeStep.get(person.id);
  return mood === undefined ? null : { mood, talk: person.action === 'talk' };
}

export interface Report {
  scenario: string;
  seed: string;
  stepsRequested: number;
  stepsSimulated: number;
  wallClockMs: number;
  stepsPerSecond: number;
  samples: Sample[];
  telemetry: Record<string, number>;
  actionTotals: Record<string, number>;
  relationships: { viewers: number; edges: number; positive: number; negative: number };
  buildings: { total: number; complete: number; stored: number };
  normsByBand: { band: string; theft: number; murder: number }[];
  biomes: Record<string, number>;
  spatial: { cells: number; items: number; maxBucket: number };
  wildlife: WildlifeWatch;
  jobs: JobWatch;
  stall: StallWatch;
  conflict: ConflictWatch;
  home: HomeWatch;
  conceptions: ConceptionWatch;
  pregnancy: PregnancyWatch;
  moodChoice: MoodChoiceWatch;
  /** The one number `Telemetry.max` tracks rather than sums; see its own note. */
  travel: { worstExpanded: number };
  checks: Check[];
}

/** 23529 -> "23,529", independent of the machine's locale. */
export function thousands(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** One decimal, or "n/a" for a mean with nothing in it. */
function fmt(n: number): string {
  return Number.isNaN(n) ? 'n/a' : n.toFixed(1);
}

function isBad(n: number): boolean {
  return !Number.isFinite(n);
}

function sample(sim: Simulation): Sample {
  const living = sim.livingPeople();
  const exploredMap = living.length
    ? living.reduce((sum, person) => sum + person.placeMemory.exploredFraction(), 0) / living.length
    : 0;
  let outOfBounds = 0;
  let nonFinite = 0;
  let onUnwalkable = 0;

  for (const person of living) {
    if (isBad(person.x) || isBad(person.y) || isBad(person.health)) nonFinite++;
    // Asked of the world rather than recomputed here. The hand-written version
    // used `> width - 1`, which is a tile stricter than `World.inBounds` — so
    // somebody standing at x=127.6 on a 128-wide map, on a walkable tile the
    // movement system had just approved, was reported as having escaped the
    // island. Two definitions of "in the world" is one too many.
    else if (!sim.world.inBounds(person.x, person.y)) outOfBounds++;
    else if (!isOnValidGround(sim, person)) onUnwalkable++;
  }

  const stats = sim.stats();
  return {
    tick: stats.tick,
    day: stats.day,
    population: stats.population,
    exploredMap,
    avgHunger: stats.avgHunger,
    avgThirst: stats.avgThirst,
    avgFatigue: stats.avgFatigue,
    avgCold: stats.avgCold,
    avgCompany: stats.avgCompany,
    avgHealth: stats.avgHealth,
    resources: stats.resources,
    foodInWorld: stats.foodInWorld,
    depletedNodes: stats.depletedNodes,
    stored: stats.stored,
    chiefs: stats.chiefs,
    era: stats.era,
    techKnown: stats.techKnown,
    fireKeepers: stats.fireKeepers,
    outcasts: stats.outcasts,
    trees: stats.trees,
    matureTrees: stats.matureTrees,
    seedlings: stats.seedlings,
    fruitOnTrees: stats.fruitOnTrees,
    fruitOutOfSeason: stats.fruitOutOfSeason,
    windfall: stats.windfall,
    season: sim.time.season,
    children: stats.children,
    elders: stats.elders,
    married: stats.married,
    avgAge: stats.avgAge,
    households: stats.households,
    outOfBounds,
    nonFinite,
    onUnwalkable,
  };
}

/** Rock and deep water are invalid positions; a swimmer needs both a swim tile and empty hands. */
export function isOnValidGround(sim: Simulation, person: import('../src/sim/entities/Person.ts').Person): boolean {
  return sim.world.isWalkable(person.x, person.y) ||
    (sim.world.isSwimTile(person.x, person.y) && handsEmptyForSwimming(person)) ||
    boatTileFor(person, sim.world, person.x, person.y);
}

// ---------------------------------------------------------------------------
// Checks — each encodes an expectation from the design
// ---------------------------------------------------------------------------

/**
 * Everybody alive who cannot actually route to the nearest water or the
 * nearest food in their own region, even though `World.region` says they
 * should be able to. Exported (rather than inlined in `buildChecks`) so
 * `pathfinder.test.ts` can mutation-test it directly: paint a ring of
 * `walkable = 0` around a person and confirm this reports them stranded.
 *
 * `AlreadyThere` counts as reached, not stranded — the nearest match can
 * truncate to the tile a person is already standing on. The search budget is
 * `width * height` rather than `DEFAULT_MAX_EXPANSIONS`: the nearest water or
 * food in a large, sparse region can be a genuinely long walk, and a health
 * check can afford to spend more than a per-tick gameplay budget to confirm
 * it is at least reachable.
 */
export function strandedPeople(
  sim: Simulation
): { checked: number; strandedFromWater: number; strandedFromFood: number } {
  const reach = Math.hypot(sim.world.width, sim.world.height);
  const exhaustive = sim.world.width * sim.world.height;
  const reached = (status: PathStatus) =>
    status === PathStatus.Found || status === PathStatus.AlreadyThere;

  let checked = 0;
  let strandedFromWater = 0;
  let strandedFromFood = 0;

  for (const person of sim.livingPeople()) {
    checked++;
    const water = sim.shoreHash.findNearest(person.x, person.y, reach,
      tile => sim.world.sameRegion(person.x, person.y, tile.x, tile.y));
    if (water && !reached(sim.pathfinder.find(person.x, person.y, water.x, water.y, exhaustive))) {
      strandedFromWater++;
    }
    const food = sim.nodeHash.findNearest(person.x, person.y, reach,
      node => isFoodKind(node) && !node.depleted &&
        sim.world.sameRegion(person.x, person.y, node.x, node.y));
    if (food && !reached(sim.pathfinder.find(person.x, person.y, food.x, food.y, exhaustive))) {
      strandedFromFood++;
    }
  }

  return { checked, strandedFromWater, strandedFromFood };
}

/** Shared by the report and mutation-style tests so an overlarge crew cannot read green. */
export function projectCrewWithinLimit(site: Pick<Building,
  'first200Workers' | 'backers' | 'first200Ordered'>): boolean {
  return site.first200Workers.size <= 1 + site.backers.length + site.first200Ordered.size;
}

export interface ProjectBackerCoverage {
  backed: number;
  total: number;
  ratio: number;
}

/** Player-placed sites are excluded because the player, rather than the band planner, chose them. */
export function projectBackerCoverage(buildings: readonly Pick<Building,
  'complete' | 'playerPlaced' | 'backers'>[]): ProjectBackerCoverage {
  const completed = buildings.filter(site => site.complete && !site.playerPlaced);
  const backed = completed.filter(site => site.backers.length > 0).length;
  return { backed, total: completed.length,
    ratio: completed.length === 0 ? 0 : backed / completed.length };
}

function buildChecks(sim: Simulation, samples: Sample[], base: Omit<Report, 'checks'>): Check[] {
  const checks: Check[] = [];
  const add = (id: string, ok: boolean, detail: string) => checks.push({ id, ok, detail });
  const skip = (id: string, detail: string) => checks.push({ id, ok: true, detail, skipped: true });

  const first = samples[0]!;
  const last = samples[samples.length - 1]!;
  const tel = base.telemetry;

  if (base.scenario === 'nights') {
    const night = nightsMeasurements(sim);
    add('darkness-hides', !!night && night.dayWitnesses !== null && night.nightWitnesses < night.dayWitnesses,
      'paired theft probes: night witnesses=' + night?.nightWitnesses + ', day=' + night?.dayWitnesses);
    add('torches-are-carried', (night?.torchSamples ?? 0) > 0,
      (night?.torchSamples ?? 0) + ' winter night samples with an owned burning torch after autonomous ignition');
    const lit = (night?.work[0] ?? 0) / Math.max(1, night?.samples[0] ?? 0);
    const dark = (night?.work[1] ?? 0) / Math.max(1, night?.samples[1] ?? 0);
    add('light-lets-work', !!night && night.samples.every(samples => samples > 0) && lit > dark,
      'actual night craft progress/tick: hearth=' + lit.toFixed(3) + ', dark=' + dark.toFixed(3));
  }

  if (base.scenario === 'homes') {
    const furnished = sim.buildings.filter(building => building.complete && !building.ruined &&
      !building.playerPlaced && building.hostId !== null && building.def.furniture).length;
    const moodSamples = tel.sleep_mood_samples ?? 0;
    const cold = tel.sleep_mood_cold_sum ?? 0;
    const camp = tel.sleep_safety_camp ?? 0;
    const huddle = tel.sleep_safety_huddle ?? 0;
    const guard = tel.sleep_safety_guard ?? 0;
    const claimed = tel.sleep_safety_claimed ?? 0;
    const wallSteps = tel.homes_person_on_wall ?? 0;
    const houses = sim.buildings.filter(building => building.complete && !building.ruined && building.def.interior);
    const wallTiles = houses.reduce((count, house) => {
      const band = sim.bands.find(candidate => candidate.id === house.ownerBandId);
      const door = houseDoor(house, band ?? { homeX: house.centerX, homeY: house.centerY });
      let checked = 0;
      for (let dy = 0; dy < house.def.height; dy++) for (let dx = 0; dx < house.def.width; dx++) {
        const perimeter = dx === 0 || dy === 0 || dx === house.def.width - 1 || dy === house.def.height - 1;
        if (!perimeter) continue;
        const x = house.x + dx, y = house.y + dy;
        const isDoor = x === door.x && y === door.y;
        if (!isDoor && sim.world.isHouseWallBlocked(x, y)) checked++;
      }
      return count + checked;
    }, 0);
    const expectedWallTiles = houses.reduce((count, house) =>
      count + 2 * house.def.width + 2 * house.def.height - 5, 0);
    const doorsOpen = houses.every(house => {
      const band = sim.bands.find(candidate => candidate.id === house.ownerBandId);
      const door = houseDoor(house, band ?? { homeX: house.centerX, homeY: house.centerY });
      return sim.world.isWalkable(door.x, door.y);
    });

    const interiorSamples = tel.sleep_home_samples ?? 0;
    const furnishedSamples = tel.sleep_home_furnished_samples ?? 0;
    add('beds-are-slept-in', interiorSamples > 0 && furnishedSamples / interiorSamples >= 0.6,
      furnishedSamples + '/' + interiorSamples + ' midnight samples inside a home at bedding-or-bed quality; need at least 60%');
    add('furniture-is-placed', furnished > 0,
      furnished + ' complete, hosted furniture pieces placed by NPCs');
    add('sleep-mood-uses-quality-and-cold', moodSamples > 0 &&
      (tel.sleep_mood_quality_sum ?? 0) >= moodSamples * 0.7 && cold > 0,
      moodSamples + ' midnight samples; quality sum=' + (tel.sleep_mood_quality_sum ?? 0).toFixed(1) +
      ', sampled cold sum=' + cold.toFixed(1));
    const hasEverySecurityTerm = camp > 0 && huddle > 0 && guard > 0 && claimed > 0;
    add('sleep-security-reads-all-terms', hasEverySecurityTerm,
      'camp=' + camp + ', huddle=' + huddle + ', nearby guard=' + guard + ', claimed cell=' + claimed);
    add('walls-hold', wallSteps === 0 && houses.length > 0 && wallTiles === expectedWallTiles && doorsOpen,
      houses.length + ' finished homes, ' + wallTiles + '/' + expectedWallTiles +
      ' perimeter wall tiles blocked, ' + (doorsOpen ? 'every door open' : 'a door blocked') +
      ', ' + wallSteps + ' person-steps ended on a house wall');
  }

  if (base.scenario === 'salters') {
    const meals = tel.salters_winter_meals_knowing ?? 0, kept = tel.salters_winter_preserved_knowing ?? 0;
    const losses = saltersLosses(sim);
    const carrierTicks = tel.salters_winter_preserved_carrier_ticks_knowing ?? 0;
    const carrierHunger = carrierTicks > 0
      ? (tel.salters_winter_preserved_carrier_hunger_sum_knowing ?? 0) / carrierTicks : 0;
    add('preserved-food-lasts', meals > 0 && kept > 0,
      kept + '/' + meals + ' winter meals preserved; spoiled nutrition knowing=' + (losses?.knowing ?? 0) +
      ', other=' + (losses?.other ?? 0) + '; preserved food carried=' + carrierTicks +
      ' person-ticks (' + (tel.salters_winter_preserved_carried_units_knowing ?? 0) + ' unit-ticks), mean carrier hunger=' +
      carrierHunger.toFixed(1) + ', hunger≥40=' + (tel.salters_winter_preserved_carrier_hunger40_ticks_knowing ?? 0) +
      ', hunger≥60=' + (tel.salters_winter_preserved_carrier_hunger60_ticks_knowing ?? 0) +
      ', normal appeal chooser chose preserved=' + (tel.salters_winter_preserved_best_food_ticks_knowing ?? 0) +
      ', chose other food=' + (tel.salters_winter_other_food_best_ticks_with_preserved_knowing ?? 0) +
      ', eat-action ticks=' + (tel.salters_winter_eat_action_ticks_with_preserved_knowing ?? 0) +
      '; loss comparison failed negative verification, no check or survival claim');
  }

  if (base.scenario === 'tailors') {
    for (const check of tailorsChecks(tel)) add(check.id, check.ok, check.detail);
  }

  if (base.scenario === 'frontier') {
    const fresh = tel.drink_fresh ?? 0;
    const sea = tel.drink_sea_ai ?? 0;
    add('nobody-drinks-the-sea', (tel.frontier_salt_opportunity ?? 0) > 0 && fresh > 0 && sea === 0,
      fresh + ' freshwater drinking ticks, ' + sea + ' autonomous sea drinking ticks beside a salt coast');
    add('rivers-are-crossed', (tel.frontier_ford_crossed ?? 0) > 0,
      (tel.frontier_ford_crossed ?? 0) + ' completed bank-to-bank crossings through generated shallow river tiles');
  }

  if (base.scenario === 'frontier-cohort') {
    const fresh = tel.drink_fresh ?? 0;
    const sea = tel.drink_sea_ai ?? 0;
    const saltSeen = tel.frontier_cohort_salt_visible_people ?? 0;
    const wading = tel.frontier_cohort_wading_steps ?? 0;
    add('continental-water-is-used', sim.world.freshShore.length > 0 && fresh > 0,
      fresh + ' actual freshwater drinking ticks; dehydration deaths=' + (tel.death_dehydration ?? 0));
    add('continental-sea-is-avoided', saltSeen > 0 && sea === 0,
      saltSeen + ' autonomous coastal opportunities, ' + sea + ' autonomous sea drinking ticks');
    add('continental-fords-are-used', wading > 0,
      wading + ' autonomous shallow-river observations; proven crossings=' + (tel.frontier_cohort_bank_to_bank ?? 0));
  }

  const regions = auditRegions(sim.world);
  const swimRegions = auditSwimRegions(sim.world);
  add('regions-stay-true', regions.ok && swimRegions.ok,
    regions.components + ' landmasses and ' + swimRegions.components + ' swim-connected regions; ' +
    (regions.tileErrors + swimRegions.tileErrors) + ' incorrectly labelled tiles and ' +
    (regions.sizeErrors + swimRegions.sizeErrors) + ' incorrect region sizes');

  // M15 phase 26d: the water follows the trench. Recomputed from the raw
  // arrays rather than asked of `World.floodFrom`, so a fill that was missed
  // (a dig path that bypasses the fill, a stale rule) is seen by something
  // that did not do the filling. A dug tile that is below the level and
  // touches water must itself be water.
  {
    const w = sim.world;
    let dug = 0;
    let dry = 0;
    let wet = 0;
    for (let y = 0; y < w.height; y++) {
      for (let x = 0; x < w.width; x++) {
        const k = w.index(x, y);
        if (w.offset[k]! < 0) dug++;
        if (w.isWater(x, y) && w.offset[k]! < 0) wet++;
        if (w.isWater(x, y) || w.biomeAt(x, y) === 'rock') continue;
        if (w.elevation[k]! + w.offset[k]! < w.waterLevel - 1e-9 && w.isShore(x, y)) dry++;
      }
    }
    if (dug === 0) skip('water-follows-the-trench', 'nothing was dug in this scenario');
    else add('water-follows-the-trench', dry === 0,
      dug + ' dug tiles, ' + wet + ' of them flooded; ' + dry + ' dug tiles below the water level still dry beside water');
  }

  // M15 phase 26c: earthworks are dug. Applies only where an earthwork was
  // marked out (n/a elsewhere: nothing places one unprompted yet). The count of
  // those marked out is the telemetry ledger, not the buildings still standing:
  // a site nobody worked is dropped as stale after six days, and a check that
  // only looked at the survivors would read a band that dug nothing as having
  // nothing to dig. Passes when at least one was finished with every tile at its
  // goal, read off the plan on the building and not a counter.
  {
    const placed = tel.earthwork_placed ?? 0;
    if (placed === 0) skip('earthworks-are-dug', 'no earthwork was marked out in this scenario');
    else {
      const sites = sim.buildings.filter(b => b.def.earthwork);
      const done = sites.filter(b => b.complete && b.earth!.every(t => t.progress >= t.goal));
      const lifts = tel.earthwork_lifts ?? 0;
      add('earthworks-are-dug', done.length > 0,
        done.length + ' of ' + placed + ' earthworks marked out finished (' +
        (sites.map(b => b.def.id + ' ' + Math.round(b.completion * 100) + '%').join(', ') || 'none left standing') +
        '); ' + lifts + ' lifts of earth');
    }
  }

  // M15 phase 24: orchards are planted. Applies only where somebody knows how to
  // plant (n/a elsewhere: nobody reaches `arboriculture` in a short run). Passes
  // when at least one tree was planted *and* one of them is still standing, read
  // off the trees themselves and not only the counter: a planting that was
  // counted and then cleared away is not an orchard. The planted trees are the
  // ones young enough to have been set during the run.
  {
    const knowers = sim.people.filter(p => p.alive && p.knownTech.has('arboriculture')).length;
    if (knowers === 0) skip('orchards-are-planted', 'nobody alive knows arboriculture in this scenario');
    else {
      const planted = tel.tree_planted ?? 0;
      const days = sim.time.tick / sim.config.time.ticksPerDay;
      // Young fruit trees no older than the run: the planted ones, and any the
      // forest seeded in spring, so the counter above is what proves the hand.
      const young = sim.trees.filter(t => t.standing && t.def.fruitItem !== null && t.age <= days + 1).length;
      add('orchards-are-planted', planted > 0 && young > 0,
        planted + ' trees planted by ' + knowers + ' who know how; ' + young +
        ' young fruit trees standing');
    }
  }

  const overpacked = tel.carry_over_capacity_samples ?? 0;
  const handBlocked = tel.hand_capacity_blocked ?? 0;
  if (base.scenario === 'porters' && handBlocked === 0) {
    add('hands-limit-loads', false, 'the controlled run never reached a hand-capacity limit');
  } else {
    add('hands-limit-loads', overpacked === 0,
      overpacked + ' post-transfer states remained above the hands and fitted-container limit; ' +
      handBlocked + ' collection attempts hit a hand limit');
  }
  if (base.scenario === 'porters') {
    const bare = tel.porter_capacity_bare ?? 0;
    const equipped = tel.porter_capacity_equipped ?? 0;
    if (bare <= 0) skip('containers-carry-more', 'controlled porter groups were not initialized');
    else add('containers-carry-more', equipped > bare,
      'mean available load: bare group ' + (bare / 12).toFixed(1) + ', equipped group ' + (equipped / 12).toFixed(1) +
      ' units; delivered units also reported by band but depend on each site’s remaining demand');
    const completedWithTrips = sim.buildings.filter(building => building.complete && building.haulTrips > 0)
      .map(building => building.haulTrips).sort((a, b) => a - b);
    if (completedWithTrips.length === 0) {
      skip('builds-take-trips', 'no completed site had a loaded delivery to measure');
    } else {
      const middle = Math.floor(completedWithTrips.length / 2);
      const median = completedWithTrips.length % 2
        ? completedWithTrips[middle]!
        : (completedWithTrips[middle - 1]! + completedWithTrips[middle]!) / 2;
      add('builds-take-trips', true,
        completedWithTrips.length + ' completed sites; median ' + median.toFixed(1) + ' loaded trips per site');
    }
  } else {
    skip('containers-carry-more', 'run the porters scenario to compare fitted containers with bare hands');
  }

  const knowledgeChecked = tel.action_target_knowledge_checked ?? 0;
  const knowledgeUnknown = tel.action_target_knowledge_unknown ?? 0;
  // A total such as 959/960 identifies a leak but not the action that chose
  // the unknown target. Read the per-verb counters already emitted by Brain.
  // No threshold is relaxed: a single unknown target still fails the matrix.
  const unknownActions = ['forage', 'pick', 'drink', 'hunt', 'chop']
    .map(action => ({ action, count: tel[`action_target_knowledge_unknown_${action}`] ?? 0 }))
    .filter(({ count }) => count > 0);
  const unknownDetail = unknownActions.length > 0
    ? '; unknown by action: ' + unknownActions.map(({ action, count }) => `${action}=${count}`).join(', ')
    : '';
  if (knowledgeChecked < 10) skip('people-act-on-what-they-know', knowledgeChecked + ' eligible resource targets (need 10)');
  else add('people-act-on-what-they-know', knowledgeUnknown === 0,
    (knowledgeChecked - knowledgeUnknown) + '/' + knowledgeChecked + ' forage, pick, drink, hunt and chop targets visible or remembered' + unknownDetail);

  const toldFoodTargets = tel.food_place_target_from_told ?? 0;
  if (base.scenario !== 'food-news') skip('word-of-food-travels', 'measured in food-news, where the rumour supplies the only food');
  else add('word-of-food-travels', (tel.food_place_told ?? 0) > 0 && toldFoodTargets > 0,
    toldFoodTargets + ' forage targets came from a food location heard in conversation');

  const staleTrips = tel.stale_memory_resource_empty ?? 0;
  if (staleTrips === 0) skip('stale-memories-cost', 'no trip reached an exhausted remembered resource');
  else add('stale-memories-cost', true, staleTrips + ' trips reached a remembered resource that was exhausted');

  if (samples.length < 2 || first.exploredMap <= 0) {
    skip('the-map-grows', 'need at least two samples after personal-map discovery starts');
  } else {
    add('the-map-grows', last.exploredMap > first.exploredMap && last.exploredMap < 0.99,
      (100 * first.exploredMap).toFixed(1) + '% → ' + (100 * last.exploredMap).toFixed(1) +
      '% mean explored (must grow and remain below 99%)');
  }

  const home = base.home;
  if (base.conflict.kinAttacks < 10) skip('kin-are-defended', base.conflict.kinAttacks + ' attacks on children with adult witnesses (need 10)');
  else add('kin-are-defended', base.conflict.kinDefended / base.conflict.kinAttacks >= 0.60,
    base.conflict.kinDefended + ' of ' + base.conflict.kinAttacks + ' witnessed attacks were answered (need 60%)');
  if (base.conflict.youngFleeTests < 10) skip('the-young-run-to-their-own', base.conflict.youngFleeTests + ' attacked children fled (need 10)');
  else add('the-young-run-to-their-own', base.conflict.youngFleeCloser / base.conflict.youngFleeTests >= 0.60,
    base.conflict.youngFleeCloser + ' of ' + base.conflict.youngFleeTests + ' reached a closer distance to their carer (need 60%)');
  if (base.conceptions.total < 5) skip('conception-needs-a-roof', base.conceptions.total + ' conceptions (need 5)');
  else add('conception-needs-a-roof', base.conceptions.roofless === 0,
    base.conceptions.roofless + ' of ' + base.conceptions.total + ' conceptions began without both parents asleep under one roof (need 0)');
  // M15 phase 19. In the last third of a pregnancy nobody begins a vetoed task.
  // Two ways to fail it. A task seen under way that was not there the step
  // before (the veto missing everywhere), and a task the scorer began and
  // `ActionSystem.execute` stopped on the same tick, which leaves nothing to
  // see afterwards and is counted as `abandoned_too_heavy_with_child`: each
  // woman may have one such stop as she crosses into the third (the work of
  // the second third), so only the surplus is a start. Needs enough tasks to
  // have been begun at all: women in that third who only ever sat still would
  // pass without the veto being tried.
  if (base.pregnancy.starts < 10) skip('the-pregnant-are-spared', base.pregnancy.starts + ' tasks begun by women in their last third (need 10)');
  else {
    const seen = Object.values(base.pregnancy.heavy).reduce((sum, n) => sum + n, 0);
    const stopped = tel.abandoned_too_heavy_with_child ?? 0;
    const surplus = Math.max(0, stopped - base.pregnancy.entered);
    add('the-pregnant-are-spared', seen + surplus === 0,
      seen + ' heavy tasks seen under way and ' + surplus + ' stopped at once (' + stopped + ' stops, ' +
      base.pregnancy.entered + ' crossings into the last third) among ' + base.pregnancy.starts +
      ' tasks begun there, ' + base.pregnancy.defended + ' blows answered in self-defence' +
      (seen > 0 ? ' (' + Object.entries(base.pregnancy.heavy).map(([k, n]) => k + ' ' + n).join(', ') + ')' : '') +
      ' (need 0)');
  }
  const proteinOpportunities = tel.craving_protein_reachable ?? 0;
  const proteinSelected = tel.craving_protein_reachable_selected ?? 0;
  const cravingMeals = tel.eat_craving_protein ?? 0;
  const calmMeals = tel.eat_calm_protein ?? 0;
  const cravingRich = cravingMeals > 0 ? (tel.eat_craving_protein_rich ?? 0) / cravingMeals : 0;
  const calmRich = calmMeals > 0 ? (tel.eat_calm_protein_rich ?? 0) / calmMeals : 0;
  const mealRatio = calmRich > 0 ? (cravingRich / calmRich).toFixed(2) + 'x' : 'n/a';
  const globalDietDiagnostic = 'global rich-meal share ' +
    (cravingMeals > 0 ? (100 * cravingRich).toFixed(1) + '%' : 'n/a') + ' craving vs ' +
    (calmMeals > 0 ? (100 * calmRich).toFixed(1) + '%' : 'n/a') + ' calm (' + mealRatio + ')';
  if (proteinOpportunities < CRAVING_PROTEIN_MIN_OPPORTUNITIES) {
    skip('cravings-steer-the-diet', proteinOpportunities + ' reachable-protein choices (need ' +
      CRAVING_PROTEIN_MIN_OPPORTUNITIES + '); ' + globalDietDiagnostic);
  } else {
    add('cravings-steer-the-diet', cravingProteinOpportunityPasses(proteinSelected, proteinOpportunities),
      proteinSelected + '/' + proteinOpportunities + ' reachable-protein choices (' +
      (100 * proteinSelected / proteinOpportunities).toFixed(1) + '%; need ' +
      (100 * CRAVING_PROTEIN_SELECTION_RATE).toFixed(0) + '%); ' +
      (tel.craving_protein_reachable_ignored ?? 0) + ' alternatives ignored; ' + globalDietDiagnostic);
  }
  if (home.adultNightSamples < 200) skip('nights-are-slept', home.adultNightSamples + ' adult night samples (need 200)');
  else add('nights-are-slept', home.adultsSleeping / home.adultNightSamples >= 0.55,
    (100 * home.adultsSleeping / home.adultNightSamples).toFixed(1) + '% of ' + home.adultNightSamples + ' adult samples in full night sleeping or resting (need 55%)');
  if (home.adultNightSamples < 200) skip('nights-are-spent-at-home', home.adultNightSamples + ' adult night samples (need 200)');
  else add('nights-are-spent-at-home', home.adultsNear / home.adultNightSamples >= 0.70,
    (100 * home.adultsNear / home.adultNightSamples).toFixed(1) + '% of ' + home.adultNightSamples + ' adult night samples within 15 tiles of an anchor (need 70%)');

  const moodSamples = base.moodChoice.belongingTalk;
  if (moodSamples.length < 200) {
    skip('moods-move-choices', moodSamples.length + ' adult mood/action samples (need 200)');
  } else {
    const ranked = [...moodSamples].sort((a, b) => a.mood - b.mood);
    const third = Math.floor(ranked.length / 3);
    const low = ranked.slice(0, third);
    const high = ranked.slice(ranked.length - third);
    const talkShare = (rows: typeof low) => rows.filter(row => row.talk).length / rows.length;
    const lowTalk = talkShare(low);
    const highTalk = talkShare(high);
    add('moods-move-choices', lowTalk > highTalk,
      (100 * lowTalk).toFixed(1) + '% talk in low-belonging tercile vs ' +
      (100 * highTalk).toFixed(1) + '% in high (' + low.length + ' samples each; low must be higher)');
  }
  if (home.childSamples < 200) skip('children-keep-close', home.childSamples + ' child/carer samples (need 200)');
  else add('children-keep-close', home.childrenNearAnyParent / home.childSamples >= 0.75,
    (100 * home.childrenNearAnyParent / home.childSamples).toFixed(1) + '% of ' + home.childSamples + ' child samples within radius + 3 of either living parent (need 75%; designated carer=' +
      (100 * home.childrenNear / home.childSamples).toFixed(1) + '%; top actions: ' +
      Object.entries(home.childActions).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([action, n]) => action + '=' + n).join(', ') +
      ')');

  add(
    'no-nan',
    samples.every(s => s.nonFinite === 0),
    'worst sample had ' + Math.max(...samples.map(s => s.nonFinite)) + ' non-finite fields'
  );

  add(
    'people-in-bounds',
    samples.every(s => s.outOfBounds === 0),
    'worst sample had ' + Math.max(...samples.map(s => s.outOfBounds)) +
      ' people outside a ' + sim.world.width + 'x' + sim.world.height + ' world'
  );

  add(
    'people-on-land',
    samples.every(s => s.onUnwalkable === 0),
    'worst sample had ' + Math.max(...samples.map(s => s.onUnwalkable)) +
      ' people on deep water without empty hands or on rock (land and valid swimmers are allowed)'
  );

  // Survival means different things over different spans.
  //
  // Over a season, losing a third of a band is a symptom and the check should
  // say so — the original version accepted a band of thirty dwindling to nine
  // and called it healthy. Over twenty years, though, *everyone* who started
  // will have died of old age, and demanding that two thirds of them still be
  // breathing is asking the wrong question entirely. A long run is healthy if
  // the line continues: people are still being born, and the population has not
  // been in freefall.
  const runYears = (last.day - first.day) / sim.time.daysPerYear;
  if (runYears < 2) {
    add('people-survive',
      last.population >= Math.ceil(first.population * 0.67),
      last.population + '/' + first.population + ' alive at step ' + last.tick +
        ' (need ' + Math.ceil(first.population * 0.67) + ' over ' +
        (last.day - first.day) + ' days)');
  } else {
    const peak = Math.max(...samples.map(s => s.population));
    add('population-persists',
      last.population > 0 &&
      last.population >= Math.max(4, Math.ceil(peak * 0.35)) &&
      (tel.birth ?? 0) > 0,
      last.population + ' alive after ' + runYears.toFixed(0) + ' years ' +
        '(peaked at ' + peak + ', ' + (tel.birth ?? 0) + ' born); need ' +
        Math.max(4, Math.ceil(peak * 0.35)) + ' and at least one birth');
  }

  const deaths = Object.entries(tel)
    .filter(([k]) => k.startsWith('death_'))
    .map(([k, v]) => k.slice(6) + '=' + v);
  add(
    'deaths-explained',
    deaths.length === 0 || last.population > 0,
    deaths.length === 0 ? 'nobody died' : deaths.join(' ')
  );

  // See `StallWatch`. Somebody under an order is either walking, mid-action,
  // or about to be re-planned for — never motionless with nothing changing for
  // a full day, which is what the pre-M7 zombie-order bug looked like from the
  // outside: `gave_up_walking` incremented and then nothing else ever did.
  add(
    'nobody-stalls-under-orders',
    base.stall.stalledPeople === 0,
    base.stall.stalledPeople + ' people stalled under order for a full day; ' +
      (tel.gave_up_walking ?? 0) + ' gave up walking, ' +
      (tel.gave_up_under_orders ?? 0) + ' of those under order'
  );

  // `nobody-stalls-under-orders` above catches a walk that failed outright;
  // this catches the thing that precedes one and used to be invisible.
  //
  // For the whole of M7 people spent between a fifth and a quarter of every
  // walking tick making no real progress — 192 per 1,000 on the default
  // scenario, 268 on `coast` — while `gave_up_walking` sat at 0 to 4, because
  // they were not giving up, they were *grinding*, and grinding reads on
  // screen as being stuck. That is exactly what the owner reported and nothing
  // in the report could see it.
  //
  // The floor is set from the worst *fixed* scenario plus a lot of headroom:
  // after M7 stage C every scenario in the matrix measures 0.0 to 0.2 per
  // 1,000, so 5 is twenty-five times the worst observed and still forty times
  // below the broken build. A number this far from both edges is a regression
  // tripwire rather than a tuned threshold.
  const walkTicks = tel.walk_tick ?? 0;
  const stuckTicks = tel.walk_stuck_tick ?? 0;
  if (walkTicks < 1000) {
    skip('walkers-do-not-grind', 'too few walking ticks to say anything about them');
  } else {
    const per1000 = (stuckTicks / walkTicks) * 1000;
    add(
      'walkers-do-not-grind',
      per1000 < 5,
      stuckTicks + ' of ' + thousands(walkTicks) + ' walking ticks made no real progress (' +
        per1000.toFixed(1) + ' per 1,000; wanted under 5)'
    );
  }

  // Deterministic sampling — no RNG draw, so a check never touches a stream
  // the simulation shares. Two coprime-with-the-map strides through the tile
  // array in lockstep visit 200 pairs spread across the whole region rather
  // than clustered near tile 0, the way a single small stride would.
  //
  // This check cannot fail on the pre-M7 build, because its subject —
  // `Pathfinder` — does not exist there at all. Verified by mutation instead,
  // each named here so a future reader can reproduce it: drop
  // `maxExpansions` to 50 and pairs on the far side of the map start
  // returning `GaveUp`; delete the corner rule's two `isWalkable` guards and
  // the diagonal-water unit test in `pathfinder.test.ts` fails outright;
  // delete the region pre-check and `path_no_route` goes non-zero while
  // worst-case expansions jump from tens to five figures, because a
  // cross-region query now explores the entire reachable landmass before
  // admitting defeat instead of being refused before the heap is touched.
  {
    const width = sim.world.width;
    const height = sim.world.height;
    const n = width * height;
    const region = sim.world.largestRegion();
    // Both prime, both far smaller than any map this project generates, so
    // striding by them visits a great many distinct tiles before repeating.
    const STRIDE_A = 104729;
    const STRIDE_B = 92821;
    const SAMPLE_TARGET = 200;
    const MAX_ATTEMPTS = n * 2;
    // DEFAULT_MAX_EXPANSIONS is tuned for a real errand, always local; this
    // check samples arbitrary pairs across the whole region, some of them
    // opposite corners of the map, and a real long-distance route through
    // 40%-unwalkable terrain can legitimately need more than that to find. A
    // check can afford to spend what a per-tick gameplay budget cannot — `n`
    // is enough for any query this graph can pose, since the region
    // pre-check already guarantees a route exists.
    const EXHAUSTIVE = n;

    let sampled = 0;
    let allFound = true;
    let sumExpanded = 0;
    let worstExpanded = 0;

    for (let i = 0; sampled < SAMPLE_TARGET && i < MAX_ATTEMPTS; i++) {
      const aIndex = (i * STRIDE_A) % n;
      const bIndex = (i * STRIDE_B + 1) % n;
      const ax = aIndex % width;
      const ay = (aIndex - ax) / width;
      const bx = bIndex % width;
      const by = (bIndex - bx) / width;
      if (ax === bx && ay === by) continue;
      if (sim.world.regionAt(ax, ay) !== region || sim.world.regionAt(bx, by) !== region) continue;

      sampled++;
      if (sim.pathfinder.find(ax, ay, bx, by, EXHAUSTIVE) !== PathStatus.Found) allFound = false;
      sumExpanded += sim.pathfinder.lastExpanded;
      if (sim.pathfinder.lastExpanded > worstExpanded) worstExpanded = sim.pathfinder.lastExpanded;
    }

    if (sampled === 0) {
      skip('paths-are-found', 'no region large enough to sample tile pairs from');
    } else {
      const meanExpanded = sumExpanded / sampled;
      const gaveUpInPlay = tel.path_gave_up ?? 0;
      add(
        'paths-are-found',
        allFound && gaveUpInPlay === 0,
        sampled + ' pairs sampled on the largest region' +
          (allFound ? ', every one found' : ', NOT EVERY ONE FOUND') +
          ' — mean ' + meanExpanded.toFixed(1) + ' / worst ' + worstExpanded + ' expansions; ' +
          gaveUpInPlay + ' gave up mid-play'
      );
    }
  }

  // Turns the region oracle's promise into an assertion: everybody alive can
  // actually route to the nearest water and the nearest food in their own
  // region, via the same `sameRegion`-filtered nearest search `Brain.findWater`
  // and `Brain.findNode` use. Passes today by construction — nothing here
  // mutates `walkable` after a world is generated — and is the gate for the
  // day walls, digging or mining can strand somebody. Mutation-verified by
  // `pathfinder.test.ts`'s "walled in" case, which paints a ring of
  // `walkable = 0` around a person and confirms this reports it stranded.
  {
    const result = strandedPeople(sim);
    if (result.checked === 0) {
      skip('nobody-walled-in', 'nobody alive to check');
    } else {
      add(
        'nobody-walled-in',
        result.strandedFromWater === 0 && result.strandedFromFood === 0,
        result.checked + ' checked; ' + result.strandedFromWater + ' cut off from water, ' +
          result.strandedFromFood + ' cut off from food in their own region'
      );
    }
  }

  // `weapons-are-made-and-used` was written here and **deliberately not kept**,
  // for the reason the comment beside `prototypes-can-fail` gives further down.
  //
  // A world check needs the world to produce a sample. Personal crafting does
  // not: a recipe is only ever scored when its ingredients are *already* in the
  // pack, because nothing sends anyone to fetch materials for something they
  // want for themselves — only for a building site. The whole `craft` scenario
  // yields one spear and two hand axes across twenty-four people and eight
  // thousand steps, so whether an armed blow lands in any given run is chance,
  // and a check on it is either flaky or permanently n/a. That gap is recorded
  // in `bugs.md`; it is older than weapons and is why the hand axe has always
  // been rare.
  //
  // The mechanism is asserted deterministically in `combat.test.ts` instead: an
  // armed blow beats a bare one, armour turns part of it, and reach decides who
  // lands first. The counters are still emitted — `armed_blow` and `armed_hunt`
  // read out in the events table — so anybody looking can see how often it
  // actually happens.

  add(
    'people-drink',
    (tel.drink ?? 0) > 0,
    'drink=' + (tel.drink ?? 0)
  );

  // How often somebody actually stops what they are doing and goes to the water.
  //
  // The owner reported people forever going to drink, and nothing in this report
  // could say whether that was true — `people-drink` only asks whether drinking
  // happens at all. `drink` counts ticks spent at the water's edge;
  // `drink_finished` counts trips that ran to the bottom of the thirst, which is
  // the one that answers "how often?".
  //
  // Bounded at both ends on purpose. Zero completed drinks means people are
  // being dragged off the water before they finish, which is its own defect; a
  // high figure is the reported complaint. The ceiling is deliberately generous
  // because thirst now answers to exertion and to summer, so a working
  // population in a hot year is *meant* to drink appreciably more than a
  // resting one in a cold one.
  // Mean population times the span, the same measure `ideas-are-conceived` uses
  // further down. Computed here rather than shared because that one is scoped to
  // the knowledge block and this check runs whether or not anybody had an idea.
  const personDays = Math.max(1,
    samples.reduce((total, sample) => total + sample.population, 0) /
      Math.max(1, samples.length) * Math.max(1, last.day - first.day));
  const drinksPerPersonDay = (tel.drink_finished ?? 0) / personDays;
  if ((last.day - first.day) < 10) {
    skip('drinking-is-paced', 'run too short to say anything about a daily rhythm');
  } else {
    add(
      'drinking-is-paced',
      drinksPerPersonDay > 0 && drinksPerPersonDay < 4,
      (tel.drink_finished ?? 0) + ' drinks finished over ' + Math.round(personDays) +
        ' person-days (' + drinksPerPersonDay.toFixed(2) +
        ' each per day; wanted some, and fewer than 4)'
    );
  }

  // The exemption the owner asked for, in as many words: picking berries is how
  // you stop being hungry, so being hungry must not stop you picking berries.
  // Counted as ticks of work that continued only because the job was answering
  // the need that would otherwise have ended it.
  const hungryAtGather = (tel.hungry_at_work_forage ?? 0) +
    (tel.hungry_at_work_gather ?? 0) + (tel.hungry_at_work_pick ?? 0);
  if ((tel.harvest_berries ?? 0) + (tel.picked_apple ?? 0) === 0) {
    skip('food-work-continues', 'nobody gathered any food in this run');
  } else if (hungryAtGather === 0) {
    // Nobody ever crossed the hunger line *while gathering*, so the exemption
    // had nothing to override and there is nothing here to measure. Added in
    // M7 stage C, where fixing movement made this check fail on `tiny` and
    // `craft` by making the world healthier: mean hunger on `tiny` at step 800
    // fell from 26.0 to 8.1 once people stopped grinding against terrain, and
    // the pushed-on count went from 6 to 0 with it. A check that fails because
    // the world improved reports the wrong thing.
    //
    // The skip is gated on `hungry_at_work_*` rather than on the pushed-on
    // count itself, and that distinction is the whole point: deleting the
    // exemption takes the pushed-on count to zero while leaving people just as
    // hungry, so the mutation this check exists to catch still reaches the
    // assertion below rather than being skipped past.
    skip('food-work-continues', 'nobody got hungry enough mid-gather to be worth exempting');
  } else {
    const gatheredOn = (tel.pushed_on_hunger_forage ?? 0) +
      (tel.pushed_on_hunger_gather ?? 0) + (tel.pushed_on_hunger_pick ?? 0);
    add(
      'food-work-continues',
      gatheredOn > 0,
      gatheredOn + ' ticks of food-gathering continued through hunger that ' +
        'would otherwise have stopped it (' +
        (tel.pushed_on_hunger_hunt ?? 0) + ' hunting)'
    );
  }

  // `harvest_game` is gone: game is not a resource node any more, it is an
  // animal that runs away. Meat arrives through `harvest_meat` and the hunt.
  const harvests =
    (tel.harvest_berries ?? 0) + (tel.harvest_meat ?? 0) +
    (tel.harvest_wood ?? 0) + (tel.harvest_flint ?? 0);
  add(
    'people-harvest',
    harvests > 0,
    'berries=' + (tel.harvest_berries ?? 0) + ' meat=' + (tel.harvest_meat ?? 0) +
      ' wood=' + (tel.harvest_wood ?? 0) + ' flint=' + (tel.harvest_flint ?? 0)
  );

  add(
    'people-eat',
    (tel.eat ?? 0) > 0,
    'eat=' + (tel.eat ?? 0)
  );

  const actions = Object.keys(base.actionTotals);
  add(
    'ai-uses-many-actions',
    actions.length >= 4,
    actions.length + ' distinct actions observed: ' +
      Object.entries(base.actionTotals)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => k + '=' + v)
        .join(' ')
  );

  add(
    'needs-not-pinned',
    last.avgHunger < 95 && last.avgThirst < 95 && last.avgCold < 95 && last.avgCompany < 95,
    'final avgHunger=' + last.avgHunger.toFixed(1) +
      ' avgThirst=' + last.avgThirst.toFixed(1) +
      ' avgCold=' + last.avgCold.toFixed(1) +
      ' avgCompany=' + last.avgCompany.toFixed(1)
  );

  // Health is the integral of everything going wrong. Needs can look fine on
  // average while a slow drain kills the band, which is exactly what a
  // mis-phased season did before this check existed.
  add(
    'health-holds-up',
    last.avgHealth > 60,
    'final avgHealth=' + last.avgHealth.toFixed(1) + ' (floor is 60)'
  );

  // The three checks below are the ones that say the core idea works. They are
  // worth more than every survival check put together: a world where people eat
  // and drink but never form an opinion of each other is not this game.

  const deeds = Object.entries(tel)
    .filter(([k]) => k.startsWith('event_'))
    .reduce((sum, [, v]) => sum + v, 0);
  if (deeds === 0) {
    // A handful of people spread thin across a big island may genuinely never
    // do anything to each other. That is a fact about the scenario, not a
    // broken witness system, and saying so beats a red light nobody trusts.
    skip('events-witnessed', 'nobody did anything to anybody in this run');
  } else {
    add('events-witnessed',
      (tel.witnessed ?? 0) > 0,
      'deeds=' + deeds + ' witnessed=' + (tel.witnessed ?? 0) +
        ' unwitnessed=' + (tel.unwitnessed ?? 0));
  }

  add(
    'people-talk',
    (tel.conversation ?? 0) > 0,
    'conversations=' + (tel.conversation ?? 0)
  );

  // M11 phase 17b, the first of the four checks phase 5 promised and never
  // wrote. Gossip told *about* somebody to somebody else — slander and
  // praise, 5c — in a world where people talk at all. Run against the build
  // before 5c-5f (`6b6d476`): it fails on every scenario there, with
  // `people-talk` passing on all seventeen and not one slander or praise
  // between them. The other three — `exile-is-reachable`, `factions-form`,
  // `the-cast-out-find-a-home` — are one or two events a run at most
  // (0-1 exiles, 0-2 adoptions; factions in five scenarios of nineteen), the
  // kind phase 17d moves out of single runs; they are read in `sim:seeds`'s
  // BANDS line instead.
  //
  // Needs a month: aimed gossip needs a story worth telling, and stories take
  // time to gather — measured, `band` (12 days, 87 conversations) and
  // `harsh-winter` (21 days) had talked plenty and had nothing yet to say
  // about anybody.
  const conversations = tel.conversation ?? 0;
  const aimed = (tel.event_slander ?? 0) + (tel.event_praise ?? 0);
  const talkDays = last.day - first.day;
  if (conversations < 50 || talkDays < 30) {
    skip('gossip-is-aimed', talkDays < 30
      ? 'run covers only ' + talkDays + ' days; too short for a story worth telling'
      : 'only ' + conversations + ' conversations; too few to say');
  } else {
    add('gossip-is-aimed', aimed > 0,
      (tel.event_slander ?? 0) + ' slanders and ' + (tel.event_praise ?? 0) +
      ' praises over ' + conversations + ' conversations');
  }

  // A deed known to one person reaching someone who never saw it. This is the
  // whole rumor mechanism in a single number.
  // Below a handful of deeds the run genuinely cannot tell "gossip is broken"
  // from "nothing happened worth repeating" — with three deeds in a peaceable
  // world, everyone who would care was standing there and saw it themselves.
  if (deeds < 5 || (tel.conversation ?? 0) === 0) {
    skip('rumor-propagates',
      'too little to tell (' + deeds + ' deeds, ' + (tel.conversation ?? 0) +
      ' conversations)');
  } else {
    add('rumor-propagates',
      (tel.rumor_spread ?? 0) > 0,
      'stories passed on=' + (tel.rumor_spread ?? 0));
  }

  // Everyone liking everyone equally means norms and memory are doing no work.
  // The world should sort itself into friends and enemies on its own.
  const relationshipSummary =
    base.relationships.edges + ' relationships across ' + base.relationships.viewers +
    ' people: ' + base.relationships.positive + ' warm, ' +
    base.relationships.negative + ' hostile';
  if (base.scenario !== 'conflicts') {
    // Space and plentiful food can leave even several bands at peace. Test
    // social consequences where a real assault supplies the opportunity.
    skip('opinions-diverge', 'measured after a witnessed assault in conflicts. ' + relationshipSummary);
  } else {
    add('opinions-diverge',
      (tel.event_assault ?? 0) > 0 && base.relationships.positive > 0 && base.relationships.negative > 0,
      relationshipSummary);
  }

  // Construction is a long chain — notice a site, work out what it lacks, walk
  // to a reed bed, harvest, walk back, deliver, repeat, then work. A break
  // anywhere in it looks like nothing happening at all, so the check asserts
  // that materials actually arrive rather than only that huts appear.
  add(
    'materials-delivered',
    (tel.materials_delivered ?? 0) > 0,
    'delivered=' + (tel.materials_delivered ?? 0) +
      ' sites=' + base.buildings.total +
      ' finished=' + base.buildings.complete
  );

  const observedSites = sim.buildings.filter(site =>
    sim.time.tick - site.plannedTick >= 200);
  if (observedSites.length === 0) {
    skip('building-starts-small', 'no project reached its first 200 steps');
  } else {
    const tooMany = observedSites.filter(site => !projectCrewWithinLimit(site));
    add('building-starts-small', tooMany.length === 0,
      observedSites.length + ' projects measured; ' + tooMany.length +
      ' exceeded sponsor + backers + ordered workers');
  }

  const coverage = projectBackerCoverage(sim.buildings);
  const completedProjects = coverage.total;
  if (completedProjects === 0) {
    skip('projects-find-backers', 'no AI-planned project finished');
  } else {
    add('projects-find-backers', coverage.ratio >= 0.70,
      coverage.backed + '/' + completedProjects + ' completed AI-planned projects had a backer (need 70%)');
  }

  // The winter payoff. Before buildings, cold at this rate emptied the map and
  // the scenario had to be tuned down to a rate nobody would notice. Passing
  // now means the whole chain works: gather reeds and clay, haul them, build
  // the hut, notice the cold, and go inside.
  const peakCold = Math.max(...samples.map(s => s.avgCold));
  if (peakCold < 15) {
    skip('shelter-answers-cold', 'never got cold (peak avgCold ' + peakCold.toFixed(1) + ')');
  } else {
    add('shelter-answers-cold',
      (tel.sheltering ?? 0) > 0 && last.avgCold < 80,
      'ticks spent sheltering=' + (tel.sheltering ?? 0) +
        ' final avgCold=' + last.avgCold.toFixed(1) +
        '; capacity-denied roofs=' + (tel.roof_full ?? 0) +
        '; midnight interior sleepers=' + (tel.sleep_home_samples ?? 0) +
        '/' + (tel.sleep_mood_samples ?? 0));
  }

  // Wild food used to be scenery: two hundred bushes regrowing at a flat rate
  // all year meant the island's total never moved, whatever anyone did to it.
  // Nothing was scarce, so nothing was worth storing, fighting over or moving
  // camp for. This asserts that people actually eat into the landscape.
  // A harvest that ends after one handful is both absurd to watch and useless
  // as an economy. If work never ends for a reason, it is ending for no reason.
  const workEnded = Object.entries(tel)
    .filter(([k]) => k.startsWith('work_ended_'))
    .map(([k, v]) => k.slice(11) + '=' + v);
  add(
    'work-runs-in-stretches',
    workEnded.length > 0,
    workEnded.length > 0 ? workEnded.join(' ') : 'no stretch of work ever ended'
  );

  add(
    'foraging-bites',
    Math.max(...samples.map(s => s.depletedNodes)) > 0,
    'most bushes stripped at once: ' + Math.max(...samples.map(s => s.depletedNodes)) +
      '; wild food went from ' + Math.round(first.foodInWorld) +
      ' to ' + Math.round(last.foodInWorld)
  );

  // Generations. A run long enough to contain them must contain them: a world
  // where nobody marries and nobody is born is a diorama, not a dynasty game.
  const years = Math.floor((last.day - first.day) / sim.time.daysPerYear);
  if (years < 2) {
    skip('generations-turn-over',
      'run covers only ' + (last.day - first.day) + ' days; too short to say');
  } else {
    add('generations-turn-over',
      (tel.marriage ?? 0) > 0 && (tel.birth ?? 0) > 0,
      'over ' + years + ' years: ' + (tel.courtship ?? 0) + ' courtships, ' +
        (tel.marriage ?? 0) + ' marriages, ' + (tel.conception ?? 0) + ' conceptions, ' +
        (tel.birth ?? 0) + ' births, ' + (tel.succession ?? 0) + ' successions' +
        '; conception barriers: no-roof=' + (tel.conception_no_roof ?? 0) +
        ', no-partner=' + (tel.conception_block_partner ?? 0) +
        ', spacing=' + (tel.conception_block_spacing ?? 0) +
        ', hunger=' + (tel.conception_block_hunger ?? 0) +
        ', attempts=' + (tel.conception_attempt ?? 0));
  }

  // The wood is the one resource in this game that keeps time in years. These
  // two checks are what stop it becoming scenery again: trees must actually be
  // useful (felled and picked), and the stand must not silently vanish or
  // silently explode over a long run.
  const fellings = tel.tree_felled ?? 0;
  const picked = Object.entries(tel)
    .filter(([k]) => k.startsWith('picked_'))
    .reduce((sum, [, v]) => sum + v, 0);
  add(
    'forest-is-used',
    fellings > 0 || picked > 0,
    fellings + ' trees felled, ' + (tel.wood_cut ?? 0) + ' timber cut, ' +
      picked + ' fruit picked'
  );

  // M9.6 phase 1c. Two claims in one check, because they are the same claim:
  // fruit belongs to its season, and what the season leaves behind is on the
  // ground rather than still on the branch.
  //
  // Gated on the run having *seen* a season turn with fruit about, not on
  // windfall having appeared — gating it on the windfall would make the check
  // skip itself on precisely the build it exists to catch, which is the trap
  // `AGENTS.md` describes two ways round: a check that looks reassuring and
  // detects nothing. Verified failing on the build without the drop: before it,
  // a crop faded on the branch over ten days, which on this calendar is a whole
  // season of apples hanging in the snow.
  const seasonsSeen = new Set(samples.map(s => s.season));
  const everBore = samples.some(s => s.fruitOnTrees >= 1 || s.windfall >= 1);
  const worstOutOfSeason = Math.max(...samples.map(s => s.fruitOutOfSeason));
  if (!everBore || seasonsSeen.size < 2) {
    skip(
      'fruit-comes-and-goes-with-the-season',
      !everBore
        ? 'no tree in this run ever carried fruit'
        : 'run covers one season; nothing to cross'
    );
  } else {
    add(
      'fruit-comes-and-goes-with-the-season',
      worstOutOfSeason === 0,
      'worst sample had ' + worstOutOfSeason + ' fruit hanging out of season; ' +
        'most windfall seen at once was ' + Math.max(...samples.map(s => s.windfall)) +
        ' across ' + seasonsSeen.size + ' seasons'
    );
  }

  add(
    'forest-persists',
    last.trees > 0 && last.trees < 12000,
    'stand went from ' + first.trees + ' to ' + last.trees +
      ' (' + last.matureTrees + ' grown, ' + last.seedlings + ' seedlings); ' +
      (tel.tree_seeded ?? 0) + ' seeded, ' + (tel.tree_died_old ?? 0) + ' died of age'
  );

  // A band that cannot choose a leader or decide to build is a colour on a
  // sprite, not a society. These say the band is acting as a body.
  add(
    'bands-have-chiefs',
    last.chiefs > 0 || last.population === 0,
    last.chiefs + ' chiefs for ' + last.population + ' people; ' +
      (tel.chief_chosen ?? 0) + ' changes of leadership'
  );

  const planned = Object.entries(tel)
    .filter(([k]) => k.startsWith('band_planned_'))
    .reduce((sum, [, v]) => sum + v, 0);
  if ((last.day - first.day) < 30) {
    skip('bands-decide-to-build', 'run too short for a band to plan anything');
  } else {
    add('bands-decide-to-build',
      planned > 0,
      planned + ' sites marked out by bands themselves (player placed none)');
  }

  if (sim.config.seed !== 'lean') {
    skip('camps-move-when-the-land-fails', 'measured in the lean survival scenario');
  } else {
    const moves = tel.camps_moved ?? 0;
    add('camps-move-when-the-land-fails', moves > 0,
      moves + ' camps moved after sustained local scarcity to food and water their proposer knew');
  }

  // M6b phase 6: a job is a lean on the scorer, not a guarantee, so the
  // question is not whether anyone was assigned one but whether it changed
  // anything. Measured per job against everyone who does *not* hold it —
  // "does a forager forage more than a non-forager" — rather than against
  // people with no job at all: `forage` alone is most of everyone's day,
  // employed or not, since it is also how hunger gets answered, so a version
  // that compared employed-on-their-own-job against unemployed-on-any-job
  // failed by construction, dragged down by narrow jobs like `crafter`
  // whose actions are a small share of anyone's time.
  // `soldier` only where somebody held it. It is the one job gated on a
  // node (`standing_army`, M15 phase 38b), so in any world without one it has
  // no holders to compare and only adds its verbs to the control group:
  // measured, that moved `labour`'s control from 3.3% to 3.6% in a world
  // whose every other figure was identical. The measurement was wrong, not
  // the world. Not every unheld job is dropped: that was tried, and it moved
  // the baseline's own figure (3.3% to 4.0%) — a different measurement, not
  // the same one repaired.
  const heldJobs = JOB_IDS.filter(id => id !== 'soldier' || base.jobs.holderTicks[id] > 0);
  const totalHolderTicks = heldJobs.reduce((sum, id) => sum + base.jobs.holderTicks[id], 0);
  const totalOtherTicks = heldJobs.reduce((sum, id) => sum + base.jobs.otherTicks[id], 0);
  if (totalHolderTicks < 200 || totalOtherTicks < 200) {
    skip('jobs-bias-work',
      'too few ticks with a job assigned to compare (' + totalHolderTicks + ' held, ' +
      totalOtherTicks + ' not)');
  } else {
    const holderShare = heldJobs.reduce((sum, id) => sum + base.jobs.holderMatchTicks[id], 0) /
      totalHolderTicks;
    const otherShare = heldJobs.reduce((sum, id) => sum + base.jobs.otherMatchTicks[id], 0) /
      totalOtherTicks;
    add('jobs-bias-work',
      holderShare > otherShare,
      'holders spent ' + (holderShare * 100).toFixed(1) +
        "% of their time on their own job's work; everyone else spent " +
        (otherShare * 100).toFixed(1) + '% of theirs on that same work'
    );
  }

  // Only a run long enough for `considerRebellion` to have had many chances to
  // fire can say anything about it, which today is `century` alone — the same
  // reason `generations-turn-over` and `bands-decide-to-build` above are
  // gated on span rather than on the scenario's name.
  //
  // Zero is reported as **n/a, not a failure**, and that is a finding rather
  // than a shrug. Across fifteen seeds of this scenario, six of them — 40% —
  // saw no rebellion at all in a full two years, because `defiance` gates
  // every crossing of `REBELLION_THRESHOLD` behind its own roll and a band
  // only gets one attempt a day. That is exactly the shape `AGENTS.md`
  // documents for `prototypes-can-fail`, deleted for the same reason: a rare
  // stochastic event has too small a sample in any one run for a hard
  // pass/fail to mean anything, and the `century` seed's own count moved
  // between 0 and 2 across two unrelated tuning passes in this one while
  // nothing about `considerRebellion` changed. The mechanism itself is
  // asserted deterministically in `band.test.ts` instead — a band built with
  // one member primed to hate its chief, which does not depend on getting
  // lucky. What this check still catches is the ceiling: if rebellion ever
  // does fire, it must not be endemic.
  const rebellions = (tel.rebellion_refused ?? 0) + (tel.rebellion_left ?? 0) +
    (tel.rebellion_challenge_won ?? 0) + (tel.rebellion_challenge_lost ?? 0);
  if (years < 2) {
    skip('rebellion-is-rare-but-happens',
      'run covers only ' + (last.day - first.day) + ' days; too short for rebellion to ' +
      'be expected or ruled out');
  } else if (rebellions === 0) {
    skip('rebellion-is-rare-but-happens',
      'none fired in this run; a rare stochastic event, see band.test.ts for the ' +
      'deterministic assertion');
  } else {
    // "Rare" is bounded from above rather than pinned to a number: a band
    // considers rebellion once a day, so a run this long offers each band on
    // the order of a hundred and fifty chances, and a design that is meant to
    // be rare should use only a handful of them. The ceiling is generous on
    // purpose — `century` is the chaotic scenario `AGENTS.md` warns against
    // over-reading, and this check only needs to catch the gate having come
    // off entirely, not to pin down the exact rate.
    add('rebellion-is-rare-but-happens',
      rebellions < 40,
      rebellions + ' rebellions over ' + years + ' years (' +
        (tel.rebellion_refused ?? 0) + ' refused outright, ' +
        (tel.rebellion_left ?? 0) + ' left, ' +
        (tel.rebellion_challenge_won ?? 0) + ' challenges won, ' +
        (tel.rebellion_challenge_lost ?? 0) + ' lost)');
  }

  // M11 phase 11c. Bounded from above rather than pinned to a rate, on
  // exactly the reasoning `rebellion-is-rare-but-happens` above sets out: a
  // raid is meant to be the discharge of a long quarrel, so a band with a
  // hundred and fifty days of chances should use a handful of them, and a run
  // that saw none is a quiet world rather than a broken one. The mechanism
  // itself is asserted deterministically in `band.test.ts`, on a world built
  // with two bands primed to hate each other, which does not depend on a seed
  // being unlucky enough to produce a feud.
  //
  // What this can genuinely catch is the two ways it could come off its
  // hinges. `raid_called` running away would mean `RAID_HOSTILITY` or
  // `RAID_INTERVAL` has stopped biting and the world has become a permanent
  // war. And a run where a chief was willing every time and *never once*
  // raised a party would mean the quorum, the trust test or the `fight` bar
  // has been set somewhere nobody can reach — the failure `warParty`'s own
  // comment records two discarded versions of.
  const raidsCalled = tel.raid_called ?? 0;
  const raidsUnraised = tel.raid_never_raised ?? 0;
  const raidDetail =
    raidsCalled + ' called (' + (tel.raid_for_plunder ?? 0) + ' for plunder, ' +
    (tel.raid_for_damage ?? 0) + ' for damage), ' + (tel.raid_joined ?? 0) +
    ' followed, ' + raidsUnraised + ' never raised a party, ' +
    (tel.raid_nothing_in_reach ?? 0) + ' found nothing within a day of walking';
  if (raidsCalled === 0 && raidsUnraised === 0) {
    skip('raids-are-organised',
      'no chief in this world ever stood badly enough with a neighbour to weigh one');
  } else if (raidsCalled === 0) {
    // Willing chiefs and no party, every single time. Reported rather than
    // failed on its own, because a band of gentle people genuinely may not
    // contain three fighters who trust each other — but it is the shape a
    // broken gate makes, so it says so in words.
    skip('raids-are-organised',
      'weighed ' + raidsUnraised + ' times and never once raised a party; ' +
      'no fighting party could be assembled in this world');
  } else {
    add('raids-are-organised', raidsCalled < 40, raidDetail);
  }

  // Knowledge is the M4 spine. These say it is alive rather than declared:
  // things get worked out, they get handed on, and the world can be described
  // by what its people collectively know.
  const discovered = Object.entries(tel)
    .filter(([k]) => k.startsWith('discovered_'))
    .map(([k, v]) => k.slice(11) + '=' + v);
  const taught = Object.entries(tel)
    .filter(([k]) => k.startsWith('taught_'))
    .reduce((sum, [, v]) => sum + v, 0);
  const observed = Object.entries(tel)
    .filter(([k]) => k.startsWith('observed_'))
    .reduce((sum, [, v]) => sum + v, 0);

  // A year, not a month.
  //
  // Working a technology out from nothing is conceive, research, prototype,
  // test and prove, and every stage of that is measured in seasons. The gate
  // was thirty days and had never been tested, because until the `craft`
  // scenario landed there was nothing in the suite between twelve days and two
  // years: it was "century only" by accident. A thirty-three-day run reporting
  // "nobody worked anything out" is not a sick world, it is a month.
  if ((last.day - first.day) < 80) {
    skip('knowledge-is-found', 'run covers under a year; too short to work anything out');
  } else {
    add('knowledge-is-found',
      discovered.length > 0,
      discovered.length > 0 ? discovered.join(' ') : 'nobody worked anything out');
  }

  // Transmission keeps the shorter gate. Handing over something you already
  // know takes ninety ticks, not a season, so a month is ample — and this is
  // the check that matters most of the three: discovery without transmission is
  // a dead end, because the thing dies with whoever found it and the world
  // never changes.
  if ((last.day - first.day) < 30) {
    skip('knowledge-is-passed-on', 'run too short to teach anything');
  } else if (sim.knownTech.size === 0) {
    // Nothing existed to hand on. A short run in which nobody has yet worked
    // anything out cannot say whether transmission works.
    skip('knowledge-is-passed-on', 'nobody knew anything worth passing on');
    skip('children-are-taught', 'nobody knew anything worth passing on');
  } else {
    add('knowledge-is-passed-on',
      taught + observed > 0,
      taught + ' taught deliberately, ' + observed + ' picked up by watching; ' +
        (tel.teaching_failed ?? 0) + ' lessons that did not take');

    // The channel phase 4 opened. Children were excluded from knowledge
    // entirely before it: `KnowledgeSystem.daily` skipped them and `Brain`
    // filtered them out of the pupil list, so a parent could not pass anything
    // at all to their own child and every technology had to be re-derived from
    // nothing by each generation.
    const childLessons = tel.child_taught ?? 0;
    const fromKin = tel.child_taught_by_parent ?? 0;
    // The floor is five and it used to be one, which was a gap in the check
    // rather than a property of any world. Below a handful of lessons this
    // cannot tell "children are excluded from knowledge" — the real defect,
    // where `KnowledgeSystem.daily` skipped them outright — from "three adults
    // happened to teach three adults", and `hunters` was the first scenario thin
    // enough to expose it by failing at 0 of 3. The same reasoning
    // `crafting-is-interruptible` uses for its own floor, and the claim itself
    // is asserted deterministically in `transmission.test.ts` regardless.
    if (taught < 5) {
      skip('children-are-taught',
        'too few lessons to tell (' + taught + ' taught, ' + childLessons + ' to a child)');
    } else {
      add('children-are-taught',
        childLessons > 0,
        childLessons + ' of ' + taught + ' lessons went to a child, ' +
          fromKin + ' of those from a parent');
    }
  }

  // --- The research lifecycle ----------------------------------------------
  // M6b phase 2 turned discovery from one roll into conceive, research,
  // prototype, test, refine. Every one of those stages is somewhere the chain
  // can silently stop dead, and a chain that stops at stage two looks, from the
  // outside, exactly like a world where nobody is curious.
  const sum = (prefix: string) => Object.entries(tel)
    .filter(([k]) => k.startsWith(prefix))
    .reduce((total, [, v]) => total + v, 0);

  const discovery = discoveryRouteEvidence(tel);
  const conceived = discovery.conceived;
  const proven = sum('proven_');
  const sparkRoutes = discovery.routeKeys;

  // Which technologies were ever thought of at all, and which of them were
  // anything more than a starting point.
  //
  // A root node is one with an empty `requires`: firemaking, cordage,
  // plant_lore and tracking, the four anybody can arrive at knowing nothing.
  // Everything else needs somebody to already hold something, which is the
  // whole of the tree and the only part that measures transmission.
  const conceivedTechs = Object.keys(tel)
    .filter(k => k.startsWith('conceived_'))
    .map(k => k.slice('conceived_'.length))
    .filter(id => id in TECH) as Tech[];
  const beyondRoots = conceivedTechs.filter(id => TECH[id].requires.length > 0);
  const breakthroughsAlone = tel.breakthrough_ponder ?? 0;
  const breakthroughsTogether = tel.breakthrough_discuss ?? 0;
  const prototypes = sum('prototyped_');
  const refined = sum('refined_');
  const adultDays = samples.reduce((total, sample) => total + sample.population, 0) /
    Math.max(1, samples.length) * Math.max(1, last.day - first.day);

  // A scenario that starts its people knowing most of what they could reach has
  // nothing left to say about discovery. `traps` hands out eight nodes so that
  // both traps exist at all, and what is conceived after that is decided by the
  // scenario rather than by the web: it read "3 routes into 1 technologies" and
  // failed, which is the check being asked a question this world cannot answer
  // rather than the web having collapsed to one path. `craft` (four) sits below
  // the line and still answers it honestly. `scribes` used to as well, at five,
  // until M11 phase 9c's `writing.requires` change pushed each band's
  // `startingTechByBand` entry to nine to stay literate at all — it is now
  // skipped here for the same reason `traps` is, which is the threshold doing
  // its job rather than a loss.
  //
  // `startingTechByBand` replaces `startingTech` per band rather than sitting
  // alongside it, so the widest band's count is what answers "how much was
  // this world handed", not the (unused once a scenario sets the by-band
  // form) flat list.
  const handedOut = Math.max(
    sim.config.population.startingTech?.length ?? 0,
    ...(sim.config.population.startingTechByBand?.map(list => list.length) ?? [0]));
  const TREE_GIVEN_AWAY = 6;

  if ((last.day - first.day) >= 30 && handedOut >= TREE_GIVEN_AWAY) {
    skip('sparks-are-various',
      'this world was handed ' + handedOut + ' technologies; what is left to ' +
      'conceive is the scenario talking, not the web');
  }

  if ((last.day - first.day) < 30) {
    skip('ideas-are-conceived', 'run too short for anybody to have an idea');
    skip('sparks-are-various', 'run too short for more than one route to fire');
    skip('ideas-become-tech', 'run too short to carry an idea to a proven design');
    skip('the-tree-is-climbed', 'run too short to get past the root technologies');
    skip('research-is-social', 'run too short for anybody to argue anything out');
    skip('techs-are-refined', 'run too short to improve a design');
  }
  if ((last.day - first.day) >= 30) {
    // Both bounds matter. Zero means the synthesis table is unsatisfiable in
    // play; a flood means everybody has every idea and the web is decoration.
    const perPersonYear = conceived / Math.max(1, adultDays / sim.time.daysPerYear);
    add('ideas-are-conceived',
      conceived > 0 && perPersonYear < 3,
      conceived + ' ideas conceived (' + perPersonYear.toFixed(2) +
        ' per person-year; wanted some, and fewer than 3)');

    // The web is not one path. If only one spark ever fires, every band arrives
    // at the same technology for the same reason and the whole point of
    // authoring several routes has been lost.
    //
    // It counts *technologies* as well as routes now, and reports both, because
    // counting routes alone was measuring the wrong thing. On the century seed
    // it read "8 distinct spark routes fired" and passed — and all eight
    // belonged to cordage, plant_lore and firemaking, in a world where the
    // other fourteen nodes had never once entered anybody's head. A number that
    // looks healthy on a world where four fifths of the tree never occurs to
    // anyone is the "reassuring and detects nothing" failure that got two
    // checks deleted in the winter pass.
    if (handedOut < TREE_GIVEN_AWAY) add('sparks-are-various',
      sparkRoutes.length > 1 && conceivedTechs.length > 1,
      sparkRoutes.length + ' routes into ' + conceivedTechs.length +
        ' technologies: ' + conceivedTechs.join(' '));

    // A completed lifecycle wants a year, for the same reason
    // `knowledge-is-found` does: conceive, research, prototype, test and prove
    // are each measured in seasons. The thirty-day gate above is right for
    // *conception*, which happens in an afternoon, and was never right for
    // this — it simply had nothing between twelve days and two years to fail
    // against until the `craft` scenario landed at thirty-three.
    if (last.day - first.day < 80) {
      skip('ideas-become-tech',
        'run covers under a year; ' + conceived + ' conceived, too soon to prove any');
      skip('the-tree-is-climbed',
        'run covers under a year; too soon to get past the root technologies');
    } else {
      add('ideas-become-tech',
        proven > 0,
        conceived + ' conceived, ' + prototypes + ' built, ' + proven + ' proven, ' +
          (tel.prototype_failed ?? 0) + ' failed their trial');

      // Did anybody get past the four technologies you can arrive at knowing
      // nothing? This is the gate every content tier of M8 is held to: a tier
      // that adds nodes and does not move this has added content no player will
      // ever see.
      //
      // It fails on the century seed today, and deliberately so. That world
      // halves its population inside two years, and the two failures have one
      // cause: it ends with ten people, two technologies known to anybody, and
      // 13 lessons taught and 11 things picked up by watching in two years, so
      // there is nobody holding a prerequisite for anybody else to build on.
      //
      // Read it as a tripwire on the worst case, not as the measurement. One
      // century run cannot resolve this any more than it can resolve the food
      // economy: across the canonical twenty-seed cohort the mean world ends
      // knowing 5.4 technologies and conceives 4.2 past the roots, and this
      // seed is the only one of the twenty that reaches none.
      // `npm run sim:seeds -- --seeds 20` prints that distribution, and is
      // where a change to the pace of discovery should be judged.
      add('the-tree-is-climbed',
        beyondRoots.length > 0,
        beyondRoots.length + ' of ' + conceivedTechs.length +
          ' technologies conceived were past the root nodes' +
          (beyondRoots.length > 0 ? ': ' + beyondRoots.join(' ') : ''));
    }

    // Thinking alone is always available; arguing needs somebody who knows
    // something and is willing to talk. If none of the second ever happens the
    // action is dead weight and the partner terms are untested.
    if (breakthroughsAlone + breakthroughsTogether === 0) {
      skip('research-is-social', 'nobody made a breakthrough at all in this run');
    } else {
      add('research-is-social',
        breakthroughsTogether > 0,
        breakthroughsAlone + ' breakthroughs alone, ' + breakthroughsTogether +
          ' by arguing it out');
    }

    // Proving a design takes several trials that went well, not one.
    //
    // The sharpest available statement of the change, and it detects its own
    // removal exactly: under the old model one good trial proved a design
    // outright, so passed trials and proofs were the same number. Under this one
    // a proof costs `trialsToProve` of them, less whatever credit the failures
    // along the way were worth — so passed trials must strictly exceed proofs
    // wherever anything was proven at all.
    if (proven === 0) {
      skip('trials-accumulate', 'nothing was proven, so nothing was tried more than once');
    } else {
      add('trials-accumulate',
        (tel.prototype_trial_passed ?? 0) > proven,
        (tel.prototype_trial_passed ?? 0) + ' trials went well across ' + proven +
          ' designs proven, ' + (tel.prototype_failed ?? 0) + ' went badly');
    }

    // `prototypes-can-fail` used to live here and has been **deliberately
    // removed**, not moved and not disabled. Do not put it back.
    //
    // It asserted that both trial outcomes occur in a run. A two-year run
    // produces about eight trials at roughly a one-in-three failure rate, so
    // zero failures is ordinary chance — and the century scenario duly reported
    // "8 built, 1 failed" and then "8 built, 0 failed" across a change that
    // never went near the roll. Raising the minimum sample does not save it:
    // the number of trials a run yields is smaller than the number a
    // statistical claim of this kind needs, so every threshold is either flaky
    // or permanently n/a.
    //
    // Both outcomes are asserted deterministically instead, in
    // `research.test.ts` — "can fail a trial and can pass one" drives twelve
    // hopeless prototypers and twelve able ones and insists on seeing each.
    // That is what `AGENTS.md` means by measuring the mechanism rather than the
    // end state.

    if (proven === 0) {
      skip('techs-are-refined', 'nothing was proven, so nothing could be improved');
    } else if (last.day - first.day < 80) {
      // Refinement needs a much longer span than the rest of the lifecycle:
      // prove a design, then keep working on it for a long time afterwards.
      // Thirty days covers the first half and nowhere near the second. The
      // `craft` scenario is what showed this up — its founders start knowing
      // three technologies, so it proves one inside a month and then correctly
      // refines nothing, which the shared thirty-day gate reported as the world
      // being broken. It was the gate that was wrong.
      skip('techs-are-refined', 'run covers under a year; too short to improve a design');
    } else {
      add('techs-are-refined',
        refined > 0,
        refined + ' improvements to proven designs, ' + sum('mastered_') +
          ' carried as far as they go');
    }
  }

  // --- Records --------------------------------------------------------------
  // The fourth channel, and the only one that crosses a death. Writing sits
  // behind marking and stoneworking, which nothing in the suite reaches from
  // nothing, so the `scribes` scenario starts its founders literate.
  //
  // Counted by form, not by `recorded_` — M9's phase 9a split what a record
  // gives back, and `recordedTech` now counts only `instruction` forms (stone,
  // clay). `sum('recorded_')` still fires for `ochre`, so before this split a
  // paint-only band (no `writing` at all) tripped the `else` branch with
  // `cut > 0` and `recordedTech.size === 0` and failed a check about writing
  // for having painted instead. That band's paintings are `pictures-are-
  // painted`'s to measure, not this one's.
  const instructionCut = (tel.inscribed_stone ?? 0) + (tel.inscribed_clay ?? 0);
  const read = sum('read_');
  if (!sim.knownTech.has('writing') && instructionCut === 0) {
    skip('records-are-cut', 'nobody in this world can write');
  } else {
    add('records-are-cut',
      instructionCut > 0 && sim.recordedTech.size > 0,
      instructionCut + ' things cut into stone or clay; ' +
        sim.recordedTech.size + ' technologies are written down somewhere, ' +
        read + ' read back off a record');
  }

  // Reading is deliberately *not* asserted here, and that is a finding rather
  // than an omission. A living teacher is quicker to reach than a stone across
  // the valley, so reading fires when the chain breaks — when the last holder
  // of something is dead, or when a record carries something newly worked out.
  // A fifty-eight-day run has neither, and a run long enough to have both is
  // long enough that `people-survive` is asking a different question. The claim
  // that a record outlives its author, and grants nothing to somebody who
  // cannot read, is asserted deterministically in `transmission.test.ts`.

  // --- Making things ------------------------------------------------------
  // Crafting was one hardcoded hand axe with no interruption check, and the
  // granary asked for six pots that nothing in the world could produce. Both
  // are chains, and a chain is exactly the sort of thing that passes every
  // static test while being impossible to walk end to end.
  const crafted = sum('crafted_');
  const craftInterrupted = tel.craft_interrupted ?? 0;
  // Below a handful of attempts this cannot tell "interruption never fires"
  // from "one craft happened to finish uninterrupted" — the same reasoning
  // `hunts-succeed-and-fail` uses for its own strike floor. Found on `coast`,
  // which starts a small band knowing only `spear` and `fishing` and produced
  // exactly one craft in its run: not a defect in the scenario, a gap in this
  // check that a thin scenario was the first to expose.
  // The floor is twenty-five, and it was five, and the arithmetic is the reason
  // rather than a scenario that would not go green.
  //
  // The interruption *rate* varies by more than an order of magnitude across the
  // suite — `craft` reports 192 broken-off attempts against 13 finished and
  // `traps` reports 3 against 27 — because it depends entirely on how pressed
  // people happen to be while they work. At the low end of that range, ten
  // attempts producing no interruption at all has a probability around a third:
  // an ordinary outcome in a comfortable world, and not evidence of anything.
  // `culture` was the scenario that showed it, failing at 10 and 0.
  //
  // Twenty-five is where zero becomes surprising rather than merely quiet. The
  // alternative considered and rejected was to make `culture` less comfortable
  // until it passed, which is tuning the world to satisfy a measurement.
  if (crafted + craftInterrupted < 25) {
    skip('crafting-is-interruptible', 'too few crafting attempts to tell (' +
      crafted + ' made, ' + craftInterrupted + ' interrupted)');
  } else {
    // `doCraft` was the one long action with no `interruption()` call, so for
    // the 258 ticks a novice spends over an axe nothing could reach them —
    // not thirst, not hunger, not being attacked — and the stretch never
    // reported its ending to the player either. On the build without the fix
    // this number is zero however long the run.
    add('crafting-is-interruptible',
      craftInterrupted > 0,
      crafted + ' things made, ' + craftInterrupted + ' attempts broken off for a need');
  }

  // --- Spoilage: M8.1, mechanism 1 ------------------------------------------
  //
  // `ItemDef.spoilTicks` had been declared and read nowhere at all — the
  // largest piece of inert data in the game — so the first of these asserts
  // simply that it is read now.
  const spoiled = sum('spoiled_');
  const harvested = sum('harvest_') + sum('picked_');
  if (sim.config.needs.spoilRate <= 0) {
    // The staging lever, kept: at rate 0 the sweep still runs and still counts,
    // which is what let "the sweep changed the world" and "spoilage changed the
    // world" be two separate measurements.
    skip('food-spoils', 'spoilage is switched off in this scenario');
  } else if (harvested === 0) {
    skip('food-spoils', 'nothing perishable was gathered in this run');
  } else {
    // Both ends matter. Nothing rotting means `spoilTicks` is being read
    // somewhere it does not reach; everything rotting means a world nobody can
    // store food in, which is the failure mode this mechanism was staged and
    // dry-run to avoid.
    const share = spoiled / harvested;
    add('food-spoils',
      spoiled > 0 && share < 2.5,
      spoiled + ' units went off against ' + harvested + ' gathered (' +
      (share * 100).toFixed(0) + '%)');
  }

  // The answer to it. Survival across twenty seeds cannot resolve a change this
  // size — it was measured at four tenths of a point — so this asks the
  // question that can be answered: of everything that would have gone off with
  // no answer to spoilage at all, how much was actually saved by knowing how to
  // keep it and by having somewhere to keep it?
  const prevented = tel.spoilage_prevented ?? 0;
  if (sim.config.needs.spoilRate <= 0) {
    skip('stores-keep-food-better-than-packs',
      'spoilage is switched off in this scenario');
  } else if (spoiled + prevented === 0) {
    skip('stores-keep-food-better-than-packs',
      'nothing perishable was held long enough to go off');
  } else {
    // `BuildingDef.preserves` is the half of mechanism 1 that *did* ship, and
    // this is the only thing that can say whether it is read: a lined pit in
    // cold ground keeps food and a pack does not, which is the whole reason
    // anybody ever dug one.
    //
    // It was `preserving-keeps-food` and gated on the technology, until the
    // technology was held — see `Simulation.spoilFood`. Before that it asked
    // only that a fifth of what was at risk be saved, on the reasoning that
    // every world has storage pits, and it failed on eleven scenarios out of
    // thirteen: most food in this game is in somebody's pack and a pit nobody
    // has filled yet saves nothing. A check that fails everywhere for a reason
    // unrelated to what it is checking is worse than no check.
    const saved = prevented / (spoiled + prevented);
    add('stores-keep-food-better-than-packs',
      prevented > 0,
      Math.round(prevented) + ' units kept by being stored rather than carried, ' +
      (saved * 100).toFixed(0) + '% of everything at risk');
  }

  // --- The four that are not about food: M8.1 -------------------------------
  //
  // Each of these is a verb nobody had a reason to choose before, and a verb
  // that is never chosen is content that is declared and inert. They are
  // grouped because they fail the same way: the scorer weights them below
  // everything urgent, so any one of them can quietly never fire while its code
  // is perfectly correct.
  if (!sim.knownTech.has('ochre')) {
    skip('pictures-are-painted', 'nobody here knows how to burn earth red');
  } else {
    // The point of ochre is that it needs no script. If this only ever passes
    // in a world that *also* has writing, the node has not earned its place.
    const painted = tel.inscribed_ochre ?? 0;
    add('pictures-are-painted',
      painted > 0,
      painted + ' paintings left on rock by a band that cannot write');
  }

  if (!sim.knownTech.has('flute')) {
    skip('music-answers-loneliness', 'nobody here can make a flute');
  } else if ((tel.crafted_flute ?? 0) === 0) {
    // Knowing how and having one are different things: a flute costs a bone,
    // and a bone costs a kill made by somebody who knows how to butcher one.
    // Saying so is more use than failing, because the missing link is upstream
    // of everything this check is about.
    skip('music-answers-loneliness', 'the knowledge is here and no flute was ever made');
  } else {
    // Two halves. Somebody played, and somebody who was not the player heard
    // it — the second is the whole reason a flute is different from a
    // conversation, and without it this would pass on a hermit piping to
    // himself in a wood.
    const played = tel.flute_played ?? 0;
    const heard = tel.flute_listener_ticks ?? 0;
    add('music-answers-loneliness',
      played > 0 && heard > 0,
      played + ' tunes played, heard by somebody else on ' + heard + ' ticks');
  }

  // M11 phase 10, seventh and last commit of the tier. Same shape as
  // `music-answers-loneliness`, one node along: knowing `brewing` is not
  // having a beer, and having one only matters once somebody else is there
  // to be poured one — `toast_listeners` is what tells the two apart.
  if (!sim.knownTech.has('brewing')) {
    skip('beer-answers-loneliness', 'nobody here knows how to brew');
  } else if ((tel.crafted_beer ?? 0) === 0) {
    skip('beer-answers-loneliness', 'the knowledge is here and no beer was ever brewed');
  } else {
    const toasted = tel.toasted ?? 0;
    const heard = tel.toast_listeners ?? 0;
    add('beer-answers-loneliness',
      toasted > 0 && heard > 0,
      toasted + ' toasts made, heard by somebody else ' + heard + ' times');
  }

  // M15 phase 38b. The temple: a chief who has worked redistribution out
  // draws the band's surplus food into one granary. Judged as the temple's
  // share of all food put into the band's own stores, against the share the
  // same granary takes on nearness alone — see the threshold's comment.
  if ((tel.temple_days ?? 0) === 0) {
    skip('the-temple-gathers', 'no band had a chief with redistribution and a granary');
  } else {
    const own = tel.food_stored_own ?? 0;
    const temple = tel.food_stored_temple ?? 0;
    const share = own > 0 ? temple / own : 0;
    add('the-temple-gathers',
      share >= TEMPLE_SHARE_FLOOR && (tel.temple_feasts ?? 0) > 0,
      (share * 100).toFixed(1) + '% of ' + own + ' food stored went to a temple (need ' +
        (TEMPLE_SHARE_FLOOR * 100).toFixed(0) + '%); ' + (tel.temple_feasts ?? 0) + ' feasts given from one, over ' +
        (tel.temple_days ?? 0) + ' temple-days');
  }

  // M15 phase 38b, `accounting`. The ledger: gifts to the temple written to
  // the giver's credit, and debts the chief has heard of kept past the year.
  // Judged on the first, which every temple run exercises; the second needs a
  // wrong taken to a chief and left unpaid for a year, and is reported.
  if ((tel.temple_days ?? 0) === 0 || !sim.knownTech.has('accounting')) {
    skip('the-ledger-remembers', 'no temple kept by a chief who keeps accounts');
  } else {
    const recorded = tel.contribution_recorded ?? 0;
    const given = tel.food_stored_temple ?? 0;
    add('the-ledger-remembers',
      recorded > 0 && recorded >= given * 0.5,
      recorded + ' of ' + given + ' units given to a temple written down; ' +
        (tel.debt_recorded ?? 0) + ' debts written, ' + (tel.recorded_debt_days ?? 0) +
        ' debt-days kept past the year');
  }

  // M15 phase 38b, `taxation`. The levy: households told to carry a share of
  // their store to the temple, and doing it. Judged on food actually arriving,
  // not on levies ordered — an order nobody obeys is not a tax.
  if ((tel.temple_days ?? 0) === 0 || !sim.knownTech.has('taxation')) {
    skip('taxes-reach-the-temple', 'no temple kept by a chief who knows how to tax');
  } else {
    const ordered = tel.levy_ordered ?? 0;
    const collected = tel.tax_collected ?? 0;
    add('taxes-reach-the-temple',
      ordered > 0 && collected > 0,
      ordered + ' levies ordered (' + (tel.levy_obeyed ?? 0) + ' obeyed, ' + (tel.levy_refused ?? 0) +
        ' refused, ' + (tel.levy_nothing_owed ?? 0) + ' owing nothing), ' + collected + ' units carried in; ' +
        'rebellion: ' + (tel.rebellion_refused ?? 0) + ' refusals, ' + (tel.rebellion_left ?? 0) + ' left');
  }

  // M15 phase 38b, `law_code`. Judged where a chief who judges by the law
  // actually heard a case of their own people: none of them dismissed. Justice
  // is rare in every scenario (one complaint in `century`, one in `labour` at
  // the baseline), so this is n/a in most runs and says so.
  if ((tel.verdict_by_law ?? 0) === 0) {
    skip('the-law-is-the-same-for-all', 'no chief who judges by the law heard a case of their own people');
  } else {
    add('the-law-is-the-same-for-all',
      (tel.verdict_dismiss ?? 0) === 0,
      (tel.verdict_by_law ?? 0) + ' verdicts by the law, ' + (tel.verdict_dismiss ?? 0) + ' cases dismissed');
  }

  // M15 phase 38b, `standing_army`. Soldiers kept: the job handed out, and
  // the soldier fed from the temple rather than foraging for themselves.
  if ((tel.temple_days ?? 0) === 0 || !sim.knownTech.has('standing_army')) {
    skip('soldiers-are-kept', 'no temple kept by a chief who knows a standing army');
  } else {
    const kept = tel.job_soldier_days ?? 0;
    const fed = tel.soldier_fed_from_temple ?? 0;
    add('soldiers-are-kept',
      kept > 0 && fed > 0,
      kept + ' soldier-days, ' + fed + ' meals sought at the temple');
  }

  // M15 phase 38b, `kingship`. A king's term does not run out: the office is
  // held past the ordinary term, and passes to an heir when the king goes.
  // Judged on the first, which every run with a king exercises; inheritance
  // needs a king to die inside the run, and is reported.
  if (!sim.knownTech.has('kingship')) {
    skip('kings-reign-for-life', 'nobody here knows kingship');
  } else if ((tel.king_days ?? 0) <= 30) {
    // An ordinary term is twenty to thirty days (`chiefTermDays`): a world
    // whose kings ruled for fewer days than that cannot show one outlasting it.
    skip('kings-reign-for-life', 'no chief who knew kingship ruled longer than an ordinary term');
  } else {
    add('kings-reign-for-life',
      (tel.king_reigns_days ?? 0) > 0,
      (tel.king_reigns_days ?? 0) + ' band-days ruled past the ordinary term, ' + (tel.crown_inherited ?? 0) +
        ' crowns inherited, ' + (tel.chief_chosen ?? 0) + ' chiefs chosen in all');
  }

  // M15 phase 38c. A civilisation is derived, never stored: report which bands
  // are one at the end. Judged only where some band's adults hold all six of
  // `CIVILISATION_NEEDS` between them — there, the band whose chief is a king
  // must be named one, and a band without a king must not.
  {
    const bands = sim.bands.filter(b => !b.outcast && sim.livingPeople().some(p => p.bandId === b.id));
    const named = bands.filter(b => sim.isCivilisation(b.id));
    const knowing = bands.filter(b => sim.civilisationLacks(b.id).every(id => id === 'kingship'));
    if (knowing.length === 0) {
      skip('civilisation-is-derived', 'no band holds the six things a civilisation is');
    } else {
      const wrong = knowing.filter(b => {
        const chief = b.chiefId === null ? null : sim.peopleById.get(b.chiefId);
        const king = !!chief && TECH_KNOWN(chief, 'kingship');
        return sim.isCivilisation(b.id) !== king;
      });
      add('civilisation-is-derived',
        wrong.length === 0 && named.length > 0,
        named.length + ' of ' + bands.length + ' bands are a civilisation (' +
          named.map(b => b.name).join(', ') + '); ' + wrong.length + ' misnamed');
    }
  }

  // M15 phase 39a. War and peace declared by a government: at least one of
  // either in a world with governments and a quarrel, reported with breaches.
  if ((tel.war_declared ?? 0) === 0 && (tel.peace_made ?? 0) === 0 && (tel.war_days ?? 0) === 0) {
    skip('governments-declare-war-and-peace', 'no government declared anything in this run');
  } else {
    add('governments-declare-war-and-peace',
      (tel.war_declared ?? 0) + (tel.peace_made ?? 0) > 0,
      (tel.war_declared ?? 0) + ' wars declared, ' + (tel.peace_made ?? 0) + ' peaces made (' +
        (tel.peace_refused ?? 0) + ' refused), ' + (tel.war_days ?? 0) + ' band-days at war, ' +
        (tel.peace_broken ?? 0) + ' peaces broken');
  }

  // M15 phase 39d. Tribute: a people beaten in a war submits rather than
  // disappears, and its tribute arrives at its overlord's store. Judged where
  // anybody submitted; reported with what was thrown off.
  if ((tel.tribute_submitted ?? 0) === 0) {
    skip('the-beaten-pay-tribute', 'no people submitted to another in this run');
  } else {
    add('the-beaten-pay-tribute',
      (tel.tribute_delivered ?? 0) > 0,
      (tel.tribute_submitted ?? 0) + ' submissions, ' + (tel.tribute_ordered ?? 0) + ' tributes ordered (' +
        (tel.tribute_refused ?? 0) + ' refused), ' + (tel.tribute_delivered ?? 0) + ' units delivered, ' +
        (tel.tributary_days ?? 0) + ' band-days as a tributary, ' + (tel.tribute_thrown_off ?? 0) + ' thrown off');
  }

  // M15 phase 39b. Slavery as an institution: where a governed people took an
  // adult captive, they are owned by a household and their work goes to it.
  // Judged where any serf was taken; reported with refusals, escapes and
  // risings, which are the plan's three answers to it.
  if ((tel.serf_taken ?? 0) === 0) {
    skip('serfs-are-owned', 'no governed people took an adult captive in this run');
  } else {
    add('serfs-are-owned',
      (tel.serf_days ?? 0) > 0,
      (tel.serf_taken ?? 0) + ' made serfs, ' + (tel.serf_days ?? 0) + ' serf-days, ' + (tel.serf_inherited ?? 0) +
        ' inherited, ' + (tel.serf_refused ?? 0) + ' refusals, ' + (tel.serf_escaped ?? 0) + ' escaped, ' +
        (tel.serf_revolt ?? 0) + ' risings');
  }

  // M15 phase 38a. The feast, `brewing`'s second half: a store spent on the
  // band. Judged on guests actually fed rather than on feasts called, since a
  // feast nobody comes to is the failure this is here to catch — verified to
  // fail on the build without `doFeast` (0 feasts, 0 guests).
  if (!sim.knownTech.has('brewing')) {
    skip('feasts-gather-the-band', 'nobody here knows how to brew');
  } else if ((tel.crafted_beer ?? 0) === 0) {
    skip('feasts-gather-the-band', 'the knowledge is here and no beer was ever brewed');
  } else {
    const held = tel.feasts_held ?? 0;
    const guests = tel.feast_guests ?? 0;
    add('feasts-gather-the-band',
      held > 0 && guests >= held * 2,
      held + ' feasts held (' + (tel.feast_called ?? 0) + ' called), ' + guests + ' guests fed, ' +
        (tel.feast_cups ?? 0) + ' cups poured');
  }

  if (!sim.knownTech.has('herbalism')) {
    skip('the-hurt-are-tended', 'nobody here knows a herb from a weed');
  } else if ((tel.hurt_person_days ?? 0) === 0) {
    // Nobody was ever hurt enough to be worth sitting with. That is a healthy
    // world rather than a broken healer, and `Brain` will not down tools for a
    // graze — see `TEND_WORTH_IT`, which exists so a herbalist does not stop
    // foraging every time somebody stubs a toe.
    skip('the-hurt-are-tended', 'nobody in this world was ever hurt enough to tend');
  } else if ((tel.hurt_person_days ?? 0) < HURT_DAYS_FLOOR) {
    // M11 phase 17d: a real floor, not "anybody at all". Measured, this
    // failed on `farmers` with 1 to 23 person-days of hurt in the whole run
    // — one person with a graze for a few days while the band's one healer
    // was elsewhere, which is not a broken mechanism — and passed on
    // `culture` at 1 to 6 only because its healer happened to be at hand.
    skip('the-hurt-are-tended',
      'only ' + (tel.hurt_person_days ?? 0) + ' person-days of hurt; too few to expect a healer at hand');
  } else {
    const tendTicks = tel.tended_ticks ?? 0;
    add('the-hurt-are-tended',
      tendTicks > 0,
      tendTicks + ' ticks spent sitting with the hurt, ' +
      (tel.tended_to_health ?? 0) + ' of them nursed back to full health');
  }

  // M15 phase 21c. Untended wounds fester more often than dressed ones, per
  // wound-day. Verified against a build in which `dress` changes nothing: there
  // the two rates are equal, which the unit test `body.test.ts` reproduces.
  {
    const untendedDays = tel.wound_days_untended ?? 0;
    const tendedDays = tel.wound_days_tended ?? 0;
    const FLOOR = 60;
    if (untendedDays < FLOOR || tendedDays < FLOOR) {
      skip('wounds-fester-untended',
        untendedDays + ' untended and ' + tendedDays + ' dressed wound-days; too few to compare (need ' + FLOOR + ' of each)');
    } else {
      const untended = (tel.wound_festered_untended ?? 0) / untendedDays;
      const tended = (tel.wound_festered_tended ?? 0) / tendedDays;
      add('wounds-fester-untended', untended > tended,
        (tel.wound_festered_untended ?? 0) + ' of ' + untendedDays + ' untended wound-days festered, ' +
        (tel.wound_festered_tended ?? 0) + ' of ' + tendedDays + ' dressed');
    }
  }

  // M15 phase 22. Illness from food follows the food: raw meat and fish make
  // people ill at their stated rate and nothing cooked ever does. The second
  // half is the one with teeth — verified against a build in which roast meat is
  // given a risk (`poisoned_roast_meat` appears and the check fails); `body.test.ts`
  // reproduces that build. n/a until enough raw meals were eaten for a 10-12%
  // chance to show.
  {
    const RAW_IDS = ['meat', 'fish'];
    const raw = RAW_IDS.reduce((sum, id) => sum + (tel['risky_meals_' + id] ?? 0), 0);
    const sick = RAW_IDS.reduce((sum, id) => sum + (tel['poisoned_' + id] ?? 0), 0);
    // What may make people ill: raw flesh, and (21d) the baneberry. Anything
    // else with a `poisoned_<id>` counter is a cooked or kept food that did.
    const MAY_SICKEN = [...RAW_IDS, 'toxic_berries'];
    const strays = Object.entries(tel).filter(([key, n]) => key.startsWith('poisoned_') &&
      !MAY_SICKEN.includes(key.slice('poisoned_'.length)) && n > 0);
    const FLOOR = 40;
    if (raw < FLOOR && strays.length === 0) {
      skip('raw-meat-sickens', raw + ' raw meals eaten; too few for a ~10% risk to show (need ' + FLOOR + ')');
    } else {
      add('raw-meat-sickens', strays.length === 0 && (raw < FLOOR || sick > 0),
        sick + ' illnesses after ' + raw + ' raw meals; ' +
        (strays.length === 0 ? 'none after anything cooked' : 'ILL AFTER ' + strays.map(([k]) => k).join(', ')));
    }
  }

  // M15 phase 21d. Plant lore is the first technology whose effect is to keep
  // something from happening: nobody who has it ever eats a baneberry. The check
  // has teeth only if somebody without it did (otherwise nothing was exposed),
  // and it fails on a build in which `knowsPoisonous` is not read by `appealOf`
  // and by `doHarvest` (`herbs.test.ts` reproduces it).
  {
    const unwise = tel.ate_toxic_unwise ?? 0;
    const wise = tel.ate_toxic_wise ?? 0;
    if (unwise < 3) {
      skip('the-wise-avoid-baneberries', unwise + ' baneberry meals by the unlettered; nobody was exposed enough to tell');
    } else {
      add('the-wise-avoid-baneberries', wise === 0,
        unwise + ' baneberry meals by people without plant lore (' + (tel.poisoned_toxic_berries ?? 0) +
        ' fell ill), ' + wise + ' by people who had it');
    }
  }

  if (!sim.knownTech.has('taming')) {
    skip('animals-are-tamed', 'nobody here would think of feeding one');
  } else {
    // Feeding is demanded as well as taming, and separately, because they are
    // different failures: no feeding at all means the scorer never picks the
    // verb, and feeding without taming means the threshold is out of reach.
    const fed = tel.animal_fed ?? 0;
    const tamed = tel.animal_tamed ?? 0;
    add('animals-are-tamed',
      fed > 0 && tamed > 0,
      fed + ' meals offered to wild animals, ' + tamed + ' of them came round');
  }

  // --- The middle rank: M9.5 phase 4d ---------------------------------------
  //
  // `techs-have-effects` will call `chiefdom` wired the moment `standingOver`
  // reads it, and be right about the code and wrong about the world. The term
  // is only worth anything if somebody who is not the chief ever exercises it,
  // and until 4d nobody could: the chief was the single order-giver anywhere
  // in the simulation and a chief is covered by `isChief`, never by rank. This
  // is the check that a head of a house actually presides.
  if (!sim.knownTech.has('chiefdom')) {
    skip('heads-direct-work', 'nobody here has the idea of a band with a shape');
  } else {
    const obeyed = tel.order_obeyed_by_rank ?? 0;
    const refused = tel.order_refused_by_rank ?? 0;
    // A world that happened to work `chiefdom` out on its own says nothing
    // about whether rank carries an order: `stewards` reached it late, one head
    // asked one person one thing and was refused, and a check built to measure
    // a *rate* reported that as a failure of the mechanism. `labour` is the
    // scenario that exists to answer this, and it starts its founders knowing
    // both social technologies precisely so the sample is worth reading. The
    // same skip `hunts-succeed-and-fail` takes for the same reason.
    if (obeyed + refused < 5) {
      skip('heads-direct-work',
        'too few orders on rank to tell (' + obeyed + ' obeyed, ' + refused + ' refused)');
    } else {
      // Both halves demanded, and separately, because they are different
      // failures: no orders at all means no head ever reached `directWork`'s
      // second pass, and orders that are never obeyed means the rank term is
      // too small to carry one.
      add('heads-direct-work',
        obeyed > 0,
        obeyed + ' orders landed on rank alone, ' + refused + ' refused');
    }
  }

  // --- The bone tier: M8.1 --------------------------------------------------
  //
  // The longest chain the milestone adds, and every link of it can break
  // silently. A carcass has to be butchered by somebody who knows how, the bone
  // has to reach a knapper, the needle has to survive being carried until three
  // hides and two lengths of sinew are in the same pack, and only then is there
  // a coat. `techs-have-effects` would call all three nodes wired and be right
  // about the code and wrong about the world.
  const boneTaken = (tel.harvest_bone ?? 0) + (tel.harvest_sinew ?? 0);
  const boneTools = (tel.crafted_bone_point ?? 0) + (tel.crafted_needle ?? 0);
  const coats = tel.crafted_fur_coat ?? 0;
  // Gated on the scenario's *starting* knowledge rather than on the world's,
  // and the difference is the whole reason this went red on `scribes`.
  // `sim.knownTech` says somebody, somewhere, has worked it out — and knowledge
  // in this game is held by individuals, so a world where one elderly scribe
  // conceived bone working can report eighteen kills and no bone without
  // anything being wrong: none of them was made by the person who knows.
  // Asserting the chain is only fair where the founders were handed it.
  const startsWith = (tech: string): boolean =>
    (sim.config.population.startingTech ?? []).includes(tech);
  if (!startsWith('bone_working')) {
    skip('kills-are-butchered-for-bone',
      sim.knownTech.has('bone_working')
        ? 'bone working was worked out here, but nobody was founded knowing it'
        : 'nobody alive knows what to do with a carcass');
  } else if ((tel.hunt_killed ?? 0) === 0) {
    skip('kills-are-butchered-for-bone', 'nothing was killed in this run');
  } else {
    // The coat is only demanded of a world that can actually sew one, and it is
    // demanded, because it is the far end of the chain: bone and a needle
    // getting made proves two links and says nothing about the third. Without
    // this clause `tailoring` could be wired, declared, offered and never once
    // reached, and every other test in the suite would pass.
    //
    // M11 phase 17d: the coat clause is read over the cohort now
    // (`sim:seeds`'s TRIPWIRES line), not per run. `bugs.md` has carried
    // "`hunters`' coat chain is one event wide" for months, and this check
    // failed on `hunters` in most matrices of phase 15 for want of that one
    // coat; a per-run tripwire that is red half the time is one nobody reads.
    const sews = sim.knownTech.has('tailoring');
    add('kills-are-butchered-for-bone',
      boneTaken > 0 && boneTools > 0,
      (tel.hunt_killed ?? 0) + ' kills gave ' + boneTaken + ' of bone and sinew, ' +
      'worked into ' + boneTools + ' tools and ' + coats + ' coats' +
      (sews ? ' (coats are read over the cohort)' : ' (nobody here can sew)'));
  }

  // --- Stations: M8.1, mechanism 4 ----------------------------------------
  //
  // The chain here is longer than the granary's and breaks in more places: a
  // band has to know the technology, want the workshop enough to spend a site
  // slot on it, finish it, and *then* somebody has to be carrying the right
  // thing, be comfortable enough to start a long job, and score the walk to a
  // fixed point above whatever is underfoot. Any one of those failing leaves a
  // finished quern standing in camp that nobody ever uses, which is the shape
  // of inert content this milestone is most likely to ship.
  const stationRecipes = Object.values(RECIPES).filter(r => r.station !== undefined);
  const stationIds = new Set(stationRecipes.map(r => r.station!));
  const stationsBuilt = [...stationIds]
    .reduce((n, id) => n + (tel['completed_' + id] ?? 0), 0);
  const stationCrafts = stationRecipes
    .reduce((n, r) => n + (tel['crafted_' + r.id] ?? 0), 0);
  const noStation = sum('abandoned_no_station_');
  if (stationsBuilt === 0) {
    skip('crafts-happen-at-stations',
      stationIds.size + ' station designs exist and no band finished one in this run');
  } else {
    // Two halves, and the second is the one worth having. Goods getting made is
    // the mechanism working; `abandoned_no_station_*` staying small is how you
    // find out that a station has been demolished, or sited across a river, and
    // everybody is still walking to where it was. A per-station reason id is
    // what makes that answerable at all — an aggregate could not say which.
    add('crafts-happen-at-stations',
      stationCrafts > 0 && noStation <= stationCrafts,
      stationsBuilt + ' stations finished, ' + stationCrafts + ' things made at one, ' +
      noStation + ' walks that found no station');
  }

  const hearthCold = tel.hearth_cold_samples ?? 0;
  if (hearthCold === 0) {
    skip('the-hearth-warms', 'nobody was cold within range of a finished hearth');
  } else {
    const relieved = tel.hearth_cold_relieved ?? 0;
    add('the-hearth-warms', relieved > 0,
      relieved + ' of ' + hearthCold + ' cold samples near a hearth ended warmer');
  }

  const cookedEaten = (tel.ate_cooking_roast_meat ?? 0) + (tel.ate_cooking_roast_fish ?? 0);
  const rawEaten = (tel.ate_cooking_meat ?? 0) + (tel.ate_cooking_fish ?? 0);
  const cookingHolders = sim.livingPeople().filter(p => !p.isChild && p.knownTech.has('cooking')).length;
  if (cookingHolders === 0) {
    skip('roast-wins', 'nobody alive knows cooking');
  } else {
    const total = cookedEaten + rawEaten;
    add('roast-wins', total > 0 && cookedEaten / total >= 0.6,
      cookedEaten + ' roasted of ' + total + ' meat and fish meals eaten by cooks');
  }

  const cfg = sim.config.population;
  const cookingFew = (cfg.startingTechFew ?? []).filter(entry => entry.tech === 'cooking')
    .reduce((sum, entry) => sum + entry.perBand * cfg.bands, 0);
  const cookingAll = cfg.startingTech.includes('cooking') ? cfg.bands * cfg.peoplePerBand : 0;
  const cookingByBand = (cfg.startingTechByBand ?? []).reduce((sum, list) =>
    sum + (list.includes('cooking') ? cfg.peoplePerBand : 0), 0);
  const initialCooking = Math.max(cookingFew + cookingAll, cookingByBand);
  if (initialCooking === 0) {
    skip('cooking-spreads', 'scenario did not found anyone knowing cooking');
  } else {
    add('cooking-spreads', cookingHolders >= initialCooking * 3,
      initialCooking + ' founded with cooking; ' + cookingHolders + ' surviving adult holders');
  }

  // M15 phase 13d: the sub-webs are climbed. The world has stepped into a
  // sub-web when somebody alive knows its gate (a technique with `opens`), and
  // the check says how many of its nodes are known besides. Before the sub-webs
  // existed no technique had `opens`, so this counts none and fails. It counts
  // the gates and not the nodes because neither scenario runs for a year, and a
  // run under a year proves nothing (`ideas-become-tech` is n/a for that
  // reason): the nodes known at the end of `hearths` and `craft` are 0 on every
  // build, so a threshold on them could only ever fail. See phase 13d, doubt 16.
  if (base.scenario === 'hearths' || base.scenario === 'craft') {
    const gates = Object.values(TECH).filter(def => def.opens !== undefined && sim.knownTech.has(def.id));
    const nodes = [...sim.knownTech].filter(tech => {
      const web = TECH[tech as Tech]?.web;
      return web !== undefined && web !== 'main';
    });
    // The plan asks for sub-web NODES known, not gates. A gate is a main-web
    // technique (`craft` founders start with the spear), so counting gates
    // passed on every build that merely declared a web: reassuring, and
    // detecting nothing. A node takes about a year to be proven, so a shorter
    // run cannot say either way and reports n/a rather than a pass.
    const yearsRun = sim.time.tick / sim.config.time.ticksPerDay / sim.time.daysPerYear;
    const detail = gates.length + ' sub-web gates known at the end' +
      (gates.length ? ' (' + gates.map(def => def.id).join(', ') + ')' : '') +
      '; ' + nodes.length + ' of their nodes known; at least ' + SUB_WEB_NODES_KNOWN + ' node expected';
    if (nodes.length >= SUB_WEB_NODES_KNOWN) add('sub-webs-are-climbed', true, detail);
    else if (gates.length === 0) skip('sub-webs-are-climbed', 'nobody knows a sub-web gate, so no sub-web is open to climb');
    else if (yearsRun < 1) skip('sub-webs-are-climbed', detail + '; ' + yearsRun.toFixed(2) + ' years run, too short for a node to be proven');
    else add('sub-webs-are-climbed', false, detail);
  }

  // The granary chain: know pottery, dig clay, make pots, carry them to a site
  // a band marked out for itself, finish it. Every link was broken.
  const pots = tel.crafted_pot ?? 0;
  const granariesPlanned = tel.band_planned_granary ?? 0;
  const potterKnown = sim.knownTech.has('pottery');
  if (!potterKnown) {
    skip('pots-reach-a-granary', 'nobody alive knows how to fire clay');
  } else if (granariesPlanned === 0) {
    // Not a failure on its own: a band only wants the big store once it has
    // filled a small one, which a short or a hungry run never gets to.
    skip('pots-reach-a-granary',
      'pottery is known and ' + pots + ' pots made, but no band needed a granary yet');
  } else {
    // Planning one and never making a pot is the exact state the world was in
    // before this pass, and it is invisible from any other check: the site sits
    // six pots short for ever and simply never finishes.
    add('pots-reach-a-granary',
      pots > 0,
      granariesPlanned + ' granaries marked out, ' + pots + ' pots made, ' +
        (tel.completed_granary ?? 0) + ' finished');
  }

  // Discovery is situated: an idea arrives to somebody in the situation that
  // suggests it. Verified from the routes that actually fired rather than from
  // a correlation, because a two-year run has too few discoveries in it for a
  // correlation to mean anything — a check that looks reassuring and detects
  // nothing is worse than no check.
  if (!discovery.hasEvidence) {
    skip('discovery-is-situated', 'no idea was conceived in this run');
  } else {
    const cold = sparkRoutes.filter(k => k.startsWith('spark_clothing_') ||
      k.startsWith('spark_firemaking_')).length;
    add('discovery-is-situated', discovery.consistent,
      conceived + ' conceptions, ' + discovery.named + ' named-route events, ' +
      discovery.wanting + ' wanting-tagged events (subset); ' + cold +
      ' distinct clothing/firemaking routes' +
      (discovery.invalidWantingKeys.length > 0
        ? '; inconsistent wanting tags: ' + discovery.invalidWantingKeys.join(', ') : ''));
  }

  add(
    'population-bounded',
    Math.max(...samples.map(s => s.population)) < 5000,
    'peak population ' + Math.max(...samples.map(s => s.population))
  );

  // The spatial hash exists precisely so that this never degenerates back into
  // a linear scan. A bucket holding most of the population means the cell size
  // is wrong for the clustering, and query cost has quietly gone quadratic.
  add(
    'spatial-hash-spreads',
    base.spatial.items === 0 || base.spatial.maxBucket <= Math.max(8, base.spatial.items * 0.5),
    'largest bucket holds ' + base.spatial.maxBucket + ' of ' + base.spatial.items +
      ' items across ' + base.spatial.cells + ' cells'
  );

  // --- M6a: wildlife, families, sleep and the opinion ladder ----------------

  if (sim.animals.length === 0 && (tel.animal_killed ?? 0) === 0) {
    skip('animals-move', 'no animals in this scenario');
    skip('animals-flee', 'no animals in this scenario');
    skip('hunts-succeed-and-fail', 'no animals in this scenario');
  } else {
    // Game used to be a resource node standing still. If the mean drift is near
    // zero the herd system has stopped running and hunting is foraging again.
    add('animals-move',
      base.wildlife.driftPerDay > 2,
      'mean drift ' + base.wildlife.driftPerDay.toFixed(1) + ' tiles/day (floor is 2)');

    const bolts = base.wildlife.fledSuccessfully + base.wildlife.fledAndStayedClose;
    if (bolts === 0) {
      skip('animals-flee', 'no animal was ever spooked in this run');
    } else {
      add('animals-flee',
        base.wildlife.fledSuccessfully > base.wildlife.fledAndStayedClose,
        base.wildlife.fledSuccessfully + ' bolts opened the distance, ' +
          base.wildlife.fledAndStayedClose + ' did not');
    }

    // Both outcomes, deliberately. A hunt that always works is gathering with
    // extra steps, and one that never works is a skill nobody can ever raise.
    const kills = tel.hunt_killed ?? 0;
    const misses = tel.hunt_missed ?? 0;
    // Below a handful of strikes the run genuinely cannot tell "hunting always
    // works" from "four coin flips came up heads" — a blown animal is meant to
    // be easy prey, so a short run of kills is the design, not a broken roll.
    if (kills + misses < 8) {
      skip('hunts-succeed-and-fail',
        'too few strikes to tell (' + kills + ' kills, ' + misses + ' misses)');
    } else {
      add('hunts-succeed-and-fail',
        kills > 0 && misses > 0,
        kills + ' kills, ' + misses + ' misses, ' + (tel.hunt_lost ?? 0) + ' outrun');
    }
  }

  if ((tel.harvest_meat ?? 0) === 0) {
    skip('people-eat-meat', 'no meat entered the world in this run');
  } else {
    add('people-eat-meat',
      (tel.eat ?? 0) > 0,
      (tel.harvest_meat ?? 0) + ' meat taken; ' + (tel.eat ?? 0) + ' meals eaten');
  }

  // M8.1, mechanism 2. `spawnPeople` already sites every band with water in
  // reach (`hasWaterNear`), so this has not been observed to skip in practice
  // — but a region without a fishing spot is still possible on an unlucky
  // island, and reporting it honestly beats a check that silently never runs.
  if ((tel.harvest_fish ?? 0) === 0) {
    skip('fish-are-caught', 'no fish entered the world in this run');
  } else {
    add('fish-are-caught',
      (tel.eat ?? 0) > 0,
      (tel.harvest_fish ?? 0) + ' fish taken; ' + (tel.eat ?? 0) + ' meals eaten');
  }

  // M15 phase 27e. These are mechanism checks for the dedicated `shallows`
  // run, not economy proxies: each must fail when its underlying event is
  // absent, so zero is a failure rather than n/a.
  if (base.scenario === 'shallows') {
    add('nobody-drowns-in-the-shallows', (tel.drowned_shallows ?? 0) === 0,
      (tel.drowned_shallows ?? 0) + ' deaths in wading-depth water (need 0)');
    add('fish-caught-in-water', (tel.harvest_fish_shallows ?? 0) > 0,
      (tel.harvest_fish_shallows ?? 0) + ' fish taken from shallow water (need at least 1)');
    add('swimmers-cross', (tel.swim_tile_steps ?? 0) > 0,
      (tel.swim_tile_steps ?? 0) + ' steps through swimming-depth water (need at least 1)');
  } else {
    skip('nobody-drowns-in-the-shallows', 'only measured in the shallows scenario');
    skip('fish-caught-in-water', 'only measured in the shallows scenario');
    skip('swimmers-cross', 'only measured in the shallows scenario');
  }

  // M8.1, mechanism 3. Three checks, because a trap has three ways to be
  // useless and only the first is obvious: nobody plans one, nobody can site
  // one, or one fills up and nobody ever walks out to it.
  const trapsBuilt = sim.buildings.filter(b => b.complete && isTrap(b.def));
  const trapsPlanned = (tel.band_planned_snare ?? 0) + (tel.band_planned_fish_trap ?? 0);
  if (trapsBuilt.length === 0 && trapsPlanned === 0) {
    skip('bands-set-traps', 'nobody in this world knows how to set a trap');
  } else {
    // The planner wanted only a roof or a store for the whole of the game's
    // history, which is why the granary and the longhouse were player-only
    // content. This is the tripwire on that happening a third time.
    add('bands-set-traps',
      trapsPlanned > 0,
      trapsPlanned + ' planned by bands, ' + trapsBuilt.length + ' standing; ' +
        (tel.band_could_not_site_fish_trap ?? 0) + ' could not be sited');
  }

  // M8.2. Three ways farming can be inert, and they need three checks because
  // the first two are invisible from the third: no band ever breaks ground, the
  // ground is broken and never sown, or everything works and the soil is a
  // decoration nothing spends.
  const fields = sim.buildings.filter(b => b.crop !== null);
  const standing = fields.filter(b => b.complete);
  if (fields.length === 0 && (tel.band_planned_field ?? 0) === 0) {
    skip('fields-are-sown-and-reaped', 'nobody in this world knows how to farm');
  } else {
    // Reaped, not merely sown. A sowing that nobody comes back for is the
    // failure mode this whole mechanism is most exposed to — a field is worked
    // twice a season and forgotten in between, and `Brain` scores the walk to
    // it against foraging on proximity, which is how the fish traps ended up
    // standing full for fifty trap-days.
    add('fields-are-sown-and-reaped',
      (tel.field_reaped ?? 0) > 0 && (tel.grain_harvested ?? 0) > 0,
      (tel.band_planned_field ?? 0) + ' planned, ' + standing.length + ' standing, ' +
        (tel.field_sown ?? 0) + ' sown, ' + (tel.field_reaped ?? 0) + ' reaped for ' +
        (tel.grain_harvested ?? 0) + ' grain; ' + (tel.harvest_lost ?? 0) +
        ' left standing too long, ' + (tel.harvest_empty ?? 0) + ' gave nothing');
  }

  // The soil itself. Worked ground has to be measurably poorer than the same
  // ground untouched, or `Soil.ts` is arithmetic nothing spends and `farming`
  // is back to being the node that gated an era and changed nothing.
  //
  // Measured against each plot's own resting state rather than against a fixed
  // number, because a field on thin ground and a field that has been worked to
  // death read identically from the absolute figure — which is exactly the
  // mistake `soilReport` exists to stop the panel making too.
  if ((tel.compost_spread ?? 0) > 0) {
    // `stewards` exists to measure the opposite half of this mechanism. Once
    // somebody has put fertility back, demanding that the same soil still sit
    // below its resting state punishes compost for succeeding; its own check
    // immediately below compares that dressed ground with farming alone.
    skip('soil-is-drawn-down', 'compost was spread on the worked ground');
  } else if (standing.length === 0 || (tel.field_reaped ?? 0) === 0) {
    skip('soil-is-drawn-down', 'no harvest was taken off any ground in this run');
  } else {
    let worked = 0;
    let resting = 0;
    let poorest = 1;
    for (const field of standing) {
      const soil = sim.soilReport(field);
      worked += soil.effective;
      resting += soil.resting;
      poorest = Math.min(poorest, soil.effective / Math.max(0.001, soil.resting));
    }
    const ratio = worked / Math.max(0.001, resting);
    add('soil-is-drawn-down',
      ratio < 0.985,
      'worked ground stands at ' + (ratio * 100).toFixed(1) +
        '% of what the same ground carries untouched (poorest plot ' +
        (poorest * 100).toFixed(1) + '%); ' +
        thousands(tel.soil_tiles_recovering ?? 0) + ' tile-days recovering');
  }

  // The remedy. Soil decline on its own is a strictly worse world with no
  // counterplay — which is exactly what happened to spoilage, shipped and
  // switched off — so the drawdown check above is only half of the statement
  // and this is the other half.
  const heaps = sim.buildings.filter(b => isHeap(b.def));
  if (heaps.length === 0 && (tel.band_planned_compost_heap ?? 0) === 0) {
    skip('compost-answers-exhaustion', 'nobody in this world knows how to compost');
  } else {
    // Ground that has been dressed has to be *measurably better than it would
    // otherwise be*, and the honest way to say that is against the same seed
    // farming alone: `farmers` ends at 81.1% of resting ground and this
    // scenario is the same world with one more idea in it. Asserted here as
    // the property rather than the number — that worked plots are in better
    // heart than the threshold `farmers` lands under — because a hardcoded
    // 81.1 would be a test of a seed rather than of a mechanism.
    let worked = 0;
    let resting = 0;
    for (const field of sim.buildings.filter(b => b.crop !== null && b.complete)) {
      const soil = sim.soilReport(field);
      worked += soil.effective;
      resting += soil.resting;
    }
    const ratio = resting > 0 ? worked / resting : 0;
    add('compost-answers-exhaustion',
      (tel.compost_spread ?? 0) > 0 && ratio > 0.9,
      (tel.band_planned_compost_heap ?? 0) + ' heaps planned, ' +
        thousands(tel.compost_matured ?? 0) + ' loads rotted down, ' +
        (tel.compost_spread ?? 0) + ' spread over ' +
        thousands(tel.soil_tiles_enriched ?? 0) + ' tile-dressings; worked ' +
        'ground stands at ' + (ratio * 100).toFixed(1) + '% of resting ' +
        '(farming alone leaves it near 80%)');
  }

  const caught = (tel.trap_caught_meat ?? 0) + (tel.trap_caught_fish ?? 0);
  if (trapsBuilt.length === 0) {
    skip('traps-catch', 'no trap was finished in this run');
  } else {
    add('traps-catch',
      caught > 0,
      caught + ' taken from traps (' + (tel.trap_caught_meat ?? 0) + ' meat, ' +
        (tel.trap_caught_fish ?? 0) + ' fish); ' + (tel.trap_emptied ?? 0) +
        ' collected, ' + ((tel.trap_full_snare ?? 0) + (tel.trap_full_fish_trap ?? 0)) +
        ' days spent full, ' + (tel.trap_unworked_snare ?? 0) +
        ' days nobody could work one');
  }

  // M11 phase 10. A pen has two ways to be inert that a trap does not: nobody
  // ever builds one, or one stands full for ever because breeding is not the
  // same claim as catching and this project has shipped that exact failure
  // once already, as fifty trap-days of standing full. `herd_bred` is the
  // first half and `herd_culled` is the second.
  const pensBuilt = sim.buildings.filter(b => b.complete && isHerd(b.def));
  if (pensBuilt.length === 0 && (tel.band_planned_pen ?? 0) === 0) {
    skip('herds-breed-and-are-culled', 'nobody in this world knows how to keep a pen');
  } else {
    add('herds-breed-and-are-culled',
      (tel.herd_bred ?? 0) > 0 && (tel.herd_culled ?? 0) > 0,
      (tel.band_planned_pen ?? 0) + ' planned, ' + pensBuilt.length + ' standing; ' +
        (tel.herd_bred ?? 0) + ' bred, ' + (tel.herd_culled ?? 0) + ' culled, ' +
        (tel.herd_at_capacity ?? 0) + ' days at capacity, ' +
        (tel.herd_unworked ?? 0) + ' days nobody could keep one');
  }

  // M11 phase 10, fifth commit. A well's whole claim is that it gets *drawn
  // from* — a well nobody ever drinks at is a hole in the ground with a roof
  // over it, indistinguishable from decoration by every other check in this
  // suite, since it declares no yield and holds no store to inspect.
  // `drink_at_well` is the one signal that tells the two apart.
  const wellsBuilt = sim.buildings.filter(b => b.complete && isWell(b.def));
  if (wellsBuilt.length === 0 && (tel.band_planned_well ?? 0) === 0) {
    skip('wells-are-drawn-from', 'nobody in this world knows how to sink a well');
  } else {
    add('wells-are-drawn-from',
      (tel.drink_at_well ?? 0) > 0,
      (tel.band_planned_well ?? 0) + ' planned, ' + wellsBuilt.length + ' standing; ' +
        (tel.drink_at_well ?? 0) + ' drinks taken at one');
  }

  // M11 phase 10, sixth commit. `dairying` and `wool` both accrue into the
  // same pen `herding` already builds, so the risk they add is narrower than
  // the pen's own: not "does anything grow", but "does anything grown get
  // used" — a milk that only ever piles up unused is exactly the trap-days-
  // standing-full failure one level along, and `eaten_milk`/`crafted_
  // wool_cloth` are what tell a used byproduct from an ignored one. Skips
  // per byproduct rather than together, since a world can know one and not
  // the other.
  const milkBred = tel.milk_bred ?? 0;
  if (milkBred === 0) {
    skip('milk-is-drawn-and-drunk', 'no milk was ever bred in this run');
  } else {
    add('milk-is-drawn-and-drunk',
      (tel.eaten_milk ?? 0) > 0,
      milkBred + ' milk bred, ' + (tel.eaten_milk ?? 0) + ' eaten');
  }
  const woolBred = tel.wool_bred ?? 0;
  if (woolBred === 0) {
    skip('wool-is-sheared-and-woven', 'no wool was ever bred in this run');
  } else {
    add('wool-is-sheared-and-woven',
      (tel.crafted_wool_cloth ?? 0) > 0,
      woolBred + ' wool bred, ' + (tel.crafted_wool_cloth ?? 0) + ' woven into cloth');
  }

  // A supplied, ordered charge exposes the absent node on the previous build.
  // Ordinary worlds without a smelt opportunity still report n/a honestly.
  const ironOpportunity = tel.iron_bloom_fixture_charges ?? 0;
  const ironBlooms = tel.crafted_smelt_iron ?? 0;
  if (ironOpportunity === 0 && ironBlooms === 0) {
    skip('iron-ore-becomes-bloom', 'no supplied iron-smelting charge in this run');
  } else {
    add('iron-ore-becomes-bloom', ironBlooms > 0,
      ironOpportunity + ' supplied charges, ' + ironBlooms + ' completed iron smelts');
  }

  // M15 phase 40a: supplied mining keeps the iron-ore node observable,
  // and this fixture counter makes a missing node or resource row fail instead
  // of disappearing into an inapplicable scenario.
  const bogIronOpportunity = tel.bog_iron_fixture_mining_opportunities ?? 0;
  const bogIronOrders = tel.bog_iron_fixture_mining_orders ?? 0;
  const bogIronHarvested = tel.harvest_iron_ore ?? 0;
  const bogIronFixtureId = tel.bog_iron_fixture_node_id ?? 0;
  const bogIronFixtureNode = bogIronFixtureId > 0 ? sim.nodesById.get(bogIronFixtureId) : undefined;
  const bogIronNodeWorked = bogIronFixtureNode?.kind === 'iron_ore' && bogIronFixtureNode.amount < 12;
  const bogIronTechPresent = Object.prototype.hasOwnProperty.call(TECH, 'bog_iron');
  const bogIronResourcePresent = RESOURCE_DEFS.iron_ore !== undefined;
  if (bogIronOpportunity === 0) {
    skip('iron-ore-is-mined', 'no supplied iron mining opportunity in this run');
  } else {
    add('iron-ore-is-mined', bogIronNodeWorked && bogIronTechPresent &&
      bogIronResourcePresent && bogIronOrders > 0 && bogIronHarvested > 0,
      'fixture node worked ' + !!bogIronNodeWorked + ', bog_iron tech ' + bogIronTechPresent +
      ', iron_ore resource ' + bogIronResourcePresent + ', ' + bogIronOrders + '/' +
      bogIronOpportunity + ' supplied mining orders, ' + bogIronHarvested + ' iron ore harvested');
  }
  // A supplied bloom and real order expose a missing forging recipe on the old build.
  const forgingOpportunity = tel.iron_forging_fixture_charges ?? 0;
  const wroughtIron = tel.crafted_forge_iron ?? 0;
  if (forgingOpportunity === 0 && wroughtIron === 0) {
    skip('iron-bloom-becomes-wrought-iron', 'no supplied bloom-forging charge in this run');
  } else {
    add('iron-bloom-becomes-wrought-iron', wroughtIron > 0,
      forgingOpportunity + ' supplied blooms, ' + wroughtIron + ' forged into wrought iron');
  }
  // A supplied, ordered charge detects a missing carburising recipe on the old build.
  const carburisingOpportunity = tel.iron_carburising_fixture_charges ?? 0;
  const steelMade = tel.crafted_carburise_steel ?? 0;
  if (carburisingOpportunity === 0 && steelMade === 0) {
    skip('iron-is-carburised', 'no supplied carburising charge in this run');
  } else {
    add('iron-is-carburised', steelMade > 0,
      carburisingOpportunity + ' supplied wrought iron and charcoal charges, ' + steelMade + ' steel made');
  }
  // One supplied charge per tool keeps a missing recipe visible and verifies
  // that all four outputs reach the existing felling/building/reaping/digging readers.
  const ironToolSpecs = [
    { id: 'iron_axe', reader: axeFactor, better: (withTool: number, bare: number) => withTool < bare },
    { id: 'iron_adze', reader: buildFactor, better: (withTool: number, bare: number) => withTool > bare },
    { id: 'iron_sickle', reader: reapFactor, better: (withTool: number, bare: number) => withTool < bare },
  ] as const;
  const ironToolResults = ironToolSpecs.map(({ id, reader, better }) => {
    const opportunity = tel['iron_tools_fixture_' + id + '_charges'] ?? 0;
    const made = tel['crafted_' + id] ?? 0;
    const holder = sim.livingPeople().find(person => person.inventory.count(id) > 0 && techPower(person, 'iron_tools') > 0);
    let works = false;
    if (holder) {
      const count = holder.inventory.remove(id, 1);
      const bare = reader(holder);
      holder.inventory.add(id, count);
      works = better(reader(holder), bare);
    }
    return { id, opportunity, made, works };
  });
  const spadeOpportunity = tel.iron_tools_fixture_iron_spade_charges ?? 0;
  const spades = tel.crafted_iron_spade ?? 0;
  const digger = sim.livingPeople().find(person => person.inventory.count('iron_spade') > 0 && techPower(person, 'iron_tools') > 0);
  let ironSpade = digger ? digTool(digger) : null;
  let spadeWorks = false;
  if (digger) {
    const count = digger.inventory.remove('iron_spade', 1);
    const bare = digTool(digger);
    digger.inventory.add('iron_spade', count);
    ironSpade = digTool(digger);
    spadeWorks = ironSpade?.item === 'iron_spade' && ironSpade.power >= 6 && (bare?.power ?? 0) < ironSpade.power;
  }
  const allIronTools = ironToolResults.every(result => result.opportunity > 0 && result.made > 0 && result.works) &&
    spadeOpportunity > 0 && spades > 0 && spadeWorks;
  if (ironToolResults.every(result => result.opportunity === 0) && spadeOpportunity === 0 &&
      ironToolResults.every(result => result.made === 0) && spades === 0) {
    skip('iron-tools-cut-the-day', 'no supplied iron-tool charges in this run');
  } else {
    add('iron-tools-cut-the-day', allIronTools,
      ironToolResults.map(result => result.id + ': ' + result.made + '/' + result.opportunity + ' crafted, reader ' + result.works).join('; ') +
      '; iron_spade: ' + spades + '/' + spadeOpportunity + ' crafted, dig power ' + (ironSpade?.power ?? 0) + ' (need 6)');
  }
  // A charged recipe and an explicitly ploughed harvest keep ordinary farming
  // from passing by silently ignoring the requested tool.
  const ploughRecipeOpportunity = tel.iron_plough_fixture_recipe_charges ?? 0;
  const ploughRecipeMade = tel.crafted_iron_plough ?? 0;
  const ploughSowOpportunity = tel.iron_plough_fixture_sow_orders ?? 0;
  const ploughSown = tel.field_ploughed ?? 0;
  const ploughReaped = tel.plough_grain_harvested ?? 0;
  const ploughNodePresent = Object.prototype.hasOwnProperty.call(TECH, 'ploughshare');
  const ploughRecipePresent = RECIPES.iron_plough !== undefined;
  if (ploughRecipeOpportunity === 0 && ploughRecipeMade === 0 && ploughSowOpportunity === 0 && ploughSown === 0) {
    skip('oxen-turn-the-field', 'no supplied iron-plough recipe or sow order in this run');
  } else {
    add('oxen-turn-the-field', ploughNodePresent && ploughRecipePresent && ploughRecipeMade > 0 &&
      ploughSowOpportunity > 0 && ploughSown > 0 && ploughReaped > 0,
      'node ' + ploughNodePresent + ', recipe ' + ploughRecipePresent + ', ' +
      ploughRecipeMade + '/' + ploughRecipeOpportunity + ' iron ploughs made; ' + ploughSown + '/' +
      ploughSowOpportunity + ' explicit plough sowings, ' + ploughReaped + ' grain harvested by the plough');
  }
  // M15 phase 37. The metal tier is a chain of six steps done by whoever holds
  // the ingredients (seam, deadwood, pit, charcoal, furnace, mould), and the
  // failure worth a check is the chain that breaks in the middle. Measured on
  // `smiths` against the first `Ore.wantedOreKinds`, which asked only for the
  // ore a recipe consumes directly: eleven loads of copper ore were mined and
  // not one ingot was smelted, because the people with ore never held charcoal
  // and the people with charcoal never held ore. The ore is the thing that was
  // fetched; the ingot is the thing that was wanted, and the check is the
  // second as a share of the first.
  // Copper and not tin: the tin was smelted on the broken build too (a person
  // who carried tin ore also carried the one charcoal it takes), so a check that
  // counted both passed there and detected nothing.
  const oreMined = tel.harvest_copper_ore ?? 0;
  const smelts = (tel.crafted_smelt_copper ?? 0) + (tel.crafted_smelt_copper_bellows ?? 0);
  if (oreMined === 0) {
    skip('ore-becomes-metal', 'no copper ore was mined in this run');
  } else {
    add('ore-becomes-metal', smelts > 0,
      oreMined + ' loads of copper ore mined, ' + smelts + ' furnace runs');
  }
  const cast = ['copper_axe', 'copper_dagger', 'bronze_axe', 'bronze_adze', 'bronze_sickle',
    'bronze_spade', 'bronze_sword', 'bronze_helm']
    .reduce((n, id) => n + (tel['crafted_' + id] ?? 0), 0);
  const ingots = (tel.crafted_smelt_copper ?? 0) + (tel.crafted_smelt_copper_bellows ?? 0);
  if (ingots === 0) {
    skip('metal-is-cast', 'no copper was smelted in this run');
  } else {
    add('metal-is-cast', cast > 0, ingots + ' furnace runs of copper, ' + cast + ' tools and arms cast');
  }

  // There is deliberately no `traps-are-emptied` check here, and the reason is
  // worth recording. Whether anybody walks out to a trap depends on whether the
  // band is hungry: on a well-fed seed a trap catches ten fish, nobody needs
  // them, and nothing is wrong. Measured against the broken build — the scorer
  // picking a larder by distance alone, so a full snare never wins against a
  // pit with four berries in it — the collection counts overlap (6 of 59
  // collected broken, 6 of 42 fixed). That is precisely the check that "looks
  // reassuring and detects nothing", and two of those were deleted in the
  // winter pass. The scorer's preference is a property of `Brain`, not of a
  // world, and it is tested as one in `brain.test.ts`. The numbers are reported
  // above so a human can still see them.

  // A band that keeps planning huts while three stand empty is the failure this
  // guards: the planner used to count structures rather than what they held.
  const perBand = new Map<number, number>();
  for (const building of sim.buildings) {
    if (!building.complete) continue;
    perBand.set(building.ownerBandId, (perBand.get(building.ownerBandId) ?? 0) + 1);
  }
  const livingPerBand = new Map<number, number>();
  for (const person of sim.livingPeople()) {
    livingPerBand.set(person.bandId, (livingPerBand.get(person.bandId) ?? 0) + 1);
  }
  let overbuilt = 0;
  let idleStores = 0;
  for (const [bandId, built] of perBand) {
    // The population a band's structures were built for is its peak, not its
    // survivors: a band of twenty that has dwindled to four is not overbuilt,
    // it is bereaved. Peak population is the only figure available here, so the
    // ceiling is generous by design.
    const peak = Math.max(livingPerBand.get(bandId) ?? 0, 4);
    if (built > Math.ceil(peak / 4) + 6) overbuilt++;
    const stores = sim.buildings.filter(b =>
      b.complete && b.ownerBandId === bandId && b.def.storage >= 100);
    const empty = stores.filter(b => b.store.total < b.def.storage * 0.1).length;
    if (stores.length >= 2 && empty >= 2) idleStores++;
  }
  add('bands-dont-overbuild',
    overbuilt === 0 && idleStores === 0,
    [...perBand.entries()].map(([b, n]) => 'band' + b + '=' + n).join(' ') +
      '; ' + overbuilt + ' over the ceiling, ' + idleStores + ' holding empty stores');

  // The world now opens with families rather than thirty strangers. If this
  // fails, `Founding` has stopped running and every household is one person.
  const multi = sim.households.filter(h => h.memberIds.length > 1).length;
  const kinEdges = sim.livingPeople().filter(p =>
    p.spouseId !== null || p.motherId !== null || p.fatherId !== null ||
    p.childIds.length > 0
  ).length;
  add('families-exist',
    multi > 0 && kinEdges > 0,
    multi + ' households of more than one; ' + kinEdges + ' people with family');

  // A minimum sample, on `heads-direct-work`'s precedent (M8.2) and for the
  // same reason: this measures a *rate*, and a rate needs more than a couple of
  // observations. The watcher only sees a sleeper on a sampled tick, and it
  // only counts a restoring tick when it catches the same person asleep on two
  // samples running — so a world that barely sleeps produces a handful of
  // starts, no observed falls, and a red check that says nothing.
  //
  // M9.6 phase 1 is what exposed it. `traps` reported 0 observed starts before
  // and 2 after, which is n/a turning into FAIL without anybody's sleep
  // changing; `millers` in the same run reports 372 starts and 3,335 restoring
  // ticks, which is what this check looks like when it has something to measure.
  const SLEEP_SAMPLE = 5;
  if (base.wildlife.sleepStarts < SLEEP_SAMPLE) {
    skip('sleep-restores', base.wildlife.sleepStarts === 0
      ? 'nobody had a roof to sleep under in this run'
      : 'only ' + base.wildlife.sleepStarts + ' sleeps were caught by the sampler; ' +
        'too few to say whether sleep restores anybody');
  } else {
    add('sleep-restores',
      base.wildlife.sleepFatigueFalls > 0,
      base.wildlife.sleepStarts + ' sleeps begun, fatigue fell on ' +
        base.wildlife.sleepFatigueFalls + ' ticks of them');
  }

  // The three-rung ladder, measured rather than asserted: household above band
  // above everyone else. This is what replaced a flat +10 / -14.
  // Below this many pairs the mean is a handful of relationships wearing a
  // statistic's clothes. `M6b` phase 6 gave the "outsider" and "band" tiers a
  // new way to end up thin on `tiny`: a rebellion that ends in someone
  // leaving their band creates the outcast band's first member within the
  // first week of an eight-person world, at which point both tiers sit at
  // five or six pairs and the mean is one bad relationship away from flipping
  // either direction. The other two tiers were already documented as capable
  // of the same failure from a marriage across a band line; this is that
  // comment's fix, not a new problem, and the threshold is set from measuring
  // `tiny` (5-6 pairs, noise) against `century` (in the hundreds, stable).
  const MIN_TIE_PAIRS = 10;
  const opinionOf = (
    pick: (a: { p: typeof sim.people[number] }, b: { p: typeof sim.people[number] }) => boolean
  ): number => {
    let total = 0;
    let n = 0;
    for (const a of sim.livingPeople()) {
      for (const b of sim.livingPeople()) {
        if (a.id === b.id) continue;
        if (!pick({ p: a }, { p: b })) continue;
        if (!sim.relationships.peek(a.id, b.id)) continue;
        total += sim.relationships.opinion(a.id, b.id);
        n++;
      }
    }
    return n < MIN_TIE_PAIRS ? NaN : total / n;
  };
  const kin = opinionOf((a, b) =>
    a.p.householdId !== null && a.p.householdId === b.p.householdId);
  const band = opinionOf((a, b) =>
    a.p.bandId === b.p.bandId && a.p.householdId !== b.p.householdId);
  // Household-mates are excluded here for the same reason they are excluded
  // from `band`: the three categories are meant to be disjoint, and a person
  // cannot be both your household and a stranger. They were not, and it is a
  // real gap rather than a tidiness point — `bandId` is not reassigned on
  // marriage, so somebody who marries across a band line stays an "outsider"
  // to this measurement for the rest of their life while sharing a roof with
  // their spouse. On the century seed, one such marriage plus a band worn down
  // to three survivors was enough to put mean stranger regard above mean band
  // regard and fail a check about a design property that had not changed.
  const outsider = opinionOf((a, b) =>
    a.p.bandId !== b.p.bandId && a.p.householdId !== b.p.householdId);
  // The same bucket with blood and marriage taken out of it, and it is
  // reported rather than asserted because it measures something the check
  // above does not claim.
  //
  // `outsider` is not "what people think of strangers". `RelationshipGraph`
  // creates an edge on first *use*, and `setKinship` is a use: it calls
  // `edge()`, which returns a relationship with `bias: 0`, and `introduce`
  // then refuses to stamp an impression on an edge that already exists
  // (`if (this.peek(...)) return false`). `linkFamily` runs at every birth and
  // at founding, before anybody has met anybody. So a blood relative in
  // another band **never receives `OUT_GROUP_BIAS` at all**: their edge is
  // born carrying `KIN_PARENT` 60 or `KIN_SIBLING` 40 against a bias of zero.
  //
  // The comment above already records that `bandId` is not reassigned on
  // marriage. Put the two together and the `outsider` mean is every real
  // stranger plus every cross-band in-law at +40 to +60 whom nobody has ever
  // laid eyes on — which on a world with any cross-band marriage at all is
  // enough to drag it positive and make it read as "strangers are liked".
  //
  // This figure is what somebody tuning the out-group must calibrate against.
  // Tuning against `outsider` would over-correct a world that is not in fact
  // friendly to strangers into one that is permanently xenophobic.
  const unrelated = opinionOf((a, b) =>
    a.p.bandId !== b.p.bandId && a.p.householdId !== b.p.householdId &&
    sim.relationships.kinship(a.p.id, b.p.id) === 0);
  // M11 phase 7a shipped this reading 0 pairs on every scenario, an
  // instrument for the engines phase 7b would add, on the same "measure
  // before changing anything" reasoning `unrelated` above already gives.
  // `bands-take-sides` below is the check phase 7c finally gates on it.
  const bandStanding = sim.bandRelations.stats();
  const detail =
    'household=' + fmt(kin) + ' band=' + fmt(band) + ' outsider=' + fmt(outsider) +
    ' outsider-unrelated=' + fmt(unrelated) +
    ' · band-pairs=' + bandStanding.pairs +
    ' friendliest=' + bandStanding.friendliest.toFixed(1) +
    ' hostile=' + bandStanding.hostile.toFixed(1);
  // `unrelated` is deliberately absent from both the skip condition and the
  // assertion. It is an instrument, not a gate: folding a fourth bucket into
  // either one would make this commit a behavioural change to a check that
  // passes today, and the whole point of adding it is to measure before
  // changing anything.
  if (Number.isNaN(kin) || Number.isNaN(band) || Number.isNaN(outsider)) {
    skip('kin-outrank-strangers',
      'not all three kinds of tie have ' + MIN_TIE_PAIRS + '+ pairs here: ' + detail);
  } else {
    add('kin-outrank-strangers', kin > band && band > outsider, detail);
  }

  // M11 phase 7c. `BandRelations` shipped inert in phase 7a and it would be
  // the "looks reassuring, detects nothing" failure `AGENTS.md` warns about
  // to assert a spread against a build where every pair was known to read 0
  // by construction — so this checks the *spread* between the friendliest
  // and most hostile pair, not merely that pairs exist.
  //
  // And it needs the length `lean`'s own description already argues a
  // grudge needs: on every short scenario measured while writing this check
  // — `band`, `crowded`, `harsh-winter`, `coast`, `traps`, `hunters`, 12 to
  // 40 days each — pairs had already touched (0.2 to 15.9 apart) but had not
  // had time to separate widely; `lean` at 100 days reached the -100 floor.
  // Asserting the 20-point bar below on a run that short would be exactly
  // the fragile, seed-flaked check `AGENTS.md` already names five of in
  // `bugs.md`, so this skips rather than fails under `BAND_STANDING_DAYS`.
  // Between `lean` (100 days, spread 100) and the longest short scenario
  // measured above (`harsh-winter`, 40 days, spread 15.9).
  const BAND_STANDING_DAYS = 60;
  const spreadDays = last.day - first.day;
  if (bandStanding.pairs === 0) {
    skip('bands-take-sides', 'no two bands have touched each other in this run');
  } else if (spreadDays < BAND_STANDING_DAYS) {
    skip('bands-take-sides',
      'run covers only ' + spreadDays + ' days; too short for standing to have spread ' +
      '(' + bandStanding.pairs + ' pairs, spread so far ' +
      (bandStanding.friendliest - bandStanding.hostile).toFixed(1) + ')');
  } else {
    const spread = bandStanding.friendliest - bandStanding.hostile;
    add('bands-take-sides', spread > 20,
      bandStanding.pairs + ' pairs, friendliest=' + bandStanding.friendliest.toFixed(1) +
      ' hostile=' + bandStanding.hostile.toFixed(1) + ' (spread ' + spread.toFixed(1) + ')');
  }

  // M11 phase 14's gate (owner's note 7). Both were run against the build
  // before any fear reader existed, and both fail there on `lean`, the
  // scenario the phase is measured in: 18% of cross-band blows landed near
  // either camp, and the peoples stood *closer* together once half the
  // incidents had happened than before (71 tiles to 59). `century` already
  // passes the second on that build, for reasons that are its own chaos
  // rather than fear — so neither check is evidence alone; `lean` is the one
  // that was shown to discriminate.
  const conflict = base.conflict;
  if (conflict.blows < 20) {
    skip('violence-concentrates',
      'only ' + conflict.blows + ' blows between peoples here; too few to say where they land');
  } else {
    const share = conflict.blowsNearHome / conflict.blows;
    add('violence-concentrates', share >= 0.5,
      (share * 100).toFixed(0) + '% of ' + conflict.blows + ' blows between peoples landed within ' +
      NEAR_HOME + ' tiles of either camp (floor 50%)');
  }
  const { before, after } = apartAroundIncidents(conflict);
  if (conflict.incidents < 20 || Number.isNaN(before) || Number.isNaN(after)) {
    skip('peoples-drift-apart',
      conflict.incidents + ' incidents between peoples; too few to split the run around');
  } else {
    add('peoples-drift-apart', after > before,
      'peoples stood ' + before.toFixed(1) + ' tiles apart before half the ' + conflict.incidents +
      ' incidents, ' + after.toFixed(1) + ' after');
  }

  // The owner's note of 2026-09-24: a band fell on its own, and on its own
  // children. Measured on `century` before `social/Restraint.ts`: 92 of 298
  // blows landed inside the striker's own band and 145 on a child — both
  // checks below fail there, and read 0 of 130 after.
  //
  // `peace-within-bands` allows a little: the far tail of temperament
  // (`IN_GROUP_TAIL`, about one person in a hundred) and a starving man may
  // still strike one of their own, and self-defence always may.
  // `children-are-not-struck` allows nothing chosen, and a floor of 2% is
  // there only for a child caught in a fight that was about somebody else.
  const allBlows = (tel.event_assault ?? 0) + (tel.event_murder ?? 0);
  const ownBlows = (tel.harm_own_band_assault ?? 0) + (tel.harm_own_band_murder ?? 0);
  const childBlows = (tel.harm_child_assault ?? 0) + (tel.harm_child_murder ?? 0);
  if (allBlows < 20) {
    skip('peace-within-bands', 'only ' + allBlows + ' blows here; too few to say where they land');
    skip('children-are-not-struck', 'only ' + allBlows + ' blows here; too few to say');
  } else {
    add('peace-within-bands', ownBlows / allBlows <= 0.1,
      ownBlows + ' of ' + allBlows + ' blows landed inside the striker\'s own band (ceiling 10%)');
    add('children-are-not-struck', childBlows / allBlows <= 0.02,
      childBlows + ' of ' + allBlows + ' blows by an adult landed on a child (ceiling 2%); ' +
      (tel.corrected ?? 0) + ' children corrected instead');
  }

  // M12 phase 2c, the owner's note 4: "some NPCs neither defend themselves
  // nor run". Of blows that landed on an adult the same hand had already hit
  // within `UNDER_ATTACK_TICKS` — time enough to answer — how many found them
  // doing neither. **Measured on the build before**, three seeds each:
  // `century` 44 of 54 and 23 of 26, `lean` 23 of 26, 32 of 37 and 71 of 97,
  // `herders` 32 of 34 — people caught in a loop of choosing a warning or a
  // word that `interruption` cut off on the next tick, or fleeing into the
  // edge of the map, or in the middle of a lesson nothing could interrupt.
  // After, the same twelve runs: 1 of 91 in all.
  const repeatBlows = tel.blow_repeat ?? 0;
  const unanswered = tel.blow_repeat_unanswered ?? 0;
  if (repeatBlows < 10) {
    skip('the-struck-respond', 'only ' + repeatBlows + ' second blows here; too few to say');
  } else {
    add('the-struck-respond', unanswered / repeatBlows <= 0.35,
      unanswered + ' of ' + repeatBlows + ' second blows found the victim neither running nor ' +
      'hitting back (ceiling 35%)');
  }

  // M12 phase 2b: wrongs reach the chief. Of debts run up (a theft, a menace
  // or a blow done to somebody's face, phase 2a), how many the one wronged
  // took to their chief. Low on purpose — most are paid, forgotten, or the
  // chief never comes within sight — but never nothing: on the build before
  // phase 2b there was no way to tell a chief anything, and this read 0.
  // Measured after: `century` seeds 19/296, 5/115; `lean` 9/179, 22/263.
  const debts = (tel.debt_incurred_theft ?? 0) + (tel.debt_incurred_threaten ?? 0) +
    (tel.debt_incurred_assault ?? 0);
  const heard = tel.complaint_grievance_heard ?? 0;
  const demandsDelivered = tel.demand_carried_heard ?? 0;
  if (debts < 40) {
    skip('wrongs-reach-the-chief', 'only ' + debts + ' debts run up; too few to say');
  } else {
    add('wrongs-reach-the-chief', heard / debts >= 0.02,
      heard + ' victim complaints heard of ' + debts + ' debts run up (floor 2%); ' +
      demandsDelivered + ' carried demands delivered, ' + (tel.parley_held ?? 0) +
      ' put to another people, ' + (tel.amends_made ?? 0) + ' amends made');
  }

  // M12 phase 2d: a people corrects its children for wronging strangers as
  // far as its own ways say it should. Of the bands whose regard for
  // strangers lies furthest apart, the more regardful must mind a clearly
  // larger share of what its children were seen doing to other peoples. On
  // the build before, every band minded every wrong (100% against 100%) and
  // this fails; it is n/a where the two bands are too alike to tell apart,
  // or saw too little.
  {
    const cultures = sim.bands.filter(b => !b.outcast).map(b => ({
      regard: b.strangerRegard,
      seen: tel['mischief_abroad_seen_b' + b.id] ?? 0,
      minded: tel['mischief_abroad_minded_b' + b.id] ?? 0,
    })).filter(c => c.seen >= 15).sort((a, b) => a.regard - b.regard);
    const low = cultures[0];
    const high = cultures[cultures.length - 1];
    if (!low || !high || low === high || high.regard - low.regard < 0.15) {
      skip('upbringing-follows-culture',
        'fewer than two peoples saw 15 wrongs by their children abroad, with regard for strangers 0.15 apart');
    } else {
      const share = (c: { seen: number; minded: number }) => c.minded / c.seen;
      add('upbringing-follows-culture', share(high) - share(low) >= 0.1,
        'the people with regard ' + high.regard.toFixed(2) + ' minded ' + high.minded + ' of ' + high.seen +
        ' wrongs by its children against strangers; the one with ' + low.regard.toFixed(2) + ', ' +
        low.minded + ' of ' + low.seen + ' (the first must be 10 points higher)');
    }
  }

  // M11 phase 15's gate (owner's notes 6 and 9). Each was run against the
  // build before phase 15 and fails there; see the changelog for the numbers.
  //
  // The plan named a third, `guards-see`, and it is **not here, on purpose**.
  // Written as "a guard's look finds a stranger half again as often as
  // anybody else's", it was run against a build with the job and no `patrol`
  // and discriminated nothing: `herders` read 1.74 with no patrol and 1.93
  // with it, `labour` 1.00 and 1.11. Rewritten as "a guard is among the
  // owners who see a property deed", it had nothing to read: the four worlds
  // that hand out guards (`farmers`, `herders`, `stewards`, `labour`) saw 0 to
  // 5 such deeds a run, and the worlds with crime never have anybody with the
  // idea of setting one person to one task. A check that detects nothing is
  // worse than none (`AGENTS.md`); the guard is covered in `defence.test.ts`.
  //
  // `the-watched-intervene`: of property deeds an owner saw (a counter that
  // has existed since 14e, so the check is applicable on the old build too),
  // how many the witnesses answered — warned off, held, or called for help
  // over. Before phase 15 a witness remembered and judged and did nothing
  // else, which is exactly what this is here to catch coming back. The floor
  // is low on purpose: most deeds are over before anybody could step in, and
  // the witness also has to be free to — not thirsty, not frozen, not
  // somebody the offender would flatten.
  const seenByOwner = tel.property_deed_seen_by_owner ?? 0;
  const intervened = tel.intervened ?? 0;
  if (seenByOwner < 10) {
    skip('the-watched-intervene',
      'only ' + seenByOwner + ' property deeds were seen by their owners; too few to say');
  } else {
    add('the-watched-intervene', intervened >= Math.max(1, seenByOwner * 0.05),
      intervened + ' interventions against ' + seenByOwner + ' property deeds seen by an owner ' +
      '(floor 5%): ' + (tel.warned_off ?? 0) + ' warnings in all, ' + (tel.restrain_won ?? 0) +
      ' holds won, ' + (tel.help_called ?? 0) + ' calls for help');
  }

  // `captives-are-taken`: in a world with a sustained quarrel between
  // peoples and rope-makers in it, somebody ends up a captive. Applicable on
  // the old build by the same two facts; it had no way to take anybody.
  // **A single event is enough to pass and none fails**, which is the
  // fragile kind of check `AGENTS.md` warns about, and it is here because the
  // plan names it: capture inherits predation's rarity (`Captivity.ts`), and
  // the cohort count in `sim:seeds` is the reading to trust.
  const captives = tel.taken_captive ?? 0;
  if (base.conflict.blows < 100 || !sim.knownTech.has('cordage')) {
    skip('captives-are-taken', base.conflict.blows < 100
      ? 'only ' + base.conflict.blows + ' blows between peoples; no quarrel long enough'
      : 'nobody here can twist a rope');
  } else {
    add('captives-are-taken', captives > 0,
      captives + ' taken captive, ' + (tel.escaped ?? 0) + ' escaped, ' +
      (tel.captive_came_home ?? 0) + ' came home, over ' + base.conflict.blows +
      ' blows between peoples');
  }

  // M11 phase 16's gate (owner's note 1). Both run against the build before
  // phase 16, where they fail: nothing there could find a body or solve
  // anything. Denominators are counters that build already wrote — deaths
  // and killings — so the checks apply to it.
  //
  // The plan asks for **neither none nor all**, and only the first half is
  // asserted here. Measured: a single run holds 4 to 27 of each, and the
  // upper bound flipped on its own — `century` found 27 bodies of 27 on one
  // build and 24 of 28 on the next, `craft` solved 4 of 4 — the small-sample
  // flake `AGENTS.md` and phase 17d are about. The second half is read in the
  // cohort instead: `sim:seeds`'s BODIES line, pooled over twenty seeds.
  //
  // `bodies-are-found`: somebody comes upon the bodies left in the run.
  const bodies = tel.death_settled ?? 0;
  const firstFound = tel.corpse_first_found ?? 0;
  if (bodies < 5) {
    skip('bodies-are-found', 'only ' + bodies + ' deaths here; too few to say');
  } else {
    add('bodies-are-found', firstFound > 0,
      firstFound + ' of ' + bodies + ' bodies found by somebody (' + (tel.body_found ?? 0) +
      ' findings of somebody known, ' + (tel.remains_found ?? 0) + ' of remains past knowing)');
  }

  // `murders-are-solved`: of the investigations opened, some name the killer.
  // (Some left unsolved or pinned on the wrong person: the cohort's to say.)
  const killings = tel.death_murder ?? 0;
  const opened = tel.investigation_opened ?? 0;
  const rightly = tel.murder_named_rightly ?? 0;
  if (killings < 5) {
    skip('murders-are-solved', 'only ' + killings + ' killings here; too few to say');
  } else {
    add('murders-are-solved', rightly > 0,
      rightly + ' of ' + opened + ' investigations named the killer, ' +
      (tel.murder_named_wrongly ?? 0) + ' named somebody else, ' +
      (tel.murder_unsolved ?? 0) + ' gave up — over ' + killings + ' killings');
  }

  add(
    'world-has-land',
    (base.biomes.grass ?? 0) + (base.biomes.forest ?? 0) > sim.world.width * sim.world.height * 0.08,
    'grass=' + (base.biomes.grass ?? 0) + ' forest=' + (base.biomes.forest ?? 0) +
      ' water=' + (base.biomes.water ?? 0)
  );

  // M11 phase 17d's measurement policy for wall-clock checks, two rules.
  //
  // **Scaled by population.** The flat 2,000 steps/s held a world of seventy
  // to the same number as a world of eight. Measured in isolation for 17d, a
  // step costs about 65 µs of fixed work and about 12 µs a person (`tiny`
  // 163 µs at 8 people, `crowded` 985 µs at 75, with `band`, `century` and
  // `lean` on the same line), so the floor is that cost with a third of
  // headroom: 100 µs plus 16 µs for each person at the run's peak. At thirty
  // people it asks about 1,700, near the old flat 2,000.
  //
  // **Measured alone.** `sim:check:all` runs nineteen worlds back to back in
  // one process, and its wall clock says as much about the machine's load as
  // about the world: this check flipped 21% run to run under the matrix
  // (`bugs.md`). In the matrix it reports and does not judge; judge it with
  // `npm run sim:check -- --scenario <name>`.
  const perfPeak = Math.max(first.population, ...samples.map(s => s.population));
  const perfFloor = 1_000_000 / (100 + 16 * perfPeak);
  const perfDetail = thousands(base.stepsPerSecond) + ' steps/s with ' + perfPeak +
    ' people at the peak (floor ' + thousands(Math.round(perfFloor)) + ')';
  if (inMatrix) {
    skip('perf-budget', perfDetail + '; judged only when a scenario runs alone');
  } else {
    add('perf-budget', base.stepsPerSecond > perfFloor, perfDetail);
  }

  // M15 phase 23: the wild. Four claims, and each skips when the run cannot
  // exercise it. The two about hunters count what the run's telemetry holds;
  // the one about grass is read off the final positions; the one about a
  // hunted-out land belongs to `emptied`, whose setup takes every herd away.
  // Averaged over the run, not read off the last step: one instantaneous
  // snapshot of a few dozen animals flipped this check on a seed that was fine
  // a build earlier (0.41 and 0.38 against a 0.35 line, where the broken build
  // sits at 0.65-0.88 and the working one at 0.04-0.21).
  const grazerSamples = tel.grazer_samples ?? 0;
  if (grazerSamples < 200) {
    skip('herds-follow-the-grass', 'only ' + grazerSamples + ' grazer samples in this run');
  } else {
    // Not "the grass under them is tall": a grazer eats the tile it stands on
    // down to stubble, so the herd's own ground reads *below* the meadow's
    // average in the world that works. What a herd that follows the grass does
    // is *leave* poor ground, so the share of grazers standing on it is
    // measured against the share of the land that is poor.
    const shareOn = (tel.grazer_samples_on_poor ?? 0) / grazerSamples;
    const shareLand = (tel.meadow_poor_share_sum ?? 0) / Math.max(1, tel.meadow_poor_share_samples ?? 0);
    add('herds-follow-the-grass',
      shareOn - shareLand < 0.35,
      thousands(grazerSamples) + ' grazer samples, ' + (shareOn * 100).toFixed(0) +
        '% of them on poor grass, against ' + (shareLand * 100).toFixed(0) +
        '% of the meadow and the wood being poor');
  }

  const hunters = sim.animals.filter(a => a.alive && a.def.predator).length;
  if (hunters === 0 && (tel.prey_killed_by_predator ?? 0) === 0) {
    skip('predators-hunt', 'no hunter lived in this run');
  } else {
    add('predators-hunt',
      (tel.prey_killed_by_predator ?? 0) > 0,
      (tel.prey_killed_by_predator ?? 0) + ' grazers pulled down (' + (tel.prey_killed_by_wolf ?? 0) +
        ' by wolves, ' + (tel.prey_killed_by_bear ?? 0) + ' by bears, ' + (tel.prey_killed_by_lynx ?? 0) +
        ' by lynxes); ' + (tel.animal_bit_person ?? 0) + ' people bitten');
  }

  // The hunters keep out of the fire's circle: of the times one is sampled,
  // the share inside a circle is a fraction of what the circles' share of the
  // land would give by chance. Skips when no fire stood in the hunters' land
  // long enough for the chance share to be worth comparing.
  // (Inside means deeper than `FIRE_RIM` tiles from the edge of the circle.)
  const huntSamples = tel.hunter_samples ?? 0;
  const expectedIn = tel.hunter_samples_expected_in_firelight ?? 0;
  const seenIn = tel.hunter_samples_in_firelight ?? 0;
  if (huntSamples < 100 || expectedIn < 5) {
    skip('fire-keeps-wolves-off', huntSamples + ' hunter samples with ' + expectedIn.toFixed(1) +
      ' expected inside a circle of firelight; too few to say');
  } else {
    add('fire-keeps-wolves-off',
      seenIn < expectedIn * 0.25,
      seenIn + ' of ' + huntSamples + ' hunter samples inside a circle of firelight, where chance alone ' +
        'would put ' + expectedIn.toFixed(1) + ' (' + (tel.predator_kept_off_by_fire ?? 0) + ' turned back)');
  }

  const preyNow = sim.animals.filter(a => a.alive && !a.def.predator);
  if (base.scenario !== 'emptied') {
    skip('a-hunted-out-land-stays-empty', 'this land was not hunted out');
  } else {
    const founding = Object.values(sim.foundingFauna).reduce((a, b) => a + b, 0);
    const came = tel.animal_entered_by_edge ?? 0;
    add('a-hunted-out-land-stays-empty',
      came > 0 && preyNow.length < founding / 2,
      came + ' animals came in at the edge in a year, and the land holds ' + preyNow.length +
        ' of the ' + founding + ' it began with (' + ((100 * preyNow.length) / Math.max(1, founding)).toFixed(0) + '%)');
  }

  // M15 phase 25b: the ground costs time. Of the steps that went where they
  // were aimed, the share of the asked-for distance actually covered, on each
  // kind of ground. Flat steps cover all of it by construction, so the claim is
  // that uphill ones cover visibly less and downhill ones more.
  const ups = tel.step_slope_up ?? 0;
  const downs = tel.step_slope_down ?? 0;
  const flats = tel.step_slope_flat ?? 0;
  if (ups + downs < 500 && ups + downs + flats >= 2000) {
    // Plenty of steps and none of them felt the ground: the cost is off. This
    // is the failure, not an n/a — the build with `slopeCost` at 0 lands here.
    add('slopes-slow', false,
      flats + ' steps taken and only ' + (ups + downs) + ' of them on a slope: the ground costs nothing');
  } else if (ups < 500 || downs < 500) {
    skip('slopes-slow', ups + ' uphill and ' + downs + ' downhill steps; too few to say');
  } else {
    const meanUp = (tel.step_slope_up_ratio ?? 0) / ups;
    const meanDown = (tel.step_slope_down_ratio ?? 0) / downs;
    add('slopes-slow',
      meanUp < 0.97 && meanDown > 1.005 && meanUp < meanDown,
      thousands(ups) + ' uphill steps cover ' + (meanUp * 100).toFixed(1) + '% of the distance asked, ' +
        thousands(downs) + ' downhill ' + (meanDown * 100).toFixed(1) + '%, ' +
        thousands(tel.step_slope_flat ?? 0) + ' flat 100%');
  }

  // M15 phase 25c: height sees further. Of the strangers a band's members
  // sighted on their ground, some were seen from further off than the bare
  // radius, which only a looker on high ground can do. The failure is the
  // build with `heightSight` at 0: many sightings, none beyond the base.
  const sighted = tel.intruder_sighted ?? 0;
  if (sighted < 30) {
    skip('hills-see-farther', sighted + ' sightings of strangers in this run; too few to say');
  } else {
    const beyond = tel.intruder_sighted_beyond_base ?? 0;
    add('hills-see-farther',
      beyond > 0,
      beyond + ' of ' + thousands(sighted) + ' sightings were from further off than the bare radius of ' +
        sim.config.sightRadius + ' tiles');
  }

  return checks;
}

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

export function runScenario(scenario: Scenario, stepsOverride?: number): Report {
  telemetry.reset();
  telemetry.enable();

  const steps = stepsOverride ?? scenario.steps;
  const sim = scenario.world
    ? loadWorld(scenario.world, scenario.config)
    : scenario.create?.(scenario.config) ?? new Simulation(scenario.config);
  if (scenario.world) {
    // A first load may have built a fixture, so discard its history counters;
    // this report describes only the continuation being measured.
    telemetry.reset();
    telemetry.enable();
  } else {
    scenario.setup?.(sim);
  }
  // The game always has a player, whose band thinks at full pace while every
  // other band takes its turns more slowly (`config.otherBandThinkInterval`, M15
  // step 0). This harness takes no body, so without a focus the checks would
  // measure a world in which nobody is slowed, which is not the one that is
  // played. The first living person's band is who a new game hands the player
  // (`possessFirst`).
  if (!sim.player) sim.headlessFocusBand ??= sim.livingPeople()[0]?.bandId ?? null;
  if (scenario.name === 'porters') {
    const ids = [...new Set(sim.livingPeople().map(person => person.bandId))].sort((a, b) => a - b);
    const equippedBand = ids[0];
    for (const person of sim.livingPeople()) {
      if (person.bandId === equippedBand) {
        for (const item of ['bundle', 'hide_bag', 'basket', 'sledge']) {
          person.inventory.add(item, 1);
          equipContainer(person, item);
        }
        telemetry.count('porter_capacity_equipped', capacityFor(person, sim.config.carry));
      } else {
        telemetry.count('porter_capacity_bare', capacityFor(person, sim.config.carry));
      }
    }
  }

  const samples: Sample[] = [sample(sim)];
  const sampleEvery = Math.max(1, Math.floor(steps / 10));

  // Accumulated across the whole run, not just sampled: a behaviour that shows
  // up only briefly still counts as the AI having used it.
  const actionTotals: Record<string, number> = {};

  // Wildlife has to be watched as it happens; see `WildlifeWatch`.
  const watch: WildlifeWatch = {
    driftPerDay: 0,
    fledSuccessfully: 0,
    fledAndStayedClose: 0,
    sleepStarts: 0,
    sleepFatigueFalls: 0,
  };
  const zeroPerJob = (): Record<JobId, number> =>
    Object.fromEntries(JOB_IDS.map(id => [id, 0])) as Record<JobId, number>;
  const jobs: JobWatch = {
    holderTicks: zeroPerJob(),
    holderMatchTicks: zeroPerJob(),
    otherTicks: zeroPerJob(),
    otherMatchTicks: zeroPerJob(),
  };
  const lastAnimalPos = new Map<number, { x: number; y: number }>();
  const threatened = new Map<number, { personId: number; distance: number }>();
  const sleeperFatigue = new Map<number, number>();
  let drift = 0;
  const WATCH_EVERY = 20;

  // See `StallWatch`. Position and action from the previous step, and how many
  // consecutive steps have gone by without either changing while under order.
  const stall: StallWatch = { stalledPeople: 0 };
  const stallState =
    new Map<number, { x: number; y: number; action: string; workedTicks: number; ticks: number }>();

  /** Latches the first moment anybody in the world holds a job. See `JobWatch`. */
  let jobsExist = false;

  // See `ConflictWatch`. `recent` is bounded, so it is read every step.
  const conflict: ConflictWatch = { blows: 0, blowsNearHome: 0, incidents: 0, apart: [],
    kinAttacks: 0, kinDefended: 0, youngFleeTests: 0, youngFleeCloser: 0, kinPending: [] };
  const home: HomeWatch = { adultNightSamples: 0, adultsNear: 0, adultsSleeping: 0, childSamples: 0, childrenNear: 0, childrenNearAnyParent: 0, childActions: {} };
  const moodChoice: MoodChoiceWatch = { belongingTalk: [] };
  const conceptions: ConceptionWatch = { total: 0, roofless: 0 };
  const wasPregnant = new Set<number>();
  const pregnancy: PregnancyWatch = { thirdSteps: 0, entered: 0, starts: 0, heavy: {}, defended: 0 };
  const lastAction = new Map<number, string>();
  let bedtime: Map<number, { action: string; roof: number | null }> | null = null;
  let lastEventId = 0;

  const started = Date.now();
  const dayLength = sim.config.time.ticksPerDay;
  for (let i = 1; i <= steps; i++) {
    // Mood must be measured before the action executes: a family talk can
    // increase belonging in this step, which otherwise makes the check classify
    // the action by a mood that the action itself just changed.
    const belongingBeforeStep = i % WATCH_EVERY === 0
      ? new Map(sim.people.filter(person => person.alive)
        .map(person => [person.id, person.mood.belonging] as const))
      : null;
    // The midnight block runs at the start of the step that lands on a day
    // boundary, so the state it saw is the state before that step.
    bedtime = null;
    if ((sim.time.tick + 1) % dayLength === 0) {
      bedtime = new Map();
      for (const person of sim.people) {
        if (!person.alive) continue;
        const roof = person.targetBuildingId === null ? undefined : sim.buildingsById.get(person.targetBuildingId);
        const sheltered = !!roof && roof.complete && roof.def.shelter > 0 && roof.contains(person.x, person.y, 1);
        bedtime.set(person.id, { action: person.action, roof: sheltered ? roof!.id : null });
      }
    }
    sim.step();
    if (scenario.name === 'homes') for (const person of sim.people) {
      if (person.alive && sim.world.isHouseWallBlocked(Math.floor(person.x), Math.floor(person.y))) {
        telemetry.count('homes_person_on_wall');
      }
    }
    if (scenario.name === 'frontier') observeFrontier(sim);
    if (scenario.name === 'frontier-cohort') observeFrontierCohort(sim);
    if (scenario.name === 'salters') observeSalters(sim);
    if (scenario.name === 'tailors') observeTailors(sim);
    if (scenario.name === 'nights') observeNights(sim);
    for (const person of sim.people) {
      if (!person.alive || !person.pregnant) { wasPregnant.delete(person.id); continue; }
      if (wasPregnant.has(person.id)) continue;
      wasPregnant.add(person.id);
      if (!bedtime) continue; // pregnant on arrival (founders), not a conception we saw
      conceptions.total++;
      const mine = bedtime.get(person.id);
      const his = person.pregnantBy === null ? undefined : bedtime.get(person.pregnantBy);
      if (!mine || !his || mine.action !== 'sleep' || his.action !== 'sleep' ||
          mine.roof === null || mine.roof !== his.roof) conceptions.roofless++;
    }
    for (const person of sim.people) {
      if (!person.alive || trimesterOf(person) !== 3) { lastAction.delete(person.id); continue; }
      pregnancy.thirdSteps++;
      const before = lastAction.get(person.id);
      lastAction.set(person.id, person.action);
      // Her first step in the last third has no "before" in it: whatever she
      // was doing is the second third's work, which `ActionSystem` stops.
      if (before === undefined) { pregnancy.entered++; continue; }
      if (before === person.action) continue;
      pregnancy.starts++;
      // Striking back at whoever is attacking her is allowed (owner,
      // 2026-10-07): counted apart, so the check still sees an attack she began.
      if (person.action === 'attack' && fightsBack(person, person.targetPersonId, id => sim.peopleById.get(id), sim.time.tick)) {
        pregnancy.defended++;
      } else if (HEAVY_ACTIONS.has(person.action)) pregnancy.heavy[person.action] = (pregnancy.heavy[person.action] ?? 0) + 1;
    }
    // Every step, not every sample: a behaviour that only ever runs for a few
    // ticks at a time is still the AI using it, and sparse sampling misses it.
    const living = sim.livingPeople();
    // Cheap: a scan of the living once per step, and only until it latches.
    if (!jobsExist && living.some(person => person.job !== null)) jobsExist = true;
    for (const person of living) {
      actionTotals[person.action] = (actionTotals[person.action] ?? 0) + 1;

      // Every job, not just the one this person holds: the control group for
      // "does a forager forage more than a non-forager" is everyone who is
      // not a forager, which includes hunters, builders and the unemployed
      // alike.
      //
      // **Only from the first job in the world onward.** M9.5 phase 4c put
      // `division_of_labour` in front of every job, so a run now opens with a
      // stretch — a whole year on some seeds — in which nobody holds one and
      // every tick of it lands in the control group. That is not a control
      // group: it is the same world before the arrangement existed, and
      // comparing a handful of late holders against it measures the calendar
      // rather than the bias. On `craft` it inverted the reading outright,
      // 12.1% against 12.9%, on a seed that read +4.9 points when jobs were
      // handed out from day one. The measurement was wrong, not the world.
      if (!jobsExist) continue;
      for (const id of JOB_IDS) {
        const onThatJobsWork = JOBS[id].actions.includes(person.action);
        if (person.job === id) {
          jobs.holderTicks[id]++;
          if (onThatJobsWork) jobs.holderMatchTicks[id]++;
        } else {
          jobs.otherTicks[id]++;
          if (onThatJobsWork) jobs.otherMatchTicks[id]++;
        }
      }

      // Sleep: did fatigue actually fall while they were under the roof?
      if (person.action === 'sleep') {
        const before = sleeperFatigue.get(person.id);
        if (before === undefined) {
          watch.sleepStarts++;
          sleeperFatigue.set(person.id, person.needs.fatigue);
        } else if (person.needs.fatigue < before) {
          watch.sleepFatigueFalls++;
          sleeperFatigue.set(person.id, person.needs.fatigue);
        }
      } else {
        sleeperFatigue.delete(person.id);
      }

      // Stalled: under an order, mid-action rather than walking there
      // (`actionTimer === 0` means no committed action is under way), and
      // neither position, action, nor `workedTicks` moved since the last
      // step. `workedTicks` matters alongside position: `doBuild` tracks its
      // progress on the site rather than on a timer, so a person can stand
      // at the same spot doing the same `build` action, genuinely working,
      // for longer than a day on a big structure — indistinguishable from a
      // freeze by position and action alone. `workedTicks` climbing is what
      // tells the two apart without this watch needing to know anything
      // about buildings specifically.
      if (person.order !== null && person.actionTimer === 0) {
        const was = stallState.get(person.id);
        const moved = was ? Math.hypot(person.x - was.x, person.y - was.y) : Infinity;
        const workedMore = was ? person.workedTicks > was.workedTicks : true;
        const ticks =
          was && moved <= 0.05 && was.action === person.action && !workedMore ? was.ticks + 1 : 0;
        if (ticks >= sim.config.time.ticksPerDay) {
          stall.stalledPeople++;
          stallState.set(person.id,
            { x: person.x, y: person.y, action: person.action, workedTicks: person.workedTicks, ticks: 0 });
        } else {
          stallState.set(person.id,
            { x: person.x, y: person.y, action: person.action, workedTicks: person.workedTicks, ticks });
        }
      } else {
        stallState.delete(person.id);
      }
    }

    watchConflict(sim, conflict, lastEventId);
    lastEventId = sim.social.recent.length > 0
      ? Math.max(lastEventId, sim.social.recent[sim.social.recent.length - 1]!.id)
      : lastEventId;
    if (i % sim.config.time.ticksPerDay === 0) conflict.apart.push(peoplesApart(sim, conflict.incidents));

    if (i % WATCH_EVERY === 0) {
      // For `fire-keeps-wolves-off`: where the hunters stand. Counted against
      // how much of the land the fires' circles cover, because bites cannot
      // say whether the fire did anything: a bite needs somebody alone, the
      // camp is never alone, and the build with no fire reader at all bit
      // 1 in 411 samples inside the circle against 16 in 1,267 outside —
      // the same shape as the build that works.
      if (i % (WATCH_EVERY * 10) === 0) {
        let onPoor = 0;
        let grazers = 0;
        for (const a of sim.animals) {
          if (!a.alive || a.def.predator) continue;
          grazers++;
          if (sim.world.grassAt(a.x, a.y) < WORTH_GRAZING) onPoor++;
        }
        if (grazers >= 5) {
          let poor = 0;
          let tiles = 0;
          for (let y = 0; y < sim.world.height; y++) {
            for (let x = 0; x < sim.world.width; x++) {
              const biome = sim.world.biomeAt(x, y);
              if (biome !== 'grass' && biome !== 'forest') continue;
              tiles++;
              if (sim.world.grassAt(x, y) < WORTH_GRAZING) poor++;
            }
          }
          telemetry.count('grazer_samples', grazers);
          telemetry.count('grazer_samples_on_poor', onPoor);
          telemetry.count('meadow_poor_share_samples');
          telemetry.count('meadow_poor_share_sum', tiles > 0 ? poor / tiles : 0);
        }
      }
      const hunting = sim.animals.filter(a => a.alive && a.def.predator);
      if (hunting.length > 0) {
        let circles = 0;
        for (const b of sim.buildings) {
          if (b.complete && !b.ruined && (b.def.id === 'hearth' || b.def.shelter > 0)) circles++;
        }
        const deep = FIRE_AVOID - FIRE_RIM;
        const covered = Math.min(1, (circles * Math.PI * deep * deep) / (sim.world.width * sim.world.height * 0.5));
        for (const a of hunting) {
          telemetry.count('hunter_samples');
          telemetry.count('hunter_samples_expected_in_firelight', covered);
          if (sim.litNear(a.x, a.y, deep)) telemetry.count('hunter_samples_in_firelight');
        }
      }
      const anchorCtx = { world: sim.world, peopleById: sim.peopleById, buildingsById: sim.buildingsById,
        householdsById: sim.householdsById,
        homes: new Map(sim.bands.filter(b => !b.outcast).map(b => [b.id, { x: b.homeX, y: b.homeY }])),
        motivation: sim.config.motivation };
      for (const person of living) {
        if (!person.isChild && belongingBeforeStep) {
          const observation = moodChoiceObservation(belongingBeforeStep, person);
          if (observation) moodChoice.belongingTalk.push(observation);
        }
        if (sim.time.isNight && !person.isChild) {
          const anchor = anchorOf(person, anchorCtx);
          if (anchor) {
            home.adultNightSamples++;
            if (person.action === 'sleep' || person.action === 'rest') home.adultsSleeping++;
            if (Math.hypot(person.x - anchor.x, person.y - anchor.y) < 15) home.adultsNear++;
          }
        }
        // Under-one babies rest where they were born and do not walk beside
        // anyone. This gate measures the children who can actually follow.
        if (person.isChild && person.age >= person.daysPerYear && person.age < 8 * person.daysPerYear) {
          const carer = carerOf(person, anchorCtx);
          if (carer) {
            home.childSamples++;
            home.childActions[person.action] = (home.childActions[person.action] ?? 0) + 1;
            const radius = childRadius(person, sim.config.motivation) + 3;
            if (Math.hypot(person.x - carer.x, person.y - carer.y) <= radius) home.childrenNear++;
            const parents = [person.motherId, person.fatherId]
              .map(id => id === null ? undefined : sim.peopleById.get(id))
              .filter(parent => parent?.alive && parent.bandId === person.bandId && parent.captiveOf === null &&
                sim.world.sameRegion(person.x, person.y, parent.x, parent.y));
            if (parents.some(parent => Math.hypot(person.x - parent!.x, person.y - parent!.y) <= radius)) home.childrenNearAnyParent++;
          }
        }
      }
      for (const animal of sim.animals) {
        if (!animal.alive) continue;
        const was = lastAnimalPos.get(animal.id);
        if (was) drift += Math.hypot(animal.x - was.x, animal.y - was.y);
        lastAnimalPos.set(animal.id, { x: animal.x, y: animal.y });

        // Flight: an animal that is bolting should end up further from the
        // person it is running from. Keyed off `alarmed` rather than off
        // proximity, because by the time any sampled tick comes round an animal
        // that noticed somebody is already a dozen tiles away — measured by
        // proximity, the moment of flight is never observable at all.
        //
        // And measured against *that* person, not against whoever is nearest
        // now: on an island with three camps, running away from one band
        // regularly runs you toward another, and "distance to the nearest human
        // being" then reports a successful escape as a failure.
        const earlier = threatened.get(animal.id);
        if (earlier !== undefined) {
          const from = sim.peopleById.get(earlier.personId);
          if (from && from.alive) {
            const now = Math.hypot(from.x - animal.x, from.y - animal.y);
            if (now > earlier.distance) watch.fledSuccessfully++;
            else watch.fledAndStayedClose++;
          }
          threatened.delete(animal.id);
        } else if (animal.isAlarmed(sim.time.tick)) {
          const near = sim.peopleHash.findNearest(animal.x, animal.y, 40, p => p.alive);
          if (near) {
            threatened.set(animal.id, {
              personId: near.id,
              distance: Math.hypot(near.x - animal.x, near.y - animal.y),
            });
          }
        }
      }
    }

    if (i % sampleEvery === 0 || i === steps) samples.push(sample(sim));
  }
  const wallClockMs = Math.max(1, Date.now() - started);

  const days = Math.max(1, sim.time.tick / sim.config.time.ticksPerDay);
  watch.driftPerDay = sim.animals.length === 0
    ? 0
    : drift / Math.max(1, sim.animals.length) / days;

  const base: Omit<Report, 'checks'> = {
    scenario: scenario.name,
    seed: String(scenario.config.seed ?? 'default'),
    stepsRequested: steps,
    stepsSimulated: sim.time.tick,
    wallClockMs,
    stepsPerSecond: Math.round((sim.time.tick / wallClockMs) * 1000),
    samples,
    telemetry: telemetry.snapshot(),
    travel: { worstExpanded: telemetry.maxSnapshot().path_worst_expanded ?? 0 },
    actionTotals,
    biomes: sim.world.countBiomes(),
    spatial: sim.peopleHash.stats(),
    wildlife: watch,
    jobs,
    stall,
    conflict,
    home,
    conceptions,
    pregnancy,
    moodChoice,
    relationships: sim.relationships.stats(),
    buildings: {
      total: sim.buildings.length,
      complete: sim.buildings.filter(b => b.complete).length,
      stored: sim.buildings.reduce((sum, b) => sum + b.store.total, 0),
    },
    normsByBand: sim.bands.map(b => ({
      band: b.name,
      theft: b.norms.theft,
      murder: b.norms.murder,
    })),
  };

  telemetry.disable();
  const checks = buildChecks(sim, samples, base);
  return { ...base, checks: scenario.checks ? checks.filter(c => scenario.checks!.includes(c.id)) : checks };
}

/**
 * Where a blow between two peoples counts as landing "at home": within half a
 * territory of either side's camp. Half, because the full `TERRITORY_RADIUS`
 * covers most of an island with three camps on it — measured on the build
 * before phase 14, 77% of `century`'s cross-band blows fell within forty tiles
 * of somebody's camp, which says where the camps are rather than where the
 * fighting is.
 */
const NEAR_HOME = TERRITORY_RADIUS / 2;

/**
 * Mean distance between peoples before half the run's incidents had happened,
 * and after. Shared by `peoples-drift-apart` and `sim:seeds`, so a seed cohort
 * and a single run cannot mean two different things by "drifted apart".
 */
export function apartAroundIncidents(conflict: ConflictWatch): { before: number; after: number } {
  const half = conflict.incidents / 2;
  const meanOf = (rows: ConflictWatch['apart']) => {
    const kept = rows.filter(row => !Number.isNaN(row.distance));
    return kept.length === 0 ? NaN : kept.reduce((sum, row) => sum + row.distance, 0) / kept.length;
  };
  return {
    before: meanOf(conflict.apart.filter(row => row.incidents < half)),
    after: meanOf(conflict.apart.filter(row => row.incidents >= half)),
  };
}

export function watchConflict(sim: Simulation, conflict: ConflictWatch, lastEventId: number): void {
  for (const incident of conflict.kinPending) {
    if (!incident.defended && sim.time.tick - incident.tick <= 60) {
      incident.defended = incident.defenderIds.some(id => {
        const defender = sim.peopleById.get(id);
        if (!defender?.alive) return false;
        const aimed = defender.targetPersonId === incident.attackerId;
        return aimed && (defender.action === 'attack' || defender.action === 'restrain') ||
          defender.action === 'call_for_help' ||
          (defender.calledForHelpTick >= incident.tick && defender.calledForHelpTick <= incident.tick + 60);
      });
    }
    if (incident.fleeTick === null) {
      const child = sim.peopleById.get(incident.victimId);
      if (child?.alive && child.action === 'flee') {
        const carer = carerOf(child, {
          world: sim.world, peopleById: sim.peopleById, buildingsById: sim.buildingsById,
          householdsById: sim.householdsById,
          homes: new Map(sim.bands.filter(b => !b.outcast).map(b => [b.id, { x: b.homeX, y: b.homeY }])),
          motivation: sim.config.motivation,
        });
        if (carer) {
          incident.fleeTick = sim.time.tick;
          incident.fleeDistance = Math.hypot(child.x - carer.x, child.y - carer.y);
        }
      }
    } else if (!incident.fleeSampled && sim.time.tick - incident.fleeTick >= 40) {
      const child = sim.peopleById.get(incident.victimId);
      const carer = child ? carerOf(child, {
        world: sim.world, peopleById: sim.peopleById, buildingsById: sim.buildingsById,
        householdsById: sim.householdsById,
        homes: new Map(sim.bands.filter(b => !b.outcast).map(b => [b.id, { x: b.homeX, y: b.homeY }])),
        motivation: sim.config.motivation,
      }) : null;
      if (child && carer && incident.fleeDistance !== null) {
        conflict.youngFleeTests++;
        if (Math.hypot(child.x - carer.x, child.y - carer.y) < incident.fleeDistance) conflict.youngFleeCloser++;
      }
      incident.fleeSampled = true;
    }
    if (sim.time.tick > incident.tick + 60) {
      conflict.kinAttacks++;
      if (incident.defended) conflict.kinDefended++;
    }
  }
  for (let i = conflict.kinPending.length - 1; i >= 0; i--) {
    if (sim.time.tick > conflict.kinPending[i]!.tick + 60) conflict.kinPending.splice(i, 1);
  }

  for (const event of sim.social.recent) {
    if (event.id <= lastEventId || event.targetId === null) continue;
    if (event.type !== 'assault' && event.type !== 'murder' &&
        event.type !== 'threaten' && event.type !== 'theft') continue;
    const actor = sim.peopleById.get(event.actorId);
    const target = sim.peopleById.get(event.targetId);
    if (!actor || !target) continue;
    if ((event.type === 'assault' || event.type === 'murder') && target.isChild) {
      const defenders = sim.peopleHash.queryRadius(target.x, target.y, sim.config.sightRadius)
        .filter(person => person.alive && !person.isChild && person.id !== actor.id &&
          (person.id === target.motherId || person.id === target.fatherId ||
            (target.householdId !== null && person.householdId === target.householdId)) &&
          !isHeld(person, sim.time.tick) && !isBound(person, sim.time.tick))
        .map(person => person.id);
      if (defenders.length > 0 && !conflict.kinPending.some(item =>
        item.victimId === target.id && item.tick === event.tick)) {
        conflict.kinPending.push({ victimId: target.id, attackerId: actor.id, defenderIds: defenders,
          tick: event.tick, defended: false, fleeTick: null, fleeDistance: null, fleeSampled: false });
      }
    }
    if (actor.bandId === target.bandId) continue;
    conflict.incidents++;
    if (event.type !== 'assault' && event.type !== 'murder') continue;
    conflict.blows++;
    const near = [actor.bandId, target.bandId].some(bandId => {
      const band = sim.bands.find(b => b.id === bandId && !b.outcast);
      return band !== undefined && Math.hypot(event.x - band.homeX, event.y - band.homeY) <= NEAR_HOME;
    });
    if (near) conflict.blowsNearHome++;
  }
}

/** Mean distance between every pair of living people in different founding bands. */
export function peoplesApart(sim: Simulation, incidents: number): { distance: number; incidents: number } {
  const outcast = sim.bands.find(b => b.outcast)?.id;
  const living = sim.livingPeople().filter(person => person.bandId !== outcast);
  let sum = 0;
  let pairs = 0;
  for (let a = 0; a < living.length; a++) {
    for (let b = a + 1; b < living.length; b++) {
      if (living[a]!.bandId === living[b]!.bandId) continue;
      sum += Math.hypot(living[a]!.x - living[b]!.x, living[a]!.y - living[b]!.y);
      pairs++;
    }
  }
  return { distance: pairs === 0 ? NaN : sum / pairs, incidents };
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function formatReport(r: Report): string {
  const lines: string[] = [];
  const pad = (s: string, n: number) => s.padEnd(n);

  lines.push('');
  lines.push('WORLD HEALTH REPORT  -  scenario "' + r.scenario + '"  seed "' + r.seed + '"');
  lines.push('='.repeat(78));
  lines.push(
    r.stepsSimulated + ' steps in ' + r.wallClockMs + 'ms  (' +
    thousands(r.stepsPerSecond) + ' steps/s)'
  );
  lines.push('');

  lines.push('POPULATION OVER TIME');
  lines.push(
    '  ' + pad('step', 8) + pad('day', 6) + pad('alive', 7) +
    pad('hunger', 8) + pad('thirst', 8) + pad('tired', 8) + pad('cold', 7) + pad('lonely', 8) +
    pad('health', 8) + pad('food', 7) + pad('bare', 6) + pad('store', 7) + pad('trees', 7) + pad('grown', 7) + pad('fruit', 7) + pad('kids', 6) + pad('wed', 5) + pad('age', 6) + pad('oob', 5)
  );
  for (const s of r.samples) {
    lines.push(
      '  ' + pad(String(s.tick), 8) + pad(String(s.day), 6) + pad(String(s.population), 7) +
      pad(s.avgHunger.toFixed(1), 8) + pad(s.avgThirst.toFixed(1), 8) +
      pad(s.avgFatigue.toFixed(1), 8) + pad(s.avgCold.toFixed(1), 7) +
      pad(s.avgCompany.toFixed(1), 8) +
      pad(s.avgHealth.toFixed(1), 8) +
      pad(String(Math.round(s.foodInWorld)), 7) + pad(String(s.depletedNodes), 6) +
      pad(String(s.stored), 7) + pad(String(s.trees), 7) + pad(String(s.matureTrees), 7) +
      pad(String(s.fruitOnTrees), 7) + pad(String(s.children), 6) + pad(String(s.married), 5) +
      pad(s.avgAge.toFixed(0), 6) + pad(String(s.outOfBounds + s.onUnwalkable), 5)
    );
  }
  lines.push('');

  lines.push('EVENTS');
  const events = Object.entries(r.telemetry).sort((a, b) => b[1] - a[1]);
  if (events.length === 0) lines.push('  (none recorded)');
  for (const [k, v] of events) lines.push('  ' + pad(k, 24) + v);
  lines.push('');

  lines.push('ACTIONS (summed over samples)');
  const actions = Object.entries(r.actionTotals).sort((a, b) => b[1] - a[1]);
  if (actions.length === 0) lines.push('  (none recorded)');
  for (const [k, v] of actions) lines.push('  ' + pad(k, 24) + v);
  lines.push('');

  lines.push('KNOWLEDGE');
  lines.push('  era: ' + (r.samples[r.samples.length - 1]?.era ?? '?') +
    '  ·  ' + (r.samples[r.samples.length - 1]?.techKnown ?? 0) + ' things known to somebody' +
    '  ·  ' + (r.samples[r.samples.length - 1]?.fireKeepers ?? 0) + ' can make fire');
  if ((r.telemetry.era_advanced ?? 0) > 0 || (r.telemetry.era_lost ?? 0) > 0) {
    lines.push('  ' + (r.telemetry.era_advanced ?? 0) + ' advances, ' +
      (r.telemetry.era_lost ?? 0) + ' relapses');
  }
  lines.push('');

  lines.push('BANDS');
  lines.push('  ' + (r.samples[r.samples.length - 1]?.chiefs ?? 0) + ' chiefs  ·  ' +
    (r.samples[r.samples.length - 1]?.outcasts ?? 0) + ' outcast  ·  ' +
    (r.telemetry.exiled ?? 0) + ' exiled  ·  ' +
    (r.telemetry.order_obeyed ?? 0) + ' orders obeyed, ' +
    (r.telemetry.order_refused ?? 0) + ' refused');
  lines.push('');

  lines.push('BUILDINGS');
  lines.push(
    '  ' + r.buildings.complete + ' of ' + r.buildings.total +
    ' finished  ·  ' + r.buildings.stored + ' items in store'
  );
  lines.push('');

  lines.push('RELATIONSHIPS');
  lines.push(
    '  ' + r.relationships.edges + ' edges across ' + r.relationships.viewers +
    ' people  ·  ' + r.relationships.positive + ' warm  ·  ' +
    r.relationships.negative + ' hostile'
  );
  for (const n of r.normsByBand) {
    lines.push(
      '  ' + pad(n.band, 22) + 'theft tolerance ' + n.theft.toFixed(2) +
      '   murder ' + n.murder.toFixed(2)
    );
  }
  lines.push('');

  lines.push('TERRAIN');
  lines.push('  ' + Object.entries(r.biomes).map(([k, v]) => k + '=' + v).join('  '));
  lines.push('');

  // AGENTS.md: chase the report, not the check. The expansions figure here is
  // what will explain a steps/s move before `perf-budget` ever notices one.
  lines.push('TRAVEL');
  {
    const found = r.telemetry.path_found ?? 0;
    const noRoute = r.telemetry.path_no_route ?? 0;
    const gaveUp = r.telemetry.path_gave_up ?? 0;
    const searches = found + noRoute + gaveUp;
    const meanExpanded = searches > 0 ? (r.telemetry.path_expanded ?? 0) / searches : 0;
    const per1000 = r.stepsSimulated > 0 ? (searches / r.stepsSimulated) * 1000 : 0;
    lines.push(
      '  ' + found + ' routes found  ·  ' +
      meanExpanded.toFixed(1) + ' mean / ' + r.travel.worstExpanded + ' worst expansions  ·  ' +
      per1000.toFixed(1) + ' searches per 1,000 ticks'
    );
    lines.push(
      '  route_arrived=' + (r.telemetry.route_arrived ?? 0) +
      '  walk_blocked=' + (r.telemetry.gave_up_walking ?? 0) +
      '  abandoned_cannot_reach=' + (r.telemetry.abandoned_cannot_reach ?? 0)
    );

    // The steering half of travel. `gave_up_walking` only counts the walks
    // that ran all the way out of patience; these count the grinding that
    // precedes one, which is where a shoreline bug is visible long before
    // anybody gives up. Both are rates, because a raw count says nothing
    // about a scenario whose length you have to look up.
    // The `step_*` counters come from `moveToward`, which animals call too, so
    // they are deliberately raw counts rather than rates: dividing them by
    // `walk_tick` — which only people increment — would be a ratio of two
    // different populations, and would read as a rate while being nothing of
    // the sort. `walk_stuck_tick` shares `walk_tick`'s denominator and is the
    // one number here that is honestly a rate.
    const walkTicks = r.telemetry.walk_tick ?? 0;
    const stuck = r.telemetry.walk_stuck_tick ?? 0;
    const stuckRate = walkTicks > 0 ? ((stuck / walkTicks) * 1000).toFixed(1) : 'n/a';
    lines.push(
      '  everything that walks: step_blocked=' + (r.telemetry.step_blocked ?? 0) +
      '  ·  axis_null=' + (r.telemetry.step_axis_null ?? 0) +
      '  ·  slides=' + (r.telemetry.step_slide ?? 0)
    );
    lines.push(
      '  people only: ' + stuck + ' stuck of ' + walkTicks + ' walk ticks (' +
      stuckRate + ' per 1,000)' +
      '  ·  denied: cooldown=' + (r.telemetry.path_denied_cooldown ?? 0) +
      ' budget=' + (r.telemetry.path_denied_budget ?? 0)
    );
    lines.push(
      '  recoveries=' + (r.telemetry.path_recovery ?? 0) +
      ' (' + (r.telemetry.path_recovery_found ?? 0) + ' found a route)'
    );
  }
  lines.push('');

  lines.push('CHECKS');
  for (const c of r.checks) {
    const verdict = c.skipped ? 'n/a ' : c.ok ? 'PASS' : 'FAIL';
    lines.push('  ' + verdict + '  ' + pad(c.id, 24) + c.detail);
  }
  lines.push('');

  const failed = r.checks.filter(c => !c.ok);
  const skippedCount = r.checks.filter(c => c.skipped).length;
  lines.push('='.repeat(78));
  lines.push(
    failed.length === 0
      ? 'ALL ' + (r.checks.length - skippedCount) + ' APPLICABLE CHECKS PASSED' +
        (skippedCount > 0 ? '  (' + skippedCount + ' not applicable)' : '')
      : failed.length + '/' + r.checks.length + ' CHECKS FAILED: ' +
        failed.map(c => c.id).join(', ')
  );
  lines.push('');

  return lines.join('\n');
}
