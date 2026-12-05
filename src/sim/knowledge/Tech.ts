/**
 * What people know how to do.
 *
 * The central conceit, and the reason this is not a tech tree in the usual
 * sense: **knowledge is held by individuals, not by a civilisation.** There is
 * no global unlock. Fire is not discovered by "the player" — it is worked out
 * by one curious person on a cold night, and it exists in the world only for as
 * long as somebody alive remembers it. Teach nobody and it dies with you.
 *
 * That gives three things a conventional tree cannot:
 *
 *  - **Teaching matters.** Passing on what you know is the only way anything
 *    survives the person who found it.
 *  - **Knowledge can be lost.** A band whose only potter dies in a bad winter
 *    goes back to carrying water in their hands. Dark ages are not scripted;
 *    they are what happens when the chain breaks.
 *  - **Eras are descriptive, not prescriptive.** The world is in the Fire Age
 *    when enough people know how to make fire, and it can fall back out of it.
 *
 * ## Every node does something
 *
 * A technology is not allowed into `TECHS` until the code that makes it matter
 * ships with it, and `techs-have-effects` in the unit tests enforces that by
 * asserting `TECH_EFFECTS` covers every id. This rule exists because the
 * opposite kept happening: `farming` gated an entire era while changing nothing
 * on the ground, `clothing` and `cordage` unlocked nothing at all, and the
 * longhouse sat behind `requiresTech: 'carpentry'` — a string that was never a
 * member of `TECHS`, so it was unbuildable for its whole existence and nothing
 * noticed.
 *
 * `farming` is deliberately absent for the same reason. It comes back when
 * fields, sowing and reaping arrive with it.
 *
 * ## Not a tree: a web
 *
 * `requires` is not the only thing standing between a person and a technology,
 * and since M6b phase 2 it is not even the interesting one. Each node also
 * carries **sparks** — several different situations, each of which can put the
 * idea into somebody's head. See `Synthesis.ts`: `requires` is what you must
 * already understand, `sparks` is what makes it occur to you, and the two are
 * deliberately different questions.
 */
import type { Person, Skill } from '../entities/Person.ts';
import type { KnowledgeConfig } from '../core/Config.ts';
import type { Idea } from './Synthesis.ts';
import type { Spark } from './Synthesis.ts';
import type { Species } from '../entities/Animal.ts';
import { PROTOTYPE_AT, PROTOTYPE_POWER, REFINEMENT_STEP } from './Synthesis.ts';
import { ITEMS } from '../entities/Item.ts';
import { GARMENT_SLOTS } from '../entities/Equipment.ts';
import { torchInHand } from '../core/Torch.ts';
import { BODY_PARTS, strikeShare, type BodyPart } from '../entities/Body.ts';

export const TECHS = [
  'firemaking', 'cordage', 'plant_lore', 'tracking',
  'cooking', 'hafting', 'clothing', 'pottery', 'stoneworking', 'carpentry',
  // M15 phase 35: a built logboat opens navigable sea lanes as well as fresh water.
  'logboat',
  // Phase 4: the fourth channel. Everything above travels only between living
  // heads; these are how a thing gets past the death of everyone who knew it.
  'marking', 'writing', 'clay_tablet', 'library',
  // Phase 5: the first things made to be *used on* something. Until these,
  // `doAttack` had no item term at all and a hunt could only be won by
  // outlasting an animal that runs faster than a person.
  'spear', 'bow', 'leatherwork', 'hide_dressing',
  // M8.1: the food half of the tree, see m8_plan_the_ages.md. `fishing` came
  // first, with mechanism 2; these four are mechanism 3 and the two carried
  // tools that lead to it. The rest of the fourteen-node tier follows.
  'fishing', 'basketry', 'netting', 'snares', 'fish_trap',
  // M8.1, mechanism 4: the first technology whose effect is a *place to work*
  // rather than a thing to carry.
  'grinding',
  // M8.1, the bone tier: what a carcass is worth once you know what to do with
  // the parts nobody was eating.
  'bone_working', 'tailoring', 'atlatl',
  // M8.1, the last four. Three of them are the first technologies in this game
  // that are not about getting more out of the ground, and that is most of the
  // point of them: a picture, a tune, and somebody sitting with the sick.
  'ochre', 'flute', 'herbalism', 'taming',
  // M9.5 phase 4c: the first technology in this game that is about *people*
  // rather than about the land or what can be made out of it. Everything above
  // makes somebody better at a task; this one is the idea that not everybody
  // should be doing the same task. Coercion needed no technology — see
  // `menaceOver` and `doThreaten`, shipped in 4a — and that is exactly the
  // contrast: what gets discovered here is legitimate, cheap, repeatable
  // authority, not authority as such.
  'division_of_labour',
  // M8.2: the oldest open entry in `next-steps.md`, closed. `farming` was
  // *removed* from this list once already, because it gated a whole era while
  // changing nothing on the ground; the rule since has been that it may not
  // come back without fields, and it comes back here with `entities/Field.ts`,
  // `core/Soil.ts` and two verbs in the same commit.
  'farming',
  // M8.2, and the other half of the owner's note about the ground: a field that
  // only ever gets poorer is a strictly worse world with no counterplay, which
  // is exactly what happened to spoilage. This is the counterplay.
  'composting',
  // M9.5 phase 4d: the second rung, and the first time a band has a shape
  // rather than a leader. Household heads carry standing outside their own
  // roof, and a chief holds office long enough for it to be an office.
  'chiefdom',
  // M11 phase 9b: the oral channel gets a practice of its own, so nerfing
  // `ochre` in 9a is not the last word on how knowledge outlives a bad winter
  // without being cut into anything. The knack of telling something so it is
  // remembered, not the memory itself — see `TECH_EFFECTS.storytelling`.
  'storytelling',
  // M11 phase 10: four of the fifteen Neolithic nodes `m8_plan_the_ages.md`
  // left pending after `farming` and `composting` shipped. Evolve-style density
  // rather than a new mechanism each: every effect below is a numeric term on a
  // function that already exists, which is what lets the tree widen without the
  // engine widening with it. Eleven remain — see `next-steps.md`.
  'ground_stone', 'spinning', 'weaving', 'sickle',
  // M11 phase 10, second commit: five more of the same tier. `masonry` and
  // `wattle_daub` are each a second building, on the terms the mud hut already
  // set; `calendar` is a yield term read the same way `techPower('farming')`
  // already is; `the_wheel` is a fourth term on `carryFactor`, beside cordage
  // and the basket; `bread` is mechanism 4's fourth station. Six remain.
  'masonry', 'wattle_daub', 'calendar', 'the_wheel', 'bread',
  // M11 phase 10, third commit: the one node in this tier that needed a real
  // mechanism rather than a numeric term — see `BuildingDef.herd`. `wool` and
  // `dairying` both depend on it and are still to come.
  'herding',
  // M11 phase 10, fourth commit: mechanism 4's fifth station. See
  // `RECIPES.kiln_pot` for why its effect is a second recipe rather than a
  // retrofit onto `pot`.
  'kiln',
  // M11 phase 10, fifth commit: the first technology in the game to touch
  // thirst at all. See `BuildingDef.providesWater`.
  'well',
  // M11 phase 10, sixth commit: what a live herd gives up without being
  // culled for it. Both read `BuildingDef.herd.byproducts`, alongside
  // `herding`'s own growth, in `Simulation.workHerds`.
  'dairying', 'wool',
  // M11 phase 10, seventh and last commit of the tier: the only node whose
  // effect is a new verb, `toast` — see `ActionSystem.doToast`.
  'brewing',
  // M15 phase 23g: the tamed wolf. A practice, like `taming` it grows out of,
  // and shipped with its three readers: `Fear.sightIntruders` (strangers),
  // `WildlifeSystem.victimFor` (predators) and `companionBonus` (the hunt).
  'dog',
  // M15 phase 38: the State, one node per commit with its reader — see
  // `social/Polity.ts`. Fortification comes first and builds on earthworks.
  'city_walls',
  // `redistribution` is the temple store.
  'redistribution',
  // The written ledger: contributions to the temple and debts before the chief.
  'accounting',
  // The levy: a share of every household's store, carried to the temple.
  'taxation',
  // The written law: the same wrong, the same verdict.
  'law_code',
  // The soldier the temple feeds: a job, `soldier`, and the war party it leads.
  'standing_army',
  // The crown: the chiefdom held for life and passed to an heir.
  'kingship',
  // M15 phase 24: planting a tree. A practice, and it ships with its reader —
  // the `plant` verb (`ActionSystem.doPlant`) — so it is not declared inert.
  'arboriculture',
  // M15 phase 13d: the first recipe nodes (`tier: 'craft'`), one per commit
  // with the item and the recipe it unlocks. Appended: `TECHS` order is the
  // order the web is laid out in.
  'stone_boiling',
  'flatbread',
  // The two weapons of the same phase: a variant of the spear and a new one.
  'fire_hardened_spear',
  'sling',
  // M15 phase 37: the metal tier (M8.3), one node per commit with its reader.
  // Appended in the order the commits land; `TECHS` order is the web's layout.
  'charcoal',
  // Copper as metal, found lying about and hammered cold: the door of the Metal web.
  'native_copper',
  // Following a seam into the hill: the ore that nobody finds lying about.
  'mining',
  // Metal out of rock: the furnace, which is the whole difference between
  // finding copper and having it.
  'smelting',
  // Air driven into the fire: what a furnace is worth once somebody works it.
  'bellows',
  // Metal poured into a shape: the first tools that are not stone.
  'casting',
  // Tin into copper: the metal the age is named for, and the one that is far away.
  'alloying',
  // What bronze is for: the tools that every trade in the band leans on.
  'bronze_tools',
  // Bronze made for the fight: a sword, and a helm for the one part of the body
  // nothing else here covers.
  'bronze_arms',
  // The other metal found as metal: gold, which no fire improves and every people prizes.
  'goldwork',
  // M15 phase 40a: iron begins with bog ore, before it becomes a bloom.
  'bog_iron',
  // M15 phase 40b: force air through bog iron to leave a workable bloom.
  'bloomery',
  // M15 phase 36 (M14 fase 18b): the oldest open node in `m8_plan_the_ages.md`
  // that `next-steps.md` had not reclaimed yet — see `ActionSystem.doTrade`.
  'trade',
  // M15 phase 40c: the stone anvil and hammer that work slag out of the bloom.
  'forging',
  // M15 phase 40d: carbon hardens forged iron into steel for the best edge.
  'carburising',
  // M15 phase 40e: common iron tools read the same work paths as bronze.
  'iron_tools',
  // M15 phase 40f: a plough's crop gain is paid at sowing and stored on the crop.
  'ploughshare',
  // M15 phase 35: physical transport and its journey policy ship together.
  'sledge', 'pack_animals', 'horse_riding', 'sail',
  'preserving',
  'smoking',
  'pemmican',
  'saltmaking', 'salting',
  'foot_wraps',
  'leggings',
  'moccasins',
  'fur_hat',
  // M15 phase 14d: bone-and-shell beads make a real, wearable status signal.
  'beads',
  'toggles',
  'linen_tunic',
  'wool_cloak',
  // M15 phase 14c: bound thatch makes the first plant-fibre hip garment.
  'fibre_skirt',
  // M15 phase 26e: canal irrigation and cut-and-fill terraces are field readers.
  'irrigation', 'terracing',
  // M15 phase 26e: earthworks opens the first designed ditch; later designs
  // join only when their own readers are ready.
  'earthworks',
  // M15 phase 16d: the household fire web has the hearth and lamp together.
  'fireplace', 'fat_lamp',
  // M15 phase 14d: a unit-targeted pigment treatment, appended to preserve web order.
  'dyeing',
] as const;
export type Tech = (typeof TECHS)[number];

/**
 * The area of life a technology belongs to.
 *
 * Sparks that reach across two domains are the ones worth having — fur and
 * cold, fire and a raw vegetable — so this is both a label and, from phase 3,
 * what lays the web out and colours it.
 */
export const DOMAINS = [
  'fire', 'plants', 'stone', 'cloth', 'timber', 'beasts',
  // M8.1 adds a domain for the shore and the water it borders — fishing,
  // netting and the fish trap all belong here. `metal` follows in M8.3.
  'water',
  // M9.5 phase 4c: the eighth, and the only one whose subject matter is other
  // people. Appended rather than inserted because `TechWebLayout` gives each
  // domain an angular sector in this order, and reordering the list would
  // rearrange a web the player has learned the shape of.
  'people',
  // M15 phase 37 (M8.3): the ninth, for the metals. Appended for the reason
  // `people` was: `TechWebLayout` gives each domain a sector in this order.
  'metal',
] as const;
export type Domain = (typeof DOMAINS)[number];

/**
 * The archaeological periods, in order, and the one vocabulary two different
 * questions are answered in.
 *
 * The questions are deliberately different, and conflating them is the mistake
 * this comment exists to prevent:
 *
 *  - **`TechDef.age`** — when *our* species got there. It is descriptive. It
 *    drives the ring a node is drawn on in the tech web and nothing else.
 *  - **`ERAS`** — what a world must widely know to be reported as living in a
 *    period. That is about a society, and it can be lost again.
 *
 * Neither of them is `requires`, which is the only thing that actually gates a
 * discovery. `writing` sits in the Bronze Age because that is when writing
 * happened, while it rests on `marking`, `stoneworking` and, since M11 phase
 * 9c, `farming` — all three Neolithic or older — so a lucky band can work it
 * out as early as the Neolithic, and that anachronism is the player's to
 * earn. Do not "fix" it by gating on the age; the same distinction the
 * project already draws between `requires` and `sparks` is being drawn again
 * here.
 *
 * All eight periods are listed even though the table stops in the Neolithic,
 * because the list is a historical fact rather than a content manifest — but
 * **`AGES` is not a licence to declare a technology before the code that makes
 * it real**: the rule in the file header still holds.
 */
export const AGES = [
  'lower_palaeolithic', 'middle_palaeolithic', 'upper_palaeolithic', 'mesolithic',
  'neolithic', 'chalcolithic', 'bronze', 'iron',
] as const;
export type AgeId = (typeof AGES)[number];

/** The period names as a player should read them. Written once, used twice. */
export const AGE_LABELS: Record<AgeId, string> = {
  lower_palaeolithic: 'Lower Palaeolithic',
  middle_palaeolithic: 'Middle Palaeolithic',
  upper_palaeolithic: 'Upper Palaeolithic',
  mesolithic: 'Mesolithic',
  neolithic: 'Neolithic',
  chalcolithic: 'Chalcolithic',
  bronze: 'Bronze Age',
  iron: 'Iron Age',
};

/** Where a period sits on the ladder, for "is this one later than that one". */
export function ageIndex(age: AgeId): number {
  return AGES.indexOf(age);
}

/**
 * What kind of thing a technology *is*, and therefore how it is arrived at.
 *
 * The owner's note: "All techs should be developed the same. Plant lore for
 * example shouldn't show a 'build a plant lore', it doesn't make sense — it
 * should improve by harvesting and thinking about it, but doesn't have a
 * prototype to build. We should distinguish technologies that are improvements
 * of actions from technologies that unlock objects, like baskets, that actually
 * have prototypes."
 *
 * They are right, and the tell is in `TECH_EFFECTS`: half the table reads
 * `RECIPES.spear` or `BuildingDef.requiresTech`, and the other half reads
 * `forageYieldFactor` or `doTend`. The first half makes something you can hold;
 * the second half makes you better at something you already do. Every node was
 * arriving by the first route, so plant lore cost four berries and a hundred
 * and twenty ticks of *building* a plant lore.
 *
 * The line is not a matter of taste. **A `device` is a technology that gates a
 * recipe, a building or a form of writing** — nineteen of them do, and the
 * compiler can see it. A `practice` gates nothing and changes a number instead.
 *
 * Both still go conceived → worked out → tried → proven, and that symmetry is
 * the point: the same four stages, reached by the road the thing itself
 * implies. A device is tried by building one, out of materials. A practice is
 * tried by *doing it* — see `practisedBy` — because there is nothing to build.
 */
export type TechKind = 'practice' | 'device';

/**
 * The sub-webs of the tech web (M15 phase 13).
 *
 * The main web holds the techniques; each gate technique opens a web of its own
 * for the recipes, garments and weapons that are variants of it. **Only the webs
 * that have at least two nodes with an effect are declared here** — a web
 * declared before its content would be inert, and an inert door is the failure
 * the file header forbids. Clothing, Preserving, Fire, Earth and Metal
 * join this list in the phase that gives them nodes; see `docs/m15_plan.md`,
 * phase 13a.
 *
 * `web` is a *grouping for the screen* and nothing in `src/sim/` reads it: where
 * a node lives never changes what anyone can discover, which is why moving a
 * node between webs is bit-identical.
 */
export type WebId = 'main' | 'arms' | 'field' | 'domestication' | 'kitchen' | 'metal' | 'preservation' | 'clothing' | 'fire';

export interface WebDef {
  id: WebId;
  /** Shown through `t()`; the Spanish is in `i18n/es/tech.ts`. */
  label: string;
  /** The technique that opens this web, or `null` for the main web itself. */
  gate: Tech | null;
  /** Hex, for the web's marker and breadcrumb. */
  color: string;
}

export const WEBS: Record<WebId, WebDef> = {
  main: { id: 'main', label: 'Main web', gate: null, color: '#9aa4b2' },
  arms: { id: 'arms', label: 'Weapons', gate: 'spear', color: '#c9694b' },
  field: { id: 'field', label: 'Field', gate: 'farming', color: '#8fb35a' },
  domestication: { id: 'domestication', label: 'Taming', gate: 'taming', color: '#c9a34b' },
  kitchen: { id: 'kitchen', label: 'Kitchen', gate: 'cooking', color: '#d98b4a' },
  // M15 phase 37: opened by the first metal anyone used, once a second node
  // (`bellows`, 37e) gives it content. The colour is the domain's verdigris.
  metal: { id: 'metal', label: 'Metal', gate: 'native_copper', color: '#3fb8a0' },
  preservation: { id: 'preservation', label: 'Preservation', gate: 'preserving', color: '#a88a52' },
  // M15 phase 14c: the clothing recipes open from the existing clothing idea.
  clothing: { id: 'clothing', label: 'Clothes', gate: 'clothing', color: '#b88775' },
  // M15 phase 16d: `firemaking` already teaches portable warmth; this branch
  // contains the two built household fire fixtures and their distinct uses.
  fire: { id: 'fire', label: 'Fire', gate: 'firemaking', color: '#e57c43' },
};

/** The webs that hang off a gate, in the order a screen should list them. */
export const SUB_WEBS: WebDef[] = Object.values(WEBS).filter(web => web.gate !== null);

/**
 * What kind of node this is in its web (M15 phase 13b).
 *
 * A `technique` is a way of doing things that has to be worked out. A `craft` is
 * a recipe or a variant of its gate - broth from the hearth, a flatbread, a
 * hardened spear - which is hit upon quickly (`KnowledgeConfig.craftDifficulty`
 * multiplies its difficulty, see `difficultyOf`) and is passed on in ordinary
 * small talk as well as in a lesson (`KnowledgeSystem.conversationLesson`).
 * Nothing else about it differs: refining, dying with its holder and being
 * shown to a child at the hearth are the machinery a technique already has.
 *
 * Its sparks are mostly `doing` and `holding` ones - a recipe occurs to whoever
 * is at the work with the ingredients to hand - but that is a way of writing
 * the node and not a mechanism: the spark machinery is unchanged.
 */
export type TechTier = 'technique' | 'craft';

export interface TechDef {
  id: Tech;
  label: string;
  domain: Domain;
  /**
   * Which web this node is drawn in. Left out, it is `'main'`: read it through
   * `webOf`, so the many nodes that never move need no line.
   */
  web?: WebId;
  /** On a gate technique only: the sub-web it opens. */
  opens?: WebId;
  /**
   * Technique or craft. Left out, it is a technique: read it through `tierOf`,
   * for the same reason `web` is read through `webOf`.
   */
  tier?: TechTier;
  /**
   * The archaeological period our own species arrived at this in.
   *
   * **Descriptive, never a gate.** See the comment on `AGES`: `requires` is
   * what stands between a person and an idea, and this is what the tech web
   * draws a ring for. A test asserts a node's age is never earlier than any of
   * its prerequisites' — the picture would otherwise draw an arrow pointing
   * backwards through time — but nothing in the simulation reads it.
   */
  age: AgeId;
  /**
   * When, in plain words: "about 40,000 years ago", "about 3200 BC".
   *
   * Shown in the tech web's detail pane, and most of what the owner's "as
   * realistic as possible to human history" actually asks for — the player
   * finds out that the needle is older than the pot, and that iron is younger
   * than writing.
   */
  firstKnown: string;
  /** Whether this makes a thing or makes you better at a thing. */
  kind: TechKind;
  /**
   * For a `practice`, the actions that count as trying it out in earnest.
   *
   * Action ids as `ActionSystem` names them, matched when one *finishes* —
   * `Person.noteDid` is the hook, which is the single place every completed
   * action already passes through. Deliberately not derived from `skill`: the
   * skill a technology belongs to is not the same question as what you were
   * doing when you found it out. Nothing in the game practises the `cook`
   * skill at all, and `ponder` practises the idea's own skill, so a
   * skill-matched version would have counted sitting and thinking about
   * cooking as having cooked.
   *
   * Empty for a device, whose trying-out is `doPrototype` and its materials.
   */
  practisedBy?: string[];
  /** Everything that must already be known before this can be worked out. */
  requires: Tech[];
  /**
   * How hard it is to arrive at unaided, 0-1. Higher is harder; the conception
   * roll divides by this.
   */
  difficulty: number;
  /** The skill whose practice tends to turn it up. */
  skill: Skill;
  /**
   * The situations that can put this idea in somebody's head. Several, always:
   * one route in makes a tree, and several make a web.
   *
   * There is no `pressure` field any more. Need used to be a multiplier on the
   * discovery roll, and it is now an ingredient — cold *is* the reason clothing
   * occurred to you, and saying it twice would double-count it.
   */
  sparks: Spark[];
  /** Long-term motives this design can directly ease. */
  answers?: import('../ai/Drives.ts').DriveId[];
  /**
   * What building a first one costs. Everything named here must be something
   * the world can actually produce, or the idea stalls at `prototyped` forever.
   *
   * Empty for a `practice`: there is nothing to build. `doPrototype` refuses
   * outright rather than treating an empty requirement as satisfiable, which
   * is what it would otherwise do — vacuously, and in a hundred and twenty
   * ticks.
   */
  prototype: Record<string, number>;
  /** How far a holder can improve the design before there is nothing left to fix. */
  maxRefinement: number;
  description: string;
}

/**
 * Every technology, with the several ways it can occur to somebody.
 *
 * Reading a spark: each is one *whole situation*, and every ingredient in it
 * must be true at the same moment. Weights are relative to the other sparks
 * competing for one head on one day, so the heavier route is the one a band
 * usually arrives by and the lighter one is the story you get occasionally.
 *
 * Every node wants at least one spark built out of commonly-available
 * ingredients. A technology all of whose routes need an unlikely coincidence is
 * unreachable in play while still passing every static test in the suite, which
 * is the failure mode `sparks-are-various` and `ideas-are-conceived` exist to
 * catch.
 */
export const TECH: Record<Tech, TechDef> = {
  toggles: {
    id: 'toggles', label: 'Toggles', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'upper_palaeolithic', firstKnown: 'Bone toggles; the first date is uncertain',
    kind: 'device', requires: ['tailoring', 'bone_working'], difficulty: 0.35, skill: 'build',
    prototype: { fur_coat: 1, bone: 2 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'tailoring' }, { kind: 'knows', tech: 'bone_working' }, { kind: 'holding', item: 'fur_coat' }, { kind: 'holding', item: 'bone' }],
        weight: 0.8, story: 'used bone pieces to fasten a warm hide coat closed' },
      { needs: [{ kind: 'knows', tech: 'tailoring' }, { kind: 'knows', tech: 'bone_working' }, { kind: 'feeling', need: 'cold' }, { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'thought of fastening a coat shut against the winter cold' },
    ],
    description: 'Bone toggles fasten a fur coat closed and make it warmer while worn.',
  },
  fur_hat: {
    id: 'fur_hat', label: 'Fur hat', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'upper_palaeolithic', firstKnown: 'Sewn hide head coverings; the first date is uncertain',
    kind: 'device', requires: ['tailoring'], difficulty: 0.25, skill: 'build',
    prototype: { hide: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'tailoring' }, { kind: 'holding', item: 'needle' }, { kind: 'feeling', need: 'cold' }],
        weight: 0.8, story: 'pulled hide over a cold head and thought of sewing it to fit' },
      { needs: [{ kind: 'knows', tech: 'tailoring' }, { kind: 'holding', item: 'hide' }, { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'folded a winter hide into a covering for the head' },
    ],
    description: 'A sewn hide cap warms the head independently of a coat or cloak.',
  },
  beads: {
    id: 'beads', label: 'Bone beads', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'upper_palaeolithic', firstKnown: 'Upper Palaeolithic ornaments; exact dates vary',
    kind: 'device', requires: ['bone_working'], difficulty: 0.3, skill: 'build',
    prototype: { bone: 2, rope: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'bone_working' }, { kind: 'holding', item: 'bone' }, { kind: 'holding', item: 'rope' }, { kind: 'doing', action: 'craft' }],
        weight: 0.8, story: 'strung shaped bone beads together to make a visible personal ornament' },
      { needs: [{ kind: 'knows', tech: 'bone_working' }, { kind: 'feeling', need: 'company' }, { kind: 'season', season: 'winter' }],
        weight: 0.4, story: 'made a bright ornament to be noticed among the band' },
    ],
    description: 'Shaped bone beads strung on cord and worn at the head; their visible ornament earns respect.',
  },
  dyeing: {
    id: 'dyeing', label: 'Dyeing', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'upper_palaeolithic', firstKnown: 'Upper Palaeolithic pigment use',
    kind: 'device', requires: ['ochre'], difficulty: 0.3, skill: 'build',
    prototype: { red_ochre: 1, hide_cape: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'ochre' }, { kind: 'holding', item: 'red_ochre' }, { kind: 'holding', item: 'hide_cape' }],
        weight: 1.0, story: 'rubbed red earth into a hide cloak until its colour stayed' },
      { needs: [{ kind: 'knows', tech: 'ochre' }, { kind: 'holding', item: 'red_ochre' }, { kind: 'feeling', need: 'company' }],
        weight: 0.5, story: 'marked a garment with red pigment so others would notice it' },
    ],
    description: 'Grind exposed red ochre into a lasting colour on one garment at a time.',
  },
  linen_tunic: {
    id: 'linen_tunic', label: 'Linen tunic', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'neolithic', firstKnown: 'about 6,000 BC',
    kind: 'device', requires: ['weaving'], difficulty: 0.35, skill: 'build',
    prototype: { cloth: 2, thread: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'weaving' }, { kind: 'holding', item: 'cloth' }, { kind: 'holding', item: 'needle' }],
        weight: 0.8, story: 'cut woven flax cloth and stitched it into a tunic' },
      { needs: [{ kind: 'knows', tech: 'weaving' }, { kind: 'holding', item: 'thread' }, { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'sewed a woven tunic to keep the warmth from escaping' },
    ],
    description: 'Woven linen sewn into a light tunic that warms the torso only while worn.',
  },
  wool_cloak: {
    id: 'wool_cloak', label: 'Wool cloak', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'neolithic', firstKnown: 'about 6,000 BC',
    kind: 'device', requires: ['wool'], difficulty: 0.35, skill: 'build',
    prototype: { wool_cloth: 2 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'wool' }, { kind: 'holding', item: 'wool_cloth' }, { kind: 'feeling', need: 'cold' }],
        weight: 0.8, story: 'wrapped woven wool around their shoulders against the cold' },
      { needs: [{ kind: 'knows', tech: 'wool' }, { kind: 'holding', item: 'wool_cloth' }, { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'folded a thick woollen cloth over their shoulders for winter' },
    ],
    description: 'A woven wool cloak warms the shoulders only while worn.',
  },
  moccasins: {
    id: 'moccasins', label: 'Moccasins', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'upper_palaeolithic', firstKnown: 'Sewn hide shoes; the first date is uncertain',
    kind: 'device', requires: ['tailoring', 'foot_wraps'], difficulty: 0.3, skill: 'build',
    prototype: { hide: 1, sinew: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'foot_wraps' }, { kind: 'holding', item: 'needle' }, { kind: 'feeling', need: 'cold' }],
        weight: 0.8, story: 'thought of sewing foot wraps shut instead of tying them' },
      { needs: [{ kind: 'knows', tech: 'tailoring' }, { kind: 'holding', item: 'sinew' }, { kind: 'holding', item: 'hide' }],
        weight: 0.5, story: 'folded a scrap of hide around a foot and followed its edge with thread' },
    ],
    description: 'Sewn hide shoes replace foot wraps with a warmer fitted covering.',
  },
  leggings: {
    id: 'leggings', label: 'Leggings', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'upper_palaeolithic', firstKnown: 'Sewn hide leg coverings; the first date is uncertain',
    kind: 'device', requires: ['tailoring'], difficulty: 0.3, skill: 'build',
    prototype: { hide: 1, sinew: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'tailoring' }, { kind: 'holding', item: 'needle' }, { kind: 'feeling', need: 'cold' }],
        weight: 0.8, story: 'thought of sewing hide around legs that the tunic left cold' },
      { needs: [{ kind: 'knows', tech: 'tailoring' }, { kind: 'holding', item: 'sinew' }, { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'pulled sinew through hide and imagined a covering for each leg' },
    ],
    description: 'Sewn hide coverings warm the legs without occupying the torso or feet.',
  },
  foot_wraps: {
    id: 'foot_wraps', label: 'Foot wraps', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'middle_palaeolithic', firstKnown: 'Hide bound around the feet; the first date is uncertain',
    kind: 'device', requires: ['clothing', 'cordage'], difficulty: 0.25, skill: 'build',
    prototype: { hide: 1, rope: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'clothing' }, { kind: 'holding', item: 'hide' }, { kind: 'feeling', need: 'cold' }],
        weight: 0.8, story: 'wrapped a cold foot in a scrap of hide' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'holding', item: 'rope' }, { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'thought of binding the foot covering so it would stay on' },
    ],
    description: 'Hide tied around the feet keeps them warmer only while worn.',
  },
  fibre_skirt: {
    id: 'fibre_skirt', label: 'Fibre skirt', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'upper_palaeolithic', firstKnown: 'about 25,000 BC',
    kind: 'device', requires: ['clothing', 'cordage'], difficulty: 0.25, skill: 'build',
    prototype: { thatch: 3 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'clothing' }, { kind: 'knows', tech: 'cordage' }, { kind: 'holding', item: 'thatch' }],
        weight: 0.8, story: 'bound dry grass into a skirt that would stay around the hips' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'feeling', need: 'cold' }, { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'thought of weaving grass around the hips against the cold' },
    ],
    description: 'Dry plant fibres bound into a light skirt that warms the hips only while worn.',
  },
  saltmaking: {
    id: 'saltmaking', label: 'Saltmaking', domain: 'fire', web: 'preservation',
    age: 'neolithic', firstKnown: 'Neolithic', kind: 'device',
    requires: ['preserving', 'pottery'], difficulty: 0.45, skill: 'cook',
    prototype: { pottery: 1, sticks: 2 }, maxRefinement: 2,
    sparks: [{ needs: [{ kind: 'knows', tech: 'preserving' }, { kind: 'holding', item: 'pottery' }],
      weight: 0.6, story: 'noticed crystals left behind when brine dried in a vessel' },
      { needs: [{ kind: 'knows', tech: 'pottery' }, { kind: 'holding', item: 'sticks' }],
        weight: 0.4, story: 'thought of boiling seawater down to the crystals it left behind' }],
    description: 'Boil seawater in vessels at a salt pan beside a hearth.',
  },
  salting: {
    id: 'salting', label: 'Salting food', domain: 'fire', tier: 'craft', web: 'preservation',
    age: 'neolithic', firstKnown: 'Neolithic', kind: 'device',
    requires: ['saltmaking'], difficulty: 0.35, skill: 'cook',
    prototype: { fish: 1, salt: 1 }, maxRefinement: 2,
    sparks: [{ needs: [{ kind: 'knows', tech: 'saltmaking' }, { kind: 'holding', item: 'fish' }],
      weight: 0.6, story: 'rubbed fish with salt and found that it kept much longer' },
      { needs: [{ kind: 'knows', tech: 'saltmaking' }, { kind: 'holding', item: 'salt' }],
        weight: 0.4, story: 'wondered whether salt would keep meat from spoiling' }],
    description: 'Salt raw meat and fish to make the longest-lasting preserved foods.',
  },
  pemmican: {
    id: 'pemmican', label: 'Pemmican', domain: 'fire', tier: 'craft', web: 'preservation',
    age: 'mesolithic', firstKnown: 'Mesolithic', kind: 'device',
    requires: ['preserving'], difficulty: 0.35, skill: 'cook',
    prototype: { dried_meat: 1, fat: 1 }, maxRefinement: 2,
    sparks: [{ needs: [{ kind: 'knows', tech: 'preserving' }, { kind: 'holding', item: 'fat' }],
      weight: 0.6, story: 'pounded dried meat with fat into food that could be carried for a long journey' },
      { needs: [{ kind: 'knows', tech: 'preserving' }, { kind: 'feeling', need: 'hunger' }, { kind: 'doing', action: 'craft' }],
        weight: 0.4, story: 'wanted a smaller, richer ration for the road' }],
    description: 'Pound dried meat with fat to make nourishing travel food.',
  },
  smoking: {
    id: 'smoking', label: 'Smoking food', domain: 'fire',
    age: 'mesolithic', firstKnown: 'Mesolithic', kind: 'device', web: 'preservation',
    requires: ['preserving', 'firemaking'], difficulty: 0.4, skill: 'cook',
    prototype: { meat: 1, sticks: 2 }, maxRefinement: 2,
    sparks: [{ needs: [{ kind: 'knows', tech: 'preserving' }, { kind: 'holding', item: 'dried_meat' }],
      weight: 0.6, story: 'noticed that strips hung above the fire kept better than strips left in the air' },
      { needs: [{ kind: 'knows', tech: 'preserving' }, { kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'sticks' }],
        weight: 0.4, story: 'wondered whether smoke would help food keep longer' }],
    description: 'Smoke meat and fish on a drying rack beside a hearth.',
  },
  preserving: {
    id: 'preserving', label: 'Preserving food', domain: 'fire',
    age: 'mesolithic', firstKnown: 'Mesolithic', kind: 'device', opens: 'preservation',
    requires: ['cooking', 'cordage'], difficulty: 0.35, skill: 'cook',
    prototype: { meat: 1, rope: 1, sticks: 2 }, maxRefinement: 2,
    sparks: [{ needs: [{ kind: 'knows', tech: 'cooking' }, { kind: 'holding', item: 'meat' }],
      weight: 0.6, story: 'hung strips of meat in the air and found that they kept longer' },
      { needs: [{ kind: 'knows', tech: 'cooking' }, { kind: 'knows', tech: 'cordage' }, { kind: 'holding', item: 'fish' }],
        weight: 0.4, story: 'thought of hanging fish on cord to keep them for another day' }],
    description: 'Dry meat and fish on a rack so they keep longer.',
  },
  firemaking: {
    id: 'firemaking', label: 'Firemaking', domain: 'fire',
    opens: 'fire',
    age: 'middle_palaeolithic', firstKnown: 'about 400,000 years ago',
    kind: 'device',
    requires: [], difficulty: 0.35, skill: 'knap',
    prototype: { sticks: 2, flint: 1 }, maxRefinement: 2,
    answers: ['warmth'],
    sparks: [
      { needs: [{ kind: 'holding', item: 'flint' }, { kind: 'feeling', need: 'cold' }],
        weight: 1.0, story: 'struck two cold stones together and one of them spat a spark' },
      { needs: [{ kind: 'holding', item: 'sticks' }, { kind: 'feeling', need: 'cold' },
                { kind: 'doing', action: 'gather' }],
        weight: 0.6, story: 'was cold, with an armful of dry sticks and nothing to do with them' },
      { needs: [{ kind: 'place', biome: 'forest' }, { kind: 'season', season: 'winter' },
                { kind: 'feeling', need: 'cold' }],
        weight: 0.4, story: 'stood freezing in a winter wood made entirely of firewood' },
      // The route that does not need anybody to be cold. Every other spark here
      // wants it, and cold is the one need the band answers *well* — shelter
      // takes it at 25 — so without this the whole fire branch of the web was
      // measurably unreachable in play while passing every static test.
      { needs: [{ kind: 'holding', item: 'flint' }, { kind: 'holding', item: 'sticks' },
                { kind: 'doing', action: 'gather' }],
        weight: 0.7, story: 'struck flint against flint for the noise of it, over and over' },
      { needs: [{ kind: 'holding', item: 'flint' }, { kind: 'wanting', drive: 'warmth' }],
        weight: 0.8, story: 'wanted warmth through one cold night too many, with flint in hand' },
    ],
    description: 'A spark from struck flint, and a cold night stops being dangerous.',
  },
  cordage: {
    id: 'cordage', label: 'Cordage', domain: 'cloth',
    age: 'middle_palaeolithic', firstKnown: 'about 50,000 years ago',
    kind: 'device',
    requires: [], difficulty: 0.3, skill: 'forage',
    prototype: { thatch: 3 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'holding', item: 'thatch' }, { kind: 'doing', action: 'gather' }],
        weight: 1.0, story: 'twisted a handful of reeds out of boredom, and the twist held' },
      { needs: [{ kind: 'saw', what: 'hands_full' }],
        weight: 0.7, story: 'kept running out of hands' },
      { needs: [{ kind: 'doing', action: 'haul' }, { kind: 'holding', item: 'sticks' }],
        weight: 0.5, story: 'carried sticks across camp one armful at a time all afternoon' },
    ],
    description: 'Twisted fibre. On its own, string; with a blade and a haft, everything else.',
  },
  plant_lore: {
    id: 'plant_lore', label: 'Plant lore', domain: 'plants',
    age: 'lower_palaeolithic', firstKnown: 'older than our species',
    kind: 'practice', practisedBy: ['forage', 'pick'],
    requires: [], difficulty: 0.25, skill: 'forage',
    prototype: {}, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'doing', action: 'forage' }, { kind: 'feeling', need: 'hunger' }],
        weight: 1.0, story: 'went hungry in a place that looked full of food' },
      { needs: [{ kind: 'doing', action: 'pick' }, { kind: 'season', season: 'autumn' }],
        weight: 0.8, story: 'watched, one autumn, which trees gave and which did not' },
      { needs: [{ kind: 'doing', action: 'forage' }, { kind: 'place', biome: 'grass' }],
        weight: 0.5, story: 'spent a season with both hands in the same hillside' },
    ],
    description:
      'Which leaf, which berry, and when. The same hillside feeds more people ' +
      'once somebody has learned to read it.',
  },
  spear: {
    id: 'spear', label: 'The spear', domain: 'beasts',
    opens: 'arms',
    age: 'middle_palaeolithic', firstKnown: 'about 200,000 years ago',
    kind: 'device',
    requires: ['hafting'], difficulty: 0.35, skill: 'knap',
    prototype: { sticks: 2, flint: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'saw', what: 'quarry_escaped' }],
        weight: 1.0, story: 'lost a deer by the length of one arm' },
      { needs: [{ kind: 'doing', action: 'hunt' }, { kind: 'holding', item: 'sticks' }],
        weight: 0.8, story: 'was carrying a long straight stick when the boar turned' },
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'saw', what: 'under_attack' }],
        weight: 0.6, story: 'wished, while being beaten, for a longer arm' },
    ],
    description:
      'A blade on the end of a shaft. The first tool made to be used at a ' +
      'distance, however short that distance is.',
  },
  bow: {
    id: 'bow', label: 'The bow', domain: 'beasts',
    web: 'arms',
    age: 'mesolithic', firstKnown: 'about 12,000 years ago',
    kind: 'device',
    requires: ['cordage', 'spear'], difficulty: 0.6, skill: 'hunt',
    prototype: { sticks: 3, thatch: 2 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'doing', action: 'hunt' },
               { kind: 'feeling', need: 'hunger' }],
        weight: 1.0, story: 'drew a cord back around a green branch and felt it want to go' },
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'saw', what: 'quarry_escaped' }],
        weight: 0.7, story: 'threw a spear as far as an arm goes, and watched it fall short' },
    ],
    description:
      'Cord, tension, and a shaft that goes where a thrown one cannot. The ' +
      'first time the wilderness stops being faster than you are.',
  },
  leatherwork: {
    id: 'leatherwork', label: 'Leatherwork', domain: 'cloth',
    age: 'middle_palaeolithic', firstKnown: 'about 50,000 years ago',
    kind: 'device',
    requires: ['clothing'], difficulty: 0.45, skill: 'build',
    prototype: { hide: 1, thatch: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'clothing' }, { kind: 'holding', item: 'hide' }],
        weight: 1.0, story: 'worked a stiff hide soft and wondered what else it would take' },
      { needs: [{ kind: 'saw', what: 'under_attack' }, { kind: 'holding', item: 'hide' }],
        weight: 0.7, story: 'was struck while carrying a hide, and thought about the difference' },
      // A route that needs nothing scarce. Both routes above want a hide in
      // hand, and `every-tech-has-an-ordinary-route` caught that at once: hides
      // are rare precisely because hunting is, so a node reachable only by
      // holding one is a node reachable in principle and not in play.
      { needs: [{ kind: 'knows', tech: 'clothing' }, { kind: 'feeling', need: 'cold' },
               { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'spent a winter deciding that what they wore was not enough' },
    ],
    description:
      'Hide worked until it bends without cracking. Warm, and it turns a blow ' +
      'that bare skin does not.',
  },
  hide_dressing: {
    id: 'hide_dressing', label: 'Hide dressing', domain: 'cloth', tier: 'craft', web: 'clothing',
    age: 'middle_palaeolithic', firstKnown: 'Grease-dressed hides; the first date is uncertain',
    kind: 'device', requires: ['leatherwork'], difficulty: 0.35, skill: 'build',
    prototype: { fat: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'leatherwork' }, { kind: 'holding', item: 'fat' }],
        weight: 0.8, story: 'rubbed grease into a hide garment and saw it stay supple longer' },
      { needs: [{ kind: 'knows', tech: 'leatherwork' }, { kind: 'feeling', need: 'cold' },
                { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'noticed that a greased hide kept its shape through winter wear' },
    ],
    description: 'Work animal fat into an unworn hide garment. The treated hide loses condition at half its usual rate.',
  },
  tracking: {
    id: 'tracking', label: 'Tracking', domain: 'beasts',
    age: 'lower_palaeolithic', firstKnown: 'older than our species',
    kind: 'practice', practisedBy: ['hunt'],
    requires: [], difficulty: 0.4, skill: 'track',
    answers: ['hunger', 'variety'],
    prototype: {}, maxRefinement: 3,
    sparks: [
      // The ordinary route. The other three all wait on a hunt, and hunting is
      // rare enough that they fired in 1 of 20 twenty-seed-cohort worlds — see
      // bugs.md, "tracking is unreachable". Anybody foraging in a forest walks
      // past prints and droppings daily whether or not they are hunting, which
      // is both the realistic story and, unlike the routes below, common enough
      // to actually fire.
      { needs: [{ kind: 'doing', action: 'forage' }, { kind: 'place', biome: 'forest' }],
        weight: 0.7, story: 'noticed, while picking, the same trail crossed twice' },
      { needs: [{ kind: 'saw', what: 'quarry_escaped' }],
        weight: 1.0, story: 'watched a deer become a rustle and then nothing at all' },
      { needs: [{ kind: 'doing', action: 'hunt' }, { kind: 'feeling', need: 'hunger' }],
        weight: 0.8, story: 'came back empty-handed once too often' },
      // `doing: wander` until M9 phase 5, which could not be satisfied on any
      // seed ever run: `noteDid` ignores `'wander'` outright — see the note
      // there — so this route was dead from the day it was written. `reflect`
      // is what it should have said all along. Somebody stopping in a winter
      // wood to sit and think is the story; walking through one was never the
      // part that taught anybody to read a trail.
      { needs: [{ kind: 'place', biome: 'forest' }, { kind: 'season', season: 'winter' },
                { kind: 'doing', action: 'reflect' }],
        weight: 0.4, story: 'sat still in a winter wood long enough to read what had crossed it' },
      { needs: [{ kind: 'doing', action: 'hunt' }, { kind: 'wanting', drive: 'variety' }],
        weight: 0.6, story: 'hunted again because the same food had grown tiresome' },
    ],
    description:
      'Prints, droppings, a bent stem. Game stops being something you stumble ' +
      'across and becomes something you go and find.',
  },
  cooking: {
    id: 'cooking', label: 'Cooking', domain: 'fire',
    age: 'middle_palaeolithic', firstKnown: 'about 300,000 years ago',
    kind: 'device',
    opens: 'kitchen',
    requires: ['firemaking'], difficulty: 0.25, skill: 'cook',
    answers: ['hunger', 'variety'],
    prototype: { meat: 1, sticks: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'meat' }],
        weight: 1.0, story: 'held raw meat beside a fire long enough to wonder' },
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'berries' },
                { kind: 'feeling', need: 'hunger' }],
        weight: 0.6, story: 'was hungry enough to put the berries in the flames and find out' },
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'hazelnut' }],
        weight: 0.5, story: 'dropped a hazelnut in the embers and fished out something better' },
    ],
    description: 'Food cooked over a hearth gives more nourishment.',
  },
  hafting: {
    id: 'hafting', label: 'Hafting', domain: 'stone',
    age: 'middle_palaeolithic', firstKnown: 'about 200,000 years ago',
    kind: 'device',
    requires: ['cordage'], difficulty: 0.45, skill: 'knap',
    prototype: { flint: 1, sticks: 1, thatch: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'holding', item: 'flint' },
                { kind: 'holding', item: 'sticks' }],
        weight: 1.0, story: 'had cord, a stone and a stick, and only two hands' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'doing', action: 'chop' }],
        weight: 0.8,
        story: 'hacked at a trunk with a loose stone until the stone hurt more than the tree' },
      { needs: [{ kind: 'saw', what: 'long_enough' }, { kind: 'doing', action: 'chop' }],
        weight: 0.4, story: 'spent a whole day on one tree, and went to bed thinking about handles' },
    ],
    description: 'A worked edge bound to a handle. The first tool worth the name.',
  },
  clothing: {
    id: 'clothing', label: 'Clothing', domain: 'cloth',
    opens: 'clothing',
    age: 'middle_palaeolithic', firstKnown: 'at least 120,000 years ago',
    kind: 'device',
    requires: ['cordage'], difficulty: 0.4, skill: 'forage',
    answers: ['warmth'],
    // Plaited fibre, not a fur coat. Hide is the *idea*'s strongest spark and
    // it stays one, but a kill is rare enough in this world that costing the
    // first prototype two of them left clothing permanently conceivable and
    // permanently unbuildable — an idea nobody could ever finish, which is the
    // inert-content rule wearing a different hat. Hide garments arrive with
    // leatherwork.
    prototype: { thatch: 4 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'feeling', need: 'cold' }, { kind: 'holding', item: 'hide' }],
        weight: 1.0, story: 'was cold, and had a hide in their hands' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'feeling', need: 'cold' },
                { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'spent one winter too many bound in nothing but cord' },
      { needs: [{ kind: 'saw', what: 'cold' }, { kind: 'holding', item: 'hide' }],
        weight: 0.6, story: 'gave up a day of work to the cold, with a hide across their shoulders' },
    ],
    description: 'Hide and sinew against the weather. Winter stops choosing who lives.',
  },
  pottery: {
    id: 'pottery', label: 'Pottery', domain: 'fire',
    age: 'upper_palaeolithic', firstKnown: 'about 20,000 years ago',
    kind: 'device',
    requires: ['firemaking'], difficulty: 0.55, skill: 'build',
    prototype: { mud: 3, sticks: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'mud' }],
        weight: 1.0, story: 'left daub too near the fire and found it had gone hard as stone' },
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'doing', action: 'store' },
                { kind: 'feeling', need: 'hunger' }],
        weight: 0.6, story: 'wanted to keep more of the autumn than a basket would hold' },
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'mud' },
                { kind: 'place', biome: 'beach' }],
        weight: 0.4, story: 'shaped river clay on a beach and left it out in the sun' },
    ],
    description: 'Fired clay. Grain keeps, water travels, and a surplus becomes a year.',
  },
  marking: {
    id: 'marking', label: 'Tallies', domain: 'cloth',
    age: 'upper_palaeolithic', firstKnown: 'about 40,000 years ago',
    kind: 'device',
    requires: ['cordage'], difficulty: 0.4, skill: 'build',
    prototype: { sticks: 2 }, maxRefinement: 1,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'doing', action: 'store' },
                { kind: 'saw', what: 'store_empty' }],
        weight: 1.0, story: 'went to the pit once too often and found it bare, and began keeping count' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'doing', action: 'store' },
                { kind: 'feeling', need: 'hunger' }],
        weight: 0.7, story: 'counted what was left against the days still to come' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'saw', what: 'theft' }],
        weight: 0.5, story: 'could not prove anything was missing, and resolved never to be in that position again' },
      // A fourth, because the weight-1.0 route above needs `store_empty`, which
      // `bugs.md` records as firing zero times in every run inspected: `Brain`
      // scores stores by what is in them and so never sends anybody to an empty
      // one. Counting is the one step on this tree that is an act of pure
      // abstraction rather than a thing anybody's hands found out, which makes
      // it the right place for the new verb to earn its keep.
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'doing', action: 'reflect' }],
        weight: 0.6, story: 'sat working out how many days were left, and how little there was to meet them' },
    ],
    description: 'Knots in a cord, notches on a stick. The first thing anybody wrote down was a number.',
  },
  writing: {
    id: 'writing', label: 'Writing', domain: 'stone',
    age: 'bronze', firstKnown: 'about 3200 BC',
    kind: 'device',
    // M11 phase 9c adds `farming` to what used to be just `marking` and
    // `stoneworking`. The historical case for script is that it arrives
    // behind a surplus — a tally is not the same pressure as an account that
    // has to outlast a harvest and a season of trade — and the mechanical
    // case is 9a: with `ochre` nerfed to a spark rather than a transcript,
    // `writing` sitting one step from the game's root nodes made it the
    // dominant record channel by default, exactly backwards from what a
    // painted-first, written-later oral tree is supposed to look like.
    requires: ['marking', 'stoneworking', 'farming'], difficulty: 0.75, skill: 'knap',
    prototype: { flint: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'marking' }, { kind: 'doing', action: 'teach' }],
        weight: 1.0, story: 'was tired of explaining the same thing to every new pair of hands' },
      { needs: [{ kind: 'knows', tech: 'marking' }, { kind: 'holding', item: 'flint' },
                { kind: 'place', biome: 'hills' }],
        weight: 0.7, story: 'sat on bare rock with a flint in hand and cut rather more than a tally' },
      { needs: [{ kind: 'knows', tech: 'marking' }, { kind: 'saw', what: 'teach' },
                { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'watched what an old woman knew go into the ground with her' },
      // The route the new prerequisite is actually about: a tally answers
      // "how many", and a harvest large enough to outlast anybody's memory of
      // it needs something a tally cannot give — whose it was, when it was
      // taken in, what was owed against it.
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'holding', item: 'grain' },
                { kind: 'doing', action: 'store' }],
        weight: 0.8, story: 'kept account of a harvest too large for anybody to just remember' },
    ],
    description: 'Marks that say more than how many. What one person knew, a stone can hold.',
  },
  clay_tablet: {
    id: 'clay_tablet', label: 'Clay tablets', domain: 'fire',
    age: 'bronze', firstKnown: 'about 3200 BC',
    kind: 'device',
    requires: ['writing', 'pottery'], difficulty: 0.55, skill: 'build',
    prototype: { mud: 3 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'writing' }, { kind: 'holding', item: 'mud' }],
        weight: 1.0, story: 'had soft clay in their hands and no rock worth the effort' },
      { needs: [{ kind: 'knows', tech: 'writing' }, { kind: 'knows', tech: 'pottery' },
                { kind: 'doing', action: 'craft' }],
        weight: 0.7, story: 'pressed a mark into a pot before firing it, and saw what that meant' },
      { needs: [{ kind: 'knows', tech: 'writing' }, { kind: 'place', biome: 'beach' },
                { kind: 'doing', action: 'gather' }],
        weight: 0.5, story: 'wrote in wet river clay and wondered how to keep it' },
    ],
    description: 'Quicker than stone and holds more of it, and it will not last a century.',
  },
  library: {
    id: 'library', label: 'The library', domain: 'timber',
    age: 'bronze', firstKnown: 'about 2300 BC',
    kind: 'device',
    requires: ['writing', 'carpentry'], difficulty: 0.7, skill: 'build',
    prototype: { wood: 3, sticks: 3 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'writing' }, { kind: 'doing', action: 'ponder' }],
        weight: 1.0, story: 'wanted every stone they had cut within arm\u2019s reach at once' },
      { needs: [{ kind: 'knows', tech: 'writing' }, { kind: 'knows', tech: 'carpentry' },
                { kind: 'doing', action: 'build' }],
        weight: 0.7, story: 'was raising a roof and thought of what ought to go under it' },
      { needs: [{ kind: 'knows', tech: 'writing' }, { kind: 'season', season: 'autumn' },
                { kind: 'feeling', need: 'fatigue' }],
        weight: 0.5, story: 'was too tired to walk to the far stone one more time' },
    ],
    description: 'A roof over the records, and somewhere to sit and think under it.',
  },
  stoneworking: {
    id: 'stoneworking', label: 'Stoneworking', domain: 'stone',
    age: 'upper_palaeolithic', firstKnown: 'about 45,000 years ago',
    kind: 'practice', practisedBy: ['gather', 'craft'],
    requires: ['hafting'], difficulty: 0.5, skill: 'knap',
    prototype: {}, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'holding', item: 'flint' },
                { kind: 'doing', action: 'craft' }],
        weight: 1.0, story: 'noticed the core broke the same way twice' },
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'doing', action: 'gather' },
                { kind: 'place', biome: 'hills' }],
        weight: 0.7, story: 'worked a hillside outcrop until its grain was obvious' },
      { needs: [{ kind: 'saw', what: 'node_empty' }, { kind: 'holding', item: 'flint' }],
        weight: 0.5, story: 'watched good flint run out before the work did' },
    ],
    description:
      'Reading the grain of a core and striking along it. Twice the edge from ' +
      'the same stone, and the beginning of everything sharp.',
  },
  carpentry: {
    id: 'carpentry', label: 'Carpentry', domain: 'timber',
    age: 'mesolithic', firstKnown: 'about 11,000 years ago',
    kind: 'device',
    requires: ['hafting', 'stoneworking'], difficulty: 0.6, skill: 'build',
    prototype: { wood: 4, thatch: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'doing', action: 'chop' },
                { kind: 'holding', item: 'wood' }],
        weight: 1.0, story: 'cut a notch to carry a log, and saw a joint in it' },
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'doing', action: 'build' },
                { kind: 'feeling', need: 'cold' }, { kind: 'season', season: 'winter' }],
        weight: 0.6, story: 'raised a roof in a winter that came in through it anyway' },
      { needs: [{ kind: 'saw', what: 'cold' }, { kind: 'place', biome: 'forest' },
                { kind: 'knows', tech: 'stoneworking' }],
        weight: 0.4, story: 'was driven out of a wood by weather, standing in the answer to it' },
    ],
    description:
      'Timber jointed rather than piled. Roofs that span a room, and a house a ' +
      'family can grow inside.',
  },
  logboat: {
    id: 'logboat', label: 'The logboat', domain: 'timber',
    age: 'mesolithic', firstKnown: 'about 8,000 BC',
    kind: 'device',
    requires: ['carpentry', 'firemaking', 'stoneworking'], difficulty: 0.65, skill: 'build',
    prototype: { wood: 4, rope: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'carpentry' }, { kind: 'knows', tech: 'firemaking' },
                { kind: 'place', biome: 'water' }],
        weight: 1.0, story: 'hollowed timber with fire and an edge, and the river carried it' },
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'knows', tech: 'carpentry' },
                { kind: 'doing', action: 'gather' }],
        weight: 0.7, story: 'watched a timber float and wondered how far it could carry a person' },
    ],
    description: 'A hollowed timber hull, shaped with fire and stone, for fresh water and sheltered sea lanes.',
  },
  // M8.1: the first node of the food half of the tree. See
  // m8_plan_the_ages.md, mechanism 2 — a fish node reuses `ResourceNode`
  // wholesale, so this technology is a yield multiplier, the same shape as
  // `plant_lore` on berries, rather than a hard gate on catching anything at
  // all: a spear already answers "how", and refining `fishing` answers "how
  // well".
  fishing: {
    id: 'fishing', label: 'Fishing', domain: 'water',
    age: 'upper_palaeolithic', firstKnown: 'about 42,000 years ago',
    kind: 'practice', practisedBy: ['forage', 'hunt'],
    requires: ['spear'], difficulty: 0.45, skill: 'hunt',
    answers: ['hunger', 'variety'],
    prototype: {}, maxRefinement: 3,
    sparks: [
      // The ordinary route: everybody goes to the water's edge to drink, far
      // more often than anybody hunts, so this is the route that actually
      // fires — the lesson from `tracking`'s own spark applied on the way in
      // rather than found the hard way afterward.
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'doing', action: 'drink' }],
        weight: 0.8, story: 'stood at the water with a spear in hand and watched something dart past' },
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'doing', action: 'hunt' }],
        weight: 0.5, story: 'carried the same throw that worked on a boar down to the shore' },
      { needs: [{ kind: 'wanting', drive: 'variety' }, { kind: 'place', biome: 'beach' }],
        weight: 0.6, story: 'wanted a different meal while standing where the river met the land' },
    ],
    description:
      'A spear turned on the shallows. Food that does not stop existing when ' +
      'the ground freezes.',
  },
  // M8.1, mechanism 3, and the two carried tools that lead to it.
  //
  // Read the four together, because they are one idea. Every kind of work in
  // the game above this line happens only while somebody is standing over it;
  // a snare and a fish trap are the first things in the world that produce food
  // while nobody is looking at them, and that is most of what a Mesolithic band
  // actually had over a Palaeolithic one. The basket and the net are the same
  // story told with cordage: a woven container is what a trap *is*.
  basketry: {
    id: 'basketry', label: 'Basketry', domain: 'cloth',
    age: 'upper_palaeolithic', firstKnown: 'about 27,000 years ago',
    kind: 'device',
    requires: ['cordage'], difficulty: 0.35, skill: 'build',
    prototype: { thatch: 4, sticks: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'holding', item: 'thatch' },
                { kind: 'doing', action: 'gather' }],
        weight: 1.0, story: 'twisted one withy round another until the bundle held its own shape' },
      // `hands_full` sparks `cordage` as well, and that is the point rather than
      // a duplicate: the first answer to carrying too much is a strap, and the
      // second is something to put it in.
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'saw', what: 'hands_full' }],
        weight: 0.8, story: 'carried an armful home twice and dropped half of it both times' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'doing', action: 'haul' },
                { kind: 'season', season: 'autumn' }],
        weight: 0.5, story: 'ferried a whole autumn of fruit across camp in two hands' },
    ],
    description:
      'Withies woven into a shape that holds. More carried in one trip, and ' +
      'the first container in the world that is not a pair of hands.',
  },
  netting: {
    id: 'netting', label: 'Netting', domain: 'water',
    age: 'upper_palaeolithic', firstKnown: 'about 27,000 years ago',
    kind: 'device',
    requires: ['cordage', 'fishing'], difficulty: 0.45, skill: 'forage',
    prototype: { thatch: 6 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'holding', item: 'fish' }],
        weight: 1.0, story: 'lost a fish out of a wet hand while the other held a cord' },
      { needs: [{ kind: 'knows', tech: 'fishing' }, { kind: 'doing', action: 'forage' },
                { kind: 'place', biome: 'beach' }],
        weight: 0.7, story: 'watched a shoal go past faster than one spear could answer' },
      { needs: [{ kind: 'knows', tech: 'fishing' }, { kind: 'saw', what: 'node_empty' }],
        weight: 0.5, story: 'stood over water that had been full of fish an hour before' },
    ],
    description:
      'Cordage knotted into a mesh. A spear takes one fish; a net takes ' +
      'whatever swims into it.',
  },
  snares: {
    id: 'snares', label: 'Snares', domain: 'beasts',
    age: 'upper_palaeolithic', firstKnown: 'about 25,000 years ago',
    kind: 'device',
    requires: ['cordage', 'tracking'], difficulty: 0.45, skill: 'track',
    answers: ['hunger', 'variety'],
    prototype: { thatch: 3, sticks: 3 }, maxRefinement: 3,
    sparks: [
      // The heaviest route is a failure, deliberately. A snare is what occurs to
      // you after the thing you were chasing has gone, and `quarry_escaped` is a
      // real stop reason that both `tracking` and `spear` already read.
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'knows', tech: 'tracking' },
                { kind: 'saw', what: 'quarry_escaped' }],
        weight: 1.0, story: 'lost a hare on foot and thought about where it would run tomorrow' },
      { needs: [{ kind: 'knows', tech: 'tracking' }, { kind: 'doing', action: 'forage' },
                { kind: 'place', biome: 'forest' }],
        weight: 0.7, story: 'passed the same run through the same thicket every day for a month' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'feeling', need: 'hunger' },
                { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'went hungry in a winter wood that plainly had animals in it' },
    ],
    description:
      'A loop of cord set where something small runs, and the patience to come ' +
      'back to it. The first work in the world that goes on without you.',
  },
  fish_trap: {
    id: 'fish_trap', label: 'Fish trap', domain: 'water',
    age: 'mesolithic', firstKnown: 'about 8,000 years ago',
    kind: 'device',
    requires: ['netting', 'basketry'], difficulty: 0.5, skill: 'forage',
    prototype: { thatch: 6, sticks: 4 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'netting' }, { kind: 'knows', tech: 'basketry' },
                { kind: 'place', biome: 'beach' }],
        weight: 1.0, story: 'stood at the water holding a basket and a net, and saw one thing' },
      { needs: [{ kind: 'knows', tech: 'basketry' }, { kind: 'holding', item: 'fish' },
                { kind: 'doing', action: 'forage' }],
        weight: 0.7, story: 'noticed which way a fish turns when it finds a wall' },
      { needs: [{ kind: 'knows', tech: 'netting' }, { kind: 'saw', what: 'node_empty' },
                { kind: 'place', biome: 'beach' }],
        weight: 0.5, story: 'wanted the water worked on a day nobody could stand in it' },
    ],
    description:
      'A woven mouth set where the water runs, emptied when it suits you. Fish ' +
      'that arrive whether or not anybody walked down to the shore.',
  },
  // M8.1, mechanism 4. The other half of the food answer, and the opposite kind
  // of one to the traps: a snare gets you more food, a quern gets more food out
  // of what you already had. Requires only `stoneworking`, because a saddle
  // quern is two stones and the idea of rubbing them together — the hard part
  // was never the tool.
  grinding: {
    id: 'grinding', label: 'Grinding', domain: 'plants',
    age: 'upper_palaeolithic', firstKnown: 'about 30,000 years ago',
    kind: 'device',
    requires: ['stoneworking'], difficulty: 0.4, skill: 'cook',
    prototype: { flint: 2, sticks: 1 }, maxRefinement: 2,
    sparks: [
      // **No spark may require holding an acorn**, and the reason is worth
      // stating because it is the exact deadlock this project has shipped once
      // already with `leatherwork`. `Brain` will not pick a fruit that is worth
      // nothing to the picker, and an acorn is worth nothing to anybody who
      // cannot grind — so "holding an acorn" is a condition only a person who
      // already knows this technology can ever meet, and the node would have
      // been unreachable in play while passing every static test in the suite.
      //
      // The heaviest route is therefore the *sight* of a mast year rather than
      // the holding of one: standing hungry in an autumn wood on ground
      // carpeted with food nobody can eat is the historical moment exactly.
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'place', biome: 'forest' },
                { kind: 'season', season: 'autumn' }, { kind: 'feeling', need: 'hunger' }],
        weight: 1.0, story: 'went hungry in an autumn wood ankle-deep in something nothing could chew' },
      // A hazelnut is edible and is therefore genuinely carried, which is what
      // makes this a real route where an acorn would not be.
      { needs: [{ kind: 'holding', item: 'hazelnut' }, { kind: 'knows', tech: 'stoneworking' },
                { kind: 'feeling', need: 'hunger' }],
        weight: 0.7, story: 'chewed at a nut that would not give and reached for a stone' },
      // The route that needs no autumn at all, so the node is not shut out of
      // three seasons of the year. Knapping is one stone rubbed on another and
      // always was; noticing what the grit underneath is doing is the whole step.
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'doing', action: 'craft' }],
        weight: 0.5, story: 'watched the dust come off a core and wondered what else would powder' },
    ],
    description:
      'A saddle stone and a muller. An acorn is bitter and an oak is the ' +
      'commonest tree in the wood; ground and leached, it is a winter food.',
  },
  // --- M8.1, the bone tier ---------------------------------------------------
  //
  // Read the three together. A kill has always given meat and a hide and thrown
  // the rest away; `bone_working` is noticing that the rest is the best material
  // on the animal. Out of it come a point that throws better than flint and the
  // eyed needle, and out of the needle comes the first garment that actually
  // fits — which is, as nearly as one mechanic can be, the reason our species
  // could live where it was cold.
  bone_working: {
    id: 'bone_working', label: 'Bone working', domain: 'beasts',
    age: 'upper_palaeolithic', firstKnown: 'about 45,000 years ago',
    kind: 'device',
    requires: ['hafting'], difficulty: 0.4, skill: 'knap',
    prototype: { flint: 1, sticks: 1 }, maxRefinement: 3,
    sparks: [
      // The heaviest route needs no bone in hand, and must not: bone is taken
      // off a kill only by somebody who already knows this, so "holding a bone"
      // is a condition only a holder can meet. The same deadlock the acorn
      // taught, one node along.
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'doing', action: 'hunt' }],
        weight: 1.0, story: 'looked at what was left of a carcass and saw a set of tools in it' },
      { needs: [{ kind: 'holding', item: 'hide' }, { kind: 'knows', tech: 'hafting' }],
        weight: 0.7, story: 'skinned a beast and found the hard parts more interesting than the soft' },
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'saw', what: 'quarry_escaped' },
                { kind: 'feeling', need: 'hunger' }],
        weight: 0.5, story: 'wanted a point that would go further than a flint one would' },
    ],
    description:
      'Antler, bone and sinew: the parts of a kill nobody was eating. A barbed ' +
      'point, and a needle with an eye in it.',
  },
  tailoring: {
    id: 'tailoring', label: 'Tailoring', domain: 'cloth', web: 'clothing',
    age: 'upper_palaeolithic', firstKnown: 'about 40,000 years ago',
    kind: 'device',
    requires: ['clothing', 'bone_working'], difficulty: 0.5, skill: 'build',
    prototype: { hide: 2, sinew: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'clothing' }, { kind: 'holding', item: 'needle' },
                { kind: 'feeling', need: 'cold' }],
        weight: 1.0, story: 'held a needle in one hand and a draughty hide in the other' },
      { needs: [{ kind: 'knows', tech: 'bone_working' }, { kind: 'feeling', need: 'cold' },
                { kind: 'season', season: 'winter' }],
        weight: 0.7, story: 'spent a winter night finding out where a wrapped skin lets the cold in' },
      { needs: [{ kind: 'knows', tech: 'clothing' }, { kind: 'holding', item: 'sinew' }],
        weight: 0.5, story: 'pulled a length of sinew straight and thought of it as thread' },
    ],
    description:
      'Skins cut to a shape and sewn shut. A wrapped hide keeps the wind off; ' +
      'a fitted coat keeps the winter out.',
  },
  atlatl: {
    id: 'atlatl', label: 'Spear-thrower', domain: 'beasts',
    web: 'arms',
    age: 'upper_palaeolithic', firstKnown: 'about 18,000 years ago',
    kind: 'device',
    requires: ['spear'], difficulty: 0.45, skill: 'hunt',
    prototype: { sticks: 2, thatch: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'saw', what: 'quarry_escaped' }],
        weight: 1.0, story: 'watched a spear fall short of something already running' },
      { needs: [{ kind: 'holding', item: 'spear' }, { kind: 'doing', action: 'hunt' },
                { kind: 'place', biome: 'grass' }],
        weight: 0.7, story: 'threw across open ground at a range no arm could cover' },
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'doing', action: 'chop' }],
        weight: 0.5, story: 'felt how much further a long haft carries the end of a swing' },
    ],
    description:
      'A notched stick that lengthens the arm. Twenty thousand years before ' +
      'the bow, and most of the way to it.',
  },
  // --- M8.1, the last four ---------------------------------------------------
  ochre: {
    id: 'ochre', label: 'Ochre', domain: 'stone',
    age: 'middle_palaeolithic', firstKnown: 'about 100,000 years ago',
    kind: 'device',
    requires: ['firemaking'], difficulty: 0.3, skill: 'build',
    prototype: { mud: 2, sticks: 1 }, maxRefinement: 2,
    sparks: [
      // The whole idea is in the fire, which is why the only prerequisite is
      // one: yellow earth goes red when it is heated, and somebody noticed.
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'mud' }],
        weight: 1.0, story: 'left a lump of yellow earth in the embers and pulled out a red one' },
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'doing', action: 'gather' },
                { kind: 'place', biome: 'hills' }],
        weight: 0.7, story: 'dug clay out of a bank and found it stained everything it touched' },
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'doing', action: 'hunt' },
                { kind: 'feeling', need: 'company' }],
        weight: 0.5, story: 'came back from a hunt with something worth telling and no way to keep it' },
    ],
    description:
      'Earth burnt red, and a rock wall. The cheapest way in the world to ' +
      'leave something behind, and the only one that needs no script.',
  },
  flute: {
    id: 'flute', label: 'Flute', domain: 'beasts',
    age: 'upper_palaeolithic', firstKnown: 'about 40,000 years ago',
    kind: 'device',
    requires: ['bone_working'], difficulty: 0.45, skill: 'build',
    answers: ['company'],
    prototype: { bone: 1, flint: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'bone_working' }, { kind: 'feeling', need: 'company' }],
        weight: 1.0, story: 'blew across the end of a hollow bone and startled themselves' },
      { needs: [{ kind: 'holding', item: 'bone' }, { kind: 'doing', action: 'rest' }],
        weight: 0.7, story: 'sat idle with a bird bone and nothing better to do with it' },
      { needs: [{ kind: 'knows', tech: 'bone_working' }, { kind: 'season', season: 'winter' },
                { kind: 'feeling', need: 'company' }],
        weight: 0.5, story: 'spent a long winter night making the only noise anybody had heard all day' },
    ],
    description:
      'A hollow bone with holes bored in it. The first thing anybody made that ' +
      'does nothing at all except be worth listening to.',
  },
  herbalism: {
    id: 'herbalism', label: 'Herbalism', domain: 'plants',
    age: 'middle_palaeolithic', firstKnown: 'about 50,000 years ago',
    kind: 'practice', practisedBy: ['tend'],
    requires: ['plant_lore'], difficulty: 0.45, skill: 'heal',
    prototype: {}, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'plant_lore' }, { kind: 'doing', action: 'forage' },
                { kind: 'place', biome: 'forest' }],
        weight: 1.0, story: 'knew which leaves were food and started wondering about the rest' },
      { needs: [{ kind: 'knows', tech: 'plant_lore' }, { kind: 'saw', what: 'assault' }],
        weight: 0.7, story: 'sat with somebody who had been beaten and wanted to do more than sit' },
      { needs: [{ kind: 'knows', tech: 'plant_lore' }, { kind: 'season', season: 'spring' },
                { kind: 'doing', action: 'gather' }],
        weight: 0.5, story: 'chewed a spring root for want of anything else and felt the ache go' },
    ],
    description:
      'Which leaf for a fever and which root for a wound. The first answer ' +
      'anybody has ever had to being hurt beyond waiting it out.',
  },
  taming: {
    id: 'taming', label: 'Taming', domain: 'beasts',
    opens: 'domestication',
    age: 'upper_palaeolithic', firstKnown: 'about 30,000 years ago',
    kind: 'practice', practisedBy: ['tame'],
    requires: ['tracking'], difficulty: 0.5, skill: 'track',
    prototype: {}, maxRefinement: 3,
    sparks: [
      // The historical route exactly: nobody goes out and tames a wolf, they
      // stop driving off the one that keeps coming back to the middens.
      { needs: [{ kind: 'knows', tech: 'tracking' }, { kind: 'holding', item: 'meat' },
                { kind: 'saw', what: 'quarry_escaped' }],
        weight: 1.0, story: 'noticed the same beast following the camp and threw it something' },
      { needs: [{ kind: 'knows', tech: 'tracking' }, { kind: 'doing', action: 'hunt' },
                { kind: 'feeling', need: 'company' }],
        weight: 0.7, story: 'hunted alone often enough to want something at their shoulder' },
      { needs: [{ kind: 'knows', tech: 'tracking' }, { kind: 'holding', item: 'meat' },
                { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'fed a hungry animal in a hard winter instead of killing it' },
    ],
    description:
      'An animal that comes back rather than runs. It begins with feeding ' +
      'something you could have eaten.',
  },
  division_of_labour: {
    id: 'division_of_labour', label: 'Division of labour', domain: 'people',
    age: 'upper_palaeolithic', firstKnown: 'about 40,000 years ago',
    // A practice, and it could not be anything else: there is nothing to
    // build. It is tried by doing it — `Simulation.assignJob` calls
    // `noteDid('assign')` on every arrangement that sticks — which is the same
    // road `herbalism` and `taming` take in, and for the same reason. The
    // deadlock that would otherwise close here is real and worth naming:
    // assigning work is gated on `techPower > 0`, and `techPower` gives a
    // practice half strength from `PROTOTYPE_AT` onward precisely so that the
    // one act which counts as trying a practice out is not locked behind
    // having already finished trying it out.
    kind: 'practice', practisedBy: ['assign'],
    // Nothing. This is a thought anybody standing in a crowded camp can have,
    // and it must be, because the four nodes that build on it in M9.5 phase 4d
    // and beyond are the whole social ladder: putting a prerequisite here
    // would make the ladder hang off whichever branch of the tree that
    // prerequisite happened to sit on.
    requires: [], difficulty: 0.45, skill: 'persuade',
    prototype: {}, maxRefinement: 2,
    sparks: [
      // Crowding, felt rather than counted. There is no ingredient for "four
      // people are doing your job beside you" and there does not need to be:
      // a stripped patch is what several people on the same patch *produces*,
      // and `node_empty` already lands in `noticed` when it happens to you.
      { needs: [{ kind: 'saw', what: 'node_empty' }, { kind: 'feeling', need: 'hunger' }],
        weight: 1.0, story: 'went hungry beside a patch that several of them had stripped between them' },
      // The talk in a camp big enough to have the conversation in — `talk`
      // needs somebody to talk to — paired with the same stripped patch,
      // because the thought needs both halves: the crowding, and somebody to
      // say it to.
      //
      // This route wanted `long_enough` first, and that would have been a dead
      // route: it is emitted only by `MAX_WORK_STRETCH`, a 900-tick backstop
      // that thirst beats by better than two to one, and it fires **zero**
      // times in every scenario in the suite. Exactly the shape of
      // `tracking`'s `doing: wander`, which sat dead in this table for the
      // whole life of the project while passing every test in it. Measured
      // before it shipped rather than after.
      { needs: [{ kind: 'doing', action: 'talk' }, { kind: 'saw', what: 'node_empty' }],
        weight: 0.7, story: 'worked a patch out and said as much to the next person to try it' },
      // Friction. Being told no to your face is what makes anybody think about
      // how the asking works — see `Simulation.command`, which records it.
      { needs: [{ kind: 'saw', what: 'order_refused' }],
        weight: 0.8, story: 'was refused once too often, and wondered what would make an order stick' },
      // 4a's route in, and the one the plan is really about: menace works, and
      // it is ruinously expensive in regard. A cheaper way to be obeyed is
      // exactly what this node is.
      { needs: [{ kind: 'saw', what: 'threaten' }, { kind: 'doing', action: 'talk' }],
        weight: 0.5, story: 'saw what a threat bought, and thought there must be a cheaper way to be obeyed' },
    ],
    description:
      'Not everybody should be doing the same thing. One person set to one ' +
      'task, by arrangement rather than by menace, and the camp stops ' +
      'stripping the same patch four times over.',
  },
  farming: {
    id: 'farming', label: 'Farming', domain: 'plants',
    opens: 'field',
    age: 'neolithic', firstKnown: 'about 9500 BC',
    // A device, by this file's own test of one: it gates a building. The
    // prototype is the first deliberate sowing — a handful of seed put in the
    // ground to see what happens, which is exactly what `doPrototype` models and
    // exactly how it really went.
    kind: 'device',
    requires: ['plant_lore', 'grinding'], difficulty: 0.62, skill: 'farm',
    prototype: { grain: 5 }, maxRefinement: 3,
    sparks: [
      // The observation itself, and it is the one every account of early
      // agriculture puts first: the ground by the camp where last year's spilt
      // seed came up thicker than anything on the hillside.
      { needs: [{ kind: 'holding', item: 'grain' }, { kind: 'doing', action: 'forage' },
                { kind: 'season', season: 'autumn' }],
        weight: 1.0, story: 'saw where last year’s spilt seed had come up thickest' },
      { needs: [{ kind: 'knows', tech: 'plant_lore' }, { kind: 'holding', item: 'grain' },
                { kind: 'doing', action: 'store' }],
        weight: 0.7, story: 'found seed sprouting in the pit and understood what it had been asking for' },
      // Hunger on open grass with seed in hand. The route that needs nobody to
      // have noticed anything — every other spark here wants a coincidence, and
      // a node all of whose routes want one is unreachable in play while passing
      // every static test in the suite.
      { needs: [{ kind: 'holding', item: 'grain' }, { kind: 'place', biome: 'grass' },
                { kind: 'feeling', need: 'hunger' }],
        weight: 0.8, story: 'stood hungry on a hillside of grass that was nearly food' },
      { needs: [{ kind: 'knows', tech: 'grinding' }, { kind: 'holding', item: 'grain' },
                { kind: 'saw', what: 'node_empty' }],
        weight: 0.6, story: 'gathered the last stand of wild grain bare and wondered where next year’s would come from' },
    ],
    description:
      'Seed saved from one harvest and put back in the ground for the next. ' +
      'The band stops walking to the food and starts waiting for it.',
  },
  irrigation: {
    id: 'irrigation', label: 'Irrigation', domain: 'plants', web: 'field',
    age: 'neolithic', firstKnown: 'about 6000 BC',
    kind: 'device', requires: ['farming', 'earthworks'], difficulty: 0.58, skill: 'build',
    prototype: { earth: 4 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'knows', tech: 'earthworks' },
                { kind: 'doing', action: 'dig' },
                { kind: 'holding', item: 'earth' }],
        weight: 1.0, story: 'cut a channel from fresh water and watched the flow reach ground that had been dry' },
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'knows', tech: 'earthworks' },
                { kind: 'holding', item: 'earth' },
                { kind: 'place', biome: 'grass' }, { kind: 'feeling', need: 'hunger' }],
        weight: 0.6, story: 'looked at a dry field and wondered whether a stream could be led to it' },
    ],
    description:
      'A cut that leads fresh water to a field. A completed wet canal lets ' +
      'nearby crops make more of the growing season.',
  },
  earthworks: {
    id: 'earthworks', label: 'Earthworks', domain: 'stone',
    age: 'neolithic', firstKnown: 'about 6000 BC',
    kind: 'device', requires: ['ground_stone', 'basketry'], difficulty: 0.62, skill: 'build',
    prototype: { earth: 4 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'ground_stone' }, { kind: 'knows', tech: 'basketry' },
                { kind: 'doing', action: 'dig' }, { kind: 'holding', item: 'earth' }],
        weight: 1.0, story: 'cut a line through the ground and found the earth itself could be shaped into a boundary' },
      { needs: [{ kind: 'knows', tech: 'ground_stone' }, { kind: 'knows', tech: 'basketry' },
                { kind: 'doing', action: 'pile' }],
        weight: 0.6, story: 'heaped earth into a bank and saw it change where people could walk' },
    ],
    description:
      'Planned cuts and banks of earth. A ditch slows the climb out of its ' +
      'cut; a water moat reaches below walking depth and fills from the shore.',
  },
  terracing: {
    id: 'terracing', label: 'Terracing', domain: 'plants', web: 'field',
    age: 'neolithic', firstKnown: 'about 6000 BC',
    kind: 'device', requires: ['farming', 'irrigation'], difficulty: 0.56, skill: 'build',
    prototype: { earth: 4 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'knows', tech: 'irrigation' },
                { kind: 'doing', action: 'pile' }, { kind: 'place', biome: 'grass' }],
        weight: 1.0, story: 'cut the high edge of a sloping field and heaped that soil at the low edge until the ground lay level' },
      { needs: [{ kind: 'knows', tech: 'irrigation' }, { kind: 'holding', item: 'earth' },
                { kind: 'doing', action: 'dig' }],
        weight: 0.6, story: 'noticed that a low bench held the soil that ran off the hillside' },
    ],
    description:
      'Cut the upper edge of a slope and use its earth to raise the lower edge. ' +
      'The cut-and-fill work keeps the moved topsoil on a level bench.',
  },
  composting: {
    id: 'composting', label: 'Composting', domain: 'plants',
    web: 'field',
    age: 'neolithic', firstKnown: 'about 4000 BC',
    kind: 'device',
    requires: ['farming'], difficulty: 0.5, skill: 'farm',
    prototype: { thatch: 4, mud: 2 }, maxRefinement: 3,
    sparks: [
      // The two routes that matter both come out of the failure itself. A
      // harvest that gave nothing and ground that refused the seed are both
      // things `noteSaw` already records, which is what makes them real
      // ingredients rather than plausible ones.
      { needs: [{ kind: 'saw', what: 'ground_spent' }, { kind: 'knows', tech: 'farming' }],
        weight: 1.0, story: 'stood on ground that would not take seed and thought about what had been taken out of it' },
      { needs: [{ kind: 'saw', what: 'nothing_to_reap' }, { kind: 'doing', action: 'reflect' }],
        weight: 0.8, story: 'sat with a harvest that came to nothing and worked out where it had gone' },
      // And the one that needs no failure at all: the midden by the camp is
      // always the greenest ground anybody has, and somebody was always going
      // to notice.
      { needs: [{ kind: 'holding', item: 'thatch' }, { kind: 'doing', action: 'store' },
                { kind: 'knows', tech: 'farming' }],
        weight: 0.7, story: 'noticed that nothing grew greener than the rubbish heap behind the camp' },
      { needs: [{ kind: 'doing', action: 'sow' }, { kind: 'season', season: 'autumn' }],
        weight: 0.5, story: 'turned the last of the straw back into the furrow to be rid of it' },
    ],
    description:
      'Straw, scraps and mud rotted down and turned back into the furrow. ' +
      'The first idea anybody had that the ground can be given to as well as ' +
      'taken from.',
  },
  chiefdom: {
    id: 'chiefdom', label: 'Chiefdom', domain: 'people',
    age: 'neolithic', firstKnown: 'about 7,000 years ago',
    // Practised by presiding: giving an order to somebody who is neither your
    // kin nor under your roof, and being obeyed because of the rank rather
    // than in spite of the lack of one. `Simulation.command` records that as
    // `preside`, and only when the rank term was what carried it — see
    // `Standing.byRank`. The same half-strength trial route `techPower` gives
    // every practice keeps this from locking itself out.
    kind: 'practice', practisedBy: ['preside'],
    requires: ['division_of_labour'], difficulty: 0.55, skill: 'persuade',
    prototype: {}, maxRefinement: 2,
    sparks: [
      // The commonest deed in the game that nobody has the standing to settle.
      // 155 thefts on the `century` seed against 47 beatings, which is why
      // this is the heavy route and the beating is the lighter one.
      { needs: [{ kind: 'saw', what: 'theft' }, { kind: 'doing', action: 'talk' }],
        weight: 1.0, story: 'watched a theft that everybody saw and nobody had the standing to settle' },
      { needs: [{ kind: 'saw', what: 'assault' }],
        weight: 0.8, story: 'saw two of them come to blows with nobody set above either to stop it' },
      // The lesson `division_of_labour` teaches by failing: parcelling out the
      // work is not the same as being obeyed, and the gap between them is what
      // rank is for.
      { needs: [{ kind: 'knows', tech: 'division_of_labour' },
                { kind: 'saw', what: 'order_refused' }],
        weight: 0.7, story: 'found that parcelling out the work was not the same as being obeyed' },
      // And 4a again, one rung up: menace was settling what standing ought to
      // have settled.
      { needs: [{ kind: 'saw', what: 'threaten' }, { kind: 'doing', action: 'talk' }],
        weight: 0.6, story: 'saw menace settle a thing that ought to have been settled by standing' },
    ],
    description:
      'A band with a shape. The heads of houses answer to the chief and are ' +
      'answered to by everyone else, and the chief holds the office long ' +
      'enough for it to be one.',
  },
  storytelling: {
    id: 'storytelling', label: 'Storytelling', domain: 'people',
    age: 'upper_palaeolithic', firstKnown: 'about 40,000 years ago',
    // A practice, on `division_of_labour`'s own test: there is nothing to
    // build. Tried by doing it — `ActionSystem.finish` already calls
    // `Person.noteDid(person.action)` on every completed action, so `talk`
    // finishing is the trial with no new hook required.
    kind: 'practice', practisedBy: ['talk'],
    // No prerequisite, deliberately, for the same reason `division_of_labour`
    // has none: it is a thought anybody who talks to anybody can have, and
    // gating the oral channel behind some other node would make the fallback
    // that is supposed to survive a band with nothing else depend on having
    // something else first.
    requires: [], difficulty: 0.5, skill: 'persuade',
    prototype: {}, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'doing', action: 'talk' }, { kind: 'feeling', need: 'company' }],
        weight: 1.0, story: 'found a good story was the cheapest company there was' },
      { needs: [{ kind: 'doing', action: 'talk' }, { kind: 'season', season: 'winter' }],
        weight: 0.8, story: 'kept the whole hearth listening through a long winter night' },
      // No `knows` ingredient, and deliberately: a spark that named a
      // prerequisite here would have to be in `requires` too — see
      // `spark-ingredients-are-real` — and this node's whole point is to be
      // reachable with nothing else in hand.
      { needs: [{ kind: 'saw', what: 'teach' }, { kind: 'doing', action: 'talk' }],
        weight: 0.5, story: 'watched a lesson land and noticed how much of it was in the telling' },
    ],
    description:
      'The knack of telling a thing so it is remembered — not what is known, ' +
      'but how it travels. A lesson lands more often for the telling, and a ' +
      'long evening carries an extra story further than it otherwise would.',
  },

  // --- M11 phase 10: the widened Neolithic -----------------------------------
  //
  // `m8_plan_the_ages.md`'s M8.2 table, resumed after `farming` and
  // `composting`. This tier is deliberately cheap: no node here needs a new
  // system, only a term on a function `techPower`'s callers already read —
  // `buildFactor`, `warmthFrom`, and the felling and reaping arithmetic in
  // `ActionSystem`. That is the Evolve-style density the plan asks for.
  ground_stone: {
    id: 'ground_stone', label: 'Ground stone', domain: 'stone',
    age: 'neolithic', firstKnown: 'about 8,000 years ago',
    kind: 'device',
    requires: ['stoneworking', 'hafting'], difficulty: 0.5, skill: 'knap',
    // `maxRefinement: 2`, not 3 — `axeFactor` reads this through `scaled` with a
    // `full` under 1, and a `full` of 0.35 at three refinement steps would push
    // the multiplier negative (`1 + (0.35 - 1) * 1.6 = -0.04`), which would make
    // `required` in `doChop` negative and fell a tree in zero ticks. Two steps
    // keeps the floor at a positive 0.09.
    prototype: { flint: 3, sticks: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'knows', tech: 'hafting' },
                { kind: 'doing', action: 'chop' }],
        weight: 1.0, story: 'noticed how much cleaner a rubbed edge cut than a struck one' },
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'doing', action: 'craft' }],
        weight: 0.7, story: 'kept working a flake smooth after it was already sharp' },
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'doing', action: 'build' }],
        weight: 0.5, story: 'wanted a blade that would not chip the moment it hit a knot' },
    ],
    description:
      'A struck edge ground smooth against another stone. Twice the axe, and ' +
      'twice the adze — the same idea `stoneworking` had, taken further.',
  },
  spinning: {
    id: 'spinning', label: 'Spinning', domain: 'cloth', web: 'clothing',
    age: 'neolithic', firstKnown: 'about 7,000 BC',
    kind: 'device',
    requires: ['cordage'], difficulty: 0.4, skill: 'build',
    prototype: { sticks: 2, thatch: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'doing', action: 'gather' },
                { kind: 'place', biome: 'grass' }],
        weight: 1.0, story: 'twisted a strand of fibre between finger and thumb until it held straight' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'season', season: 'winter' },
                { kind: 'feeling', need: 'cold' }],
        weight: 0.7, story: 'sat through a cold evening twisting cord finer than any strap needed' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'doing', action: 'craft' }],
        weight: 0.5, story: 'noticed a spun cord held straighter than a plaited one' },
    ],
    description:
      'Fibre drawn out and twisted into a length of thread. Cordage was rope; ' +
      'this is fine enough to sew or to weave.',
  },
  weaving: {
    id: 'weaving', label: 'Weaving', domain: 'cloth', web: 'clothing',
    age: 'neolithic', firstKnown: 'about 6,000 BC',
    kind: 'device',
    requires: ['spinning', 'basketry'], difficulty: 0.55, skill: 'build',
    prototype: { sticks: 5 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'spinning' }, { kind: 'knows', tech: 'basketry' }],
        weight: 1.0, story: 'ran a thread over and under a row of withies the way a basket already goes' },
      { needs: [{ kind: 'knows', tech: 'spinning' }, { kind: 'feeling', need: 'cold' },
                { kind: 'season', season: 'winter' }],
        weight: 0.7, story: 'strung a frame with thread to keep the draught off, and it held together' },
      { needs: [{ kind: 'knows', tech: 'basketry' }, { kind: 'doing', action: 'craft' }],
        weight: 0.5, story: 'saw the same over-and-under in a basket wall and a bird’s nest both' },
    ],
    description:
      'Thread crossed over and under itself on a frame. A length of cloth: ' +
      'warmer than a bare hide, and the first thing a band makes worth ' +
      'trading for its own sake.',
  },
  sickle: {
    id: 'sickle', label: 'Sickle', domain: 'plants',
    web: 'field',
    age: 'neolithic', firstKnown: 'about 9,000 BC',
    kind: 'device',
    requires: ['farming', 'hafting'], difficulty: 0.4, skill: 'knap',
    prototype: { flint: 2, sticks: 1 }, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'doing', action: 'reap' }],
        weight: 1.0, story: 'tore at a ripe stand with bare hands and thought of a blade instead' },
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'saw', what: 'nothing_to_reap' }],
        weight: 0.6, story: 'lost a stand to the weather waiting to strip it by hand and swore not to again' },
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'doing', action: 'chop' }],
        weight: 0.5, story: 'felt how much faster a hafted edge went through a stalk than a fist did' },
    ],
    description:
      'A curved blade set in a haft. A field stripped in an afternoon instead ' +
      'of a day, and less of the harvest shattered onto the ground getting there.',
  },

  // --- M11 phase 10, second commit -------------------------------------------
  masonry: {
    id: 'masonry', label: 'Masonry', domain: 'stone',
    age: 'neolithic', firstKnown: 'about 9,000 years ago',
    kind: 'device',
    requires: ['stoneworking', 'carpentry'], difficulty: 0.55, skill: 'build',
    prototype: { flint: 6, mud: 4 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'knows', tech: 'carpentry' },
                { kind: 'doing', action: 'build' }],
        weight: 1.0, story: 'set one stone flat on another while a wall waited for its daub' },
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'feeling', need: 'cold' },
                { kind: 'season', season: 'winter' }],
        weight: 0.7, story: 'sheltered against an outcrop that shrugged off a wind no daubed wall had held back' },
      { needs: [{ kind: 'knows', tech: 'carpentry' }, { kind: 'doing', action: 'gather' },
                { kind: 'place', biome: 'hills' }],
        weight: 0.5, story: 'stacked cleared stone into a wall rather than a heap, to see if it would stand' },
    ],
    description:
      'Stone laid and coursed rather than piled. Walls a timber frame does not ' +
      'need, and a roof that answers a winter no hut of mud and sticks can.',
  },
  wattle_daub: {
    id: 'wattle_daub', label: 'Wattle and daub', domain: 'timber',
    age: 'neolithic', firstKnown: 'about 6,000 BC',
    kind: 'device',
    requires: ['carpentry', 'cordage'], difficulty: 0.45, skill: 'build',
    prototype: { sticks: 6, mud: 4 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'carpentry' }, { kind: 'knows', tech: 'cordage' },
                { kind: 'doing', action: 'build' }],
        weight: 1.0, story: 'wove a panel of withies between two posts before reaching for the mud at all' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'feeling', need: 'cold' },
                { kind: 'season', season: 'winter' }],
        weight: 0.7, story: 'felt a plain mud wall let the wind through where a woven one might not' },
      { needs: [{ kind: 'knows', tech: 'carpentry' }, { kind: 'doing', action: 'gather' },
                { kind: 'place', biome: 'forest' }],
        weight: 0.5, story: 'bent a green branch double and thought of a wall that bent instead of cracking' },
    ],
    description:
      'A woven panel of withies, daubed over rather than packed solid. Faster ' +
      'to raise than a mud hut, and it keeps the warmth in better for it.',
  },
  calendar: {
    id: 'calendar', label: 'Calendar', domain: 'plants',
    web: 'field',
    age: 'neolithic', firstKnown: 'about 5,000 BC',
    // A practice: nothing is built, and the trial is the act it improves —
    // sowing at the right time rather than by guesswork. The same road
    // `herbalism` and `taming` take, for the same reason `techPower` gives a
    // practice half strength from `PROTOTYPE_AT` onward: the one act that
    // counts as trying it out cannot be locked behind having already proven it.
    kind: 'practice', practisedBy: ['sow'],
    requires: ['marking', 'farming'], difficulty: 0.5, skill: 'farm',
    prototype: {}, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'marking' }, { kind: 'knows', tech: 'farming' },
                { kind: 'doing', action: 'sow' }],
        weight: 1.0, story: 'kept a tally of the seasons and noticed the crop sown on the same notch always did best' },
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'saw', what: 'nothing_to_reap' }],
        weight: 0.7, story: 'lost a crop to a frost and started counting the days until the ground could be trusted again' },
      { needs: [{ kind: 'knows', tech: 'marking' }, { kind: 'doing', action: 'discuss' }],
        weight: 0.5, story: 'argued about which day was the right one to sow, and started marking it down to settle it' },
    ],
    description:
      'Sowing timed to a tally of the seasons rather than to guesswork. The ' +
      'same field, worked the same, gives more back for going in on the right day.',
  },
  arboriculture: {
    id: 'arboriculture', label: 'Arboriculture', domain: 'plants',
    web: 'field',
    age: 'neolithic', firstKnown: 'about 5,000 BC',
    // A practice, for the reason `calendar` is one: nothing is built, and the
    // trial is the act it improves. Setting a stone or a nut in the ground
    // beside the camp is the whole of the idea, so `plant` is both what tries it
    // and what it unlocks — `techPower` gives a practice half strength from
    // `PROTOTYPE_AT` onward for exactly that reason.
    kind: 'practice', practisedBy: ['plant'],
    requires: ['farming', 'calendar'], difficulty: 0.55, skill: 'farm',
    prototype: {}, maxRefinement: 2,
    sparks: [
      // The pip that came up where it was spat: the observation every account
      // of the first orchards starts from, and one a band that sows already has
      // the ground and the fruit for.
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'holding', item: 'apple' },
                { kind: 'doing', action: 'sow' }],
        weight: 1.0, story: 'saw a pip dropped beside the field come up as a sapling the next spring' },
      { needs: [{ kind: 'knows', tech: 'calendar' }, { kind: 'holding', item: 'hazelnut' },
                { kind: 'season', season: 'autumn' }],
        weight: 0.7, story: 'counted the years a hazel took to bear and thought of planting one for the children' },
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'holding', item: 'plum' },
                { kind: 'place', biome: 'grass' }],
        weight: 0.5, story: 'spat a plum stone into the soft ground by the camp and came back to find it growing' },
    ],
    description:
      'A stone or a nut set in the ground beside the camp, and the patience to ' +
      'wait years for it. The first thing anyone did for a generation not yet ' +
      'born.',
  },
  // M15 phase 13d. The first recipe node: a craft, so it is hit upon five times
  // as readily as a technique of its difficulty and is passed on in small talk.
  // It sat in the main web for one commit: Kitchen opened with `flatbread`,
  // which gave the web the second node 13a's rule asks for.
  stone_boiling: {
    id: 'stone_boiling', label: 'Stone boiling', domain: 'fire',
    web: 'kitchen',
    tier: 'craft',
    age: 'upper_palaeolithic', firstKnown: 'about 30,000 years ago',
    // A device: it gates `RECIPES.broth`. Its first try is the stones and the
    // tongs, not the bones: a first attempt with bone as the cost was measured
    // conceived nine times in three game-years and never once built, because a
    // band that has not worked bone leaves the carcass where it lies (see
    // `doHunt`) and the few that do carry two bones home rarely. The bones are
    // the *recipe's* cost, so the broth is as scarce as the bone.
    kind: 'device',
    requires: ['cooking', 'leatherwork'], difficulty: 0.5, skill: 'cook',
    prototype: { flint: 1, sticks: 2 }, maxRefinement: 2,
    sparks: [
      // 13b's guidance for a craft: its sparks are mostly doing and handling.
      // The broth occurs to whoever roasts with bones to hand.
      { needs: [{ kind: 'knows', tech: 'cooking' }, { kind: 'doing', action: 'craft' },
                { kind: 'holding', item: 'bone' }],
        weight: 1.0, story: 'was roasting with a heap of cleaned bones beside the hearth and wondered what was left in them' },
      // The route that needs no bone and no hide in hand: a hide that holds
      // water, a fire that makes stones hot, and somebody hungry for something
      // other than roast.
      { needs: [{ kind: 'knows', tech: 'leatherwork' }, { kind: 'knows', tech: 'cooking' },
                { kind: 'feeling', need: 'hunger' }, { kind: 'doing', action: 'eat' }],
        weight: 0.6, story: 'dropped a hot stone from the fire into a hide of water and watched it boil' },
      { needs: [{ kind: 'knows', tech: 'cooking' }, { kind: 'knows', tech: 'leatherwork' },
                { kind: 'wanting', drive: 'variety' }],
        weight: 0.5, story: 'tired of roast and tried the fire’s hottest stones in a hide full of water' },
    ],
    description:
      'Stones heated in the fire and dropped into a hide of water, with the ' +
      'bones that nobody was eating. A broth: the first food made of what a ' +
      'carcass used to leave behind.',
  },
  // A craft in Kitchen: flour baked on the hearth stone with no oven, which is
  // what makes it a node of its own beside `bread` (the oven's loaf, a technique
  // that needs farming). Shubayqa 1 holds the charred remains of a flatbread
  // baked some 14,400 years ago, four thousand years before any field.
  flatbread: {
    id: 'flatbread', label: 'Flatbread', domain: 'plants',
    web: 'kitchen',
    tier: 'craft',
    age: 'mesolithic', firstKnown: 'about 14,400 years ago',
    kind: 'device',
    requires: ['cooking', 'grinding'], difficulty: 0.45, skill: 'cook',
    prototype: { flint: 1, sticks: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'cooking' }, { kind: 'knows', tech: 'grinding' },
                { kind: 'holding', item: 'meal' }],
        weight: 1.0, story: 'dropped a damp handful of meal on a stone beside the fire and found it set into a cake' },
      { needs: [{ kind: 'knows', tech: 'cooking' }, { kind: 'knows', tech: 'grinding' },
                { kind: 'doing', action: 'craft' }],
        weight: 0.6, story: 'was grinding by the hearth when a smear of meal and water caught on the hot stone and baked' },
      { needs: [{ kind: 'knows', tech: 'grinding' }, { kind: 'knows', tech: 'cooking' },
                { kind: 'wanting', drive: 'variety' }],
        weight: 0.5, story: 'tired of gruel and laid a flat of wet meal on the hearth stone to see what the fire made of it' },
    ],
    description:
      'Meal wetted and laid on the hot stone of the hearth. No oven, no ' +
      'leaven: a flat cake that is the first bread, and a food worth more than ' +
      'the meal it came from.',
  },
  // A craft in Weapons, and a variant of its gate: the same spear with its tip
  // charred and scraped. Craft because it is a variant (it is hit upon at 0.4 of
  // its difficulty and a hunter shows it over small talk, which is how a trick
  // like this spread), not a new design to be worked out. It makes no new item,
  // so it is a practice, tried by the one act it improves: hunting.
  // The plan puts it in the Lower Palaeolithic (Clacton, ~400,000 years ago),
  // but `spear` and `firemaking` are Middle Palaeolithic here and a node may not
  // be older than what it rests on, so it follows them; see Dudas abiertas.
  fire_hardened_spear: {
    id: 'fire_hardened_spear', label: 'Fire-hardened spear', domain: 'beasts',
    web: 'arms',
    tier: 'craft',
    age: 'middle_palaeolithic', firstKnown: 'about 400,000 years ago',
    kind: 'practice', practisedBy: ['hunt'],
    requires: ['spear', 'firemaking'], difficulty: 0.3, skill: 'knap',
    prototype: {}, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'knows', tech: 'firemaking' },
                { kind: 'holding', item: 'spear' }, { kind: 'doing', action: 'hunt' }],
        weight: 1.0, story: 'saw a spear point blunt on a boar’s hide and wondered whether fire could keep an edge on it' },
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'knows', tech: 'firemaking' },
                { kind: 'holding', item: 'sticks' }, { kind: 'doing', action: 'craft' }],
        weight: 0.7, story: 'left a pointed stick in the embers by mistake and found it hard as bone the next morning' },
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'knows', tech: 'firemaking' },
                { kind: 'saw', what: 'quarry_escaped' }],
        weight: 0.5, story: 'lost a deer to a point that bent and turned the tip in the fire until it would not' },
    ],
    description:
      'The tip of the spear turned in the fire and scraped to a point. It ' +
      'goes deeper and does not splinter: the same spear, a good deal more ' +
      'deadly.',
  },
  // A craft in Weapons: a loop of cord and a pouch of flint pebbles, made at no
  // station by anybody who holds the cord. A craft rather than a technique
  // because it is a recipe for a small new item with a design nobody has to
  // work out (the shepherd's sling is the oldest ranged weapon there is), where
  // the bow is a technique: a spring to be understood. It needs the spear
  // because the sling is a hunter's thing, and cordage because that is the cord.
  sling: {
    id: 'sling', label: 'The sling', domain: 'beasts',
    web: 'arms',
    tier: 'craft',
    age: 'neolithic', firstKnown: 'about 8,000 years ago',
    kind: 'device',
    requires: ['spear', 'cordage'], difficulty: 0.4, skill: 'hunt',
    prototype: { thatch: 2, flint: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'knows', tech: 'cordage' },
                { kind: 'holding', item: 'flint' }, { kind: 'doing', action: 'hunt' }],
        weight: 1.0, story: 'whirled a pebble in a loop of cord after a hare the spear could not reach' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'knows', tech: 'spear' },
                { kind: 'holding', item: 'rope' }, { kind: 'doing', action: 'craft' }],
        weight: 0.7, story: 'was plaiting a cord with a stone caught in a fold of it, and swung it round' },
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'knows', tech: 'cordage' },
                { kind: 'saw', what: 'quarry_escaped' }],
        weight: 0.5, story: 'watched small game scatter out of spear range and wanted an arm that was longer than a cord' },
    ],
    description:
      'A loop of cord and a pouch for a pebble, swung round the head and let ' +
      'go. Small, cheap, and it reaches further than any thrown spear.',
  },
  sledge: {
    id: 'sledge', label: 'Sledges', domain: 'timber', age: 'mesolithic', firstKnown: 'about 9,000 years ago',
    kind: 'device', requires: ['carpentry', 'cordage'], difficulty: 0.4, skill: 'build',
    prototype: { wood: 2, rope: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'carpentry' }, { kind: 'holding', item: 'wood' }, { kind: 'doing', action: 'haul' }],
        weight: 1, story: 'dragged a timber load on runners instead of lifting it on each trip' },
      { needs: [{ kind: 'knows', tech: 'cordage' }, { kind: 'saw', what: 'hands_full' }],
        weight: 0.7, story: 'bound a load too large for the hands and looked for a way to pull it' },
    ],
    description: 'Timber runners carry a larger load and slide faster on snowy world routes.',
  },
  pack_animals: {
    id: 'pack_animals', label: 'Pack animals', domain: 'beasts', web: 'domestication',
    age: 'chalcolithic', firstKnown: 'about 4,000 BC', kind: 'practice', practisedBy: ['tame', 'haul'],
    requires: ['herding'], difficulty: 0.55, skill: 'track', prototype: {}, maxRefinement: 2,
    sparks: [{ needs: [{ kind: 'knows', tech: 'herding' }, { kind: 'doing', action: 'tame' }],
      weight: 1, story: 'watched a tame animal follow and tried a load across its back' },
      { needs: [{ kind: 'knows', tech: 'herding' }, { kind: 'saw', what: 'hands_full' }], weight: 0.7, story: 'had more to carry than two hands could hold beside a tame beast' }],
    description: 'A tame animal carries a load beside its owner, leaving the hands and back free.',
  },
  horse_riding: {
    id: 'horse_riding', label: 'Horse riding', domain: 'beasts', web: 'domestication',
    age: 'chalcolithic', firstKnown: 'about 3,500 BC; early riding remains debated',
    kind: 'practice', practisedBy: ['tame', 'scout'], requires: ['herding', 'taming'],
    difficulty: 0.65, skill: 'track', prototype: {}, maxRefinement: 2,
    sparks: [{ needs: [{ kind: 'knows', tech: 'taming' }, { kind: 'doing', action: 'tame' }],
      weight: 1, story: 'stood beside a tame horse and wondered whether it would bear a rider' },
      { needs: [{ kind: 'knows', tech: 'taming' }, { kind: 'doing', action: 'scout' }], weight: 0.7, story: 'returned tired from scouting and watched a horse cover the same ground easily' }],
    description: 'A living tame horse bears its rider on longer journeys and brings a scout home sooner.',
  },
  sail: {
    id: 'sail', label: 'Sailing', domain: 'water', age: 'bronze', firstKnown: 'about 3,500 BC',
    kind: 'device', requires: ['weaving', 'logboat'], difficulty: 0.6, skill: 'build',
    prototype: { cloth: 2, rope: 1 }, maxRefinement: 2,
    sparks: [{ needs: [{ kind: 'knows', tech: 'logboat' }, { kind: 'holding', item: 'cloth' }],
      weight: 1, story: 'held a woven cloth in the wind above a boat and felt it pull' },
      { needs: [{ kind: 'knows', tech: 'logboat' }, { kind: 'doing', action: 'boat' }], weight: 0.7, story: 'paddled against a wind that could have carried the boat the other way' }],
    description: 'A woven sail and a physical boat turn wind into a passage between distant coasts.',
  },
  the_wheel: {
    id: 'the_wheel', label: 'The wheel', domain: 'timber',
    age: 'neolithic', firstKnown: 'about 3500 BC',
    kind: 'device',
    requires: ['carpentry', 'ground_stone'], difficulty: 0.55, skill: 'build',
    prototype: { wood: 5, sticks: 3 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'carpentry' }, { kind: 'knows', tech: 'ground_stone' },
                { kind: 'doing', action: 'haul' }],
        weight: 1.0, story: 'dragged a sledge of logs down the same track twice and wondered about a wheel under it' },
      { needs: [{ kind: 'knows', tech: 'ground_stone' }, { kind: 'doing', action: 'craft' }],
        weight: 0.7, story: 'rolled a round offcut across the ground and noticed how far it ran before it stopped' },
      { needs: [{ kind: 'knows', tech: 'carpentry' }, { kind: 'saw', what: 'hands_full' }],
        weight: 0.5, story: 'carried a third trip home in two loads and wanted a fourth hand that was not a hand at all' },
    ],
    description:
      'A disc that turns on an axle, under a frame. What a strap and a basket ' +
      'carry, and then a cartload more on top of it.',
  },
  bread: {
    id: 'bread', label: 'Bread', domain: 'fire',
    age: 'neolithic', firstKnown: 'about 8,000 BC',
    kind: 'device',
    requires: ['grinding', 'farming', 'firemaking'], difficulty: 0.4, skill: 'cook',
    prototype: { mud: 4, sticks: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'grinding' }, { kind: 'knows', tech: 'firemaking' },
                { kind: 'holding', item: 'meal' }],
        weight: 1.0, story: 'left a paste of meal and water too near the coals and it came out solid' },
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'doing', action: 'eat' },
                { kind: 'feeling', need: 'hunger' }],
        weight: 0.6, story: 'chewed dry meal by the fire and thought of trying it wet, and baked, instead' },
      { needs: [{ kind: 'knows', tech: 'grinding' }, { kind: 'knows', tech: 'farming' },
                { kind: 'doing', action: 'craft' }],
        weight: 0.5, story: 'watched a pot of grain paste stiffen at the fire’s edge and thought of eating it that way' },
    ],
    description:
      'Meal wetted, worked and baked at the fire. More nourishing than the ' +
      'meal it is made from, and it keeps just as well.',
  },

  // --- M11 phase 10, third commit: the one node in this tier with a real
  // mechanism behind it. See `BuildingDef.herd` and `Simulation.workHerds`.
  herding: {
    id: 'herding', label: 'Herding', domain: 'beasts',
    web: 'domestication',
    age: 'neolithic', firstKnown: 'about 8,500 BC',
    kind: 'device',
    requires: ['taming'], difficulty: 0.5, skill: 'track',
    prototype: { sticks: 4, thatch: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'taming' }, { kind: 'doing', action: 'tame' }],
        weight: 1.0, story: 'kept the same doe coming back to camp until keeping her felt no different from feeding her' },
      { needs: [{ kind: 'knows', tech: 'taming' }, { kind: 'holding', item: 'meat' },
                { kind: 'feeling', need: 'hunger' }],
        weight: 0.6, story: 'ate the last of a hunt and wondered why the next one had to start from nothing' },
      { needs: [{ kind: 'knows', tech: 'taming' }, { kind: 'doing', action: 'forage' },
                { kind: 'place', biome: 'grass' }],
        weight: 0.5, story: 'watched a tamed animal graze without wandering off and thought of a fence around the idea' },
    ],
    description:
      'A tamed animal, kept rather than followed, and a fence to keep the next ' +
      'one from wandering. Meat that does not have to be found again, up to ' +
      'the day it is culled faster than it breeds.',
  },

  // M11 phase 10, fourth commit.
  kiln: {
    id: 'kiln', label: 'Kiln', domain: 'fire',
    age: 'neolithic', firstKnown: 'about 6,000 BC',
    kind: 'device',
    requires: ['pottery', 'masonry'], difficulty: 0.5, skill: 'build',
    prototype: { flint: 4, mud: 3 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'pottery' }, { kind: 'knows', tech: 'masonry' },
                { kind: 'doing', action: 'build' }],
        weight: 1.0, story: 'walled a fire in stone until the heat had nowhere else to go' },
      { needs: [{ kind: 'knows', tech: 'masonry' }, { kind: 'doing', action: 'craft' }],
        weight: 0.6, story: 'noticed how much harder a stone left in the hearth came out than one left in the open air' },
      { needs: [{ kind: 'knows', tech: 'pottery' }, { kind: 'feeling', need: 'cold' },
                { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'banked a fire in stone to hold the heat through the night, and saw what it did to the clay beside it' },
    ],
    description:
      'A firing chamber built of stone rather than dug in embers. An even, ' +
      'held heat wastes less clay than an open fire, and it is the same heat ' +
      'a furnace will one day want.',
  },

  // M11 phase 10, fifth commit.
  well: {
    id: 'well', label: 'Well', domain: 'stone',
    age: 'neolithic', firstKnown: 'about 6,500 BC',
    kind: 'device',
    requires: ['masonry'], difficulty: 0.5, skill: 'build',
    answers: ['thirst'],
    prototype: { flint: 5, wood: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'masonry' }, { kind: 'doing', action: 'drink' }],
        weight: 1.0, story: 'walked the same dry stretch down to the river every morning and thought about bringing the river closer instead' },
      { needs: [{ kind: 'knows', tech: 'masonry' }, { kind: 'doing', action: 'build' }],
        weight: 0.6, story: 'dug a footing for a wall and struck water before striking stone' },
      { needs: [{ kind: 'knows', tech: 'masonry' }, { kind: 'season', season: 'summer' },
                { kind: 'feeling', need: 'thirst' }],
        weight: 0.5, story: 'watched a dry summer shrink the shallows and thought of water that did not shrink with it' },
    ],
    description:
      'Stone-lined and sunk to the water table. Drink stands wherever the ' +
      'band does, whether or not the shore is close, and a dry summer cannot ' +
      'take it away.',
  },

  // M11 phase 10, sixth commit. Both read `BuildingDef.herd.byproducts`
  // rather than gating a recipe of their own — see `Simulation.workHerds`.
  dairying: {
    id: 'dairying', label: 'Dairying', domain: 'beasts',
    web: 'domestication',
    age: 'neolithic', firstKnown: 'about 7,000 BC',
    // A practice, not a device: nothing is built, and milking is not a
    // second thing to build, it is a better way to use a pen that already
    // exists. There is no dedicated verb for it — `take` is the closest
    // thing the game has, since milk is drawn off exactly the way meat is,
    // through the pen's own store — so that is what counts as trying it.
    kind: 'practice', practisedBy: ['take'],
    requires: ['herding', 'pottery'], difficulty: 0.5, skill: 'track',
    prototype: {}, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'herding' }, { kind: 'knows', tech: 'pottery' },
                { kind: 'doing', action: 'take' }],
        weight: 1.0, story: 'held a pot under a ewe out of curiosity, and did not spill it' },
      { needs: [{ kind: 'knows', tech: 'herding' }, { kind: 'feeling', need: 'hunger' }],
        weight: 0.6, story: 'went hungry within reach of a full pen and wondered why only the meat counted as food' },
      { needs: [{ kind: 'knows', tech: 'pottery' }, { kind: 'doing', action: 'forage' },
                { kind: 'place', biome: 'grass' }],
        weight: 0.5, story: 'watched a lamb feed and thought of a pot instead of a mouth' },
    ],
    description:
      'Milk drawn off a penned animal rather than meat cut from one. The ' +
      'same herd, fed twice over, and never once culled for it.',
  },
  wool: {
    id: 'wool', label: 'Wool', domain: 'cloth',
    web: 'domestication',
    age: 'neolithic', firstKnown: 'about 6,000 BC',
    kind: 'device',
    requires: ['herding', 'spinning'], difficulty: 0.5, skill: 'build',
    prototype: { flint: 1, sticks: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'herding' }, { kind: 'knows', tech: 'spinning' },
                { kind: 'doing', action: 'gather' }],
        weight: 1.0, story: 'pulled a handful of loose fleece off a fence rail and turned it in their fingers' },
      { needs: [{ kind: 'knows', tech: 'spinning' }, { kind: 'feeling', need: 'cold' },
                { kind: 'season', season: 'winter' }],
        weight: 0.7, story: 'felt a fleece keep the cold off a shoulder longer than a length of flax ever had' },
      { needs: [{ kind: 'knows', tech: 'herding' }, { kind: 'doing', action: 'craft' }],
        weight: 0.5, story: 'noticed a shed tuft of wool caught on a fence post, halfway to thread already' },
    ],
    description:
      'Fleece sheared rather than flax retted. Spun and woven the same way, ' +
      'and warmer for the same fire.',
  },

  // M11 phase 10, seventh and last commit of the tier.
  brewing: {
    id: 'brewing', label: 'Brewing', domain: 'fire',
    age: 'neolithic', firstKnown: 'about 5,000 BC',
    kind: 'device',
    requires: ['pottery', 'farming'], difficulty: 0.45, skill: 'cook',
    prototype: { mud: 2, sticks: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'pottery' }, { kind: 'knows', tech: 'farming' },
                { kind: 'holding', item: 'grain' }, { kind: 'doing', action: 'store' }],
        weight: 1.0, story: 'found a forgotten pot of wetted grain gone sharp and fizzing, and drank it anyway' },
      { needs: [{ kind: 'knows', tech: 'farming' }, { kind: 'feeling', need: 'company' }],
        weight: 0.6, story: 'wanted the harvest to mean more than a meal eaten alone' },
      { needs: [{ kind: 'knows', tech: 'pottery' }, { kind: 'doing', action: 'forage' },
                { kind: 'season', season: 'autumn' }],
        weight: 0.5, story: 'watched windfall fruit turn into something that made the head swim, and thought of doing the same to grain' },
    ],
    description:
      'Grain wetted, left to work, and drunk rather than baked. Answers ' +
      'nobody’s hunger much, and everybody’s loneliness a little.',
  },
  dog: {
    id: 'dog', label: 'Dog', domain: 'beasts',
    web: 'domestication',
    age: 'upper_palaeolithic', firstKnown: 'about 15,000 years ago',
    // A practice for the reason `taming` is one: nothing is built, and the
    // act that tries it out is keeping the beast. It is the same verb, `tame`,
    // because nobody sets out to make a dog — a tamed wolf that has stayed
    // long enough is what one is, and the idea is noticing that it has.
    kind: 'practice', practisedBy: ['tame'],
    requires: ['taming'], difficulty: 0.55, skill: 'track',
    prototype: {}, maxRefinement: 3,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'taming' }, { kind: 'saw', what: 'under_attack' }],
        weight: 1.0, story: 'saw the tamed wolf stand between the camp and the dark, and knew it had chosen a side' },
      { needs: [{ kind: 'knows', tech: 'taming' }, { kind: 'doing', action: 'hunt' },
                { kind: 'feeling', need: 'company' }],
        weight: 0.7, story: 'hunted with a wolf at the heel so long that it stopped being a wolf to them' },
      { needs: [{ kind: 'knows', tech: 'taming' }, { kind: 'holding', item: 'meat' },
                { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'shared a winter fire with a tamed wolf, and woke to find it had kept watch' },
    ],
    description:
      'A wolf kept long enough to be a different animal. It hears the camp’s ' +
      'strangers and its predators before anyone does, and it hunts at the ' +
      'heel of the one who feeds it.',
  },

  // --- M15 phase 38: the State, in historical order ---------------------------
  //
  // `m14_plan.md` phase 20b's table, one node per commit, each shipped with
  // its reader. All of them hang off the chief's own head — see
  // `social/Polity.ts` — so a State is a chief who knows how to run one, and
  // it lapses the day that chief is replaced by somebody who does not.
  city_walls: {
    id: 'city_walls', label: 'City walls', domain: 'people',
    age: 'neolithic', firstKnown: 'about 6,000 BC',
    kind: 'device', requires: ['chiefdom', 'masonry', 'earthworks'], difficulty: 0.55, skill: 'build',
    prototype: { flint: 10, mud: 6 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'earthworks' }, { kind: 'saw', what: 'assault' }],
        weight: 1.0, story: 'watched a raid reach the camp and thought of raising a wall around it' },
      { needs: [{ kind: 'knows', tech: 'earthworks' }, { kind: 'doing', action: 'dig' },
                { kind: 'knows', tech: 'chiefdom' }],
        weight: 0.7, story: 'dug a boundary for the whole band and left one gate to pass through' },
      { needs: [{ kind: 'knows', tech: 'masonry' }, { kind: 'knows', tech: 'earthworks' },
                { kind: 'doing', action: 'build' }],
        weight: 0.5, story: 'joined stonework to a deep earthwork and made a defended boundary' },
    ],
    description: 'Earthworks made into a defended perimeter, with a gate left open.',
  },
  redistribution: {
    id: 'redistribution', label: 'Redistribution', domain: 'people',
    age: 'neolithic', firstKnown: 'about 5500 BC',
    // A practice: the temples of Eridu and Tell el-Oueili were granaries
    // before they were anything else, and there is nothing to build that the
    // granary is not already. Tried by doing it — handing the band's stores
    // back out to the band, which is a feast (`doFeast` notes `feast` on
    // finishing, through `ActionSystem.finish`).
    kind: 'practice', practisedBy: ['feast'],
    // `chiefdom` because a store held for everybody needs somebody it is
    // held by, and `pottery` because the granary it is held in needs pots.
    requires: ['chiefdom', 'pottery'], difficulty: 0.55, skill: 'persuade',
    prototype: {}, maxRefinement: 2,
    sparks: [
      // The archaeologists' own route: the feast is redistribution before the
      // temple, and watching one empty a single household's store is what
      // makes the band's whole surplus look like something that could be
      // gathered and given out the same way.
      { needs: [{ kind: 'knows', tech: 'chiefdom' }, { kind: 'saw', what: 'feast' },
                { kind: 'doing', action: 'store' }],
        weight: 1.0, story: 'watched a feast empty one house\'s store, and thought the whole band\'s could be gathered and given out the same way' },
      // Hunger beside a neighbour's full store.
      { needs: [{ kind: 'knows', tech: 'chiefdom' }, { kind: 'feeling', need: 'hunger' },
                { kind: 'doing', action: 'take' }],
        weight: 0.7, story: 'went hungry while one house\'s store stood full, and wondered who the store was for' },
      // And the quarrel over it: a theft from a store is what a store held by
      // nobody in particular invites.
      { needs: [{ kind: 'knows', tech: 'chiefdom' }, { kind: 'saw', what: 'theft' },
                { kind: 'doing', action: 'store' }],
        weight: 0.5, story: 'saw a store robbed, and thought a store kept by the chief for everybody would not be' },
    ],
    description:
      'The granary becomes the temple: the band\'s surplus gathered in one ' +
      'place, kept by the chief, and handed back out at the chief\'s table.',
  },
  accounting: {
    id: 'accounting', label: 'Accounting', domain: 'people',
    // The Uruk IV tablets: nine in ten of the first written documents are
    // receipts — so much barley in, so many workers fed — and the clay
    // tokens before them were the same idea without the writing.
    age: 'bronze', firstKnown: 'about 3200 BC',
    // A practice: the tablet is `clay_tablet`'s, and what is new is the habit
    // of writing a store's comings and goings down. Tried by doing it, at the
    // store.
    kind: 'practice', practisedBy: ['store'],
    requires: ['marking', 'clay_tablet'], difficulty: 0.55, skill: 'persuade',
    prototype: {}, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'clay_tablet' }, { kind: 'doing', action: 'store' }],
        weight: 1.0, story: 'pressed a mark into wet clay for every basket carried into the granary' },
      { needs: [{ kind: 'knows', tech: 'marking' }, { kind: 'saw', what: 'theft' },
                { kind: 'doing', action: 'store' }],
        weight: 0.7, story: 'found the store short and nobody able to say who had put what in' },
      { needs: [{ kind: 'knows', tech: 'clay_tablet' }, { kind: 'doing', action: 'complain' }],
        weight: 0.5, story: 'took a wrong to the chief and found that nobody remembered it but them' },
    ],
    description:
      'What went into the temple and who owes whom, written down. A gift to ' +
      'the store is remembered to the giver\'s credit, and a debt the chief ' +
      'has heard of is not forgotten until it is paid.',
  },
  taxation: {
    id: 'taxation', label: 'Taxation', domain: 'people',
    // Sumerian temple dues and the Old Kingdom's harvest levy: the store the
    // band gives to becomes a store the band owes.
    age: 'bronze', firstKnown: 'about 2500 BC',
    // A practice: nothing is built. Tried by levying — `BandSystem.levyTaxes`
    // notes `levy` on the chief each time a household is told to pay.
    kind: 'practice', practisedBy: ['levy'],
    requires: ['redistribution', 'accounting'], difficulty: 0.6, skill: 'persuade',
    prototype: {}, maxRefinement: 2,
    sparks: [
      // The ledger shows who never gives.
      { needs: [{ kind: 'knows', tech: 'accounting' }, { kind: 'doing', action: 'store' }],
        weight: 1.0, story: 'read down the temple\'s tally and saw which houses had never once given to it' },
      // A bare temple in a lean month beside full houses.
      { needs: [{ kind: 'knows', tech: 'redistribution' }, { kind: 'feeling', need: 'hunger' },
                { kind: 'doing', action: 'take' }],
        weight: 0.7, story: 'found the temple bare in a lean month while every house about it was full' },
      { needs: [{ kind: 'knows', tech: 'redistribution' }, { kind: 'saw', what: 'feast' }],
        weight: 0.5, story: 'watched the band eat the temple empty, and thought of who should fill it again' },
    ],
    description:
      'A share of what every house keeps, owed to the temple and carried ' +
      'there. The government sets the share, and nothing is owed at none; ' +
      'a heavy one empties the houses to fill the temple, ' +
      'and is resented by every house it is taken from.',
  },
  law_code: {
    id: 'law_code', label: 'Law code', domain: 'people',
    // Ur-Nammu's code, the oldest that survives: "if a man commits a
    // robbery, he will be killed" — the penalty set down before the case.
    age: 'bronze', firstKnown: 'about 2100 BC',
    // A practice, tried by writing — the law is cut, like any record, by
    // `inscribe`.
    kind: 'practice', practisedBy: ['inscribe'],
    requires: ['writing', 'taxation'], difficulty: 0.65, skill: 'persuade',
    prototype: {}, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'writing' }, { kind: 'doing', action: 'complain' }],
        weight: 1.0, story: 'took a wrong to the chief and knew the answer would depend on who the chief liked' },
      { needs: [{ kind: 'knows', tech: 'taxation' }, { kind: 'doing', action: 'inscribe' }],
        weight: 0.7, story: 'cut the temple\'s dues into stone and thought the penalties could be cut beside them' },
      { needs: [{ kind: 'knows', tech: 'writing' }, { kind: 'saw', what: 'theft' }],
        weight: 0.5, story: 'saw one thief shamed and another let off for the same handful' },
    ],
    description:
      'The wrong and its penalty written down before the case is heard. A ' +
      'chief who judges by the law cannot let off a favourite, does not ' +
      'shield their own from another people\'s just demand, and is resented ' +
      'less for a verdict that was the law\'s and not theirs.',
  },
  standing_army: {
    id: 'standing_army', label: 'Standing army', domain: 'people',
    // Sargon of Akkad's "5,400 men who ate bread before him daily": men whose
    // work was fighting, fed from the king's stores rather than their own
    // fields.
    age: 'bronze', firstKnown: 'about 2300 BC',
    // A practice, tried by drilling.
    kind: 'practice', practisedBy: ['spar'],
    requires: ['division_of_labour', 'taxation'], difficulty: 0.6, skill: 'fight',
    prototype: {}, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'taxation' }, { kind: 'saw', what: 'assault' }],
        weight: 1.0, story: 'saw the band set upon and nobody whose work it was to stand in the way' },
      { needs: [{ kind: 'knows', tech: 'division_of_labour' }, { kind: 'doing', action: 'spar' }],
        weight: 0.7, story: 'sparred until dark and thought a man who did nothing else would be worth feeding' },
      { needs: [{ kind: 'knows', tech: 'taxation' }, { kind: 'saw', what: 'theft' }],
        weight: 0.5, story: 'watched the temple robbed and thought its stores could feed the men to guard it' },
    ],
    description:
      'Fighting as a trade. A soldier drills rather than forages, eats from ' +
      'the temple the levy fills, and goes first and without question when ' +
      'the band goes to war.',
  },
  kingship: {
    id: 'kingship', label: 'Kingship', domain: 'people',
    // "After kingship descended from heaven, the kingship was in Eridu": the
    // Sumerian King List's first line, and the Early Dynastic houses of Kish
    // and Ur that passed the office from father to son.
    age: 'bronze', firstKnown: 'about 2600 BC',
    // A practice, tried by ruling: `preside`, the deed `chiefdom` is
    // practised by, one rung up.
    kind: 'practice', practisedBy: ['preside'],
    requires: ['chiefdom', 'standing_army'], difficulty: 0.65, skill: 'persuade',
    prototype: {}, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'chiefdom' }, { kind: 'saw', what: 'body_found' },
                { kind: 'doing', action: 'talk' }],
        weight: 1.0, story: 'heard the band quarrel over who would lead before the old chief was cold' },
      { needs: [{ kind: 'knows', tech: 'standing_army' }, { kind: 'doing', action: 'spar' }],
        weight: 0.7, story: 'drilled the soldiers and saw that they answered to the office, not to the man' },
      { needs: [{ kind: 'knows', tech: 'chiefdom' }, { kind: 'saw', what: 'order_refused' }],
        weight: 0.4, story: 'was refused by a man who knew their term would end, and thought of one that would not' },
    ],
    description:
      'The chiefdom held for life, and passed on to an heir rather than ' +
      'won again: the head of the king\'s own house, or his eldest child. ' +
      'An heir who never learned to be king will not pass it on in turn.',
  },
  // M15 phase 37 (M8.3). The fuel every furnace below will want: wood burned
  // slowly under turf with the air kept out, until what is left is black, light
  // and hotter than the wood was. A device: the pit is the thing built.
  //
  // `fire` rather than a new domain: it is a way of burning, and the Fire
  // sub-web (phase 16) will take it in when that opens. Its sparks are the
  // fire-keeper's: a carried armful of sticks, a winter night, a cold hearth.
  charcoal: {
    id: 'charcoal', label: 'Charcoal', domain: 'fire',
    age: 'chalcolithic', firstKnown: 'about 5000 BC',
    kind: 'device',
    requires: ['firemaking', 'carpentry'], difficulty: 0.5, skill: 'build',
    prototype: { sticks: 6, flint: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'sticks' },
                { kind: 'doing', action: 'gather' }],
        weight: 1.0, story: 'banked a fire under turf and found, come morning, black sticks that burned hotter than the wood had' },
      { needs: [{ kind: 'knows', tech: 'carpentry' }, { kind: 'doing', action: 'chop' },
                { kind: 'feeling', need: 'cold' }],
        weight: 0.6, story: 'burned the chips from a felling to keep warm, and smothered the fire by accident' },
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'season', season: 'winter' },
                { kind: 'feeling', need: 'cold' }],
        weight: 0.5, story: 'wanted a fire that would last the night without being fed' },
    ],
    description:
      'Wood burned slow under turf, with the air kept out, until it is black ' +
      'and light and burns hotter than any wood. Carried, it is a warmth that ' +
      'travels; in a furnace it is the heat a metal needs.',
  },
  // M15 phase 37 (M8.3). The first metal anyone used was not smelted: it was
  // found as metal, a nugget of copper lying in the hills, and hammered cold
  // until it was an awl or a bead. The door of the Metal web (`opens` is added
  // with the second node that has an effect, 37c: a web of one is declared
  // before its content). A device: the first awl or pendant is the prototype.
  native_copper: {
    id: 'native_copper', label: 'Native copper', domain: 'metal',
    opens: 'metal',
    age: 'chalcolithic', firstKnown: 'about 7000 BC',
    kind: 'device',
    requires: ['stoneworking'], difficulty: 0.55, skill: 'knap',
    prototype: { copper_nugget: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'holding', item: 'copper_nugget' },
                { kind: 'doing', action: 'gather' }],
        weight: 1.0, story: 'struck a green-crusted stone that flattened under the blow instead of cracking' },
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'holding', item: 'copper_nugget' },
                { kind: 'doing', action: 'craft' }],
        weight: 0.7, story: 'worked a bright lump with a hammerstone and found it spread like clay' },
      { needs: [{ kind: 'knows', tech: 'stoneworking' }, { kind: 'place', biome: 'hills' },
                { kind: 'doing', action: 'gather' }],
        weight: 0.4, story: 'turned over stones in the hills and kept one that would not break' },
    ],
    description:
      'Copper found lying as metal and hammered cold: it spreads instead of ' +
      'cracking. An awl that goes through hide, and a bead worth more than ' +
      'the nugget it came from.',
  },
  // M15 phase 37 (M8.3). Following a seam into the hillside instead of taking
  // what lies on it: flint first, and the green-stained rock beside it after.
  // The Neolithic flint mines (Spiennes, about 4,000 BC) are where it was
  // worked out, which is why its first reader is flint and not metal.
  mining: {
    id: 'mining', label: 'Mining', domain: 'stone',
    age: 'chalcolithic', firstKnown: 'about 4000 BC',
    kind: 'device',
    requires: ['ground_stone', 'hafting'], difficulty: 0.6, skill: 'knap',
    prototype: { flint: 3, sticks: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'ground_stone' }, { kind: 'holding', item: 'flint' },
                { kind: 'place', biome: 'hills' }, { kind: 'doing', action: 'gather' }],
        weight: 1.0, story: 'followed a band of flint into the hillside with an axe, and kept digging after it ran out' },
      { needs: [{ kind: 'knows', tech: 'hafting' }, { kind: 'doing', action: 'gather' },
                { kind: 'place', biome: 'hills' }],
        weight: 0.6, story: 'dug under a ledge for a better stone and found the hill was worth opening' },
      { needs: [{ kind: 'knows', tech: 'ground_stone' }, { kind: 'doing', action: 'build' }],
        weight: 0.4, story: 'cut a footing out of a rock face and saw how much came away in one piece' },
    ],
    description:
      'Following a seam into the hill rather than taking what lies on it. ' +
      'More from every flint outcrop, and the ore a hill keeps inside it: ' +
      'what nobody can find lying about, somebody who digs can.',
  },
  // M15 phase 37 (M8.3). Copper out of green rock: ore and charcoal in a
  // clay-lined furnace, a heat no hearth reaches, and a metal that was never
  // lying anywhere. The pivot the kiln was waiting for: the same held heat,
  // pointed at ore instead of clay. A device: the furnace is the thing built.
  smelting: {
    id: 'smelting', label: 'Smelting', domain: 'metal', web: 'metal',
    age: 'chalcolithic', firstKnown: 'about 5000 BC',
    kind: 'device',
    requires: ['native_copper', 'charcoal', 'kiln'], difficulty: 0.7, skill: 'smith',
    prototype: { flint: 4, mud: 4 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'kiln' }, { kind: 'knows', tech: 'charcoal' },
                { kind: 'holding', item: 'copper_ore' }],
        weight: 1.0, story: 'dropped green rock into a charcoal fire in the kiln and found a bead of metal in the ash' },
      { needs: [{ kind: 'knows', tech: 'native_copper' }, { kind: 'knows', tech: 'kiln' },
                { kind: 'holding', item: 'charcoal' }],
        weight: 0.6, story: 'wondered if a heat that fired clay would run a nugget like wax' },
      { needs: [{ kind: 'knows', tech: 'charcoal' }, { kind: 'knows', tech: 'kiln' },
                { kind: 'doing', action: 'craft' }],
        weight: 0.4, story: 'banked charcoal in the kiln for the heat of it and left a pot of green stones beside it' },
    ],
    description:
      'Ore and charcoal in a clay-lined furnace, hotter than any hearth. ' +
      'Metal that was never lying anywhere: ingots of copper out of green rock.',
  },
  // M15 phase 37 (M8.3). "The enabling technology, not a flourish": a hide bag
  // worked like a lung, and a furnace that took a day to come up to heat takes
  // an afternoon. It changes nothing a furnace can do and a great deal about
  // what a run of it costs. A device: the bellows is what is built.
  bellows: {
    id: 'bellows', label: 'Bellows', domain: 'metal', web: 'metal',
    age: 'bronze', firstKnown: 'about 3000 BC',
    kind: 'device',
    requires: ['smelting', 'leatherwork'], difficulty: 0.6, skill: 'smith',
    prototype: { hide: 1, sticks: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'smelting' }, { kind: 'knows', tech: 'leatherwork' },
                { kind: 'doing', action: 'craft' }],
        weight: 1.0, story: 'fanned a flagging furnace with a stiff hide and watched the glow come up' },
      { needs: [{ kind: 'knows', tech: 'smelting' }, { kind: 'holding', item: 'charcoal' },
                { kind: 'feeling', need: 'fatigue' }],
        weight: 0.6, story: 'got dizzy blowing down a reed into the fire and wanted a lung that would not tire' },
      { needs: [{ kind: 'knows', tech: 'leatherwork' }, { kind: 'knows', tech: 'smelting' },
                { kind: 'holding', item: 'copper_ore' }],
        weight: 0.5, story: 'pumped a skin of air at a charge that would not run' },
    ],
    description:
      'A skin worked like a lung, pressed to push air into the fire. The ' +
      'same furnace comes to heat faster and turns more of the ore to metal ' +
      'for the same charcoal.',
  },
  // M15 phase 37 (M8.3). Metal run into a mould of fired clay: an axe that is
  // an axe from the first pour, and a dagger, which is a blade longer than
  // anything flint gives. `maxRefinement: 1`, not 2, for the reason
  // `ground_stone` records: `axeFactor` reads this through `scaled` with a
  // `full` under 1, and a `full` of 0.3 at two refinement steps (power 1.4)
  // would put the multiplier at 0.02. One step keeps the floor at 0.16.
  casting: {
    id: 'casting', label: 'Casting', domain: 'metal', web: 'metal',
    age: 'chalcolithic', firstKnown: 'about 4000 BC',
    kind: 'device',
    requires: ['smelting', 'pottery'], difficulty: 0.65, skill: 'smith',
    prototype: { mud: 3, flint: 2 }, maxRefinement: 1,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'smelting' }, { kind: 'knows', tech: 'pottery' },
                { kind: 'doing', action: 'craft' }],
        weight: 1.0, story: 'let the run of metal find its way into a hollow pressed in clay, and broke the clay open on an axe' },
      { needs: [{ kind: 'knows', tech: 'smelting' }, { kind: 'holding', item: 'copper' }],
        weight: 0.7, story: 'wanted the ingot to be an axe and not a lump' },
      { needs: [{ kind: 'knows', tech: 'pottery' }, { kind: 'knows', tech: 'smelting' },
                { kind: 'holding', item: 'mud' }],
        weight: 0.5, story: 'pressed a flint axe into wet clay for the print and thought of filling it' },
    ],
    description:
      'Metal run into a hollow shaped in clay. An axe that cuts like the ' +
      'best polished stone, and a dagger: a blade longer than any flint gives.',
  },
  // M15 phase 37 (M8.3). A tenth part of tin in the copper, and the metal is
  // harder, runs better and holds an edge: bronze. The plan's whole point is the
  // tin. Copper is in the hills of nearly every country and tin is in a few
  // places in a continent, so this is the node a band without a tin seam can
  // know and never use, and the one that sends the Bronze Age's traders across
  // it. Tin is smelted here too, from its ore: nothing earlier has a use for the
  // ingot, so it is not made earlier.
  alloying: {
    id: 'alloying', label: 'Alloying', domain: 'metal', web: 'metal',
    age: 'bronze', firstKnown: 'about 3300 BC',
    kind: 'device',
    requires: ['casting', 'mining'], difficulty: 0.75, skill: 'smith',
    prototype: { copper_ore: 2, mud: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'casting' }, { kind: 'knows', tech: 'mining' },
                { kind: 'holding', item: 'tin_ore' }],
        weight: 1.0, story: 'smelted a grey-black stone along with the copper and got a harder, brighter metal' },
      { needs: [{ kind: 'knows', tech: 'casting' }, { kind: 'holding', item: 'copper' },
                { kind: 'doing', action: 'craft' }],
        weight: 0.5, story: 'cast an axe that bent and wondered what made another band\'s hold its edge' },
      { needs: [{ kind: 'knows', tech: 'casting' }, { kind: 'knows', tech: 'mining' },
                { kind: 'place', biome: 'hills' }],
        weight: 0.4, story: 'noticed a heavy pale stone in the same seam as the green and put them in the fire together' },
    ],
    description:
      'A tenth of tin in the copper. Harder, it runs cleaner into the mould ' +
      'and holds an edge. The copper is in every hill; the tin is in a few ' +
      'places in a whole continent, and that is what the age is made of.',
  },
  // M15 phase 37 (M8.3). The point of bronze for everybody but the soldier: the
  // axe, the adze, the sickle and the spade, each better than the stone it
  // replaces, and every one of them read by a function that already existed
  // (`axeFactor`, `buildFactor`, `reapFactor`, `Earth.digTool`). The plan's
  // "dig at five times" is the spade: `DIG_TOOLS` power 5 against the wooden
  // spade's 3 (26b). `maxRefinement: 1` for the reason `casting` gives.
  bronze_tools: {
    id: 'bronze_tools', label: 'Bronze tools', domain: 'metal', web: 'metal',
    age: 'bronze', firstKnown: 'about 3000 BC',
    kind: 'device',
    requires: ['alloying'], difficulty: 0.55, skill: 'smith',
    prototype: { bronze: 2 }, maxRefinement: 1,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'alloying' }, { kind: 'holding', item: 'bronze' }],
        weight: 1.0, story: 'looked at a lump of bronze and saw four tools in it' },
      { needs: [{ kind: 'knows', tech: 'alloying' }, { kind: 'doing', action: 'chop' }],
        weight: 0.7, story: 'felled a tree with a stone axe that chipped and wished for an edge that would not' },
      { needs: [{ kind: 'knows', tech: 'alloying' }, { kind: 'doing', action: 'reap' }],
        weight: 0.5, story: 'brought in a harvest with a flint blade that blunted before the field was done' },
    ],
    description:
      'An axe, an adze, a sickle and a spade of bronze: each does the work ' +
      'of the stone one in less of the day. The spade digs five times as ' +
      'fast as a stick.',
  },
  // M15 phase 37 (M8.3). A sword is a bronze blade as long as an arm, which flint
  // never gave anybody, and the helm is the first thing that turns a blow from
  // the head (21f: a hide cuirass leaves it bare). Both go through `techPower`:
  // the sword by the `weapon.tech` every weapon has, the helm by `armourTech`,
  // which is where "`armourOf` finally goes through `techPower`" is paid.
  bronze_arms: {
    id: 'bronze_arms', label: 'Bronze arms', domain: 'metal', web: 'metal',
    age: 'bronze', firstKnown: 'about 2800 BC',
    kind: 'device',
    requires: ['alloying', 'spear'], difficulty: 0.6, skill: 'smith',
    prototype: { bronze: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'alloying' }, { kind: 'knows', tech: 'spear' },
                { kind: 'holding', item: 'bronze' }],
        weight: 1.0, story: 'drew a spear point out long and thin in bronze and saw it was no longer a point but a blade' },
      { needs: [{ kind: 'knows', tech: 'alloying' }, { kind: 'saw', what: 'assault' }],
        weight: 0.7, story: 'watched a man go down to a blow on the head and thought of a bronze cap' },
      { needs: [{ kind: 'knows', tech: 'spear' }, { kind: 'knows', tech: 'alloying' },
                { kind: 'doing', action: 'spar' }],
        weight: 0.5, story: 'broke a spear shaft in a drill and wished for a blade that could not be broken' },
    ],
    description:
      'A sword as long as an arm, and a helm: the first thing that turns a ' +
      'blow from the head. What a band that can pour bronze does with it ' +
      'when it has an enemy.',
  },
  // M15 phase 37 (M8.3). Gold lies as metal in the gravels and is worked cold
  // like native copper, and nothing makes it better: it does not rust, it does
  // not tarnish and it does not do anything. It is worth what a people agrees it
  // is worth, which is the whole use of it, and the `baseValue` of its ornament
  // is the highest in the game. The oldest worked gold is Varna, 4,600 BC.
  goldwork: {
    id: 'goldwork', label: 'Goldwork', domain: 'metal', web: 'metal',
    age: 'chalcolithic', firstKnown: 'about 4600 BC',
    kind: 'device',
    requires: ['native_copper'], difficulty: 0.6, skill: 'smith',
    prototype: { gold_nugget: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'native_copper' }, { kind: 'holding', item: 'gold_nugget' }],
        weight: 1.0, story: 'beat a yellow stone that spread without cracking and did not go green' },
      { needs: [{ kind: 'knows', tech: 'native_copper' }, { kind: 'doing', action: 'craft' },
                { kind: 'holding', item: 'copper_pendant' }],
        weight: 0.6, story: 'wanted a bead that would keep its shine through a lifetime of wear' },
      { needs: [{ kind: 'knows', tech: 'native_copper' }, { kind: 'place', biome: 'beach' },
                { kind: 'doing', action: 'gather' }],
        weight: 0.4, story: 'picked a bright grain out of the gravel where the river ran out and kept it' },
    ],
    description:
      'Yellow metal found in the gravel, hammered cold. It does not rust and ' +
      'it does nothing; it is worth what a people agrees it is worth, which ' +
      'is more than anything else a band can make.',
  },
  // M15 phase 40a (M8.4). Wet ground keeps iron where copper belongs to hills.
  bog_iron: {
    id: 'bog_iron', label: 'Bog iron', domain: 'metal', web: 'metal',
    age: 'iron', firstKnown: 'about 1200 BC',
    kind: 'device',
    requires: ['mining', 'smelting'], difficulty: 0.65, skill: 'smith',
    prototype: { iron_ore: 2, charcoal: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'mining' }, { kind: 'knows', tech: 'smelting' },
                { kind: 'holding', item: 'iron_ore' }],
        weight: 1.0, story: 'lifted a heavy rust-coloured stone from the wet ground and wondered what the furnace would do to it' },
      { needs: [{ kind: 'knows', tech: 'smelting' }, { kind: 'place', biome: 'beach' },
                { kind: 'doing', action: 'gather' }],
        weight: 0.5, story: 'found dark iron-rich earth beside the water and brought it to the fire' },
    ],
    description:
      'Iron-bearing earth gathered from wet ground: the first step toward a ' +
      'bloomery and the tools that let the whole band work in iron.',
  },
  // M15 phase 40b (M8.4). The furnace turns wet-ground ore into a spongy bloom
  // once bellows can drive the heat hot enough to work iron.
  bloomery: {
    id: 'bloomery', label: 'Bloomery', domain: 'metal', web: 'metal',
    age: 'iron', firstKnown: 'about 1200 BC',
    kind: 'device',
    requires: ['bog_iron', 'bellows'], difficulty: 0.7, skill: 'smith',
    prototype: { iron_ore: 2, charcoal: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'bog_iron' }, { kind: 'knows', tech: 'bellows' },
                { kind: 'holding', item: 'iron_ore' }, { kind: 'doing', action: 'craft' }],
        weight: 1.0, story: 'forced air through a furnace full of iron-rich earth and found a spongy mass of metal' },
      { needs: [{ kind: 'knows', tech: 'bog_iron' }, { kind: 'knows', tech: 'bellows' },
                { kind: 'holding', item: 'iron_ore' }, { kind: 'holding', item: 'charcoal' }],
        weight: 0.7, story: 'set iron-rich earth and charcoal together under the bellows and saw the furnace could make a bloom' },
    ],
    description:
      'Air forced through bog iron and charcoal leaves a spongy bloom for the smith to work.',
  },
  // M15 phase 40c (M8.4). Stone tools do the first hot-forging, so wrought
  // iron is not required to make its own tools.
  forging: {
    id: 'forging', label: 'Forging', domain: 'metal', web: 'metal',
    age: 'iron', firstKnown: 'about 1200 BC',
    kind: 'device',
    requires: ['bloomery'], difficulty: 0.7, skill: 'smith',
    prototype: { iron_bloom: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'bloomery' }, { kind: 'holding', item: 'iron_bloom' },
                { kind: 'doing', action: 'craft' }],
        weight: 1.0, story: 'set the iron bloom on a stone and beat it with a hammer until the slag fell away' },
      { needs: [{ kind: 'knows', tech: 'bloomery' }, { kind: 'holding', item: 'iron_bloom' },
                { kind: 'place', biome: 'beach' }],
        weight: 0.6, story: 'found that a hard stone could draw the bloom into a clean bar of iron' },
    ],
    description:
      'A stone hammer and anvil beat slag from the bloom, leaving wrought iron the smith can shape.',
  },
  // M15 phase 40d (M8.4). Steel stock is made from wrought iron and charcoal;
  // a separate sword recipe makes that stock a real, technology-scaled weapon.
  carburising: {
    id: 'carburising', label: 'Carburising', domain: 'metal', web: 'metal',
    age: 'iron', firstKnown: 'about 1200 BC',
    kind: 'device',
    requires: ['forging', 'charcoal'], difficulty: 0.75, skill: 'smith',
    prototype: { wrought_iron: 1, charcoal: 1 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'forging' }, { kind: 'knows', tech: 'charcoal' },
                { kind: 'holding', item: 'wrought_iron' }, { kind: 'holding', item: 'charcoal' },
                { kind: 'doing', action: 'craft' }],
        weight: 1.0, story: 'packed charcoal around wrought iron and found the edge could be made harder' },
      { needs: [{ kind: 'knows', tech: 'forging' }, { kind: 'holding', item: 'wrought_iron' },
                { kind: 'holding', item: 'charcoal' }],
        weight: 0.6, story: 'left a bar of iron in the charcoal fire and drew out steel' },
    ],
    description:
      'Carbon from charcoal hardens wrought iron into steel, which holds the sharpest edge.',
  },
  // M15 phase 40f: the iron share is drawn by a leased pair from a live nearby pen.
  ploughshare: {
    id: 'ploughshare', label: 'Ploughshare', domain: 'plants', web: 'field',
    age: 'iron', firstKnown: 'about 1200 BC',
    kind: 'device',
    requires: ['iron_tools', 'farming', 'herding'], difficulty: 0.72, skill: 'farm',
    prototype: { wrought_iron: 1, sticks: 2 }, maxRefinement: 1,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'iron_tools' }, { kind: 'knows', tech: 'farming' },
                { kind: 'knows', tech: 'herding' }, { kind: 'holding', item: 'wrought_iron' },
                { kind: 'doing', action: 'sow' }],
        weight: 1.0, story: 'fixed a shaped iron share to timber and drew it through the field with a pair from the pen' },
      { needs: [{ kind: 'knows', tech: 'iron_tools' }, { kind: 'knows', tech: 'farming' },
                { kind: 'knows', tech: 'herding' }, { kind: 'holding', item: 'sticks' },
                { kind: 'doing', action: 'sow' }],
        weight: 0.6, story: 'saw that the soil opened faster when a team pulled the iron blade' },
    ],
    description: 'An iron share, timber handles and a nearby pair from a live pen turn a sowing into a deeper furrow and a larger crop.',
  },
  // M15 phase 40e (M8.4). A wrought-iron tool for each ordinary trade: axe,
  // adze, sickle and spade. The readers are shared with their bronze peers.
  iron_tools: {
    id: 'iron_tools', label: 'Iron tools', domain: 'metal', web: 'metal',
    age: 'iron', firstKnown: 'about 1200 BC',
    kind: 'device',
    requires: ['forging'], difficulty: 0.6, skill: 'smith',
    prototype: { wrought_iron: 1 }, maxRefinement: 1,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'forging' }, { kind: 'holding', item: 'wrought_iron' },
                { kind: 'doing', action: 'craft' }],
        weight: 1.0, story: 'looked at the clean bar of iron and saw an axe, an adze, a sickle and a spade' },
      { needs: [{ kind: 'knows', tech: 'forging' }, { kind: 'doing', action: 'chop' }],
        weight: 0.6, story: 'felled a tree with an iron edge and saw the work finish before the stone one' },
    ],
    description:
      'A wrought-iron axe, adze, sickle and spade: common tools that fell, build, reap and dig faster.',
  },
  // M15 phase 36 (M14 fase 18b). `next-steps.md` had carried this since M8.2
  // as "the node that never reached TECHS": `ActionSystem.doTrade` existed,
  // `EVENT_TYPES` declared it, `DEED_WEIGHT` scored it, and nobody gated the
  // actual exchange on anything. A practice, like `division_of_labour` above
  // it in domain — there is nothing to build, it is tried by trading, which
  // `Person.notePractice` already catches for any `kind: 'practice'` idea.
  trade: {
    id: 'trade', label: 'Trade', domain: 'people',
    age: 'mesolithic', firstKnown: 'about 13,000 years ago',
    kind: 'practice', practisedBy: ['trade'],
    // `marking` per the plan: a trade this file's `doTrade` can balance by
    // `ItemDef.baseValue` needs a count to balance it against first.
    requires: ['marking'], difficulty: 0.5, skill: 'persuade',
    prototype: {}, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'marking' }, { kind: 'doing', action: 'trade' }],
        weight: 1.0, story: 'tallied what went each way in a trade and noticed the two heaps were never equal' },
      { needs: [{ kind: 'knows', tech: 'marking' }, { kind: 'doing', action: 'talk' },
                { kind: 'feeling', need: 'company' }],
        weight: 0.4, story: 'wanted something from a stranger badly enough to work out what would make the swap fair' },
    ],
    description:
      'Counting what a trade is worth on both sides, instead of by feel. A band ' +
      'that knows it strikes a fairer bargain, and is the one that can send out a caravan.',
  },
  // M15 phase 16d: the indoor-fire web has two readers, so its gate opens only
  // alongside this first real household fireplace.
  fireplace: {
    id: 'fireplace', label: 'Indoor fireplace', domain: 'fire', web: 'fire',
    age: 'neolithic', firstKnown: 'about 12,000 years ago',
    kind: 'device',
    requires: ['firemaking'], difficulty: 0.45, skill: 'build',
    prototype: { mud: 4, flint: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'mud' },
                { kind: 'holding', item: 'flint' }, { kind: 'doing', action: 'build' }],
        weight: 1.0, story: 'lined the household hearth with mud and stone so its fire could burn inside' },
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'mud' },
                { kind: 'feeling', need: 'cold' }, { kind: 'doing', action: 'build' }],
        weight: 0.6, story: 'kept a tended fire in the room where the family slept through winter' },
    ],
    description: 'A clay-and-flint hearth built inside a household home for warmth, light and cooking.',
  },
  fat_lamp: {
    id: 'fat_lamp', label: 'Fat lamp', domain: 'fire', web: 'fire', tier: 'craft',
    age: 'upper_palaeolithic', firstKnown: 'about 17,000 years ago',
    kind: 'device', requires: ['firemaking'], difficulty: 0.25, skill: 'build',
    prototype: { flint: 1, fat: 2 }, maxRefinement: 2,
    sparks: [
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'fat' },
                { kind: 'holding', item: 'flint' }, { kind: 'doing', action: 'craft' }],
        weight: 1.0, story: 'scooped animal fat into a hollow stone and caught its wick with a spark' },
      { needs: [{ kind: 'knows', tech: 'firemaking' }, { kind: 'holding', item: 'fat' },
                { kind: 'feeling', need: 'company' }, { kind: 'season', season: 'winter' }],
        weight: 0.5, story: 'wanted a steady light for the long nights spent with family indoors' },
    ],
    description: 'A stone lamp that burns animal fat for a small, long-lasting light.',
  },
};

/** The web a technology lives in (`'main'` unless its entry says otherwise). */
export function webOf(tech: Tech): WebId {
  return TECH[tech].web ?? 'main';
}

/** Whether a node is a technique or a craft (a technique unless its entry says otherwise). */
export function tierOf(tech: Tech): TechTier {
  return TECH[tech].tier ?? 'technique';
}

/**
 * How hard a node is to arrive at unaided. **The one place `difficulty` is
 * read** by the simulation: a craft is a recipe and is hit upon faster, so its
 * difficulty is scaled by `craftDifficulty`. A technique is returned as written.
 */
export function difficultyOf(tech: Tech, knowledge: Pick<KnowledgeConfig, 'craftDifficulty'>): number {
  const def = TECH[tech];
  return tierOf(tech) === 'craft' ? def.difficulty * knowledge.craftDifficulty : def.difficulty;
}

/** Every technology of one web, in `TECHS` order (deterministic, for the screen). */
export function techsOfWeb(web: WebId): Tech[] {
  return TECHS.filter(tech => webOf(tech) === web);
}

/** Highest chronic motive this design can answer; zero means no recorded need. */
export function answerPressure(person: Person, tech: Tech): number {
  return Math.max(0, ...(TECH[tech].answers ?? []).map(drive => person.chronic[drive] ?? 0));
}

/** The first device ready by insight and actually buildable from the worker's own pack. */
export function prototypeMaterialsReady(person: Person, idea: Idea): boolean {
  return Object.entries(TECH[idea.tech].prototype)
    .every(([itemId, count]) => person.inventory.count(itemId) >= count);
}

/**
 * Prefer the first feasible device, retaining the first insight-ready
 * device as a refusal target if none is feasible. A named target must
 * never silently switch. Legacy in-flight actions without a saved target
 * keep the original first-candidate selection for that unfinished timer.
 */
export function prototypeIdea(person: Person, namedTech: string | null = null,
  preferReady = true): Idea | null {
  let first: Idea | null = null;
  for (const idea of person.ideas) {
    if (idea.stage !== 'researching' || idea.insight < PROTOTYPE_AT ||
        TECH[idea.tech].kind !== 'device') continue;
    if (namedTech !== null) {
      if (idea.tech === namedTech) return idea;
      continue;
    }
    first ??= idea;
    if (!preferReady || prototypeMaterialsReady(person, idea)) return idea;
  }
  return first;
}

/** Picks the unfinished idea that answers the strongest chronic motive. */
export function workableIdea(person: Person, namedTech: string | null = null): Idea | null {
  if (namedTech !== null) {
    return person.ideas.find(idea => idea.tech === namedTech &&
      idea.stage !== 'prototyped' && idea.insight < 1) ?? null;
  }
  let best: Idea | null = null;
  let bestPressure = -1;
  for (const idea of person.ideas) {
    if (idea.stage === 'prototyped' || idea.insight >= 1) continue;
    const pressure = answerPressure(person, idea.tech);
    // Strict comparison preserves the existing idea order on a tie.
    if (pressure > bestPressure) {
      best = idea;
      bestPressure = pressure;
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------

/**
 * What each technology actually does, and where the simulation reads it.
 *
 * This table is the contract behind "no node ships inert". `site` is prose for
 * a human — the test only asserts that every member of `TECHS` has an entry, so
 * that adding a node without wiring an effect fails the build rather than
 * quietly producing another `farming`.
 */
export interface TechEffect {
  /** One line, shown in the character panel. */
  summary: string;
  /** Where in the simulation the effect is read. */
  site: string;
}

export const TECH_EFFECTS: Record<Tech, TechEffect> = {
  wool_cloak: { summary: 'A wool cloak warms the shoulders only while worn.',
    site: 'RECIPES.wool_cloak; ITEMS.wool_cloak garment; warmthFrom and Renderer.wornGarmentsOf' },
  linen_tunic: { summary: 'A linen tunic warms the torso only while worn.',
    site: 'RECIPES.linen_tunic retained needle; ITEMS.linen_tunic garment; warmthFrom and Renderer.wornGarmentsOf' },
  hide_dressing: { summary: 'A grease-dressed hide garment loses condition at half its usual rate.',
    site: 'RECIPES.hide_dressing; GarmentUnit.hideDressed and GarmentSystem.wearWornGarments' },
  toggles: { summary: 'Bone toggles fasten a fur coat closed and warm the torso only while worn.',
    site: 'RECIPES.toggled_coat; ITEMS.toggled_coat garment; warmthFrom and Renderer.wornGarmentsOf' },
  fur_hat: { summary: 'A sewn fur hat warms the head only while worn.',
    site: 'RECIPES.fur_hat retained needle; ITEMS.fur_hat garment; warmthFrom and Renderer.wornGarmentsOf' },
  beads: { summary: 'Worn bone beads ease status pressure and improve first impressions.',
    site: 'RECIPES.bone_beads; GarmentUnit.status; statusPressure and firstImpression' },
  dyeing: { summary: 'Red ochre permanently colours one physical garment and marks its wearer.',
    site: 'ResourceNode.red_ochre; GarmentUnit.dye; ArtAtlas garment tint' },
  moccasins: { summary: 'Sewn moccasins warm the feet more than wraps while actually worn.',
    site: 'RECIPES.moccasins retained needle; ITEMS.moccasins garment; warmthFrom and Renderer.wornGarmentsOf' },
  leggings: { summary: 'Sewn leggings warm the legs only while worn.',
    site: 'RECIPES.leggings retained needle; ITEMS.leggings garment; warmthFrom and Renderer.wornGarmentsOf' },
  foot_wraps: { summary: 'Crafted foot wraps warm the feet only when actually equipped.',
    site: 'RECIPES.foot_wraps; ITEMS.foot_wraps garment; warmthFrom and Renderer.wornGarmentsOf' },
  fibre_skirt: { summary: 'Bound plant fibres warm the hips only while worn.',
    site: 'RECIPES.fibre_skirt; ITEMS.fibre_skirt garment; warmthFrom and Renderer.wornGarmentsOf' },
  preserving: { summary: 'A drying rack makes meat and fish that spoil ten times more slowly.',
    site: 'BUILDINGS.drying_rack and RECIPES.dried_meat/dried_fish; Inventory.spoil reads their spoilTicks' },
  smoking: { summary: 'A rack beside a hearth makes smoked food that keeps longer than dried food.',
    site: 'RECIPES.smoked_meat/smoked_fish; order, craft and Brain require a physical hearth' },
  pemmican: { summary: 'Dried meat and fat become nourishing food for long journeys.',
    site: 'RECIPES.pemmican and ITEMS.pemmican; ordinary eating and ComarcaInventoryTransfer ration readers' },
  saltmaking: { summary: 'A salt pan at the sea edge, vessels and fire produce valuable salt.',
    site: 'BUILDINGS.salt_pan; RECIPES.salt; saltSourceNear and hearthNear; ordinary trade value' },
  salting: { summary: 'Salt keeps meat and fish longer than drying or smoking.',
    site: 'RECIPES.salted_meat/salted_fish; Inventory.spoil and ordinary food readers' },
  spear: {
    summary: 'A blade at the end of a shaft: harder blows, first strikes, and more fish when harpooned.',
    site: 'ActionSystem.doAttack, doHunt and doHarvest; RECIPES.spear',
  },
  bow: {
    summary: 'Meat from an animal that would have outrun you.',
    site: 'ActionSystem.doHunt, via weaponOf; RECIPES.bow',
  },
  leatherwork: {
    summary: 'Worked hide that turns a blow.',
    site: 'ActionSystem.doAttack, via protectionOf; RECIPES.hide_armour',
  },
  firemaking: {
    summary: 'Fire carried as warmth, and the idea that opens built household fire.',
    site: 'NeedsSystem.update via warmthFrom; TECH.firemaking opens the Fire web',
  },
  fireplace: { summary: 'A household hearth warms and lights the room and serves cooking and smoking.',
    site: 'BUILDINGS.fireplace; Light.hearthLight/hearthNear; NeedsSystem.update; stationKind hearth' },
  fat_lamp: { summary: 'A small stone lamp burns fat to light the household at night.',
    site: 'BUILDINGS.fat_lamp and RECIPES.fat_lamp; Light.fatLampLight' },
  cordage: {
    summary: 'A net and a carrying strap: more in one trip. And rope, to tie up somebody held down.',
    site: 'RECIPES.rope and rope_thatch; the equipped bundle in sim/core/Carry.ts; ActionSystem.doBind',
  },
  plant_lore: {
    summary: 'More from every bush and every fruiting tree, and a poisonous berry known on sight.',
    site: 'ActionSystem.doHarvest and doPickFruit, via forageYieldFactor; Macros.appealOf, via knowsPoisonous',
  },
  tracking: {
    summary: 'Game found further off, and slower to notice you.',
    site: 'Brain quarry search, and WildlifeSystem notice radius',
  },
  cooking: {
    summary: 'Cooked food goes further.',
    site: 'Macros.consumeFood, via nutritionFactor',
  },
  hafting: {
    summary: 'A hand axe, which halves the work of felling.',
    site: 'ActionSystem.doCraft and doChop',
  },
  clothing: {
    summary: 'Hide and fibre garments warm only their equipped body slot.',
    site: 'ITEMS garment slot; NeedsSystem.update via warmthFrom; Renderer.wornGarmentsOf',
  },
  pottery: {
    summary: 'Fired vessels, and a granary to keep a year in.',
    site: 'RECIPES.pot, and BuildingDef.requiresTech on the granary',
  },
  marking: {
    summary: 'A count you can point at, so an argument has something in it.',
    site: 'ActionSystem.doDiscuss, via tallyFactor',
  },
  writing: {
    summary: 'Cut a thing into stone and it outlives you. Read one and it is yours.',
    site: 'ActionSystem.doInscribe and doRead',
  },
  clay_tablet: {
    summary: 'A second, cheaper hand: holds two things, and perishes.',
    site: 'ActionSystem.doInscribe, choosing the form',
  },
  library: {
    summary: 'Records under one roof, and thinking goes better beside them.',
    site: 'BuildingDef.requiresTech on the library, and ActionSystem.doPonder',
  },
  stoneworking: {
    summary: 'More usable edge from every core struck.',
    site: 'ActionSystem.doHarvest, via forageYieldFactor',
  },
  carpentry: {
    summary: 'Jointed timber: the longhouse, and faster building.',
    site: 'BuildingDef.requiresTech on the longhouse, ActionSystem.doBuild, RECIPES.spade and Earth.digTool',
  },
  logboat: {
    summary: 'A hollowed timber hull carries its maker across fresh water and sheltered sea lanes.',
    site: 'canUseLogboat in sim/core/Raft.ts; World.sameLogboatRegion; MovementSystem boat routing; RECIPES.logboat',
  },
  fishing: {
    summary: 'More from every fishing spot, and food that keeps coming in winter.',
    site: 'ActionSystem.doHarvest, via forageYieldFactor',
  },
  basketry: {
    summary: 'Something to put it in: more carried home in one trip.',
    site: 'the equipped basket capacity in sim/core/Carry.ts; RECIPES.basket',
  },
  netting: {
    summary: 'A mesh instead of a point: far more from every fishing spot.',
    site: 'ActionSystem.doHarvest, via forageYieldFactor, when a net is in the pack',
  },
  snares: {
    summary: 'Small game caught while you were somewhere else.',
    site: 'Simulation.workTraps, via BUILDINGS.snare.yields',
  },
  fish_trap: {
    summary: 'The shore worked without anybody standing on it.',
    site: 'Simulation.workTraps, via BUILDINGS.fish_trap.yields',
  },
  grinding: {
    summary: 'Acorns and wild grain become food. The oak stops being timber and starts being a harvest.',
    site: 'BUILDINGS.quern, and RECIPES.meal and RECIPES.groats through RecipeDef.station',
  },
  farming: {
    summary: 'Ground broken and sown: a harvest where you left it, and grain that keeps.',
    site: 'BUILDINGS.field, and ActionSystem.doSow and doReap',
  },
  irrigation: {
    summary: 'Lead fresh water to nearby fields with a canal.',
    site: 'BUILDINGS.canal requires irrigation; Simulation.growCrops reads a completed canal carrying freshwater',
  },
  earthworks: {
    summary: 'A cut slows the crossing; a water moat is deep enough to stop walking through.',
    site: 'BUILDINGS.ditch, BUILDINGS.moat, BUILDINGS.mound and BUILDINGS.embankment require earthworks; city_walls also requires earthworks and opens BUILDINGS.city_wall; World.stepFactor reads raised and excavated height, World.sightBonusAt reads prominence, World.pitDepth and water fills read moat depth',
  },
  terracing: {
    summary: 'Level a hillside field with a cut and fill that carries topsoil downhill.',
    site: 'BUILDINGS.terrace requires terracing; ActionSystem.doEarthwork carries soil through Soil.strip and Soil.bury',
  },
  composting: {
    summary: 'The ground can be given back to. A field that lasts beyond the farmer.',
    site: 'BUILDINGS.compost_heap, Simulation.workHeaps, and ActionSystem.doSpread',
  },
  bone_working: {
    summary: 'Bone and sinew off every kill, and a point that throws further than flint.',
    site: 'ActionSystem.doHunt, RECIPES.bone_point / RECIPES.needle / RECIPES.antler_pick and Earth.digTool',
  },
  tailoring: {
    summary: 'A coat that fits. The largest single answer to cold anybody carries.',
    site: 'NeedsSystem, via warmthFrom, when a fur coat is in the pack',
  },
  atlatl: {
    summary: 'Reach on a throw: a strike landed from further off than an arm can cover.',
    site: 'ActionSystem.doHunt and doAttack, via weaponOf',
  },
  ochre: {
    summary: 'A record anybody can leave, and anybody who knows the picture can read.',
    site: 'INSCRIPTIONS.ochre, through InscriptionDef.literacy',
  },
  flute: {
    summary: 'Music. It answers loneliness for everybody in earshot, not only the player.',
    site: 'ActionSystem.doPlay',
  },
  herbalism: {
    summary: 'Tending the hurt: they mend far faster than waiting would have managed. Herbs ease a poisoning and draw out an infection.',
    site: 'ActionSystem.doTend, the only use the heal skill has ever had; Body.soothe and Body.dress',
  },
  chiefdom: {
    summary:
      'Rank. The head of a house is heeded across the whole camp, and a chief ' +
      'holds office half as long again.',
    site:
      'Authority.standingOver, the rank term; Leadership.chiefTermDays; ' +
      'BandSystem.directWork, where heads put people to work',
  },
  division_of_labour: {
    summary:
      'The idea of setting one person to one task. Jobs can be handed out at ' +
      'all, and a leader who has the knack of it is argued with less.',
    site: 'Simulation.assignJob, gate and compliance; BandSystem.assignJobs',
  },
  taming: {
    summary: 'An animal that follows you, and hunts better than you do alone.',
    site: 'ActionSystem.doTame, Animal.tamedBy, and WildlifeSystem.noticeRadius',
  },
  storytelling: {
    summary: 'A lesson lands more often, and a long evening carries an extra story.',
    site: 'KnowledgeSystem.teach, scaling the chance; SocialSystem.converse, the deep-talk bonus',
  },
  ground_stone: {
    summary: 'A polished axe and adze: a tree felled and a roof raised in a fraction of the swings.',
    site: 'Tech.axeFactor, read by ActionSystem.doChop and Progress.workProgressOf; Tech.buildFactor, when an adze is in the pack',
  },
  spinning: {
    summary: 'Fibre spun into thread — the material weaving turns into cloth.',
    site: 'RECIPES.thread, the ingredient RECIPES.cloth consumes',
  },
  weaving: {
    summary: 'Woven cloth: warmer than a bare hide, and the first thing worth trading for its own sake.',
    site: 'BUILDINGS.loom and RECIPES.cloth; NeedsSystem, via warmthFrom, when cloth is in the pack',
  },
  sickle: {
    summary: 'A hafted blade instead of bare hands: a field stripped in less of a day.',
    site: 'Tech.reapFactor, read by ActionSystem.doReap',
  },
  masonry: {
    summary: 'Coursed stone walls: the best roof anybody can raise with hand tools.',
    site: 'BUILDINGS.stone_house',
  },
  wattle_daub: {
    summary: 'A woven wall daubed over: faster to raise than a mud hut, and warmer for it.',
    site: 'BUILDINGS.wattle_hut',
  },
  calendar: {
    summary: 'Sowing timed to a tally instead of to guesswork: more off the same ground.',
    site: 'Tech.calendarFactor, read by ActionSystem.doReap',
  },
  arboriculture: {
    summary: 'Fruit trees planted near the camp: a stone set in the ground now, a crop in years.',
    site: 'ActionSystem.doPlant (the verb it unlocks); Tech.orchardFactor shortens the planting; Brain plant scorer',
  },
  stone_boiling: {
    summary: 'Bones boiled with hot stones into a broth: food made of what a carcass used to leave behind.',
    site: 'RECIPES.broth at the hearth; ITEMS.broth',
  },
  flatbread: {
    summary: 'Meal baked on the hearth stone into a flat cake: more nourishing than the meal, and no oven needed.',
    site: 'RECIPES.flatbread at the hearth; ITEMS.flatbread',
  },
  fire_hardened_spear: {
    summary: 'The spear hits harder, in a hunt and in a fight.',
    site: 'weaponPower in Tech.ts, read through weaponOf by ActionSystem.doHunt and doAttack',
  },
  sling: {
    summary: 'A one-handed weapon that reaches past the spear and hunts better: cheap, poor in a fight.',
    site: 'ITEMS.sling.weapon via weaponOf in ActionSystem.doHunt; RECIPES.sling',
  },
  sledge: {
    summary: 'A physical equipped sledge carries more and shortens snowy world journeys.',
    site: 'RECIPES.sledge; Carry.ts equipped container; world/Transport.ts journey policy',
  },
  pack_animals: {
    summary: 'A living tame pack animal carries a separate load and enables two-comarca journeys.',
    site: 'core/TransportAnimals.ts and Carry.ts; world/Transport.ts journey policy',
  },
  horse_riding: {
    summary: 'A living tame horse enables three-comarca journeys and faster scouting.',
    site: 'core/TransportAnimals.ts; world/Transport.ts and WorldState journey/scout policy',
  },
  sail: {
    summary: 'A physical sail fitted to a logboat enables sea routes between distant coasts.',
    site: 'RECIPES.sail; world/Transport.ts and WorldState journey routes',
  },
  the_wheel: {
    summary: 'A physical equipped cart carries more and halves land journey time.',
    site: 'the equipped cart capacity in sim/core/Carry.ts; RECIPES.cart; world/Transport.ts journey speed',
  },
  bread: {
    summary: 'Meal baked into bread: more nourishing than the meal it is made from, and it keeps as well.',
    site: 'BUILDINGS.oven and RECIPES.bread',
  },
  herding: {
    summary: 'A fenced herd: meat that breeds on its own, culled instead of hunted.',
    site: 'BUILDINGS.pen, via BuildingDef.herd; Simulation.workHerds',
  },
  kiln: {
    summary: 'A held heat that wastes less clay than an open fire: pottery for less.',
    site: 'BUILDINGS.kiln and RECIPES.kiln_pot',
  },
  well: {
    summary: 'Water away from the shore: a band is no longer tied to the water’s edge.',
    site: 'BUILDINGS.well, via BuildingDef.providesWater; ActionSystem.waterWithinReach and Brain.findWater',
  },
  dairying: {
    summary: 'Milk drawn from a living herd, never once culled for it.',
    site: 'BUILDINGS.pen, via BuildingDef.herd.byproducts; Simulation.workHerds',
  },
  wool: {
    summary: 'Fleece sheared rather than flax retted: cloth warmer for the same fire.',
    site: 'BUILDINGS.pen, via BuildingDef.herd.byproducts; RECIPES.wool_cloth; Tech.warmthFrom',
  },
  brewing: {
    summary: 'Beer: it answers loneliness for whoever drinks it, and for the band around them. And the feast: a store spent on the band, for renown.',
    site: 'RECIPES.beer; ActionSystem.doToast; ActionSystem.doFeast and doAttend (social/Feast.ts)',
  },
  dog: {
    summary: 'A tamed wolf that hears strangers and predators before you do, and hunts at your heel.',
    site: 'Fear.sightIntruders via Simulation.dogSight; WildlifeSystem.victimFor; WildlifeSystem.companionBonus',
  },
  city_walls: {
    summary: 'Earthworks made into a defended perimeter, with a gate left open.',
    site: 'BUILDINGS.city_wall uses EarthworkSpec.ring and gate; finished deep cuts block through the existing World.pitDepth rule',
  },
  redistribution: {
    summary: 'The chief\'s granary becomes the temple: the loyal store their surplus there, and the chief feasts the band from it.',
    site: 'social/Polity.ts templeOf and templePull; Brain store ranking; Feast.feastVenue and mayHostFeast',
  },
  accounting: {
    summary: 'Gifts to the temple written to the giver\'s credit, and debts the chief has heard of kept until paid.',
    site: 'Polity.recordContribution via ActionSystem.noteFoodStored; Simulation.hearComplaint marks Debt.recorded; Amends.pruneDebts; Simulation.keepDockets',
  },
  taxation: {
    summary: 'A share of every house\'s store, set by the government, carried to the temple; resented in proportion.',
    site: 'BandSystem.levyTaxes; ActionSystem.doRender; Polity.npcTaxRate, dueFrom and taxResentment; Simulation.setTaxRate',
  },
  law_code: {
    summary: 'A chief who judges by the law cannot dismiss a case for a favourite or shield their own, and a verdict is resented less.',
    site: 'Justice.judgeOwn, answerWeight and verdictGrudge; Simulation.hearComplaint and shame',
  },
  standing_army: {
    summary: 'The soldier: a job that drills instead of foraging, eats from the temple, and leads the war party.',
    site: 'JOBS.soldier; BandSystem.assignJobs; Simulation.assignJob; Brain spar and larder; Factions.warParty',
  },
  kingship: {
    summary: 'The chief reigns for life, and the office passes to the head of their house or their eldest child.',
    site: 'BandSystem.chooseChief via Polity.reignsForLife and heirOf',
  },
  charcoal: {
    summary: 'A fuel that burns hotter than wood: a charcoal pit to make it and furnace recipes that consume it.',
    site: 'BUILDINGS.charcoal_pit, RECIPES.charcoal and furnace smelting recipes',
  },
  native_copper: {
    summary: 'Copper found as metal, hammered cold: an awl that makes sewn goods faster, and a bead worth giving.',
    site: 'RECIPES.copper_awl and RECIPES.copper_pendant; ActionSystem.doCraft, via Tech.awlFactor; Brain gather, via Ore.wantedOreKinds',
  },
  mining: {
    summary: 'More from every flint outcrop, and the right to take ore out of a hill at all.',
    site: 'Tech.forageYieldFactor (flint and ore); Ore.canWork, read by ActionSystem.doHarvest, Simulation.order and ActionCatalog.nodeActions',
  },
  smelting: {
    summary: 'A furnace, and copper ingots out of ore and charcoal: the metal that is never found lying about.',
    site: 'BUILDINGS.furnace and RECIPES.smelt_copper; Ore.wantedOreKinds, which sends the smith to the seam',
  },
  bellows: {
    summary: 'The same furnace in less time and for the same charcoal, more metal out of the ore.',
    site: 'RECIPES.smelt_copper_bellows, declared ahead of RECIPES.smelt_copper so the scorer prefers it when known',
  },
  casting: {
    summary: 'A cast axe that fells and a cast dagger that cuts: the first tools that are not stone.',
    site: 'RECIPES.copper_axe (Tech.axeFactor, via AXE_TOOLS) and RECIPES.copper_dagger (weaponOf, via ITEMS.copper_dagger.weapon)',
  },
  alloying: {
    summary: 'Tin from its ore, and bronze from tin and copper: the stuff of the best tools and arms, and the reason to go looking for tin.',
    site: 'RECIPES.smelt_tin and RECIPES.alloy_bronze at the furnace; Ore.wantedOreKinds, which sends the smith to the tin',
  },
  bronze_tools: {
    summary: 'A bronze axe that fells, an adze that builds, a sickle that reaps and a spade that digs, each better than its stone.',
    site: 'Tech.axeFactor (AXE_TOOLS), buildFactor, reapFactor and Earth.digTool (DIG_TOOLS); RECIPES.bronze_*',
  },
  bronze_arms: {
    summary: 'A bronze sword, and a helm that turns a blow from the head, better in the hands of whoever knows how they are made.',
    site: 'weaponOf (ITEMS.bronze_sword.weapon); Tech.protectionOf and armourOf, via ItemDef.armourTech',
  },
  goldwork: {
    summary: 'A gold ornament: the highest value of anything a band can make, and a gift that raises a house.',
    site: 'RECIPES.gold_ornament; ItemDef.baseValue, read by gift, doSteal and Amends; Ore.wantedOreKinds',
  },
  bog_iron: {
    summary: 'Iron-bearing earth gathered from wet ground: the first step toward a bloomery.',
    site: 'RESOURCE_DEFS.iron_ore; Ore.canWork through ActionSystem.doHarvest, Simulation.order and ActionCatalog.nodeActions',
  },
  bloomery: {
    summary: 'Air driven through iron ore and charcoal turns the furnace charge into a bloom the smith can work.',
    site: 'RECIPES.smelt_iron at BUILDINGS.furnace; Ore.wantedOreKinds follows iron ore and charcoal to their sources',
  },
  forging: {
    summary: 'A stone anvil and hammer work the slag out of the bloom, leaving wrought iron.',
    site: 'BUILDINGS.anvil and RECIPES.forge_iron',
  },
  carburising: {
    summary: 'Charcoal hardens wrought iron into steel; its sword has the best edge in the game.',
    site: 'RECIPES.carburise_steel and RECIPES.steel_sword; ITEMS.steel_sword.weapon via weaponOf in ActionSystem.doHunt and doAttack',
  },
  iron_tools: {
    summary: 'Wrought-iron tools speed felling, building and reaping; the spade digs six times as fast as a stick.',
    site: 'Tech.axeFactor (AXE_TOOLS), buildFactor, reapFactor and Earth.digTool (DIG_TOOLS); RECIPES.iron_*',
  },
  ploughshare: {
    summary: 'An iron plough pulled by two available heads from a nearby pen improves the harvest from that sowing.',
    site: 'RECIPES.iron_plough; ActionSystem.doSow leases a live team and Crop.ploughYieldFactor persists through harvest',
  },
  trade: {
    summary: 'A fairer bargain: what changes hands is weighed by what it is worth, not just by feel.',
    site: 'ActionSystem.doTrade, via ItemDef.baseValue',
  },
};

/**
 * How strong a technology is in one person's hands.
 *
 * Three answers, not two: nothing at all, half of it while the design is still
 * an untested prototype, and one or more once it has been proven and refined.
 *
 * Every effect goes through this one function rather than asking
 * `knownTech.has(...)` at the point of use. There were six such call sites
 * before this existed, and every one of them would have had to learn about
 * prototypes and refinement separately; one function learns instead.
 *
 * **This is pure and must stay pure.** It is called from the renderer, the HUD
 * and the action catalogue as well as from the simulation, so a draw from an
 * `RNG` in here would make what the world does depend on how often it was
 * drawn — which is exactly why an untested prototype returns a fixed reduced
 * power and the roll that proves or breaks it happens once a day in
 * `KnowledgeSystem` instead.
 *
 * Refinement lives on the *knower*, not on the object: a fine axe in a novice's
 * hand is just an axe. That is a deliberate trade for keeping per-unit quality
 * out of `Inventory`'s stacks, which are a plain id-to-count map and are relied
 * on as one nearly everywhere.
 */
/**
 * The best weapon in somebody's pack, and what it is worth to them.
 *
 * Scaled by `techPower`, so the same spear is worth more to whoever went on
 * improving the design — the trade-off recorded at the top of this file, that a
 * fine spear handed to a novice is just a spear, because refinement lives on the
 * knower rather than on the object.
 *
 * `forHunt` picks by a different measure, because a bow is a far better answer
 * to a deer than to a neighbour and a hand axe is the reverse.
 */
export function weaponOf(
  person: Person,
  forHunt: boolean,
  equippedOnly = false,
  quarry: Species | null = null,
): { damage: number; reach: number; hunt: number; power: number } | null {
  const itemId = weaponItemOf(person, forHunt, equippedOnly, 2, quarry);
  const weapon = itemId ? ITEMS[itemId]?.weapon : null;
  if (!weapon) return null;
  return {
    damage: weapon.damage,
    reach: weapon.reach,
    hunt: weapon.hunt,
    power: weaponPower(person, weapon.tech as Tech),
  };
}

/** Physical ammunition consumed by a successful hunting strike, if any. */
export function weaponAmmoItem(itemId: string | null): string | null {
  return itemId === null ? null : ITEMS[itemId]?.weapon?.ammo ?? null;
}

/**
 * How strong a weapon's design is in this person's hands: `techPower`, and for
 * the spear one factor more, the fire-hardened tip (M15 phase 13d). The single
 * term both `weaponOf` and `weaponItemOf` read, so `doHunt` and `doAttack` agree
 * about the spear with no edit of their own. For somebody who lacks the node it
 * is exactly `techPower` (`scaled` is `1 + 0 * ...`, and `x * 1` is `x`), so a
 * world that has not found it behaves as it did.
 */
export const HARDENED_SPEAR = 1.25;
export function weaponPower(person: Person, tech: Tech): number {
  const power = techPower(person, tech);
  return tech === 'spear' ? power * scaled(person, 'fire_hardened_spear', HARDENED_SPEAR) : power;
}

/** The item selected by `weaponOf`, exposed so the action system can fit it. */
export function weaponItemOf(
  person: Person,
  forHunt: boolean,
  equippedOnly = false,
  maxHands: 1 | 2 = 2,
  quarry: Species | null = null,
): string | null {
  let best: { item: string; worth: number } | null = null;
  const equipped = equippedOnly
    ? new Set(['left', 'right'].map(slot => person.equipment[slot as 'left' | 'right']?.item).filter(Boolean))
    : null;
  for (const [itemId, count] of person.inventory.entries()) {
    if (count <= 0 || (equipped && !equipped.has(itemId))) continue;
    const weapon = ITEMS[itemId]?.weapon;
    if (!weapon || ITEMS[itemId]!.hand.hands > maxHands) continue;
    // The sling's short stone is useful for hare-sized quarry only. Keep this
    // filter at the choice point so it cannot win over a spear for a deer/boar.
    if (forHunt && itemId === 'sling' && quarry !== null && quarry !== 'hare') continue;
    const power = weaponPower(person, weapon.tech as Tech);
    if (power <= 0) continue;
    const worth = (forHunt ? weapon.hunt : weapon.damage) * power;
    if (best === null || worth > best.worth) best = { item: itemId, worth };
  }
  return best?.item ?? null;
}

/**
 * How much of a blow on this part of the body the best available armour turns
 * aside, 0 to 1. Wearable garments must be fitted; legacy non-garment armour
 * retains its inventory reader. Only the best piece counts for a part: two
 * cuirasses are not twice the protection.
 */
export function protectionOf(person: Person, part: BodyPart): number {
  let best = 0;
  for (const [itemId, count] of person.inventory.entries()) {
    if (count <= 0) continue;
    const def = ITEMS[itemId];
    // Carrying a coat is not wearing it. Non-garment armour keeps its existing
    // inventory reader; wearable armour contributes only from its body slot.
    const worn = def?.garment ? person.equipment[def.garment.slot] : undefined;
    const units = def?.garment ? person.inventory.garmentUnitsOf(itemId) : [];
    const wornUnit = worn && def?.garment
      ? units.find(unit => unit.unitId === worn.unitId) ?? (worn.unitId === undefined ? units[0] : undefined)
      : undefined;
    if (def?.garment && (worn?.item !== itemId || !wornUnit)) continue;
    const covers = def?.protects?.[part];
    if (covers === undefined) continue;
    // M15 phase 37: "`armourOf` finally goes through `techPower`". A garment that
    // names the technique behind it (`armourTech`) turns aside more in the hands
    // of somebody who knows how it was made and kept refining it, and still
    // turns aside most of its worth for anybody: a helm taken off a corpse is a
    // helm. Garments that name none keep their number exactly, so no existing
    // world moves.
    const fit = def?.armourTech === undefined ? 1 : armourFit(person, def.armourTech as Tech);
    const worth = covers * fit * (def?.garment ? wornUnit!.wear : 1);
    if (worth > best) best = worth;
  }
  return best;
}

/**
 * How well a person's knowledge fits a garment of this technique: three
 * quarters for a stranger to it, about nine tenths for somebody still proving
 * the design, and full worth and more as it is refined (never past 1.35, which
 * keeps the dearest garment under 1 - nobody is made unhurtable).
 */
export function armourFit(person: Person, tech: Tech): number {
  const power = techPower(person, tech);
  return power > 0 ? 0.75 + 0.25 * Math.min(power, 2.4) : 0.75;
}

/**
 * The same, averaged over where blows land: what a blow whose part is not yet
 * known can be expected to lose. For callers with no part to hand.
 */
export function armourOf(person: Person): number {
  let mean = 0;
  for (const part of BODY_PARTS) mean += strikeShare(part) * protectionOf(person, part);
  return mean;
}

export function techPower(person: Person, tech: Tech): number {
  if (person.knownTech.has(tech)) {
    return 1 + (person.techLevel.get(tech) ?? 0) * REFINEMENT_STEP;
  }
  // An unproven design still does something, because it has to be used for
  // anyone to find out whether it works. A prototype nobody can use is not a
  // prototype, it is a delay.
  const idea = person.ideas.find(candidate => candidate.tech === tech);
  if (!idea) return 0;
  if (idea.stage === 'prototyped') return PROTOTYPE_POWER;
  // A practice has nothing to build, so the moment there is enough of an idea
  // to try is the moment it starts working — clumsily, at the same half
  // strength a built prototype gets, and for exactly the same reason: the
  // world has to use the thing to find out whether it is any good.
  //
  // Without this, two practices could never be tried at all. `tend` is offered
  // only to somebody with `techPower('herbalism') > 0` and `tame` only with
  // `techPower('taming') > 0`, so the one action that counts as trying each of
  // them out was locked behind having already finished trying it out.
  if (TECH[tech].kind === 'practice' &&
      idea.stage === 'researching' && idea.insight >= PROTOTYPE_AT) {
    return PROTOTYPE_POWER;
  }
  return 0;
}

/**
 * Scales a bonus by how well its holder knows the technology behind it.
 *
 * Exported rather than kept private to this file once `KnowledgeSystem.teach`
 * needed the same "no effect at 0, `full` at a proven design, more past it
 * with refinement" curve for `storytelling`. Reusing it there is the point:
 * a second copy of `1 + (full - 1) * techPower` is how the two would drift
 * out of step with what "half-learned" means everywhere else in the game.
 */
export function scaled(person: Person, tech: Tech, full: number): number {
  return 1 + (full - 1) * techPower(person, tech);
}

/**
 * Multiplier on what a harvest yields.
 *
 * Keyed on the node kind rather than the skill because flint and berries are
 * both gathered with different knowledge behind them, and `ResourceNode.def`
 * already distinguishes them.
 */
export function forageYieldFactor(person: Person, nodeKind: string): number {
  // M15 phase 37: a mine gives more flint than the surface does, and is the
  // only way into the ores. Native copper is picked up whole and needs only the
  // eye for it. `scaled` is 1 for anybody who lacks the node.
  if (nodeKind === 'flint') return scaled(person, 'stoneworking', 1.5) * scaled(person, 'mining', 1.25);
  if (nodeKind === 'native_copper') return scaled(person, 'native_copper', 1.3);
  if (nodeKind === 'gold') return scaled(person, 'goldwork', 1.3);
  if (nodeKind === 'copper_ore' || nodeKind === 'tin_ore' || nodeKind === 'iron_ore') return scaled(person, 'mining', 1.5);
  // A net multiplies a fishing spot rather than replacing the spear, and it is
  // gated on *carrying* one as well as on knowing how to make one. Both halves
  // matter: knowledge alone would make the recipe pointless, and the item alone
  // is the `handaxe` bug — a tool that works identically in the hands of
  // somebody who could not have made it, and that refinement never improves.
  if (nodeKind === 'fish') {
    const net = person.inventory.has('net') ? scaled(person, 'netting', 1.7) : 1;
    return scaled(person, 'fishing', 1.5) * net;
  }
  return scaled(person, 'plant_lore', 1.3);
}

/**
 * Multiplier on how much a person can carry at once.
 *
 * Cordage is the strap and applies always; the basket has to be in the pack.
 * See the note in `forageYieldFactor` on why both gates are there.
 */
export function carryFactor(person: Person): number {
  const basket = person.inventory.has('basket') ? scaled(person, 'basketry', 1.3) : 1;
  // M11 phase 10: `the_wheel`'s cart, on the same double gate as the basket
  // and the net. The plan's table also credits it with speed on `doHaul`, but
  // nothing in this game slows a laden walker down in the first place — there
  // is no ladenness penalty for a cart to answer — so claiming one here would
  // be a comment asserting a mechanism that does not exist. Capacity alone is
  // the honest half of the historical claim.
  const cart = person.inventory.has('cart') ? scaled(person, 'the_wheel', 1.5) : 1;
  return scaled(person, 'cordage', 1.25) * basket * cart;
}

/** Multiplier on the nutrition of anything eaten. */
export function nutritionFactor(person: Person, itemId?: string): number {
  return itemId === 'roast_meat' || itemId === 'roast_fish'
    ? scaled(person, 'cooking', 1.35) : 1;
}

/** Multiplier on how fast building work goes. */
export function buildFactor(person: Person): number {
  // M11 phase 10: `ground_stone`'s second tool, double-gated on carrying an
  // adze the same way the basket and the net already are — knowing how to
  // grind one is not enough, and an adze in the hands of somebody who could
  // not have made it is the `handaxe` bug one node along.
  const adze = person.inventory.has('adze') ? scaled(person, 'ground_stone', 1.2) : 1;
  // M15 phase 37: a bronze adze, on the same double gate. One adze swings at a
  // time, so the better of the two counts and the two do not stack.
  const bronze = person.inventory.has('bronze_adze') ? scaled(person, 'bronze_tools', 1.45) : 1;
  // A wrought-iron adze is the next shared-tool tier; one held adze does the work.
  const iron = person.inventory.has('iron_adze') ? scaled(person, 'iron_tools', 1.5) : 1;
  return scaled(person, 'carpentry', 1.3) * Math.max(adze, bronze, iron);
}

/**
 * Multiplier on the work required to fell a tree, read by `ActionSystem.doChop`
 * and mirrored in `Progress.workProgressOf` so the progress bar never lies to
 * whoever is holding the axe.
 *
 * `hafting` used to be tested by `inventory.has('handaxe')` alone, unscaled by
 * `techPower` — the exact defect `m8_plan_the_ages.md` names under "three
 * repairs to make while passing", left until `ground_stone` gave the bug a
 * second axe to double it. A person picks the better of the two they are
 * carrying rather than stacking them, because two axes do not fell a tree
 * twice as fast — only one is swinging.
 */
export function axeFactor(person: Person, equippedOnly = false): number {
  let best = 1;
  for (const axe of AXE_TOOLS) {
    if (person.inventory.has(axe.item) && (!equippedOnly || equippedItem(person, axe.item))) {
      best = Math.min(best, scaled(person, axe.tech, axe.full));
    }
  }
  return best;
}

/**
 * Every axe, worst first, with the technique behind it and the share of the
 * felling work it leaves (`scaled`'s `full`). One table where there were two
 * hand-written branches, because the metal tier adds two more (M15 phase 37)
 * and four copies of one idea is how four answers drift apart. **Each `full` has
 * to keep `scaled` positive at that technique's `maxRefinement`** — see the note
 * on `ground_stone` — and a test walks the table to prove it.
 */
export const AXE_TOOLS: readonly { item: string; tech: Tech; full: number }[] = [
  { item: 'handaxe', tech: 'hafting', full: 0.5 },
  { item: 'stone_axe', tech: 'ground_stone', full: 0.35 },
  { item: 'copper_axe', tech: 'casting', full: 0.3 },
  { item: 'bronze_axe', tech: 'bronze_tools', full: 0.25 },
  // M15 phase 40e: refined iron edges leave less work than even the bronze axe.
  { item: 'iron_axe', tech: 'iron_tools', full: 0.24 },
];

/** The strongest axe present, optionally limited to what is actually in hand. */
export function axeItemOf(person: Person, equippedOnly = false): string | null {
  let best: { item: string; factor: number } | null = null;
  for (const axe of AXE_TOOLS) {
    if (!person.inventory.has(axe.item) || (equippedOnly && !equippedItem(person, axe.item))) continue;
    const factor = scaled(person, axe.tech, axe.full);
    // Strictly smaller: a tie stays with the earlier, humbler axe, as it did.
    if (best === null || factor < best.factor) best = { item: axe.item, factor };
  }
  return best?.item ?? null;
}

function equippedItem(person: Person, itemId: string): boolean {
  return person.equipment.left?.item === itemId || person.equipment.right?.item === itemId;
}

/**
 * Multiplier on the work required to bring in a ripe field, read by
 * `ActionSystem.doReap`. The same double gate as `axeFactor`: `sickle` alone
 * teaches nothing about stripping a field by hand.
 */
export function reapFactor(person: Person): number {
  const flint = person.inventory.has('sickle') ? scaled(person, 'sickle', 0.6) : 1;
  // M15 phase 37: the bronze sickle, the better of the two (a smaller number is
  // less work). `full` 0.45 stays positive at `bronze_tools`' one refinement step.
  const bronze = person.inventory.has('bronze_sickle') ? scaled(person, 'bronze_tools', 0.45) : 1;
  // The iron edge takes still less work than bronze; whichever sickle is best wins.
  const iron = person.inventory.has('iron_sickle') ? scaled(person, 'iron_tools', 0.4) : 1;
  return Math.min(flint, bronze, iron);
}

/**
 * Multiplier on what a harvest yields, read by `ActionSystem.doReap` beside
 * `techPower('farming')`. `calendar` is a practice — there is nothing to
 * carry, unlike `sickle` — so this has no item gate.
 */
export function calendarFactor(person: Person): number {
  return scaled(person, 'calendar', 1.2);
}

/**
 * Multiplier on the work of setting a tree, read by `ActionSystem.doPlant`.
 * A practice with no item gate, like `calendarFactor`: an orchardist who has
 * refined the knack plants faster, and one who has only the idea plants slower
 * by nothing at all, because `scaled` is 1 for anybody who does not know it.
 */
export function orchardFactor(person: Person): number {
  return scaled(person, 'arboriculture', 0.7);
}

/**
 * Multiplier on an argument's chance of getting somewhere.
 *
 * What tallies buy. Two people disagreeing about whether the store will last
 * the winter are guessing; two people with a knotted cord between them are
 * having a different conversation, and one of them can be shown to be wrong.
 */
export function tallyFactor(person: Person): number {
  return scaled(person, 'marking', 1.25);
}

/** How far a hunter will look for a quarry, as a multiple of sight radius. */
export function quarryReachFactor(person: Person): number {
  return scaled(person, 'tracking', 1.6);
}

/**
 * Multiplier on the range at which an animal notices this person. Lower is
 * better, so a tracker shrinks it.
 */
export function stealthFactor(person: Person): number {
  return scaled(person, 'tracking', 0.75);
}

/**
 * The recipes an awl speeds: everything stitched. A bone needle is for sewing
 * a coat and a copper awl is for piercing the hide first, so the awl is read by
 * the leather and fur recipes and by nothing else.
 */
export const SEWN_RECIPES: ReadonlySet<string> = new Set(['hide_armour', 'hide_bag', 'fur_coat']);

/**
 * Multiplier on the work of a stitched recipe, read by `ActionSystem.doCraft`.
 * The double gate every carried tool here follows: carrying a copper awl and
 * knowing how one is made, and `scaled` is 1 for anybody who does not.
 */
export function awlFactor(person: Person, recipeId: string): number {
  if (!SEWN_RECIPES.has(recipeId) || !person.inventory.has('copper_awl')) return 1;
  return scaled(person, 'native_copper', 0.7);
}

/** Personal insulation and an owned flame; knowing a fuel never creates heat. */
export function warmthFrom(person: Person, omitGarmentId?: string): number {
  const torch = torchInHand(person) ? 0.2 : 0;
  let unwarmed = 1 - torch;
  for (const slot of GARMENT_SLOTS) {
    const worn = person.equipment[slot];
    const garment = worn ? ITEMS[worn.item]?.garment : undefined;
    const units = worn && garment ? person.inventory.garmentUnitsOf(worn.item) : [];
    const unit = worn && garment
      ? units.find(candidate => candidate.unitId === worn.unitId) ??
        (worn.unitId === undefined ? units[0] : undefined)
      : undefined;
    const warmth = worn && worn.item !== omitGarmentId && garment?.slot === slot &&
      unit
      ? garment.warmth * unit.wear
      : 0;
    unwarmed *= 1 - Math.max(0, Math.min(1, warmth));
  }
  return 1 - unwarmed;
}

/** Visible standing from exact physical garment units currently worn. */
export function wornGarmentStatus(person: Person): number {
  let status = 0;
  for (const slot of GARMENT_SLOTS) {
    const worn = person.equipment[slot];
    const def = worn ? ITEMS[worn.item]?.garment : undefined;
    if (!worn || !def || def.slot !== slot) continue;
    const unit = person.inventory.garmentUnitsOf(worn.item).find(candidate => candidate.unitId === worn.unitId);
    if (unit) status += unit.status ?? def.status ?? 0;
  }
  return status;
}

// ---------------------------------------------------------------------------
// Eras
// ---------------------------------------------------------------------------

/**
 * Eras, named by the archaeological period they correspond to.
 *
 * `heldBy` is the fraction of living adults who must know *all* of the listed
 * techs. Fractions rather than counts because an era is about a society, and
 * because it lets the world fall back down the list when a generation dies
 * badly — which is the whole reason to model it this way.
 *
 * ## Why the real period names, and not "the Age of Fire"
 *
 * The ladder used to read stone → fire → hearth → tools → craft → building:
 * evocative, invented, and saying nothing true. The project owner asked for the
 * real archaeological periods, and the evocative line each rung already had
 * survives as its `description`, which is where it was always doing its work.
 * The rungs are now the same vocabulary as `TechDef.age`, so the period the HUD
 * names and the ring the tech web draws a node on are the same word.
 *
 * ## The Neolithic rung, and why it waited
 *
 * A rung whose `needs` name a technology nobody can learn is a rung no world
 * can ever reach — declared content that does nothing, which is the defect
 * this project checks for in `techs-have-effects` — so the Neolithic rung
 * waited for `farming`, `herding` and `masonry`, the last of which landed in
 * M11 phase 10's third commit. `eras-name-only-real-technologies` is what
 * would have caught it arriving early.
 *
 * Everything above the Neolithic is still planned rather than built — see
 * `docs/m8_plan_the_ages.md` — and stays off this ladder for the same reason.
 *
 * ## Two deliberate departures from the table in the plan
 *
 * **A Middle Palaeolithic rung**, which the plan's table did not have. Without
 * it, a band that has carried fire for three generations is still reported as
 * Lower Palaeolithic, and the one rung a world reliably climbs in a twelve-day
 * run would have stopped existing. Habitual, controlled fire is the textbook
 * marker of the period, so the rung is honest as well as useful.
 *
 * **The Mesolithic asks for `netting` where the plan asked for `preserving`**,
 * because preserving was held back when this era contract was pinned. M15
 * now supplies actual drying, but default spoilage activation still awaits
 * measurement. Keep the existing era gate until that separate activation.
 */
export interface EraDef {
  /** One of `AGES`: the ladder and `TechDef.age` share a vocabulary. */
  id: AgeId;
  label: string;
  needs: Tech[];
  heldBy: number;
  description: string;
}

/**
 * The rungs, without their labels: the label is `AGE_LABELS[id]` and is written
 * once, in the period list, rather than twice here.
 */
const ERA_LADDER: Omit<EraDef, 'label'>[] = [
  {
    id: 'lower_palaeolithic', needs: [], heldBy: 0,
    description: 'Flint, sticks and what the land offers.',
  },
  {
    id: 'middle_palaeolithic', needs: ['firemaking'], heldBy: 0.35,
    description: 'Warmth that travels, and the night pushed back.',
  },
  {
    id: 'upper_palaeolithic',
    needs: ['firemaking', 'cooking', 'hafting', 'clothing'], heldBy: 0.35,
    description: 'Fire carried, hide sewn, and a winter night that can be survived.',
  },
  {
    id: 'mesolithic',
    needs: ['firemaking', 'cooking', 'hafting', 'clothing', 'fishing', 'netting', 'bow'],
    heldBy: 0.3,
    description:
      'The bow, the net and the snare — food you go and take rather than food ' +
      'you find.',
  },
  {
    id: 'neolithic',
    needs: [
      'firemaking', 'cooking', 'hafting', 'clothing', 'fishing', 'netting', 'bow',
      'farming', 'herding', 'pottery', 'masonry',
    ],
    // The same 0.3 as the Mesolithic, per the plan's own table — not raised
    // for having four more technologies in the list. `heldBy` asks what
    // fraction of adults hold *every* listed technology, so a longer list is
    // already harder to satisfy at an unchanged fraction; compounding that
    // with a higher bar as well would make the Neolithic much harder to enter
    // than the rung below it for reasons that have nothing to do with how
    // widely spread the knowledge needs to be.
    heldBy: 0.3,
    description:
      'Seed saved from one year to sow the next, and a herd that comes back ' +
      'on its own legs. The band stops moving to the food.',
  },
  // M15 phase 37: the two rungs the metal tier makes reachable. A rung whose
  // needs name something nobody can learn is a rung no world can reach, which is
  // why these waited for the nodes; now every name below is a real, learnable
  // technology. `heldBy` is lower than the rungs below (0.15 against 0.3) and
  // that is not a softening: a metal-working people is a few smiths among many,
  // and a bar of three in ten adults would ask for a smith in every household.
  {
    id: 'chalcolithic',
    needs: [
      'firemaking', 'cooking', 'hafting', 'clothing', 'fishing', 'netting', 'bow',
      'farming', 'herding', 'pottery', 'masonry',
      'native_copper', 'smelting', 'casting',
    ],
    heldBy: 0.15,
    description:
      'Copper out of green rock: a furnace, a mould and an axe that is metal. ' +
      'The first people to have a smith.',
  },
  {
    id: 'bronze',
    needs: [
      'firemaking', 'cooking', 'hafting', 'clothing', 'fishing', 'netting', 'bow',
      'farming', 'herding', 'pottery', 'masonry',
      'native_copper', 'smelting', 'casting', 'alloying', 'bronze_tools',
    ],
    heldBy: 0.15,
    description:
      'Tin in the copper, and the tools of the whole band made of it. The tin ' +
      'is far away, and everything that follows is about getting it.',
  },
  {
    id: 'iron',
    needs: [
      'firemaking', 'cooking', 'hafting', 'clothing', 'fishing', 'netting', 'bow',
      'farming', 'herding', 'pottery', 'masonry',
      'native_copper', 'smelting', 'casting', 'alloying', 'bronze_tools', 'bog_iron', 'bloomery', 'carburising', 'iron_tools',
    ],
    heldBy: 0.15,
    description: 'Iron-bearing earth, the first step toward a bloomery.',
  },
];

export const ERAS: EraDef[] = ERA_LADDER.map(rung => ({ ...rung, label: AGE_LABELS[rung.id] }));

/**
 * Era ids in order, so a change can be reported as a gain or a loss.
 *
 * Derived from `ERAS` rather than written out again: the hand-written copy that
 * used to live in `Simulation` was a second list that nothing kept in step, and
 * an era missing from it would have been silently reported as a loss.
 */
export const ERA_ORDER: string[] = ERAS.map(era => era.id);

/** The furthest era whose conditions the living population currently meets. */
export function eraFor(holdersByTech: Map<Tech, number>, adults: number): EraDef {
  if (adults === 0) return ERAS[0]!;
  let best = ERAS[0]!;
  for (const era of ERAS) {
    const met = era.needs.every(tech => (holdersByTech.get(tech) ?? 0) / adults >= era.heldBy);
    if (met) best = era;
  }
  return best;
}

/** True if `known` contains everything `tech` is built on. */
export function prerequisitesMet(tech: Tech, known: ReadonlySet<string>): boolean {
  return TECH[tech].requires.every(required => known.has(required));
}

/**
 * Techs whose prerequisites are met but which are not known yet.
 *
 * **This is no longer how discovery picks anything.** Conception used to draw
 * uniformly from this list; since M6b phase 2 it needs a spark as well, and
 * `KnowledgeSystem.conceivable` is the function that answers "what could occur
 * to this person right now". What survives here is the *understanding* half of
 * the question, which is what the acyclicity test walks the graph with: start
 * knowing nothing, keep taking whatever has become reachable, and anything a
 * cycle encloses is left over at the end.
 */
export function reachableFrom(known: ReadonlySet<string>): Tech[] {
  return TECHS.filter(tech => !known.has(tech) && prerequisitesMet(tech, known));
}
