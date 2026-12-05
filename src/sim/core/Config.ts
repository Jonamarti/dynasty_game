/**
 * All tunable simulation constants in one place.
 *
 * Scenarios in `tools/simcheck.ts` override slices of this, which is what makes
 * "harsh winter" or "crowded camp" a data change rather than a code change.
 */

import { normalizeDisabledModules, type ModuleId } from './SimulationModules.ts';

export interface WorldConfig {
  width: number;
  height: number;
  waterLevel: number;
  /** Maximum water depth, in elevation units, that can be walked through. M15 27b. */
  wadeDepth: number;
  /** Water at or above this depth needs a boat; between wadeDepth and this limit it can be swum. */
  swimDepth: number;
  /** Cold need at which swimming becomes fatal (M15 27d). */
  drownAt: number;
  /** Wet-body duration in simulation ticks after entering water. */
  wetTicks: number;
  /** Chunk edge in tiles; the LOD system activates and freezes whole chunks. */
  chunkSize: number;
  /** Target count of each resource node kind, before terrain suitability filtering. */
  berryBushes: number;
  flintOutcrops: number;
  deadwood: number;
  /** Herds of wild animals placed at world generation, not individual beasts. */
  gameHerds: number;
  /**
   * Hunting groups at world generation, M15 phase 23e: each is a pack of
   * wolves, a bear and a lynx. Zero is a world without hunters, which is
   * what the before-and-after measurements are taken against.
   */
  predators: number;
  /**
   * Fauna at the edge of the land, M15 phase 23h: how many animals of each
   * prey species wait beyond it, and the daily chance that a herd of one comes
   * in while the land is thinner than it began. The recovery of a hunted-out
   * comarca, and slow on purpose: it has to be slower than a band that hunts
   * in earnest, or nobody ever notices having hunted it all. Zero reserve is
   * a closed land. Until the world map exists this is a constant; with it, it
   * is the neighbouring comarca's own fauna (phase 14e).
   */
  edgeReserve: number;
  edgeEntryChance: number;
  /**
   * How many metres one unit of `World.elevation` stands for, M15 phase 25.
   * Height above the sea is `(elevation - waterLevel) * metresPerUnit`: the
   * default island tops out near 180 m, and a tile's neighbours differ by 5 m
   * at the median and 18 m at the 99th percentile. Everything that wants a
   * number in metres (the ground readout, the slope cost) converts here.
   */
  metresPerUnit: number;
  /**
   * Slope cost, M15 phase 25b: a step that climbs `g` metres per tile is
   * `1 + slopeCost × g` times as slow (`moveToward`), and the path search
   * charges the same. 0.02 puts the median uphill step (5 m per tile) a tenth
   * slower and the steepest 1% (18 m) about a third slower. Zero is a flat
   * world, and what every measurement before this phase was taken on.
   */
  slopeCost: number;
  /**
   * Sight from height, M15 phase 25c: tiles of sight radius gained per metre
   * that the ground stands above its surroundings (`World.prominenceAt`).
   * Prominence runs 2.6 m at the median walkable tile, 15.6 m at the 90th
   * percentile and 38 m on the island's tops, so at 0.1 a hill top sees 1.6 to
   * 3.8 tiles past a base of 12 and a meadow sees no further than it did.
   */
  heightSight: number;
  /**
   * How deep a hole can be and still be walked out of, M15 phase 26, in
   * elevation units (0.006 is 2.4 m at 400 m a unit). A tile dug past it stops
   * being walkable — nobody crosses a pit that deep — and piling earth back
   * makes it ground again. Shallower diggings (a trench to cross, a scrape for
   * a hearth) stay walkable and only slow the step, through 25b's slope cost.
   */
  pitDepth: number;
  reedBeds: number;
  clayBanks: number;
  /** Fishing spots, placed on shore tiles like reed beds and clay banks. */
  fishingSpots: number;
  /**
   * Stands of wild cereal on open grass — M8.2, and where farming starts.
   *
   * Fewer than berry bushes and worth much less each, because the point of them
   * is not the calories: a band that has found one has found seed corn.
   */
  wildGrainPatches: number;
  /**
   * Fraction of tiles considered for a starting tree. Suitability by biome
   * thins this out a great deal; forest carries most of them.
   */
  treeDensity: number;
  /**
   * Multiplier on every resource node's `regrowPerTick`.
   *
   * In `world` rather than beside the learning rates because a player tuning
   * "how much food this island carries" wants it next to `berryBushes` — but it
   * is the one field in this interface that is *not* baked in at worldgen, which
   * is why the settings screen carries a restart flag per field rather than per
   * section. It covers berries, sticks, reeds, clay and fish; trees grow on
   * their own model in `ForestSystem` and are deliberately not scaled by it.
   */
  regrowthRate: number;
  /**
   * Whether deep snow hides and blocks ground-level nodes and dropped piles.
   * `Simulation.snowDepth` accumulates and thaws either way — this only gates
   * the consequence, so turning it off cannot also erase the season's look.
   * Default on; the M9.5 phase 2b plan asked for a one-line way to turn it
   * back off if a twenty-seed run showed it made for a strictly worse world.
   */
  snowBuries: boolean;
  /**
   * Whether berry bushes are real species that bear in their own seasons
   * (`ResourceNode.BUSHES`, owner 2026-10-01), or the old generic bush that
   * set fruit from spring to autumn and kept it through the winter. Default
   * on; off is the ablation every before-and-after measurement needs. The
   * species are drawn either way, on their own stream, so the two worlds are
   * the same island.
   */
  bushSeasons: boolean;
  /**
   * Multiplier on every resource count above (`berryBushes` through
   * `wildGrainPatches`, and `gameHerds`) at world generation.
   *
   * The owner's note of 2026-09-24: the island's size became a setting, on
   * the suspicion that bands at each other's throats within a few years were
   * partly bands with nowhere to go. A count is a count, though — 280 bushes
   * spread over four times the ground is a quarter of the food per step
   * walked — so a bigger island with the same counts would have measured
   * *scarcity*, not room. `configFor` sets this to the island's area over the
   * default's, which keeps what a band finds per tile the same whatever the
   * size. Here rather than folded into the counts themselves so the settings
   * screen can go on comparing what the player typed with what the world was
   * built from; and 1 by default, so every scenario and test world that names
   * its own counts gets exactly those counts.
   */
  resourceScale: number;
}

export interface TimeConfig {
  /** Simulation steps in one in-game day. */
  ticksPerDay: number;
  daysPerSeason: number;
  /**
   * Day of the year the world starts on. Mid-spring by default, so a new game
   * does not open in the middle of a winter that, until fire and clothing exist,
   * nobody can survive.
   */
  startDay: number;
  /**
   * Default real-time steps per second, and the value the speed slider opens
   * on. One source of truth: it used to be hardcoded in three places.
   */
  tickRate: number;
  /** Ceiling on catch-up steps per rendered frame, so a stall cannot spiral. */
  maxTicksPerFrame: number;
}

export interface NeedsConfig {
  /** Points per tick, on a 0-100 scale where 100 is desperate. */
  hungerRate: number;
  thirstRate: number;
  fatigueRate: number;
  /** Continuous midnight/noon modulation in fatigue points; zero removes the clock's influence. */
  circadianAmplitude: number;
  /** Extra warmth drain per tick at the coldest point of winter night. */
  coldRate: number;
  /** Loneliness per tick. Slow: a day alone is fine, a season alone is not. */
  companyRate: number;
  /** Hunger/thirst threshold for critical damage; cold has a gradual threshold of its own. */
  criticalThreshold: number;
  /** Health lost per tick per critical hunger or thirst need. */
  criticalDamage: number;
  /**
   * How fast perishable food goes off, as a multiple of `ItemDef.spoilTicks`.
   *
   * M8.1, mechanism 1, and the lever the whole feature shipped behind. At 0
   * nothing spoils at all and the sweep still runs, which is what let "the
   * sweep changed the world" and "spoilage changed the world" be measured as
   * two separate questions.
   *
   * **It defaults to 0, deliberately, and `Simulation.spoilFood` carries the
   * measurements.** Spoilage costs three to five points of mean survival and
   * doubles infant starvation at every rate tried, and `preserving` could not be
   * shown to bring any of it back — so the technology and the drying rack are
   * held and the machinery ships dormant. The `fishers` scenario sets it to 1,
   * which is what keeps the code exercised.
   */
  spoilRate: number;
  /** Health regained per tick when no need is critical. */
  recoveryRate: number;
  /**
   * Need levels at which a stretch of work stops.
   *
   * Here rather than as a constant in `ActionSystem` because a scenario needs
   * to be able to move them: they are the single strongest lever on how much
   * work the world gets done. `ActionSystem.workLimit` reads these as a *base*
   * and adjusts them per job — read the comment there before changing a number,
   * because a need parks at whatever line stops it.
   */
  workLimits: { thirst: number; hunger: number; cold: number };
  /**
   * Multiplier on `thirstRate` at the hottest point of a summer day.
   *
   * Hard work and hot weather are the two things that actually make somebody
   * thirsty, and until this existed neither did: a person asleep in a hut in
   * February drank at exactly the rate of one felling a tree in July.
   */
  heatThirst: number;
}

/**
 * The research lifecycle's numbers.
 *
 * Exposed here rather than left as module constants because the owner asked for
 * them to be adjustable, and because the pace of discovery is the kind of thing
 * a scenario legitimately wants to move — `craft` and `scribes` both already
 * cheat with `startingTech` for want of it.
 */
export interface KnowledgeConfig {
  /** Base chance per day that a satisfied spark actually becomes an idea. */
  conceptionBase: number;
  /** Chance per day that somebody puts a prototype to the test at all. */
  trialChance: number;
  /** Successful trials needed to prove a design. */
  trialsToProve: number;
  /**
   * What a *failed* trial is worth, as a fraction of a successful one.
   *
   * Not zero: finding out that something does not work is how you find out how
   * to make it work. At 0.34 three failures are worth about one success, so a
   * run of bad luck is a delay rather than a wall.
   */
  failedTrialCredit: number;
  /**
   * Multiplier on the `difficulty` of a `craft` node (M15 phase 13b), so a
   * recipe is hit upon faster than a technique. Read in one place,
   * `difficultyOf`; a technique is unaffected.
   */
  craftDifficulty: number;
  /** Maximum remembered places of each kind per person. */
  placeMemoryPerKind: number;
  /** Radius founders have explored around their camp on day one. */
  foundersKnowRadius: number;
}

/**
 * How ability and knowledge move, outside the research lifecycle.
 *
 * Separate from `KnowledgeConfig`, which is about *working something out*: this
 * is the three channels that need no idea at all — doing the job, watching
 * somebody else do it, and being a child in a camp where it is being done.
 */
export interface LearningConfig {
  /** Multiplier on every gain from `Person.practice`. 1 is the shipped pace. */
  skillGain: number;
  /** Daily chance an adult picks up a technology merely from being near a knower. */
  observationChance: number;
  /** The same for a child, who is watching rather than working. */
  childObservationChance: number;
}

export interface PopulationConfig {
  bands: number;
  peoplePerBand: number;
  /**
   * Daily chance a fertile couple conceive, before hunger and health scale it.
   *
   * The strongest single lever on how fast a band grows, and until now the only
   * one of its kind left as a module constant while `bands` and `peoplePerBand`
   * sat here. It is also the only member of this interface read *live*: the
   * other three are spent in the constructor and need a new world.
   */
  conceptionChance: number;
  /**
   * Technologies the founding adults already hold.
   *
   * Empty in every world a player will ever start, and the reason it exists is
   * the health harness: knowledge is worked out by individuals over years, so
   * even a twenty-year run proves only a handful of technologies and anything
   * gated behind one is unreachable by any check the suite can run. Crafting
   * and the granary were both invisible to the harness for exactly this reason,
   * which is part of how the granary stayed unbuildable for its whole existence
   * without anything noticing.
   *
   * The same affordance `harsh-winter` uses when it shortens a season to six
   * days: move the starting conditions so a run can reach the thing under test,
   * rather than weaken the test until it passes.
   */
  startingTech: string[];
  /**
   * `startingTech`, but per band rather than the same list for everyone.
   *
   * `startingTechByBand[b]` replaces `startingTech` entirely for band `b`'s
   * founders when present; a band past the end of the array, or every band
   * when this is absent, falls back to `startingTech` — so every scenario
   * that has never set this is bit-identical to before it existed.
   *
   * M11 phase 9c. `scribes` was giving every founder in both bands the exact
   * same five technologies, which is a world in which literally nobody has
   * anything on a stone that anybody else lacks — `records-are-cut` reported
   * zero reads for exactly that reason, and no amount of re-gating `writing`
   * could fix a problem the re-gating did not cause. Two bands that start
   * knowing different things is what gives reading something to do.
   */
  startingTechByBand?: string[][];
  /** M15 phase 3c: give a technology only to the first N adult founders of each band. */
  startingTechFew?: { tech: string; perBand: number }[];
}

/**
 * How the utility scorer turns a table of scores into one decision.
 *
 * Its own section rather than a bare field beside `thinkInterval` because the
 * settings screen groups by section, and "how decisive is everybody" is a
 * different question from "how far can they see".
 */
export interface AiConfig {
  /** #156 lab-only policy. Omit by default to preserve historical config shape. */
  researchMaterialGather?: boolean;
  /**
   * How far below the best score an action may fall and still be chosen, as a
   * fraction of the best score. 0 is strict argmax.
   *
   * See `core/Choice.ts` for why this is a band relative to the leader rather
   * than a softmax temperature. It ships at a real value, but the machinery
   * landed at 0 first so that "the code exists" and "the code changed the
   * world" could be two separate measurements — the same discipline spoilage
   * and the mood channels both use.
   */
  choiceSpread: number;
  /** Drive pressure (0-1) at which a need may guide the action choice. */
  commitmentEntryPressure: number;
  /** O(1) pressure gap needed to leave the need currently being served. */
  commitmentBreakMargin: number;
  /** Drive pressures this close are treated as a seeded tie. */
  commitmentTieMargin: number;
  /** Warmth-aware removal starts only above this normalized outdoor heat. */
  garmentHeatTemperature: number;
  /** A proven insulating layer may come off below this cold debt in heat. */
  garmentHeatCold: number;
  /** Utility weight for removing a proven layer once its cold relief is spent. */
  garmentHeatWeight: number;
}

/** Tuning for the pull toward family, home and camp. */
export interface MotivationConfig {
  /** M15 phase 1b: reversible switches for the M13/M14 survival rules. */
  reachFilter: boolean;
  homePressure: boolean;
  nightSleep: boolean;
  infantsStill: boolean;
  urgentNursing: boolean;
  /**
   * A baby at the breast is fed only by nursing, never by hand. The name is
   * M13's, when only the mother could feed an infant; since M15 phase 20 any
   * lactating woman nurses (`childhood.wetNursing`) and nobody hand-feeds a
   * nursling. Off, anybody may hand a nursling food.
   */
  motherOnlyFeeds: boolean;
  babyToHouse: boolean;
  kinDefence: boolean;
  cravings: boolean;
  beliefChoice: boolean;
  /** M15 1d diagnostic: let timed social work ignore needs while keeping attack/family/work-limit interruptions. */
  interruptSocialNeeds: boolean;
  /** M15 phase 16e: disable only action pressure sourced from sleep comfort. */
  comfortDriveEnabled: boolean;
  /** M15 phase 16e: ablate sleep-surface multipliers and their comfort contribution. */
  sleepQualityEffectsEnabled: boolean;
  /** M15 phase 4: rate at which unmet motives enter the long-term memory. */
  chronicRate: number;
  /** M15 phase 4: chronic pressure at which a motive can spark an idea. */
  wantAt: number;
  /** M15 phase 4: minimum present comfort for research and debate. */
  needComfort: number;
  /** M15 phase 6: how many people a sponsor invites onto one project. */
  backersWanted: number;
  /** M15 phase 6: minimum support for a request to become a backer. */
  persuadeAt: number;
  /** M15 phase 8: motive needed before a person will risk proposing an incursion. */
  raidUrge: number;
  /** M15 phase 9: days of mostly exhausted nearby food before proposing a move. */
  relocateAfter: number;
  comfortAdult: number;
  nightRadius: number;
  span: number;
  spanNight: number;
  /** M15 close: extra weight of being far from shelter at night, scaled by tiredness. 0 is the old behaviour. */
  nightExposure: number;
  homeWeight: number;
  /** Extra pull for a child keeping up with a moving carer. */
  childHomeMultiplier: number;
  /** Minimum scored home urge once a child is beyond their close-family radius. */
  childHomeMinimumPressure: number;
  reachAdult: number;
  parentReach: number;
  childRadius: { under1: number; years1to3: number; years4to7: number; years8to11: number; years12to13: number };
}

/**
 * M15 phase 11. What fits in a pair of hands, before ropes, bags and carts
 * turn holding something into carrying it.
 */
export interface CarryConfig {
  /** Scenario switch for comparing the old 40 × vigour × carryFactor model. */
  legacyPack: boolean;
  /** M15 phase 11d. Scenario ablation for automatic action-specific tool fitting. */
  autoEquipTools: boolean;
  /** Eat harvested food at its source once hunger reaches this level. */
  eatAtSourceAt: number;
  /** Movement multiplier while dragging a fitted sledge. */
  sledgeSpeed: number;
  /** M15 phase 11d. Ticks spent changing a tool between an action and its hands. */
  equipTicks: number;
  /**
   * M15 phase 11b. Tiles around a person, searched by spatial hash, within
   * which an item sitting in a pile, a store or a site's delivered goods
   * still counts as "handled" for a spark of invention.
   */
  handledReach: number;
  /** M15 phase 11b. Days since an item was last in hand that it still counts. */
  handledDays: number;
}

/**
 * How a child grows up. Ages are in game years.
 *
 * The owner set the timeline on 2026-09-30, after `npm run infants` showed
 * two of every three children who died had lost their mother first, and that
 * an orphaned baby had nobody else who could feed it. Each field arrives with
 * the code that reads it.
 */
export interface ChildhoodConfig {
  /**
   * Each baby is weaned at its own age between `weanFromYears` and
   * `weanYears` (owner, second pass of 2026-09-30: "between one and two").
   * Fed by hand afterwards. See `LifeStage.weanAgeYears`.
   */
  weanFromYears: number;
  /** The latest a baby is weaned. */
  weanYears: number;
  /**
   * How many times a day a nursling fed full gets hungry enough to cry for
   * the breast (owner, 2026-09-30: four). It sets how fast a nursling gets
   * hungry (`Nursing.nurslingHungerFactor`); there is no feeding clock, and a
   * baby is nursed only when it cries (owner, 2026-10-01).
   */
  feedsPerDay: number;
  /**
   * Any lactating woman of the band nurses a crying baby whose own mother is
   * not there to — the wet nursing every historical band relied on.
   */
  wetNursing: boolean;
  /**
   * How much faster a woman with milk gets hungry: 0.5 is half as fast again
   * (owner, 2026-09-30). A rate for as long as she is lactating, not a charge
   * per feed, so four feeds a day cost her no more than one.
   */
  lactationHunger: number;
  /**
   * Below this age a weaned child cannot find food for themselves and is fed
   * by the band: a bandmate who sees one hungry with no parent of theirs in
   * sight feeds them.
   */
  forageYears: number;
  /** A baby cannot move by itself until it crawls, at this age. */
  crawlYears: number;
  /** Old enough to hunt, though slower than an adult. */
  huntYears: number;
  /** Runs as fast as an adult from this age. */
  fullSpeedYears: number;
  /** A baby is carried until it can walk, and walks from this age. */
  walkYears: number;
  /**
   * The mother carries her baby while it cannot walk, and nurses it wherever
   * she is. Off, the M13 rule applies instead: the baby is left in the
   * household's shelter (`motivation.babyToHouse`) and she goes back to it.
   */
  carryBaby: boolean;
}

export interface SimConfig {
  /** Explicit startup-only laboratory ablations; absent means the full game. */
  readonly disabledModules?: readonly ModuleId[];
  seed: number | string;
  world: WorldConfig;
  time: TimeConfig;
  needs: NeedsConfig;
  population: PopulationConfig;
  knowledge: KnowledgeConfig;
  learning: LearningConfig;
  ai: AiConfig;
  motivation: MotivationConfig;
  carry: CarryConfig;
  childhood: ChildhoodConfig;
  light: { enabled: boolean; nightFloor: number; fineWorkDark: number; huntDark: number; torchTicks: number; fatTorchTicks: number };
  /** Tiles a person can see; the radius of witness and target queries. */
  sightRadius: number;
  /** A person re-scores their action every this many ticks (staggered by id). */
  thinkInterval: number;
  /**
   * The same, for every band but the player's (M15 step 0, owner 2026-10-08):
   * the same rules at a slower pace. 15 ticks is an hour and a half of game
   * time at 240 ticks a day, three turns of the player's band to one of theirs;
   * a walk, a harvest or a meal lasts longer than that, and anything that
   * interrupts one is woken at once (`ai/ThinkCadence.ts`). Set it equal to
   * `thinkInterval` to switch the slowing off. Ignored while nobody is the
   * player (and `Simulation.headlessFocusBand` is null): then no band is slow.
   */
  otherBandThinkInterval: number;
}

export const DEFAULT_CONFIG: SimConfig = {
  light: { enabled: true, nightFloor: 0.35, fineWorkDark: 0.5, huntDark: 0.65, torchTicks: 20, fatTorchTicks: 60 },
  seed: 1,
  world: {
    width: 128,
    height: 128,
    waterLevel: 0.32,
    wadeDepth: 0.002,
    swimDepth: 0.008,
    drownAt: 85,
    wetTicks: 120,
    chunkSize: 16,
    berryBushes: 280,
    flintOutcrops: 60,
    deadwood: 150,
    // Twenty-two herds, not fourteen. The `game` resource node this replaced was
    // spread over forty separate sites; the same number of animals gathered into
    // fourteen herds is far harder to *find*, and wild meat is the one food that
    // does not stop existing in winter — which is when the island kills people.
    gameHerds: 22,
    predators: 1,
    edgeReserve: 12,
    edgeEntryChance: 0.03,
    metresPerUnit: 400,
    slopeCost: 0.02,
    heightSight: 0.1,
    pitDepth: 0.006,
    reedBeds: 90,
    clayBanks: 60,
    fishingSpots: 50,
    wildGrainPatches: 35,
    treeDensity: 0.55,
    regrowthRate: 1,
    snowBuries: true,
    bushSeasons: true,
    resourceScale: 1,
  },
  time: {
    ticksPerDay: 240,
    // A shorter year than the M1-M9 default: a lifetime now spans about half
    // as many days, so roughly half the discovery rolls per lifetime, and the
    // technology ladder genuinely passes to the grandchildren rather than
    // being finished by the founders. See "M9.5 phase 3" in changelog.md.
    daysPerSeason: 10,
    // Half of `daysPerSeason`: mid-spring, same as always, on the new clock.
    startDay: 5,
    // Five steps a second, not twenty. At twenty the world is unreadable: a
    // harvest cycle passes in under half a second and there is no following
    // what anyone is doing. This is the one place the default lives — the
    // browser loop and the HUD slider both read it rather than repeating it.
    tickRate: 5,
    maxTicksPerFrame: 5,
  },
  needs: {
    hungerRate: 0.055,
    // 0.075, not the 0.085 this shipped with, because `EXERTION` now multiplies
    // it and the owner asked for the need itself to be lower. Hard work in high
    // summer reaches about 1.9x this, which is a touch above the old flat rate;
    // resting through a winter night is about 0.4x it. The point of the change
    // is the *spread* — a person asleep in a hut used to get thirsty at exactly
    // the rate of one felling a tree in July.
    thirstRate: 0.075,
    fatigueRate: 0.04,
    circadianAmplitude: 60,
    coldRate: 0.06,
    companyRate: 0.07,
    criticalThreshold: 85,
    criticalDamage: 0.06,
    spoilRate: 0,
    recoveryRate: 0.02,
    // 42/48/50, not the 35/40/45 this shipped with. Raised because work stopped
    // so readily that the owner reported it from play — but raised only a
    // little, because a need parks *at* the line that stops it and these are
    // therefore also where the population's average hunger and thirst settle.
    // The real answer to "my forager keeps wandering off" is not this number,
    // it is `ActionSystem.workLimit` exempting a job from the need it answers.
    workLimits: { thirst: 42, hunger: 48, cold: 50 },
    heatThirst: 1.25,
  },
  population: {
    // Three tribes, not two. With two, "another band" is one specific set of
    // people, and every question about outsiders has the same answer.
    bands: 3,
    // Ten, not fifteen. Three bands of families are far more mouths than two
    // bands of unrelated adults: every family brings children, who eat a full
    // share and forage at a fraction of an adult's rate. At fifteen the island
    // carried 48 people on forage tuned for 30 and the difference came out as
    // mass starvation inside a season.
    peoplePerBand: 10,
    conceptionChance: 0.12,
    startingTech: [],
    // Empty arrays preserve the old optional-field behaviour while giving
    // checkpoint records a complete, strict config shape.
    startingTechByBand: [],
    startingTechFew: [],
  },
  knowledge: {
    // 0.06, not the 0.045 this shipped with. The owner asked for ideas to come
    // a little more readily; the ceiling is not taste but the
    // `ideas-are-conceived` check, which fails above three ideas per
    // person-year and reported about one before this was raised.
    conceptionBase: 0.06,
    trialChance: 0.18,
    trialsToProve: 3,
    failedTrialCredit: 0.34,
    craftDifficulty: 0.4,
    placeMemoryPerKind: 48,
    foundersKnowRadius: 20,
  },
  learning: {
    // Every default here is exactly the constant it replaced, so the world this
    // ships is unchanged: 1 is "the pace this game was tuned at", and the two
    // observation chances came from `KnowledgeSystem`. A child's is nearly three
    // times an adult's because a child in a camp is doing nothing else.
    skillGain: 1,
    observationChance: 0.02,
    childObservationChance: 0.055,
  },
  ai: {
    // 0.12, chosen by measurement rather than by taste, and not by the
    // measurement that was supposed to choose it.
    //
    // Twenty seeds of `century` at 0, 0.08, 0.12 and 0.20 are
    // indistinguishable on every number `sim:seeds` reports: mean survival
    // 100.0 / 99.9 / 99.9 / 100.0, no collapse anywhere, technologies known
    // 11.4 / 11.8 / 11.3 / 11.9. Softening the choice is *free*, and that
    // cohort therefore cannot pick a value between them.
    //
    // What picks it is the thing the change is for — whether a verb that never
    // quite won an argmax gets a turn:
    //
    //   distinct actions, century   31 / 30 / 33 / 32
    //   distinct actions, lean      29 / 27 / 31 / 31
    //
    // 0.12 is the widest on both. Note that 0.08 is *narrower* than argmax on
    // both, which is the reminder that these are single chaotic runs and the
    // ordering between two neighbouring values is not resolvable from them. The
    // shape is: a band of about an eighth is where the tail of the table starts
    // getting a turn without the head losing one.
    choiceSpread: 0.12,
    commitmentEntryPressure: 0.16,
    commitmentBreakMargin: 0.08,
    commitmentTieMargin: 0.02,
    // Provisional 14c thresholds: require clear positive heat and an almost
    // settled cold meter; the action is a comfort adjustment, not survival.
    garmentHeatTemperature: 0.45,
    garmentHeatCold: 3,
    garmentHeatWeight: 1.1,
  },
  motivation: {
    reachFilter: true, homePressure: true, nightSleep: true, infantsStill: true,
    urgentNursing: true, motherOnlyFeeds: true, babyToHouse: true,
    kinDefence: true, cravings: true, beliefChoice: true,
    interruptSocialNeeds: true,
    comfortDriveEnabled: true, sleepQualityEffectsEnabled: true,
    chronicRate: 0.02, wantAt: 0.3, needComfort: 0.4,
    backersWanted: 3, persuadeAt: 0.5,
    raidUrge: 0.45, relocateAfter: 10,
    comfortAdult: 24, nightRadius: 8, span: 30, spanNight: 12, nightExposure: 6,
    homeWeight: 2.4, childHomeMultiplier: 4, childHomeMinimumPressure: 0.25, reachAdult: 36, parentReach: 20,
    childRadius: { under1: 2, years1to3: 3, years4to7: 6, years8to11: 10, years12to13: 16 },
  },
  carry: {
    legacyPack: false,
    autoEquipTools: true,
    eatAtSourceAt: 55,
    sledgeSpeed: 0.8,
    equipTicks: 3,
    handledReach: 2,
    handledDays: 3,
  },
  childhood: {
    weanFromYears: 1,
    weanYears: 2,
    feedsPerDay: 4,
    wetNursing: true,
    // Half as hungry again. Real lactation costs about a quarter of a
    // woman's daily energy; the owner chose a half, and the feeding rules
    // (`Feeding.ts`) are what keep it from starving her.
    lactationHunger: 0.5,
    walkYears: 1,
    carryBaby: true,
    forageYears: 4,
    crawlYears: 10 / 12,
    huntYears: 8,
    fullSpeedYears: 12,
  },
  sightRadius: 12,
  thinkInterval: 5,
  otherBandThinkInterval: 15,
};

/** Deep-ish merge of a partial override onto the defaults. */
export function makeConfig(overrides: DeepPartial<SimConfig> = {}): SimConfig {
  const { disabledModules: requestedModules, ...rest } = overrides;
  const disabledModules = normalizeDisabledModules(requestedModules);
  return {
    ...DEFAULT_CONFIG,
    ...rest,
    ...(disabledModules ? { disabledModules } : {}),
    world: { ...DEFAULT_CONFIG.world, ...overrides.world },
    time: { ...DEFAULT_CONFIG.time, ...overrides.time },
    needs: {
      ...DEFAULT_CONFIG.needs,
      ...overrides.needs,
      // One level deeper than everything else: `workLimits` is an object, so a
      // scenario overriding thirst alone would otherwise drop hunger and cold.
      workLimits: {
        ...DEFAULT_CONFIG.needs.workLimits,
        ...(overrides.needs?.workLimits ?? {}),
      },
    },
    population: { ...DEFAULT_CONFIG.population, ...overrides.population },
    knowledge: { ...DEFAULT_CONFIG.knowledge, ...overrides.knowledge },
    learning: { ...DEFAULT_CONFIG.learning, ...overrides.learning },
    ai: { ...DEFAULT_CONFIG.ai, ...overrides.ai },
    motivation: {
      ...DEFAULT_CONFIG.motivation,
      ...overrides.motivation,
      childRadius: { ...DEFAULT_CONFIG.motivation.childRadius, ...overrides.motivation?.childRadius },
    },
    carry: { ...DEFAULT_CONFIG.carry, ...overrides.carry },
    childhood: { ...DEFAULT_CONFIG.childhood, ...overrides.childhood },
  } as SimConfig;
}

// Preserve array mutability: a normalized readonly module list must also
// be a valid input when an existing SimConfig is reused as overrides.
export type DeepPartial<T> = T extends (infer U)[]
  ? DeepPartial<U>[]
  : T extends readonly (infer U)[]
    ? readonly DeepPartial<U>[]
    : T extends object
      ? { [K in keyof T]?: DeepPartial<T[K]> }
      : T;
