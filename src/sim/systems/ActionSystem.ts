import { canUseBoat, sameBoatRouteFor } from '../core/Raft.ts';
import { saltSourceNear } from '../core/Preservation.ts';
import { edgeOfTile } from '../world/ComarcaNeighbour.ts';
import type { ComarcaTravel } from '../world/ComarcaTravel.ts';
/**
 * Executes whatever action was chosen: walk there, then do the thing.
 *
 * Actions are deliberately short. Long plans go stale in a world where someone
 * else may have eaten the berries first, so a person commits only until the
 * next think tick, at which point the brain re-scores from current reality.
 *
 * The social actions all follow one shape — close the distance, then act, then
 * emit an event — because the event is the whole point. Nothing here writes a
 * reputation number; it announces what happened and lets everyone who saw it
 * draw their own conclusions.
 */
import type { Person } from '../entities/Person.ts';
import type { GarmentUnit } from '../entities/Item.ts';
import { dress, needsTending, partWord, poisonGrade, soothe, KNOCKOUT_AT, strikePart, wound } from '../entities/Body.ts';
import { WORK_ACTIONS } from '../entities/Job.ts';
import { canWalk, isNursling } from '../entities/LifeStage.ts';
import { blowFactor, fightsBack, tooHeavyForHer } from '../entities/Pregnancy.ts';
import { feederRole, starvingInCare } from '../ai/Feeding.ts';
import {
  homeForMother, mayNurse, NURSE_TICKS, NURSING_HUNGER, NURSING_HUNGER_RELIEF, NURSING_THIRST, NURSING_THIRST_RELIEF,
} from '../ai/Nursing.ts';
import type { Household } from '../entities/Household.ts';
import type { ResourceNode } from '../entities/ResourceNode.ts';
import type { World } from '../core/World.ts';
import { perceivedFatigue } from '../core/Circadian.ts';
import { Arrival, ARRIVAL_RADIUS, type MovementSystem } from './MovementSystem.ts';
import { hasRoomFor } from '../ai/Occupancy.ts';
import { isUnderRoof } from './LifeSystem.ts';
import { companionBonus, rememberHurt } from './WildlifeSystem.ts';
import type { SpatialHash } from '../core/SpatialHash.ts';
import type { SocialSystem } from '../social/SocialSystem.ts';
import {
  isTrap, isHeap, isHerd, isWell, isStructure, isStationFor, type Building,
} from '../entities/Building.ts';
import { SOW_SEED, SPREAD_LOAD, SOW_TICKS, REAP_TICKS, harvestYield } from '../entities/Field.ts';
import { activeDraftLease, availableDraftHeads, claimDraftTeam, findDraftPen, hasBusyDraftPen, reservedDraftHeads, hasSeedContainer } from './Draft.ts';
import { COMPOST_ORGANIC } from '../core/Soil.ts';
import { CUT_ABOVE, CUT_BITE, CUT_FLOOR, THATCH_PER_HEIGHT } from '../core/Grass.ts';
import { DIG_TICKS, canDigBankMud, DIG_TO, EARTH_UNIT, LIFT, PILE_TICKS, PILE_TO, TOPSOIL_ITEMS, digTool, digToolFailure, earthworkWorkRefusal, liftKind } from '../core/Earth.ts';
import { BORROW_DEPTH, borrowTile, pendingTiles, spoilTile, standingFor, standingForRim, type EarthworkTile } from '../entities/Earthwork.ts';
import { SNOW_BURY_AT } from '../core/Snow.ts';
import type { Tree, TreeSpecies } from '../entities/Tree.ts';
import { PLANT_TICKS, plantable, plantingRefusal } from '../entities/Orchard.ts';
import type { Animal } from '../entities/Animal.ts';
import type { ItemPile } from '../entities/ItemPile.ts';
import type { KnowledgeSystem } from './KnowledgeSystem.ts';
import type { Relationship, RelationshipGraph } from '../social/Relationships.ts';
import type { BandRelations } from '../social/BandRelations.ts';
import { menaceOver } from '../social/Authority.ts';
import {
  CONVERSATION_MODES, chooseMode, meetingOfMinds, modeAllowed, type ConversationMode,
} from '../social/Conversation.ts';
import type { RNG } from '../core/RNG.ts';
import { ITEMS } from '../entities/Item.ts';
import { animalBlow } from '../entities/AnimalAttack.ts';
import { claimTransportAnimal } from '../core/TransportAnimals.ts';
import { canTake, equipContainer, itemCapacityFor, pickupRefusal, reconcileCarry, reconcileGarmentEquipment, stow } from '../core/Carry.ts';
import {
  changeGarment, equipFor as fitToolForAction, equipItemInSlot, manualEquipRefusal,
  manualEquipSlot, manualUnequipRefusal, manualUnequipSlot, unequipItemFromSlot,
  manualGarmentRefusal, planGarmentMending,
  planHideDressing, hideDressingReasonText, planGarmentDye, garmentDyeReasonText,
  type ToolAction, type ManualGarmentVerb,
} from '../core/ToolEquipment.ts';
import { RECIPES, hasIngredients, ingredientsFor, recipeTechPower } from '../entities/Recipe.ts';
import {
  INSCRIPTIONS, type Inscription, type InscriptionDef, type InscriptionForm,
} from '../entities/Inscription.ts';
import type { CarryConfig, ChildhoodConfig, MotivationConfig, NeedsConfig } from '../core/Config.ts';
import { telemetry } from '../core/Telemetry.ts';
import { recordBlowVictimState } from '../social/ViolenceDiagnostics.ts';
import { bestFoodFor, consumeFood, consumeFoodAtSource, knowsPoisonous } from '../core/Macros.ts';
import { expectedFood } from '../ai/Beliefs.ts';
import { withdrawableLarderFood } from '../ai/LarderFood.ts';
import {
  TECH, awlFactor, axeFactor, buildFactor, calendarFactor, forageYieldFactor,
  orchardFactor, prerequisitesMet, reapFactor, tallyFactor, techPower,
  workableIdea as chooseWorkableIdea, weaponOf, weaponItemOf, weaponAmmoItem, armourOf, protectionOf, type Tech,
} from '../knowledge/Tech.ts';
import { MAX_IDEAS, PROTOTYPE_AT, type Idea } from '../knowledge/Synthesis.ts';
import { hasFellingAxe } from '../knowledge/Felling.ts';
import { mayUse, type PropertyUse } from '../social/Property.ts';
import {
  caughtOffender, usingPropertyOf, isHeld, isBound, noteCall, INTERVENABLE,
  RESTRAIN_TICKS, HOLD_TICKS, HOLD_RENEW, HOLD_FOR_ROPE, CALL_TICKS, BIND_TICKS, BOUND_TICKS,
  PATROL_LINGER, GUARD_REASSURES, assailantOf, UNDER_ATTACK_TICKS,
} from '../social/Defence.ts';
import { giftWorth } from '../social/Events.ts';
import {
  FEAST_COMPANY, FEAST_CUP_RELIEF, FEAST_SEAT, FEAST_TICKS, SERVE_EVERY, dishFor, feastVenue, isLarder,
  mayHostFeast,
} from '../social/Feast.ts';
import { recordContribution } from '../social/Polity.ts';
import { knowledgeOfPerson } from '../social/Knowledge.ts';
import {
  weighEvidence, concludeFrom, BLOODIED_TICKS, ASK_TICKS, ASK_RADIUS,
} from '../social/Investigation.ts';
import { DISMEMBER_WORK, type Corpse } from '../entities/Corpse.ts';
import { isCaptive, captorWatching, HOME_REACHED } from '../social/Captivity.ts';
import { fightingPower } from '../social/Vulnerability.ts';
import { CORRECT_TICKS, CORRECTION_STEP, hadItComing } from '../social/Restraint.ts';
import {
  incur, debtTo, settleDebt, offerFor, acceptance, OFFER_AT_LEAST, THREAT_WORTH, ASSAULT_WORTH,
  AMENDS_TICKS, type Grievance,
} from '../social/Amends.ts';
import { COMPLAIN_TICKS, PARLEY_TICKS, type Case } from '../social/Justice.ts';
import type { EventType } from '../social/Events.ts';
import { t, aNoun, genderOfNoun } from '../../i18n/i18n.ts';
import { noteWorkOutcome } from '../core/Mood.ts';
import { support } from '../social/Persuasion.ts';
import { swimRefusal, swimRouteRefusal } from '../core/Swimming.ts';
import { canWork } from '../knowledge/Ore.ts';
import { assignedSleepSurface, benchConversationBelonging, houseInteriorContains, sleepQualityAt } from '../world/HouseInterior.ts';
import { effectiveSleepRecoveryQuality } from '../core/SleepComfort.ts';
import { FAT_LAMP_FUEL_TICKS, FAT_LAMP_REFILL_FAT, fatLampRefusal, fatLampRefusalText } from '../core/FatLamp.ts';
import { igniteTorch, TORCH_IGNITION_TICKS } from '../core/Torch.ts';
import { transferBetweenPeople } from '../core/PersonTransfer.ts';

export interface ActionContext {
  fineWorkPace?: (person: Person) => number;
  huntLightFactor?: (person: Person) => number;
  /** A completed, unruined hearth within lighting reach. */
  hearthNear?: (x: number, y: number, radius: number) => boolean;
  comarcaTravel?: ComarcaTravel;
  world: World;
  movement: MovementSystem;
  nodesById: Map<number, ResourceNode>;
  buildingsById: Map<number, Building>;
  /** Reconciles derived house walls when a dwelling is completed, ruined or restored. */
  onBuildingStateChanged?: (building: Building) => void;
  /** Places one carried furniture item at a clear floor tile in its host dwelling. */
  placeFurniture?: (person: Person, host: Building, itemId: string) => Building | null;
  takeFurniture?: (person: Person, furniture: Building) => string | null;
  /** Lets an explicit player build order use the same scored source as NPC site work. */
  onBuildNeedsMaterials?: (person: Person, site: Building) => 'started' | 'unavailable' | null;
  /** Removes an earthwork whose remaining tiles have no reachable working bank. */
  onEarthworkCutOff?: (
    person: Person, site: Building, reason: 'earthwork_water_cutoff' | 'earthwork_bank_unreachable'
  ) => void;
  treesById: Map<number, Tree>;
  animalsById: Map<number, Animal>;
  /** Called when an animal is killed, so the world can take it out. */
  onAnimalKilled: (animal: Animal, hunter: Person) => void;
  knowledge: KnowledgeSystem;
  relationships: RelationshipGraph;
  /** Called when a tree is felled, so the world can remove it. */
  onTreeFelled: (tree: Tree, feller: Person) => void;
  peopleById: Map<number, Person>;
  childhood: ChildhoodConfig;
  /**
   * Whether a baby this woman would nurse is crying and the cry should reach
   * her now (M15 phase 20, owner 2026-10-01). Optional so a test that drives
   * actions by hand hears nothing; see `Simulation.cryReaches`.
   */
  babyCrying?: (person: Person) => boolean;
  /** One target lookup shared by travel checks and the executor. */
  cryingBaby?: (person: Person) => Person | null;
  /** Whether the current food action is already answering the baby that cried. */
  feedsCryingBaby?: (person: Person, baby: Person) => boolean;
  householdsById: Map<number, Household>;
  /** Whether a walking child has fallen outside their carer's close-family radius. */
  childAwayFromCarer: (person: Person) => boolean;
  peopleHash: SpatialHash<Person>;
  buildingHash: SpatialHash<Building>;
  /** For `mayUse`'s reading of how the two bands involved currently stand. */
  bandRelations: BandRelations;
  social: SocialSystem;
  rng: RNG;
  /** Which part a blow lands on (M15 phase 21a). Optional so a hand-driven test needs none. */
  healthRng?: RNG;
  tick: number;
  sightRadius: number;
  /** The snow clock, for the grass under it (M15 phase 23b). Optional for hand-built contexts. */
  snowDepth?: number;
  /** Legacy clock fallback for hand-built action contexts. */
  isNight: boolean;
  dayFraction?: number;
  /** The day, for anything that has to remember when it happened. Sowing does. */
  day: number;
  /** The season as a growing rate, 0 in deep winter. Sowing refuses at 0. */
  seasonGrowth: number;
  /** Need rates, so an interruption can look one work cycle ahead. */
  needs: NeedsConfig;
  /** Fatal cold/fatigue threshold for swimming. */
  drownAt?: number;
  carry: CarryConfig;
  light?: { torchTicks: number; fatTorchTicks: number };
  motivation: MotivationConfig;
  /** Existing order authority, reused for requests to join a project. */
  persuasionAuthority?: (sponsor: Person, listener: Person) => number;
  /** Puts goods on the ground, for yields nobody has room to carry. */
  dropAt: (x: number, y: number, itemId: string, count: number, garmentUnits?: readonly GarmentUnit[]) => void;
  pilesById: Map<number, ItemPile>;
  /**
   * Takes goods off a heap on the ground, as far as the carrier has room.
   *
   * A callback into `Simulation.takeFromPile` rather than a transfer written
   * out here, because emptying a heap has to remove it from the world and its
   * spatial hash, and that is the world's business rather than an action's.
   */
  takeFromPile: (
    person: Person, pile: ItemPile, itemId?: string, count?: number
  ) => number;
  /** Everything written down anywhere, so nobody cuts the same word twice. */
  recorded: ReadonlySet<string>;
  inscriptionsById: Map<number, Inscription>;
  /** The record under a point, if there is one within arm's reach. */
  inscriptionAt: (x: number, y: number) => Inscription | null;
  /** The *half-cut* record under a point. Records stack; see `inscriptionAt`. */
  unfinishedAt: (x: number, y: number) => Inscription | null;
  /** Whether a point is under a finished library's roof. */
  inLibrary: (x: number, y: number) => boolean;
  /**
   * M15 phase 24: sets a tree in the ground and puts it in the world's indexes.
   * Null if the ground will not take one. The simulation owns the arrays; the
   * action only says what and where.
   */
  plantTree: (species: TreeSpecies, x: number, y: number) => Tree | null;
  /** Whether any building covers a tile, for `plantingRefusal`. */
  buildingAt: (x: number, y: number) => boolean;
  /** Standing trees by place, for the spacing of an orchard. */
  treeHash: SpatialHash<Tree>;
  /** Returns the marked owner of a cell, if any. */
  territoryOwnerAt: (x: number, y: number) => number | null;
  /** Records a witnessed use of another band's marked ground. */
  onTerritoryUse: (person: Person, ownerBandId: number) => void;
  /** Asks a foreign neighbour for a one-day pass through marked ground. */
  requestTerritoryPermission: (person: Person, owner: Person) => boolean;
  /** Notes that a technology is now being written down somewhere. */
  claimRecord: (tech: string) => void;
  /** Cuts a new record. Returns null if the ground will not take one. */
  inscribe: (
    form: InscriptionForm, x: number, y: number, author: Person
  ) => Inscription | null;
  /**
   * Called whenever an action ends for a reason, so the world can tell the
   * player about it.
   *
   * Every reason this file produces used to be a telemetry counter and nothing
   * else, which meant that from inside the game an order simply stopped and the
   * character went back to thinking. A simulation that knows exactly why it
   * refused you and does not say is worse than one that does not know.
   */
  onStopped: (person: Person, action: string, reason: string) => void;
  /** Who leads each band — `BandSystem.chiefByBand`. For `complain`, M12 phase 2b. */
  chiefByBand: ReadonlyMap<number, number>;
  /** Each band's temple store, M15 phase 38b. Optional for hand-built contexts. */
  templeByBand?: ReadonlyMap<number, number>;
  /**
   * `teller` has put `told` to `chief` — a grievance of their own, or a
   * demand carried from another people. The simulation judges it and says
   * what came of it, as a stop reason the teller is shown. M12 phase 2b.
   */
  onComplaint: (teller: Person, chief: Person, told: Case) => string;
  /**
   * A chief has put a case to somebody of the accused's people. The
   * simulation hands it on — answered on the spot if that was their chief,
   * carried home if not — and says which. M12 phase 2b.
   */
  onParley: (chief: Person, envoy: Person, told: Case) => string;
  /**
   * Announces a breakthrough, a prototype built, or a design improved.
   *
   * The same channel `KnowledgeSystem` reports through. Research is deliberately
   * lumpy — insight moves in jumps rather than creeping — precisely so that
   * there is a moment worth announcing, and a moment nobody is told about is
   * not a moment.
   */
  onInsight: (person: Person, text: string, kind: 'idea' | 'gain' | 'setback') => void;
  /**
   * Somebody used another band's structure in sight of one of its owners —
   * M11 phase 15a. Not a stop: the use goes ahead. It is reported because the
   * standing rule that the UI says why a thing happened applies just as much
   * to "you were seen" as to "you were refused", and a player who has just
   * robbed a store in front of its owner needs to know that somebody saw.
   */
  onWatched: (person: Person, use: PropertyUse) => void;
  /**
   * Somebody called for help — M11 phase 15b.4. Reported so the player hears
   * a shout within earshot of their character, which is the only way anybody
   * learns of one.
   */
  onCalledForHelp: (person: Person) => void;
  /**
   * Somebody was tied up — M11 phase 15d. The simulation decides whether it
   * makes them a captive (a binder of another band) and moves them if so.
   */
  onBound: (person: Person, binder: Person) => void;
  /** A captive slipped away: out of the captor band, and on the way home. */
  onEscape: (person: Person) => void;
  /** Where a band's camp is, for an escapee walking back to it. */
  homeOf: (bandId: number) => { x: number; y: number } | undefined;
  /** M11 phase 16b: the bodies, for `dismember` and `drag`. */
  corpsesById: ReadonlyMap<number, Corpse>;
  /** A dragged body has moved: the corpse hash has to hear of it. */
  onCorpseMoved: () => void;
  /** A body sunk in water leaves the world. */
  removeCorpse: (corpse: Corpse) => void;
  /** The nearest water's edge reachable from a point, for `drag`. */
  nearestShore: (x: number, y: number) => { x: number; y: number } | null;
  /** Nearest dry freshwater bank connected by raft, for a retreat. */
  nearestBoatShore?: (person: Person, x: number, y: number) => { x: number; y: number } | null;
  /** Nearest bank in this connected swim region, for an interrupted swimmer. */
  nearestSwimShore?: (x: number, y: number) => { x: number; y: number } | null;
}

/** How close two people must be to hand something over, or land a blow. */
const REACH = 1.6;

/**
 * Which conversation somebody is having.
 *
 * There used to be one length for all of them — `TALK_TICKS = 45` against a
 * 240-tick day, four and a half in-game hours to nod at a stranger — and
 * `Conversation.ts` records why that is now a ladder of four instead.
 *
 * Almost always the rung `chooseMode` reads off the relationship. The
 * exception is a player who picked one off the menu, which is why the choice
 * is a field on `Person` and not simply a call: an order names the
 * conversation it asked for, and the simulation must not quietly hold a
 * different one.
 */
function talkModeOf(person: Person, rel: Relationship | null, tick: number): ConversationMode {
  const asked = person.talkMode;
  if (asked !== null && asked in CONVERSATION_MODES) return asked as ConversationMode;
  return chooseMode(rel, tick);
}

/** Ticks to hand something over and be thanked for it. */
const GIVE_TICKS = 15;

/** Ticks to haggle out a trade. Longer than a plain gift; both sides bargain. */
export const TRADE_TICKS = 25;

/** Ticks a courtship visit takes. Longer than a conversation; it is one. */
const COURT_TICKS = 60;

/** Ticks to show somebody how a thing is done. Longer than any conversation. */
const TEACH_TICKS = 90;

/** Ticks one bout of play lasts, M15 phase 20. */
const ROMP_TICKS = 40;

/**
 * Ticks of a friendly training bout. Between a conversation and a lesson.
 *
 * The honest answer to the gap `docs/bugs.md` recorded shipping M11 phase 2:
 * `fight` had exactly one trainer, landing a blow in earnest, so nobody could
 * ever become a better fighter than the person standing next to them without
 * first fighting them — no warriors, no feared household, no border guard
 * worth the name. `spar` is the safe half of the owner's chosen fix: nobody
 * is hurt, both people leave knowing a little more about defending
 * themselves, and it reads as camaraderie rather than violence. The other
 * half is a small trickle from a real hunt kill — see `doHunt`.
 */
const SPAR_TICKS = 50;
/** Both parties gain this. A deliberate bout teaches more than one blow taken. */
const SPAR_TRAIN = 0.6;
/** A grudging opponent is not a training partner; see `doDiscuss`'s own gate. */
const SPAR_MIN_REGARD = 0;
const SPAR_WARMTH = 3;
const SPAR_RELIEF = 0.25;
/** A kill in earnest teaches a little of what a spar teaches on purpose. */
const HUNT_FIGHT_TRAIN = 0.25;

/**
 * Ticks of sitting and turning a problem over.
 *
 * Long, because thinking should cost a visible part of a day and compete with
 * foraging for it. Not so long that it cannot finish between two meals: a
 * stretch of work that always ends in an interruption is a stretch of work that
 * never pays out, and the person doing it would simply be worse off than a
 * neighbour who never had an idea.
 */
const PONDER_TICKS = 150;

/**
 * Ticks of sitting with no particular problem.
 *
 * A small fraction of `PONDER_TICKS`, and the gap is the whole distinction:
 * with 240 ticks to a day, 150 is `ponder` spending most of one on a problem
 * it actually has, and 20 is the hour before supper with nothing in your head.
 *
 * **This is the lever that controls what reflection costs the world, and the
 * coefficient in `Brain` is not.** What conception reads is the *occasion* —
 * `noteDid` puts `reflect` into `lately` once per completed stretch, whatever
 * its length — while what shows up in `ai-uses-many-actions`, and what is
 * actually taken away from foraging, is occasions times this number. Measured
 * at 90 it made reflection the ninth most common activity in a century, ahead
 * of building and sleeping, on **650 occasions across fifty lifetimes** — the
 * frequency was already modest and the duration was the whole problem. That is
 * the failure `Brain.ts` records from the time `ponder`'s weight was raised,
 * and halving the coefficient instead dropped reflection out of the world
 * entirely (58,606 ticks to zero), because the score sits on a cliff where
 * every neighbouring option is proximity-discounted and this one is not.
 */
const REFLECT_TICKS = 20;

/**
 * Ticks before somebody sits down with their own thoughts again.
 *
 * A little under a day, which is the shortest gap that does two things at
 * once: it stops `reflect` cycling — see `Person.reflectCooldownUntil` for
 * what that looked like measured — while still letting a habitual thinker
 * reflect most days, which is what `Person.LATELY_ENOUGH` requires before
 * `doing: reflect` counts as an ingredient at all. A longer gap would leave
 * the spark routes that read it permanently unsatisfiable, which is the
 * `wander` mistake in `Tech.ts` made a second time.
 */
const REFLECT_COOLDOWN = 200;

/** Ticks spent arguing a problem out with somebody who knows something. */
const DISCUSS_TICKS = 70;

/**
 * What an hour on a shared problem is worth socially.
 *
 * Note 6: until M9 phase 4 two people could argue a design out or sit through a
 * whole lesson and come away exactly as distant as they began, because
 * `SocialSystem.converse` was the only thing in the game that touched
 * familiarity or loneliness. Both are worth less than a conversation of the
 * same length — the subject is the flint, not each other — and both are worth
 * more to somebody who finds the problem interesting, which is what
 * `meetingOfMinds` reads `intelligence` for.
 *
 * A lesson warms the pair slightly less than an argument does for the reason
 * it takes longer: teaching is one person talking and the other following,
 * where a discussion is two people with a problem between them.
 */
const DISCUSS_WARMTH = 5;
const DISCUSS_RELIEF = 0.5;
const LESSON_WARMTH = 4;
const LESSON_RELIEF = 0.35;

/** Ticks to build the first one of a thing. */
const PROTOTYPE_TICKS = 120;

/**
 * Ticks to get one thing off a record.
 *
 * Shorter than being taught it, and much shorter than working it out: the
 * hard part of reading was learning to read. It is scaled by `teach`, which is
 * this world's skill for putting things into and taking them out of words.
 */
const READ_TICKS = 110;

/**
 * How much better thinking goes under a library's roof.
 *
 * Deliberately a multiplier on the whole chance rather than a term added to
 * it, so it helps a dull person and a brilliant one in the same proportion. A
 * flat bonus would have made the building matter enormously to somebody with no
 * wits and not at all to somebody with plenty.
 */
const LIBRARY_INSIGHT = 1.35;

/**
 * How much insight a breakthrough is worth.
 *
 * A jump, not a trickle. Insight that accrued smoothly made research a progress
 * bar; insight that lurches when somebody finally sees it makes research a
 * series of events, each of which can carry a floater and a chronicle line.
 */
const BREAKTHROUGH = 0.22;

/**
 * What a second conversation with the same person about the same idea is worth.
 *
 * Sharply reduced, because a partner has a finite amount to offer on one
 * problem. Without this, two people would sit in a field discussing hafting
 * until one of them starved, and it would have been the optimal thing to do.
 */
const REPEAT_DISCUSSION = 0.35;

/** How `interruption` should be asked. See the comments on it. */
interface InterruptionOptions {
  /** Ticks of work still to come, so the check can look one cycle ahead. */
  lookaheadTicks?: number;
  /** True for work that does not need pack room until it finishes. */
  ignoreLaden?: boolean;
  /**
   * The need this job is *answering*, if any.
   *
   * Passed by the caller rather than read off `person.action`, because only the
   * caller knows: `forage` is picking berries at one bush and knapping flint at
   * the next, and only one of those is food.
   */
  answers?: LethalNeed;
  /** This act answers the infant's needs, so its mother's needs do not cancel it. */
  ignoreNeeds?: boolean;
  /** A starving adult is walking to discover food, so hunger cannot stop that leg. */
  ignoreHunger?: boolean;
}

/** A cold worker may finish work whose product can actually warm them. */
function answersColdTech(tech: Tech): boolean {
  return TECH[tech].answers?.includes('warmth') ?? false;
}

function answersColdBuilding(building: Building): boolean {
  // A completed fire warms nearby people just as a roof shelters the people
  // inside it; `shelter` alone cannot identify the hearth.
  return building.def.shelter > 0 || building.def.id === 'hearth' || building.def.id === 'fireplace';
}

function answersColdProject(person: Person, ctx: ActionContext): boolean {
  const building = person.targetBuildingId === null
    ? undefined : ctx.buildingsById.get(person.targetBuildingId);
  return !!building && answersColdBuilding(building);
}

function answersColdRecipe(recipe: (typeof RECIPES)[string]): boolean {
  return recipe.id === 'fireplace' ||
    (recipe.tech !== null && answersColdTech(recipe.tech)) ||
    Object.keys(recipe.output).some(item =>
      item === 'fur_coat' || item === 'cloth' || item === 'wool_cloth');
}

/** No single stretch of work runs longer than this, whatever else is true. */
const MAX_WORK_STRETCH = 900;

/**
 * The need levels at which a stretch of work is broken off.
 *
 * Exported because `Brain` has to be able to ask the same question before it
 * starts somebody on a long job. Crafting is the case that forced this out into
 * the open: it is one long pull rather than a run of short ones, so the check
 * fires *during* the work, and a scorer that did not know where the line was
 * would arm a two-hundred-tick timer for somebody one point over it, watch them
 * be stopped on the next tick, and choose the same thing again — a hundred
 * abandoned attempts for every finished axe.
 *
 * Two copies of these numbers would drift, and the drift would show up as that
 * same thrash months later with nothing to point at.
 */
export type LethalNeed = 'thirst' | 'hunger' | 'cold';

/**
 * How far a need may go before it stops a job that is *answering* it.
 *
 * The reported symptom was a forager who kept downing tools. Picking berries is
 * how you stop being hungry, so being hungry is a poor reason to stop picking
 * berries. Near the critical line (85) rather than at it, so somebody who
 * genuinely cannot feed themselves where they are standing still gives up and
 * goes to look elsewhere instead of starving at the bush.
 *
 * This is also what keeps the base limits honest. Those are where a need
 * *parks*, so raising them raises the whole population's average hunger and
 * thirst; this raises the ceiling only for the person actually doing something
 * about it, which costs nothing on the average.
 */
const ANSWERING_LIMIT: Record<LethalNeed, number> = { hunger: 90, thirst: 90, cold: 100 };
const FOOD_SEARCH_HUNGER_LIMIT = 98;

/**
 * Most a nearly-finished pull may push past the line, in need points.
 *
 * The honest half of a rule `bugs.md` recorded as untunable: because the limits
 * are absolute need levels, whether a job is *ever* interrupted depends on how
 * long it runs, so berries looked uninterruptible and flint looked hopeless
 * under identical code. Lookahead fixed the near end of that. This fixes the far
 * end, by letting the last tenth of a stretch finish rather than throwing it
 * away one pull short of the end.
 */
const NEARLY_DONE_SLACK = 10;

/** Extra room for work the player actually asked for, in need points. */
const ORDERED_SLACK = 6;

/**
 * Where work stops, for this person, on this job, right now.
 *
 * This was a flat `WORK_LIMITS` triple, and the base of it still is —
 * `Config.needs.workLimits`, so a scenario can move it. What sits on top is the
 * answer to the owner's report that people stop working far too readily.
 *
 * **The base numbers are low on purpose and must stay lowish.** A need parks at
 * whatever line stops it: work continues right up to the limit and ends there,
 * so wherever these sit is where the population's average hunger and thirst
 * settle. An early build put them near the lethal line and a healthy band was
 * carrying 82 thirst inside a fortnight. Every modifier here is therefore a
 * *per-job exception* rather than a raise, which is what lets somebody push on
 * without moving the average.
 */
export function workLimit(
  person: Person,
  need: LethalNeed,
  limits: NeedsConfig['workLimits'],
  answers?: LethalNeed
): number {
  if (answers === need) return ANSWERING_LIMIT[need];
  return limits[need] +
    NEARLY_DONE_SLACK * person.pullProgress() +
    (person.order !== null ? ORDERED_SLACK : 0);
}

/**
 * True if a need is already past the point where work stops.
 *
 * Deliberately without the lookahead `interruption` applies: this answers "is it
 * sensible to begin?", not "will the next cycle carry them over?". It asks
 * `workLimit` rather than keeping a second copy of the numbers.
 *
 * Exported because `Brain` has to ask the same question before it starts
 * somebody on a long job. Crafting forced this into the open: it is one long
 * pull rather than a run of short ones, so the check fires *during* the work,
 * and a scorer that did not know where the line was would arm a two-hundred-tick
 * timer for somebody one point over it, watch them stop on the next tick, and
 * choose the same thing again — 786 abandoned attempts against 10 finished axes.
 */
export function pressedByNeed(
  person: Person,
  limits: NeedsConfig['workLimits'],
  answers?: LethalNeed
): boolean {
  return person.needs.thirst > workLimit(person, 'thirst', limits, answers) ||
    person.needs.hunger > workLimit(person, 'hunger', limits, answers) ||
    person.needs.cold > workLimit(person, 'cold', limits, answers);
}

/** Ticks to take something that is not yours without being obvious about it. */
const STEAL_TICKS = 30;

/**
 * Ticks to make a demand. Shorter than `STEAL_TICKS`: a threat is made in the
 * open and does not need the wait a quiet theft does, but it is not
 * instantaneous — a menace has to be stood over and felt, or the interruption
 * check below never gets a chance to run.
 */
const THREATEN_TICKS = 18;

/** A warning is said and done quicker than a demand is argued out. */
const WARN_TICKS = 8;

/**
 * What somebody being attacked may go on doing: running, fighting, and the
 * two states with their own way of noticing a blow — sleep (`wakeReason`)
 * and a captive's escape (`interruption`). See `execute`.
 */
const ANSWERS_A_BLOW: ReadonlySet<string> = new Set(['flee', 'attack', 'sleep', 'escape']);

/** What a child is told to stop when corrected in the middle of it. */
const MISCHIEF_ACTIONS: ReadonlySet<string> = new Set(['steal', 'sabotage', 'threaten', 'attack']);

/** Ticks to tell somebody what you think of a third party. As short as `give`: a
 * remark, not a negotiation. */
const GOSSIP_TICKS = 14;

/** Ticks before a person will deliberately approach anyone again. */
const SOCIAL_COOLDOWN = 220;
const REJECTED_PROPOSAL_COOLDOWN_DAYS = 3;

/**
 * Fatigue restored per tick of real sleep.
 *
 * Well above `rest`'s 0.35: lying down in a hut for the night should clear a
 * day's tiredness, where dozing in a field only takes the edge off.
 */
const SLEEP_RECOVERY = 0.9;

/** Ticks between blows. Long enough that a fight is watchable and escapable. */
const ATTACK_WINDUP = 12;

/** Beyond this the attacker gives up the chase. */
const PURSUIT_LIMIT = 9;

/**
 * M11 phase 12b. How much further than it started a chase may stretch before
 * the quarry counts as having got away. `PURSUIT_LIMIT` alone was tested on
 * the first tick, before a single step, so an attack begun from ten tiles
 * ended where it stood: the limit meant "the quarry is escaping" and measured
 * "where the chase began". The chase now gives up at whichever is further,
 * the old limit or the start plus this — so a chase begun inside six tiles
 * ends exactly where it always did.
 */
const PURSUIT_SLACK = 3;

/**
 * Opinion the attacker recovers toward their victim with each blow landed.
 *
 * Violence has to *discharge* the grudge that motivated it, or every quarrel
 * ends in a body. Without this, hitting someone left the attacker exactly as
 * angry as before, so the only way a fight could end was for one party to die —
 * and a band of thirty lost fifteen people to murder in three months.
 */
const GRUDGE_DISCHARGE = 9;

/**
 * M8.1's three verbs, in numbers.
 *
 * `PLAY_TICKS` is well under the roughly-140 ceiling `AGENTS.md` sets for a
 * single uninterrupted pull, so playing needs nothing banked. `EARSHOT` is
 * wider than `sightRadius` on purpose — a tune carries further than a look —
 * and it is what makes one flute worth having in a band of ten. `PLAY_RELIEF`
 * is per tick and per listener, so a whole tune is worth rather more than a
 * conversation to the player and rather less to each person hearing it, which
 * is the right shape: music is not a substitute for being spoken to.
 */
const PLAY_TICKS = 120;
export const EARSHOT = 16;
const PLAY_RELIEF = 0.35;

/**
 * `brewing`'s verb, and shorter than a tune on purpose: raising a cup is a
 * moment, not a performance, so `TOAST_RELIEF` lands once, at the end,
 * rather than accruing tick by tick the way `PLAY_RELIEF` does. Shares
 * `EARSHOT` with `play` — a shared drink carries about as far as a tune.
 */
const TOAST_TICKS = 30;
const TOAST_RELIEF = 12;

/**
 * Health mended per tick of being tended, before skill and refinement.
 *
 * Against `needs.recoveryRate` of 0.02 this is about thirty times as fast, and
 * it should be: the alternative is lying still for a week. A full recovery from
 * near death still takes several hundred ticks of somebody else's time, which
 * is what stops a healer from being a switch that turns injury off.
 */
const TEND_RATE = 0.6;

/** Ticks between dressings in one bout of tending (M15 phase 21c). */
const DRESS_EVERY = 20;

/**
 * Whether there is anything for this healer to do for this patient: a wound
 * worth dressing, or a poisoning *and* a herb to ease it with. Sitting beside
 * somebody who is merely sick, with nothing to give them, is company and not
 * care, so it does not count.
 */
function needsCare(patient: Person, healer: Person): boolean {
  return needsTending(patient.body) ||
    (poisonGrade(patient.conditions) > 0 && healer.inventory.has('herbs'));
}

/** How long a blow to the head leaves somebody senseless: about an hour and a half of the day. */
const KNOCKOUT_TICKS = 15;

/**
 * M8.2's two verbs, in ticks.
 *
 * Both sit under the roughly-140 ceiling `AGENTS.md` sets for a single
 * uninterrupted pull - a novice picks up thirty-five points of thirst in about
 * four hundred ticks - so neither needs its progress banked on the plot. That
 * ceiling is the reason a sowing is ninety ticks rather than a morning's work:
 * a longer one would be stopped for a drink, restarted from nothing and never
 * finished, which is what happened to the first version of `inscribe`.
 */

const SPREAD_TICKS = 70;
/** Replanned every tick, like spreading, until thirst is actually answered. */
const DRINK_COMMIT = 6;

/**
 * How long a spreading holds against being re-planned, refreshed every tick.
 *
 * Small on purpose: it is a commitment, not a trance. If anything stops
 * refreshing it — the field goes, the heap empties, the person is interrupted —
 * the brain has them back within a handful of ticks.
 */
const SPREAD_COMMIT = 6;

export class ActionSystem {
  execute(person: Person, ctx: ActionContext): void {
    if (!person.alive) return;
    if (person.action !== 'idle') {
      person.actionTicks++;
      person.lastActionTick = ctx.tick;
    }

    // M12 phase 2c, the owner's note 4. Somebody committed to something — a
    // timer running, or an order — does not re-plan, so this is the only way a
    // blow can reach them, and eight timed verbs (`teach`, `ask`, `discuss`,
    // `court`, `spar`, `give`, `trade`, `steal`) had no interruption check at
    // all. Measured on `century`: a man beaten five times in the middle of a
    // lesson, from 89 health to 46, and never once looked up. One check here
    // rather than eight copies, for the reason `interruption` itself is one
    // function: they would drift. Only the blow — each verb's own need
    // thresholds are a larger question about how long a lesson may run
    // thirsty, and are left to a pass that can measure it (`bugs.md`).
    if ((person.actionTimer > 0 || person.order !== null) &&
      !ANSWERS_A_BLOW.has(person.action) && this.underAttack(person, ctx)) {
      this.stop(person, 'under_attack', ctx, 'set_upon_');
      return;
    }

    // M15 phase 19b. Heavy with child, she stops what she was in the middle of
    // when her last third begins (the day turns while she is felling a tree),
    // and says why. Here, once, ahead of the verbs, rather than a check in
    // each of eight: `Brain` and `Simulation.order` keep a new one from being
    // started, so this is only ever the work that began in the second third.
    if (person.pregnant && tooHeavyForHer(person, person.action,
      fightsBack(person, person.targetPersonId, id => ctx.peopleById.get(id), ctx.tick))) {
      this.abandon(person, 'too_heavy_with_child', ctx);
      return;
    }

    switch (person.action) {
      case 'drink': this.doDrink(person, ctx); break;
      case 'eat': this.doEat(person, ctx); break;
      case 'ask_water': this.doAskWater(person, ctx); break;
      case 'explore': this.doExplore(person, ctx); break;
      case 'leave_comarca':
      case 'scout': this.doComarcaTravel(person, ctx); break;
      case 'follow_me': this.doFollowMigration(person, ctx); break;
      case 'bring_food': this.doBringFood(person, ctx); break;
      case 'forage':
      case 'gather': this.doHarvest(person, ctx); break;
      case 'pick': this.doPickFruit(person, ctx); break;
      case 'chop': this.doChop(person, ctx); break;
      case 'hunt': this.doHunt(person, ctx); break;
      case 'rest': this.doRest(person, ctx); break;
      case 'flee': this.doFlee(person, ctx); break;
      case 'haul': this.doHaul(person, ctx); break;
      case 'build': this.doBuild(person, ctx); break;
      case 'sabotage': this.doSabotage(person, ctx); break;
      case 'store': this.doStore(person, ctx); break;
      case 'take': this.doTake(person, ctx); break;
      case 'pickup': this.doPickup(person, ctx); break;
      case 'equip_left':
      case 'equip_right':
      case 'equip_back':
      case 'equip_belt':
      case 'equip_shoulder': this.doManualEquip(person, ctx); break;
      case 'unequip_left':
      case 'unequip_right':
      case 'unequip_back':
      case 'unequip_belt':
      case 'unequip_shoulder': this.doManualUnequip(person, ctx); break;
      case 'wear_garment':
      case 'take_off_garment': this.doChangeGarment(person, ctx); break;
      case 'mend_garment': this.doMendGarment(person, ctx); break;
      case 'dress_hide': this.doDressHide(person, ctx); break;
      case 'dye_garment': this.doDyeGarment(person, ctx); break;
      case 'light_torch': this.doLightTorch(person, ctx); break;
      case 'shelter': this.doShelter(person, ctx); break;
      case 'sleep': this.doSleep(person, ctx); break;
      case 'talk': this.doTalk(person, ctx); break;
      case 'propose': this.doPropose(person, ctx); break;
      case 'court': this.doCourt(person, ctx); break;
      case 'teach': this.doTeach(person, ctx); break;
      case 'spar': this.doSpar(person, ctx); break;
      case 'ask': this.doAsk(person, ctx); break;
      case 'ask_permission': this.doAskPermission(person, ctx); break;
      case 'make_peace': this.doMakePeace(person, ctx); break;
      case 'craft': this.doCraft(person, ctx); break;
      case 'place_furniture': this.doPlaceFurniture(person, ctx); break;
      case 'take_furniture': this.doTakeFurniture(person, ctx); break;
      case 'refuel_lamp': this.doRefuelLamp(person, ctx); break;
      case 'inscribe': this.doInscribe(person, ctx); break;
      case 'read': this.doRead(person, ctx); break;
      case 'ponder': this.doPonder(person, ctx); break;
      case 'reflect': this.doReflect(person, ctx); break;
      case 'cut_grass': this.doCutGrass(person, ctx); break;
      case 'plant': this.doPlant(person, ctx); break;
      case 'dig_mud':
      case 'dig': this.doDig(person, ctx); break;
      case 'pile': this.doPile(person, ctx); break;
      case 'discuss': this.doDiscuss(person, ctx); break;
      case 'prototype': this.doPrototype(person, ctx); break;
      case 'give': this.doGive(person, ctx); break;
      case 'nurse': this.doNurse(person, ctx); break;
      case 'carry_baby_home': this.doCarryBabyHome(person, ctx); break;
      case 'carry_baby': this.doCarryBaby(person, ctx); break;
      case 'put_down_baby': this.doPutDownBaby(person, ctx); break;
      // The player's "play with the baby": the same bout of play as a
      // child's `romp`, aimed at a baby (M15 phase 20).
      case 'play_with_baby': this.doRomp(person, ctx); break;
      case 'romp': this.doRomp(person, ctx); break;
      case 'trade': this.doTrade(person, ctx); break;
      case 'steal': this.doSteal(person, ctx); break;
      case 'threaten': this.doThreaten(person, ctx); break;
      case 'warn': this.doWarn(person, ctx); break;
      case 'correct': this.doCorrect(person, ctx); break;
      case 'make_amends': this.doMakeAmends(person, ctx); break;
      case 'complain': this.doComplain(person, ctx); break;
      case 'parley': this.doParley(person, ctx); break;
      case 'restrain': this.doRestrain(person, ctx); break;
      case 'bind': this.doBind(person, ctx); break;
      case 'untie': this.doUntie(person, ctx); break;
      case 'escape': this.doEscape(person, ctx); break;
      case 'patrol': this.doPatrol(person, ctx); break;
      case 'dismember': this.doDismember(person, ctx); break;
      case 'drag': this.doDrag(person, ctx); break;
      case 'investigate': this.doInvestigate(person, ctx); break;
      case 'call_for_help': this.doCallForHelp(person, ctx); break;
      case 'answer_call': this.doAnswerCall(person, ctx); break;
      case 'attack': this.doAttack(person, ctx); break;
      case 'slander': this.doSlander(person, ctx); break;
      case 'praise': this.doPraise(person, ctx); break;
      // M8.1's three new verbs. All three answer something the world could not
      // answer before: loneliness for more than two people at once, being hurt
      // beyond waiting it out, and an animal that is neither food nor a threat.
      case 'play': this.doPlay(person, ctx); break;
      case 'toast': this.doToast(person, ctx); break;
      // M15 phase 38a: `brewing`'s second half. See `social/Feast.ts`.
      case 'feast': this.doFeast(person, ctx); break;
      case 'attend': this.doAttend(person, ctx); break;
      // M15 phase 38b: paying a household's due into the temple.
      case 'render': this.doRender(person, ctx); break;
      case 'tend': this.doTend(person, ctx); break;
      case 'tame': this.doTame(person, ctx); break;
      case 'sow': this.doSow(person, ctx); break;
      case 'reap': this.doReap(person, ctx); break;
      case 'spread': this.doSpread(person, ctx); break;
      case 'goto':
        // A walk order. Identical to wandering except that arriving ends it,
        // so the person stands where they were sent.
        if (this.travel(person, ctx)) this.finish(person);
        break;
      case 'boat':
      case 'swim':
        if (this.travel(person, ctx)) this.finish(person);
        break;
      case 'go_home': {
        const carer = person.targetPersonId === null ? null : ctx.peopleById.get(person.targetPersonId);
        if (carer?.alive && carer.bandId === person.bandId && carer.captiveOf === null &&
          ctx.world.sameRegion(person.x, person.y, carer.x, carer.y)) {
          if (person.distanceTo(carer) <= 1) this.finish(person);
          else { person.targetX = carer.x; person.targetY = carer.y; this.travel(person, ctx); }
          break;
        }
        const arrival = ctx.movement.advance(person, ctx.tick);
        if (arrival === Arrival.Blocked) this.abandon(person, 'cannot_reach_home', ctx);
        else if (arrival === Arrival.Arrived) this.finish(person);
        break;
      }
      case 'wander':
      default:
        // Nobody ordered a wander, so there is nothing to abandon and no
        // reason to report — nothing here goes through `travel`. `Blocked`
        // and `Arrived` both just end the leg the same way: `finish` puts
        // `action` back to `idle`, which is what lets the brain plan the next
        // one instead of a random hop trying to route around the failure
        // itself. This is also what stops the player's own character from
        // showing `action = 'walk'` forever after the keys are released:
        // `targetX/Y` are null by then, so `advance` reports `Arrived`
        // immediately and `finish` resets it.
        if (ctx.movement.advance(person, ctx.tick) !== Arrival.Moving) this.finish(person);
        break;
    }
  }

  /**
   * Ends the current action cleanly, releasing any player order with it.
   *
   * Also the one place a person's own history of what they have been doing is
   * written. Every ended action passes through here — `stop` and `abandon` both
   * delegate to it — so `noteDid` needs one call site rather than one per verb,
   * and a verb added later cannot forget to record itself.
   */
  private finish(person: Person, outcome: 'completed' | 'interrupted' | 'failed' = 'completed'): void {
    if (WORK_ACTIONS.has(person.action)) {
      noteWorkOutcome(person, outcome, person.lastActionTick);
    }
    if (person.yieldKey !== null && person.actionTicks >= 20) {
      const alpha = 0.3 * (1.5 - person.traits.tradition);
      const observed = person.yieldNutrition / person.actionTicks * 100;
      person.beliefs.learn(person.yieldKey, observed, alpha, 'own', person.lastActionTick);
      const metric = person.yieldKey.replace(':', '_');
      telemetry.count('yield_obs_' + metric + '_sum', observed);
      telemetry.count('yield_obs_' + metric + '_n');
    }
    person.actionTicks = 0;
    person.yieldKey = null;
    person.yieldNutrition = 0;
    person.noteDid(person.action);
    person.clearTarget();
    person.clearOrder();
    person.action = 'idle';
    person.workedTicks = 0;
  }

  /**
   * Ends a deliberate social act and starts the cooldown before the next.
   *
   * The cooldown is a parameter because a conversation's length is no longer
   * one number: a greeting that cost six ticks must not lock somebody out of
   * company for the rest of the day, and a long evening should. Everything
   * that is not a conversation keeps the single figure it always had.
   */
  private finishSocial(person: Person, tick: number, cooldown = SOCIAL_COOLDOWN): void {
    person.socialCooldownUntil = tick + cooldown;
    this.finish(person);
  }

  /**
   * What two people take away from having spent the time side by side.
   *
   * A thin wrapper on `SocialSystem.settle` so that the three verbs which are
   * *about* something — a lesson, an argument over a design — ask the same
   * question in the same words, and so that the per-person part of it is
   * written once. Each of them gets as much company out of it as the problem
   * was worth to them, which is not the same number for both.
   */
  private settleOverWork(
    person: Person, other: Person, ctx: ActionContext, warmth: number, relief: number
  ): void {
    ctx.social.settle(person, other, ctx.tick, warmth,
      meetingOfMinds(person, relief), meetingOfMinds(other, relief));
    telemetry.count('settled_over_work');
  }

  /** Abandons an action that turned out to be impossible. */
  /**
   * Gives up on an action because the world changed under it.
   *
   * Reports before finishing, because `finish` resets the action to `idle` and
   * the reason is only meaningful attached to what was being attempted.
   */
  private abandon(person: Person, reason: string, ctx: ActionContext): void {
    telemetry.count('abandoned_' + reason);
    ctx.onStopped(person, person.action, reason);
    // Recorded on the person as well as reported to the player. Being stopped
    // is one of the senses an idea can be built out of: somebody whose hands
    // keep being full is somebody who might think of a carrying strap.
    person.noteSaw(reason);
    this.finish(person, 'failed');
  }

  /**
   * Advances one tick toward `person`'s target, for every action that walks
   * somewhere before doing something. Returns whether they have arrived.
   *
   * The one place that decides what `Arrival.Blocked` means for an action
   * somebody actually asked for: abandon it, with a reason, through the same
   * `onStopped` → floater path every other refusal already uses. `finish`
   * (via `abandon`) clears both the target and the order, which is what stops
   * a stuck walk under a player's order from freezing forever — `giveUp` used
   * to clear only the target, leaving the order standing with nothing left to
   * walk toward.
   *
   * Not reached by `case 'wander'`: nobody ordered a wander, so there is
   * nothing to abandon and no reason to report — see that case's own
   * handling of `Arrival.Blocked`.
   */
  private travel(person: Person, ctx: ActionContext, answers?: LethalNeed): boolean {
    const rafting = person.action === 'boat' || (canUseBoat(person) && person.targetX !== null && person.targetY !== null &&
      !ctx.world.sameRegion(person.x, person.y, person.targetX, person.targetY) &&
      sameBoatRouteFor(person, ctx.world, person.x, person.y, person.targetX, person.targetY));
    if (rafting) {
      if (!canUseBoat(person)) { this.abandon(person, 'no_raft', ctx); return false; }
      // A long crossing checks needs every tick. Interrupted afloat, reach a
      // bank before releasing the commitment, as the swim retreat does.
      const retreating = person.action === 'boat' && person.order === null;
      const interrupted = retreating ? null : this.interruption(person, ctx, { ignoreLaden: true, answers });
      if (interrupted) {
        this.stop(person, interrupted, ctx);
        if (ctx.world.isBoatTile(person.x, person.y) || ctx.world.isLogboatTile(person.x, person.y)) {
          const bank = ctx.nearestBoatShore?.(person, person.x, person.y);
          if (bank) { person.action = 'boat'; person.order = null; person.actionTimer = 1;
            person.targetX = bank.x + 0.5; person.targetY = bank.y + 0.5; }
        }
        return false;
      }
    } else if (person.targetX !== null && person.targetY !== null) {
      const crossing = !ctx.world.sameRegion(person.x, person.y, person.targetX, person.targetY) &&
        ctx.world.sameSwimRegion(person.x, person.y, person.targetX, person.targetY);
      const escapingToShore = person.action === 'swim' && person.order === null;
      const inSwimWater = ctx.world.isSwimTile(person.x, person.y);
      if (!escapingToShore && (person.action === 'swim' || crossing || inSwimWater)) {
        const reason = person.action === 'swim'
          ? swimRefusal(person, ctx.world, person.targetX, person.targetY, ctx.drownAt ?? 85)
          : swimRouteRefusal(person, ctx.drownAt ?? 85);
        if (reason) {
          this.abandon(person, reason, ctx);
          if (inSwimWater) this.escapeToShore(person, ctx);
          return false;
        }
      }
      // Swimming can last much longer than an ordinary walk. Keep the same
      // interruption contract as other committed actions; once interrupted in
      // the water, report why and use the swim-connected shore hash to escape.
      if (!escapingToShore && (person.action === 'swim' || crossing || inSwimWater)) {
        const interrupted = this.interruption(person, ctx, { ignoreLaden: true, answers });
        if (interrupted) {
          this.stop(person, interrupted, ctx);
          if (inSwimWater) this.escapeToShore(person, ctx);
          return false;
        }
      }
    }
    const arrival = ctx.movement.advance(person, ctx.tick);
    if (arrival === Arrival.Blocked) {
      this.abandon(person, 'cannot_reach', ctx);
      if (!(person.action === 'swim' && person.order === null) && ctx.world.isSwimTile(person.x, person.y)) this.escapeToShore(person, ctx);
      return false;
    }
    return arrival === Arrival.Arrived;
  }

  /** Clear an unsafe or interrupted swim order toward dry, connected land. */
  private escapeToShore(person: Person, ctx: ActionContext): void {
    const shore = ctx.nearestSwimShore?.(person.x, person.y);
    if (!shore) return;
    person.action = 'swim';
    person.order = null;
    // With no order the brain would normally replace this emergency retreat at
    // its next scheduled think. Keep one committed tick until reaching land;
    // `finish` clears it when `travel` arrives.
    person.actionTimer = Math.max(person.actionTimer, 1);
    person.targetX = shore.x + 0.5;
    person.targetY = shore.y + 0.5;
    person.pathCount = 0;
    person.pathAt = 0;
  }

  /**
   * Ends a stretch of work for a stated reason.
   *
   * The counterpart to `abandon`: nothing has gone wrong, the person has simply
   * had enough. Both routes report, because from the player's side "the tree is
   * gone" and "he stopped for a drink" are the same question — why did the thing
   * I asked for stop happening?
   */
  private stop(
    person: Person,
    reason: string,
    ctx: ActionContext,
    prefix = 'work_ended_'
  ): void {
    if (reason === 'under_attack') {
      telemetry.count('answered_interrupted_under_attack_action_' + person.action);
    }
    telemetry.count(prefix + reason);
    ctx.onStopped(person, person.action, reason);
    person.noteSaw(reason);
    this.finish(person, 'interrupted');
  }

  /** A social timer is still a committed action: needs must be able to reach it. */
  private interruptSocialWork(
    person: Person,
    ctx: ActionContext,
    prefix: string,
    answers?: LethalNeed,
    feedsDependentChild = false,
  ): boolean {
    // A full pack is no reason to cut off a conversation or exchange. These
    // actions do not need free hands until their final transaction, and the
    // same rule applies to giving, trading and taking goods.
    const reason = this.interruption(person, ctx, {
      ignoreLaden: true,
      answers,
      // Feeding a dependent is the same survival exception as nursing. A
      // cold parent used to restart this fifteen-tick handover forever, while
      // the child starved beside them with food still in the parent's hands.
      ignoreNeeds: feedsDependentChild || !ctx.motivation.interruptSocialNeeds,
    });
    if (!reason) return false;
    this.stop(person, reason, ctx, prefix);
    return true;
  }

  // -------------------------------------------------------------------------
  // Survival
  // -------------------------------------------------------------------------

  private doDrink(person: Person, ctx: ActionContext): void {
    // The scorer is revisited every few ticks. A short refreshed commitment is
    // needed because thirst often reaches zero one tick after that interval;
    // without it the person replans at low-but-positive thirst, walks away, and
    // never completes a drink (the `drinking-is-paced` check then reports 0).
    person.actionTimer = DRINK_COMMIT;
    if (!this.travel(person, ctx, 'thirst')) return;

    // Movement stops within 0.6 tiles of the target, so the rounded position can
    // land on the tile next door. Test the neighbourhood rather than one tile,
    // otherwise people walk to the water's edge and then refuse to drink.
    const orderedToSalt = person.saltDrinkTarget === true;
    // A changed shore must not silently change the source the player chose.
    // Check the requested salt source first; if it disappeared, refuse visibly.
    const freshWithinReach = !orderedToSalt && this.waterWithinReach(person.x, person.y, ctx);
    if ((!freshWithinReach || orderedToSalt) && this.saltWaterWithinReach(person.x, person.y, ctx)) {
        // Salt water is available to a person the player explicitly sends to
        // it, but it worsens thirst and harms them. The action ends after one
        // attempt so a standing order cannot turn that warning into repeated
        // damage. Brain never offers this source.
        telemetry.count('drink_sea');
        if (person.order === null) telemetry.count('drink_sea_ai');
        person.needs.thirst = Math.min(100, person.needs.thirst + 4);
        person.health = Math.max(0, person.health - 1);
        this.abandon(person, 'salt_water', ctx);
        return;
    }
    if (!freshWithinReach) {
      this.abandon(person, 'no_water', ctx);
      return;
    }
    person.needs.thirst = Math.max(0, person.needs.thirst - 6);
    telemetry.count('drink_fresh');
    // `drink` counts *ticks* spent drinking; `drink_finished` counts trips to the
    // water. Only the second answers "how often does somebody stop what they are
    // doing and go to the river?", which is the question the owner asked and
    // which nothing here could answer before.
    telemetry.count('drink');
    if (person.needs.thirst <= 0) {
      telemetry.count('drink_finished');
      person.waterQuestionAttempts.clear();
      this.finish(person);
    }
  }

  /** Ask one nearby bandmate once, then use their remembered shore if they know one. */
  private doAskWater(person: Person, ctx: ActionContext): void {
    const targetId = person.targetPersonId;
    if (targetId === null) {
      this.finish(person);
      return;
    }
    // Mark before approaching: if the bandmate walks away or the route fails,
    // the same unanswerable question cannot trap the thirsty person in a loop.
    person.waterQuestionAttempts.add(targetId);
    const other = this.approach(person, ctx);
    if (!other) return;
    if (other.bandId !== person.bandId) {
      this.finish(person);
      return;
    }
    if (person.actionTimer <= 0) {
      person.actionTimer = 6;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stop = this.interruption(person, ctx, { ignoreLaden: true, answers: 'thirst' });
      if (stop) this.stop(person, stop, ctx, 'water_question_');
      return;
    }

    const place = other.placeMemory.nearest('water', person.x, person.y,
      memory => ctx.world.isFreshShore(memory.x, memory.y) &&
        ctx.world.sameRegion(person.x, person.y, memory.x, memory.y));
    if (place) {
      person.placeMemory.remember('water', place.x, place.y, place.day, place.amount, 'told');
      telemetry.count('water_question_answered');
    } else {
      telemetry.count('water_question_empty');
    }
    const cooldown = 12;
    person.socialCooldownUntil = Math.max(person.socialCooldownUntil, ctx.tick + cooldown);
    other.socialCooldownUntil = Math.max(other.socialCooldownUntil, ctx.tick + cooldown);
    this.finish(person);
  }

  /** Follow one unexplored frontier tile; arrival triggers the next frontier choice. */
  /**
   * The walk back with food to somebody left starving, M15 phase 20. Only
   * the walk: arriving ends it, and `feed` takes over if they are still
   * there to be seen (`Simulation.observePlaces` forgets them if not). Asks
   * `interruption` every step like any walk that can run long.
   */
  private doBringFood(person: Person, ctx: ActionContext): void {
    if (person.targetX === null || person.targetY === null || person.inventory.bestFood() === null) {
      this.finish(person);
      return;
    }
    const stop = this.interruption(person, ctx, { ignoreLaden: true });
    if (stop) {
      this.stop(person, stop, ctx, 'bring_food_');
      return;
    }
    if (this.travel(person, ctx)) {
      telemetry.count('bring_food_arrived');
      this.finish(person);
    }
  }

  private doComarcaTravel(person: Person, ctx: ActionContext): void {
    if (!ctx.comarcaTravel || person.targetX === null || person.targetY === null) {
      this.abandon(person, t('This island has no neighbouring comarca'), ctx); return;
    }
    const direction = edgeOfTile(ctx.world, Math.floor(person.targetX), Math.floor(person.targetY));
    if (!direction) { this.abandon(person, t('There is no walkable route to that edge'), ctx); return; }
    const answers: LethalNeed = person.needs.thirst > person.needs.hunger ? 'thirst' : 'hunger';
    const stop = this.interruption(person, ctx, { ignoreLaden: true, answers });
    if (stop) { this.stop(person, stop, ctx, 'comarca_travel_'); return; }
    if (!this.travel(person, ctx, answers)) return;
    const scout = person.action === 'scout';
    // Only people who actually agreed and have arrived accompany the traveller.
    // The root validates this explicit party again before changing authority.
    const travellerIds = [person.id];
    if (!scout) {
      const arrived = new Set(ctx.peopleHash.queryRadius(person.x, person.y, 2).map(p => p.id));
      // Explicit order membership is not a nearest-person search. Wait for accepted
      // companions instead of silently leaving them behind at the boundary.
      for (const follower of ctx.peopleById.values()) {
        if (follower.alive && follower.order === 'follow_me' && follower.targetPersonId === person.id &&
            follower.bandId === person.bandId && !arrived.has(follower.id)) return;
      }
    }
    if (!scout) for (const follower of ctx.peopleHash.queryRadius(person.x, person.y, 2)) {
      if (follower.alive && follower.order === 'follow_me' && follower.targetPersonId === person.id &&
          follower.bandId === person.bandId) travellerIds.push(follower.id);
      if (follower.alive && follower.carriedBy === person.id) travellerIds.push(follower.id);
    }
    const reason = ctx.comarcaTravel.arrive({ person, direction, scout, migration: person.targetRecipe === 'migration', travellerIds: [...new Set(travellerIds)].sort((a,b) => a-b) });
    if (reason) { this.abandon(person, reason, ctx); return; }
    this.finish(person);
  }

  private doFollowMigration(person: Person, ctx: ActionContext): void {
    const leader = person.targetPersonId === null ? null : ctx.peopleById.get(person.targetPersonId);
    if (!leader?.alive || leader.bandId !== person.bandId) {
      this.abandon(person, t('The person you were following is no longer here'), ctx); return;
    }
    const answers: LethalNeed = person.needs.thirst > person.needs.hunger ? 'thirst' : 'hunger';
    const stop = this.interruption(person, ctx, { ignoreLaden: true, answers });
    if (stop) { this.stop(person, stop, ctx, 'follow_migration_'); return; }
    person.targetX = leader.x; person.targetY = leader.y;
    if (person.distanceTo(leader) > 1) this.travel(person, ctx, answers);
  }

  private doExplore(person: Person, ctx: ActionContext): void {
    if (person.targetX === null || person.targetY === null) {
      this.finish(person);
      return;
    }
    // Exploring answers whichever need sent this person out: water when the
    // scorer found no source, food when it found no bush. It used to answer
    // thirst alone, which was right when exploring was only ever for water
    // (M15 2g); once `Brain` also sent the hungry out to search, the search
    // was stopped on its first step by the hunger it was for, and a starving
    // adult with no known food stood `idle` with `explore` at the top of their
    // score table. Thirst wins when both are past the line, as it kills first.
    const answers: LethalNeed = person.needs.thirst > workLimit(person, 'thirst', ctx.needs.workLimits)
      ? 'thirst' : 'hunger';
    // The 98-point cap is right for curiosity and water walks, but wrong when
    // an adult has no food in hand and hunger itself sent them to find a
    // frontier: hunger then stopped the first step and the brain chose that
    // frontier again without moving. Let only that autonomous food search
    // continue. Thirst, cold, danger, manual orders and children still apply.
    const searchingForFood = !person.isChild && person.order === null && answers === 'hunger' &&
      person.needs.hunger > ctx.needs.workLimits.hunger &&
      bestFoodFor(person, undefined, ctx.motivation.cravings, ctx.motivation.beliefChoice) === null;
    const stop = this.interruption(person, ctx, { ignoreLaden: true, answers,
      ignoreHunger: searchingForFood });
    if (stop) {
      this.stop(person, stop, ctx, 'explore_ended_');
      return;
    }
    if (this.travel(person, ctx, answers)) {
      telemetry.count('water_exploration_arrived');
      this.finish(person);
    }
  }

  /**
   * True if water is within arm's reach of (x, y).
   *
   * The radius is 2, not 1, and the reason is worth keeping. Movement counts
   * "arrived" at 0.6 tiles from the target, so a person's rounded position can
   * be one tile off the shore tile they walked to — and the water is one further
   * tile beyond that. With a 3x3 test they reached the water's edge, were told
   * there was no water, gave up, and stood there until they died of thirst with
   * a lake two tiles away. It only failed sometimes, which is what made it look
   * like a balance problem rather than a bug.
   */
  private waterWithinReach(x: number, y: number, ctx: ActionContext): boolean {
    const cx = Math.round(x);
    const cy = Math.round(y);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (ctx.world.isDrinkingWater(cx + dx, cy + dy)) return true;
      }
    }
    // `well`: a real second source rather than a decoration, and open to
    // anyone the way natural water is — a spring has no owner, and neither
    // does a well dug over one. The margin matches the water check's own
    // leniency, for the same reason it exists there. `!building.ruined`,
    // M11 phase 11b: a sabotaged well is a hole, not a source.
    for (const building of ctx.buildingsById.values()) {
      if (building.complete && !building.ruined &&
        isWell(building.def) && building.contains(x, y, 2)) {
        // The only way to tell a well is answering thirst at all, rather than
        // standing built and unused while everybody still walks to the shore.
        telemetry.count('drink_at_well');
        return true;
      }
    }
    return false;
  }

  /** Salt water is a harmful, explicitly ordered fallback; AI never seeks it. */
  private saltWaterWithinReach(x: number, y: number, ctx: ActionContext): boolean {
    const cx = Math.round(x);
    const cy = Math.round(y);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (ctx.world.isSaltWater(cx + dx, cy + dy)) return true;
      }
    }
    return false;
  }

  private doEat(person: Person, ctx: ActionContext): void {
    const preferred = person.targetItemId;
    const foodId = preferred && person.inventory.has(preferred)
      ? preferred
      : bestFoodFor(person, undefined, ctx.motivation.cravings, ctx.motivation.beliefChoice);
    if (!foodId || !consumeFood(person, foodId, ctx.tick, ctx.motivation.cravings, ctx.healthRng,
      ctx.world.waterKind !== undefined)) {
      this.abandon(person, 'no_food', ctx);
      return;
    }
    // Eating is visible evidence about a food's payoff. Share it immediately
    // with nearby witnesses; waiting for the periodic observation roll made
    // meals the one useful yield nobody could learn from watching.
    const foodKey = 'eat:' + foodId;
    const value = expectedFood(person, foodId);
    for (const observer of ctx.peopleHash.queryRadius(person.x, person.y, 6)) {
      if (!observer.alive || observer.id === person.id) continue;
      const regard = ctx.relationships.opinion(observer.id, person.id);
      const alpha = 0.1 * (1.5 - observer.traits.tradition) * (regard < 0 ? 0.5 : 1);
      observer.beliefs.learn(foodKey, value, alpha, 'seen', ctx.tick);
      telemetry.count('belief_seen_' + foodKey.replace(':', '_'));
    }
    // Phase 22: a meal that made them ill is seen by everybody close enough to
    // watch it come back up, and that is how a people learns what not to eat
    // without having to be poisoned each. They learn it from the sight, not
    // from a band-wide broadcast: whoever was not there hears it told.
    const sickKey = 'sick:' + foodId;
    const sickness = person.beliefs.get(sickKey);
    if (sickness && sickness.tick === ctx.tick && sickness.source === 'own') {
      for (const observer of ctx.peopleHash.queryRadius(person.x, person.y, 6)) {
        if (!observer.alive || observer.id === person.id) continue;
        observer.beliefs.learn(sickKey, 1, 0.35, 'seen', ctx.tick);
        telemetry.count('belief_seen_sick');
      }
    }
    if (person.needs.hunger <= 0) this.finish(person);
  }

  /**
   * Why a stretch of work ends.
   *
   * Work used to stop after a single pull — a forager walked to a bush, took
   * one handful of berries and wandered off, which is both absurd to watch and
   * hopeless as an economy. People now keep at a job until something actually
   * stops them, and this is the list of things that do.
   */
  private interruption(
    person: Person,
    ctx: ActionContext,
    opts: InterruptionOptions = {}
  ): string | null {
    // Not every long action is gated by carrying capacity.
    //
    // Felling is the case that made this an option rather than a constant: a
    // tree needs pack room only at the instant the trunk drops, so a laden
    // woodcutter used to abort on the very first swing. Sleeping had the same
    // problem, and answers it by not using this function at all.
    if (!opts.ignoreLaden && person.isLaden) return 'hands_full';
    // M12 phase 2c: being attacked *now*, not having been hit at some point in
    // the last forty ticks — see `Defence.assailantOf` for the loop the old
    // reading made with `Brain`.
    if (this.underAttack(person, ctx)) return 'under_attack';
    // A crying baby reaches a committed woman the way a need does: it stops
    // the job, and the brain then weighs the baby against everything else she
    // needs (owner, 2026-10-01: "she can stop what she is doing, she weighs it
    // against the rest of her needs"). It used to seize her outright, every
    // tick, whatever she was doing.
    if (person.action !== 'nurse') {
      const cryingBaby = ctx.cryingBaby ? ctx.cryingBaby(person) : null;
      const crying = cryingBaby ?? (ctx.babyCrying?.(person) ? true : false);
      if (crying && (crying === true || !ctx.feedsCryingBaby?.(person, crying))) return 'baby_crying';
    }

    // The thresholds here are the whole difficulty of letting work continue.
    //
    // A committed worker does not re-plan — that is the point — so these are the
    // *only* thing that lets a need reach them. They are no longer a flat triple:
    // `workLimit` keeps the low base — a need parks at whatever line stops it, so
    // the base is also where the population's averages settle — and adds per-job
    // exceptions on top. A job that answers the need does not stop for it, a
    // nearly-finished pull gets to finish, and work the player asked for is given
    // a little more rope.
    //
    // `lookaheadTicks` asks the question one work cycle ahead: would finishing
    // the next pull leave them over the line? Without it, whether a job is ever
    // interrupted depends entirely on how long the job runs — a berry bush is
    // stripped in 148 ticks and never crosses the threshold, a flint outcrop
    // takes 416 and always does. Same code, same rule, and from outside it looks
    // like berries are uninterruptible and flint is not.
    const ahead = opts.lookaheadTicks ?? 0;
    const limits = ctx.needs.workLimits;

    // Ticks of work that only continued because the job was answering the need
    // that would otherwise have stopped it — a hungry forager still picking.
    // Counted so the exemption is measurable rather than merely asserted: it is
    // the whole of the owner's "my people keep downing tools", and a feature the
    // health report cannot see is a feature nobody can tell has regressed.
    // The denominator for the one above, and deliberately *outside* the
    // `answers` guard: this counts a worker being over the hunger line at all,
    // whether or not their job is the kind that exempts them. Without it
    // `food-work-continues` cannot tell "the exemption is broken" from "nobody
    // in this world ever got hungry mid-gather", and M7 stage C made the
    // second case common by making people reach food faster.
    if (person.needs.hunger > limits.hunger) {
      telemetry.count('hungry_at_work_' + person.action);
    }
    if (opts.answers !== undefined &&
      person.needs[opts.answers] > limits[opts.answers]) {
      // Keyed by the verb as well as the need. Hunting and berry-picking both
      // answer hunger, and a check that could not tell them apart passed
      // happily on a build with the gathering exemption removed — the hunts
      // alone kept the total above zero.
      telemetry.count('pushed_on_' + opts.answers + '_' + person.action);
    }
    if (!opts.ignoreNeeds) {
      if (person.needs.thirst + ctx.needs.thirstRate * ahead >
        workLimit(person, 'thirst', limits, opts.answers)) return 'thirsty';
      // Curiosity and water exploration keep a narrow margin below starvation.
      // A food search with no edible pack contents opts into `ignoreHunger`
      // above, because the hunger being answered cannot also cancel its first
      // step. Thirst and cold retain their independent checks either way.
      if (!opts.ignoreHunger) {
        const hungerLimit = opts.answers === 'hunger' && person.action === 'explore'
          ? FOOD_SEARCH_HUNGER_LIMIT
          : workLimit(person, 'hunger', limits, opts.answers);
        if (person.needs.hunger + ctx.needs.hungerRate * ahead > hungerLimit) return 'hungry';
      }
      // Cold is read as it stands: its rate depends on the season and the roof
      // overhead, so projecting it forward from a per-tick constant would be a
      // guess dressed up as arithmetic.
      if (person.needs.cold > workLimit(person, 'cold', limits, opts.answers)) return 'cold';
    }

    // A committed child's long action must yield to being reunited with their
    // carer. Replanning them directly would erase progress without a reason;
    // this check is the same interruption path used for needs and danger.
    // Food- and water-answering actions are the survival exception: a hungry
    // child may forage farther away until they have something to eat.
    if (person.order === null && person.action !== 'go_home' && opts.answers !== 'hunger' &&
      opts.answers !== 'thirst' && ctx.childAwayFromCarer(person)) {
      return 'away_from_family';
    }

    // A hard ceiling on any one stretch, so no combination of conditions can
    // leave somebody locked in a job forever.
    if (person.workedTicks > MAX_WORK_STRETCH) return 'long_enough';
    return null;
  }

  /** Whether somebody is being set upon right now. One reading; see `Defence.assailantOf`. */
  private underAttack(person: Person, ctx: ActionContext): boolean {
    return assailantOf(person, id => ctx.peopleById.get(id), ctx.tick) !== null;
  }

  /**
   * Prepare the hands at the work site. Tool changes keep the action committed
   * for their configured ticks, so the ordinary think cadence cannot erase the
   * work before it begins; needs and danger still reach the short transition.
   */
  private prepareTool(
    person: Person, action: ToolAction, ctx: ActionContext, answers?: LethalNeed,
  ): boolean {
    if (!ctx.carry.autoEquipTools) return false;
    const changing = person.toolChangeAction === action && person.toolChangeTicks > 0;
    // Arms and possession can change during setup (a carried baby, a transfer).
    // Recheck the fit rather than finishing a two-handed change with one arm.
    const fit = fitToolForAction(person, action, ctx.carry, ctx.dropAt);
    if (fit.reason) {
      this.abandon(person, fit.reason, ctx);
      return true;
    }

    if (fit.changed || changing) {
      const interrupted = this.interruption(person, ctx, { ignoreLaden: true, answers });
      if (interrupted) {
        this.stop(person, interrupted, ctx);
        return true;
      }
      if (fit.changed) {
        person.actionTimer = Math.max(0, ctx.carry.equipTicks);
        person.toolChangeAction = action;
        person.toolChangeTicks = person.actionTimer;
        // This short setup is not work on the node/tree; avoid drawing it as a
        // harvest cycle or allowing a nearly-done work threshold to read it.
        person.actionTotal = 0;
        telemetry.count('tool_equipped_' + action);
      } else {
        person.toolChangeTicks--;
        person.actionTimer = person.toolChangeTicks;
      }
      if (person.toolChangeTicks > 0) return true;
      person.toolChangeAction = null;
    }
    return false;
  }

  /** A manual kit order changes equipment only after its full setup time. */
  private doManualEquip(person: Person, ctx: ActionContext): void {
    const slot = manualEquipSlot(person.action);
    const itemId = person.targetItemId;
    if (!slot || itemId === null) {
      this.abandon(person, 'equipment_order_lost', ctx);
      return;
    }
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true });
    if (interrupted) {
      this.stop(person, interrupted, ctx);
      return;
    }

    // The first call counts as the first setup tick. The action string and
    // targetItemId already live on Person, so saves need no parallel slot field.
    if (person.toolChangeAction !== person.action) {
      const refusal = manualEquipRefusal(person, itemId, slot);
      if (refusal) {
        this.abandon(person, refusal, ctx);
        return;
      }
      person.toolChangeAction = person.action;
      person.toolChangeTicks = Math.max(0, ctx.carry.equipTicks - 1);
      person.actionTimer = person.toolChangeTicks;
      person.actionTotal = 0;
    } else if (person.toolChangeTicks > 0) {
      person.toolChangeTicks--;
      person.actionTimer = person.toolChangeTicks;
    }
    if (person.toolChangeTicks > 0) return;

    // Possession, hands and the intended slot can all change during those
    // three ticks (for example, the item may be given away mid-change).
    const result = equipItemInSlot(person, itemId, slot, ctx.carry, ctx.dropAt);
    if (result) {
      this.abandon(person, result, ctx);
      return;
    }
    telemetry.count('manual_item_equipped');
    this.finish(person);
  }

  private doManualUnequip(person: Person, ctx: ActionContext): void {
    const slot = manualUnequipSlot(person.action);
    const itemId = person.targetItemId;
    if (!slot || itemId === null) {
      this.abandon(person, 'equipment_order_lost', ctx);
      return;
    }
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true });
    if (interrupted) {
      this.stop(person, interrupted, ctx);
      return;
    }
    if (person.toolChangeAction !== person.action) {
      const refusal = manualUnequipRefusal(person, itemId, slot, ctx.carry);
      if (refusal) {
        this.abandon(person, refusal, ctx);
        return;
      }
      person.toolChangeAction = person.action;
      person.toolChangeTicks = Math.max(0, ctx.carry.equipTicks - 1);
      person.actionTimer = person.toolChangeTicks;
      person.actionTotal = 0;
    } else if (person.toolChangeTicks > 0) {
      person.toolChangeTicks--;
      person.actionTimer = person.toolChangeTicks;
    }
    if (person.toolChangeTicks > 0) return;
    const result = unequipItemFromSlot(person, itemId, slot, ctx.carry);
    if (result) {
      this.abandon(person, result, ctx);
      return;
    }
    telemetry.count('manual_item_unequipped');
    this.finish(person);
  }

  /** A small, interruptible change of clothes; ownership stays in inventory. */
  private doChangeGarment(person: Person, ctx: ActionContext): void {
    const verb = person.action as ManualGarmentVerb;
    const itemId = person.targetItemId;
    if (!itemId) {
      this.abandon(person, 'equipment_order_lost', ctx);
      return;
    }
    const interrupted = this.interruption(person, ctx, {
      ignoreLaden: true, answers: verb === 'wear_garment' ? 'cold' : undefined,
    });
    if (interrupted) {
      this.stop(person, interrupted, ctx);
      return;
    }

    if (person.toolChangeAction !== person.action) {
      const refusal = manualGarmentRefusal(person, itemId, verb);
      if (refusal) {
        this.abandon(person, refusal, ctx);
        return;
      }
      person.toolChangeAction = person.action;
      person.toolChangeTicks = Math.max(0, ctx.carry.equipTicks - 1);
      person.actionTimer = person.toolChangeTicks;
      person.actionTotal = 0;
    } else if (person.toolChangeTicks > 0) {
      person.toolChangeTicks--;
      person.actionTimer = person.toolChangeTicks;
    }
    if (person.toolChangeTicks > 0) return;

    const result = changeGarment(person, itemId, verb);
    if (result) {
      this.abandon(person, result, ctx);
      return;
    }
    reconcileCarry(person, ctx.carry, ctx.dropAt);
    // An exploratory layer that teaches nothing under a roof or hearth would
    // otherwise be put on and taken off again every time the old layer wins
    // the scorer. Keep the attempt in the ordinary decaying recency map.
    if (verb === 'wear_garment') person.lately.set('warm-tried:' + itemId, 1);
    telemetry.count(verb === 'wear_garment' ? 'garment_worn' : 'garment_taken_off');
    this.finish(person);
  }

  /** Long repair work lives on the physical garment, so another worker can resume it. */
  private doMendGarment(person: Person, ctx: ActionContext): void {
    const itemId = person.targetItemId;
    const unitId = person.targetGarmentUnitId;
    const method = person.targetGarmentMendingMethod;
    if (!itemId || !unitId || !method) {
      this.abandon(person, 'garment_order_lost', ctx);
      return;
    }
    const plan = planGarmentMending(person, itemId, unitId, method);
    if (typeof plan === 'string') {
      this.abandon(person, plan, ctx);
      return;
    }
    const unit = person.inventory.garmentUnitsOf(itemId).find(candidate => candidate.unitId === unitId);
    if (!unit) {
      this.abandon(person, 'garment_not_owned', ctx);
      return;
    }
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true });
    if (interrupted) {
      this.stop(person, interrupted, ctx);
      return;
    }

    // The schema allows 140 points for forward compatibility; this action's
    // deliberately bounded job threshold is 100 work points.
    const threshold = 100;
    const pace = ctx.fineWorkPace?.(person) ?? 1;
    const progress = Math.min(threshold,
      unit.repairProgress + person.skillFactor('build') * pace);
    person.actionTimer = 1;
    person.actionTotal = threshold;
    person.workedTicks++;
    person.practice('build', 0.2);
    if (progress < threshold) {
      person.inventory.setGarmentUnitCondition(unitId, unit.wear, progress);
      return;
    }

    const materials: readonly (readonly [string, number])[] = method === 'tailoring'
      ? [['needle', 1], ['thread', 1]] : [['rope', 1]];
    try {
      person.inventory.consumeItems(materials, () => {
        const restored = method === 'tailoring' ? 1 : Math.min(1, unit.wear + 0.25);
        if (!person.inventory.setGarmentUnitCondition(unitId, restored, 0)) {
          throw new Error('garment changed during mending');
        }
      });
    } catch {
      this.abandon(person, 'mending_materials_missing', ctx);
      return;
    }
    telemetry.count('garment_mended_' + method);
    this.finish(person);
  }

  /** Apply the target-based dressing recipe to the selected physical hide garment. */
  private doDressHide(person: Person, ctx: ActionContext): void {
    const itemId = person.targetItemId;
    const unitId = person.targetGarmentUnitId;
    if (!itemId || !unitId) {
      this.abandon(person, 'garment_order_lost', ctx);
      return;
    }
    const plan = planHideDressing(person, itemId, unitId);
    if (typeof plan === 'string') {
      this.abandon(person, hideDressingReasonText(plan), ctx);
      return;
    }
    const unit = person.inventory.garmentUnitsOf(itemId).find(candidate => candidate.unitId === unitId);
    if (!unit) {
      this.abandon(person, 'garment_not_owned', ctx);
      return;
    }
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true });
    if (interrupted) {
      this.stop(person, interrupted, ctx);
      return;
    }

    const recipe = RECIPES.hide_dressing!;
    const threshold = recipe.workTicks;
    const pace = ctx.fineWorkPace?.(person) ?? 1;
    const progress = Math.min(threshold,
      (unit.dressingProgress ?? 0) + person.skillFactor(recipe.skill) * pace);
    person.actionTimer = 1;
    person.actionTotal = threshold;
    person.workedTicks++;
    person.practice(recipe.skill, 0.2);
    if (progress < threshold) {
      person.inventory.setGarmentDressing(unitId, false, progress);
      return;
    }

    try {
      person.inventory.consumeItems(Object.entries(recipe.ingredients), () => {
        if (!person.inventory.setGarmentDressing(unitId, true, 0)) {
          throw new Error('garment changed during dressing');
        }
      });
    } catch {
      this.abandon(person, hideDressingReasonText('dressing_fat_missing'), ctx);
      return;
    }
    telemetry.count('garment_hide_dressed');
    this.finish(person);
  }

  /** Eight interruptible strokes make the cloth rubbing visible before pigment commits. */
  private doDyeGarment(person: Person, ctx: ActionContext): void {
    const itemId = person.targetItemId;
    const unitId = person.targetGarmentUnitId;
    if (!itemId || !unitId) {
      this.abandon(person, 'garment_order_lost', ctx);
      return;
    }
    const plan = planGarmentDye(person, itemId, unitId);
    if (typeof plan === 'string') {
      this.abandon(person, garmentDyeReasonText(plan), ctx);
      return;
    }
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true });
    if (interrupted) {
      this.stop(person, interrupted, ctx);
      return;
    }
    const threshold = 8;
    if (person.actionTotal <= 0) person.actionTimer = threshold;
    person.workedTicks++;
    // Keep the shared work bar honest: timer is the remaining strokes, not a
    // one-tick marker that would make the first frame look 88% complete.
    person.actionTimer = Math.max(0, threshold - person.workedTicks);
    if (person.workedTicks < threshold) return;
    try {
      person.inventory.consumeItems([['red_ochre', 1]], () => {
        if (!person.inventory.setGarmentUnitDye(unitId, 'ochre')) {
          throw new Error('garment changed during dyeing');
        }
      });
    } catch {
      this.abandon(person, garmentDyeReasonText('dyeing_pigment_missing'), ctx);
      return;
    }
    telemetry.count('garment_dyed_ochre');
    this.finish(person);
  }

  /** Three interruptible work ticks to light a torch at a real hearth. */
  private doLightTorch(person: Person, ctx: ActionContext): void {
    const itemId = person.targetItemId;
    if (itemId !== 'torch' && itemId !== 'fat_torch') {
      this.abandon(person, 'torch_order_lost', ctx);
      return;
    }
    if (!ctx.hearthNear?.(person.x, person.y, 2)) {
      this.abandon(person, 'no_fire_near', ctx);
      return;
    }
    if (person.inventory.count(itemId) <= 0) {
      this.abandon(person, 'torch_not_owned', ctx);
      return;
    }
    const heldSlot = (['left', 'right'] as const).find(slot => person.equipment[slot]?.item === itemId);
    if (heldSlot && (person.equipment[heldSlot]!.lit ?? 0) > 0) {
      this.abandon(person, 'torch_already_lit', ctx);
      return;
    }
    if (!heldSlot && (person.armsTaken >= 2 || person.equipment.left && person.equipment.right)) {
      this.abandon(person, 'no_free_hand', ctx);
      return;
    }
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true, answers: 'cold' });
    if (interrupted) {
      this.stop(person, interrupted, ctx);
      return;
    }
    if (person.toolChangeAction !== 'light_torch') {
      person.toolChangeAction = 'light_torch';
      person.toolChangeTicks = TORCH_IGNITION_TICKS - 1;
      person.actionTimer = person.toolChangeTicks;
      person.actionTotal = TORCH_IGNITION_TICKS;
    } else if (person.toolChangeTicks > 0) {
      person.toolChangeTicks--;
      person.actionTimer = person.toolChangeTicks;
    }
    person.workedTicks++;
    person.practice('build', 0.2);
    if (person.toolChangeTicks > 0) return;

    const ticks = itemId === 'fat_torch'
      ? (ctx.light?.fatTorchTicks ?? 60) : (ctx.light?.torchTicks ?? 20);
    const refusal = igniteTorch(person, itemId, ticks);
    if (refusal) {
      this.abandon(person, refusal, ctx);
      return;
    }
    person.beliefs.learn('light:torch', 0.7, 0.25, 'own', ctx.tick);
    if (person.needs.cold > 0) person.beliefs.learn('warm:torch', 0.2, 0.25, 'own', ctx.tick);
    telemetry.count('torch_lit_' + itemId);
    this.finish(person);
  }

  private doHarvest(person: Person, ctx: ActionContext): void {
    const node = person.targetNodeId === null ? null : ctx.nodesById.get(person.targetNodeId);
    const travelAnswers: LethalNeed | undefined = node &&
      (ITEMS[node.itemId]?.nutrition ?? 0) > 0 ? 'hunger' : undefined;
    // M15 phase 20: a remembered place is found empty by looking at it, not
    // known to be empty from anywhere (the owner's rule that places are known
    // only by seeing them). Until it is in sight they walk on; once it is,
    // `observePlaces` has corrected the memory and this abandons. The cost
    // measured before — winter walks to stripped bushes — is what
    // `SeasonLore` answers for anybody who has learned the seasons.
    if (node?.depleted && person.distanceTo(node) > ctx.sightRadius) {
      telemetry.count('remembered_empty_walk');
      this.travel(person, ctx, travelAnswers);
      return;
    }
    if (!node || node.depleted) {
      let reason = 'node_gone';
      if (node?.depleted) {
        if (person.placeMemory.updateAt(`resource:${node.kind}`, node.x, node.y, 0)) {
          telemetry.count('stale_memory_resource_empty');
          reason = 'remembered_wrong';
        }
      }
      this.abandon(person, reason, ctx);
      return;
    }
    // M15 phase 37: ore comes out of a hill only for somebody who knows how.
    // Reached only by an order (`Ore.wantedOreKinds` offers a person no node
    // they cannot work), and the reason is shown.
    if (!canWork(person, node.kind)) {
      this.abandon(person, 'cannot_mine', ctx);
      return;
    }
    // M15 phase 21d: somebody who knows the plant will not pick it. Reached
    // only by an order — nobody chooses it, since `appealOf` is zero — and the
    // reason is shown, because an order that just stops is a bug the UI must
    // explain.
    if (knowsPoisonous(person, node.itemId)) {
      this.abandon(person, 'knows_poisonous', ctx);
      return;
    }
    if (person.yieldKey === null && (ITEMS[node.itemId]?.nutrition ?? 0) > 0) {
      person.yieldKey = node.kind === 'fish' ? 'yield:fish' : 'yield:forage';
    }

    if (!this.travel(person, ctx, travelAnswers)) return;

    const setupAnswers = (ITEMS[node.itemId]?.nutrition ?? 0) > 0
      ? 'hunger'
      : answersColdProject(person, ctx) ? 'cold' : undefined;
    // Fish are the one harvest a spear improves. Keep a spear that's already
    // fitted in hand through this pull; ordinary foraging still clears tools
    // that would otherwise occupy the worker's hands.
    const harpoon = node.kind === 'fish' && person.inventory.has('spear') &&
      (person.equipment.left?.item === 'spear' || person.equipment.right?.item === 'spear');
    if (person.action === 'forage' && !harpoon && this.prepareTool(person, 'forage', ctx, setupAnswers)) return;
    const owner = ctx.territoryOwnerAt(node.x, node.y);
    if (owner !== null && owner !== person.bandId) ctx.onTerritoryUse(person, owner);

    // Work phase: a pull takes time, scaled by the relevant skill.
    if (person.actionTimer <= 0) {
      person.actionTimer = Math.ceil(node.def.harvestTicks / person.skillFactor(node.def.skill));
    }
    person.actionTimer--;
    person.workedTicks++;
    if ((ITEMS[node.itemId]?.nutrition ?? 0) > 0) telemetry.count('compact_food_work_ticks_' + (node.kind === 'fish' ? 'fish' : 'gather'));
    if (person.actionTimer > 0) return;

    const yieldUnits = Math.max(1, Math.round(
      (1 + person.skillFactor(node.def.skill)) * forageYieldFactor(person, node.kind) *
        (harpoon ? 1.5 : 1)
    ));
    // Some errands name a physical quantity (`targetItemCount`) on the person.
    // Respect it for harvesting too: otherwise a clay bank's repeated pulls
    // can fill a carrier before they return for the other fireplace material.
    const requestedCount = person.targetItemId === node.itemId && person.targetItemCount !== null
      ? person.targetItemCount : null;
    const requestedRemaining = requestedCount === null ? null
      : Math.max(0, requestedCount - person.inventory.count(node.itemId));
    if (requestedRemaining === 0) {
      this.stop(person, 'gathered_enough', ctx);
      return;
    }
    const pullUnits = requestedRemaining === null ? yieldUnits : Math.min(yieldUnits, requestedRemaining);
    const feeds = (ITEMS[node.itemId]?.nutrition ?? 0) > 0;
    let eatenAtSource = 0;
    if (feeds && person.needs.hunger >= ctx.carry.eatAtSourceAt) {
      while (eatenAtSource < pullUnits && person.needs.hunger >= ctx.carry.eatAtSourceAt &&
        node.amount > 0 && node.take(1) > 0) {
        consumeFoodAtSource(person, node.itemId, ctx.tick, ctx.motivation.cravings, ctx.healthRng,
          ctx.world.waterKind !== undefined);
        person.handled.set(node.itemId, ctx.tick);
        eatenAtSource++;
        telemetry.count('ate_at_source');
      }
    }
    const room = Math.max(0, Math.min(
      person.carryCapacity - person.carrying,
      itemCapacityFor(person, ctx.carry, node.itemId) - person.inventory.count(node.itemId),
    ));
    const taken = node.take(Math.min(pullUnits - eatenAtSource, room));
    if (room === 0 && !node.depleted) telemetry.count('hand_capacity_blocked');
    if (taken > 0 || eatenAtSource > 0) {
      telemetry.count('compact_food_nutrition_' + (node.kind === 'fish' ? 'fish' : 'gather'), (ITEMS[node.itemId]?.nutrition ?? 0) * (taken + eatenAtSource));
      person.inventory.add(node.itemId, taken);
      person.yieldNutrition += (ITEMS[node.itemId]?.nutrition ?? 0) * taken;
      person.practice(node.def.skill, 0.6);
      telemetry.count('harvest_' + node.kind);
      if (node.kind === 'fish' && ctx.world.isShallow(person.x, person.y)) {
        telemetry.count('harvest_fish_shallows');
      }
      person.placeMemory.updateAt(`resource:${node.kind}`, node.x, node.y,
        node.amount >= node.def.maxAmount * 0.66 ? 2 : node.amount > 0 ? 1 : 0);
      if (node.depleted) {
        // Nearby people watched this resource run out too. Leaving their
        // memories untouched sent the whole group to the same bare patch in
        // turn; share only this directly witnessed fact, through the people
        // hash, and only with observers who already knew the place.
        for (const witness of ctx.peopleHash.queryRadius(node.x, node.y, ctx.sightRadius)) {
          if (witness.id === person.id || !witness.alive) continue;
          if (witness.placeMemory.updateAt(`resource:${node.kind}`, node.x, node.y, 0)) {
            telemetry.count('shared_resource_depletion_seen');
          }
        }
      }
    }

    // Keep going unless something stops us.
    //
    // `answers` is decided per node rather than per verb: `forage` is berries at
    // one bush and flint at the next, and only one of those is a reason to keep
    // going while hungry.
    const nextPull = Math.ceil(node.def.harvestTicks / person.skillFactor(node.def.skill));
    const stop = requestedCount !== null && person.inventory.count(node.itemId) >= requestedCount
      ? 'gathered_enough'
      : node.depleted
      ? 'node_empty'
      : room === 0
        ? 'hands_full'
      : this.interruption(person, ctx, {
          lookaheadTicks: nextPull,
          answers: feeds ? 'hunger' : answersColdProject(person, ctx) ? 'cold' : undefined,
        });
    if (stop) {
      // `gather_for_site` is normally an NPC scoring decision and ends so the
      // planner can choose haul/build on its next think. An explicit player
      // build order keeps the same intent and routes the gathered load to its
      // named site without asking manual autonomy to make another decision.
      const site = person.isPlayer && ['gathered_enough', 'node_empty', 'hands_full'].includes(stop) &&
        person.order === 'build' && person.targetBuildingId !== null
        ? ctx.buildingsById.get(person.targetBuildingId) : undefined;
      if (site && !site.complete && site.wants(person.inventory)) {
        person.action = 'haul';
        person.actionTimer = 0;
        person.targetNodeId = null;
        person.targetItemId = null;
        person.targetItemCount = null;
        person.targetX = site.centerX;
        person.targetY = site.centerY;
        return;
      }
      this.stop(person, stop, ctx);
      return;
    }
    person.actionTimer = Math.ceil(node.def.harvestTicks / person.skillFactor(node.def.skill));
  }

  /**
   * Cutting tall grass for thatch — M15 phase 23b (M14 phase 9b).
   *
   * Aimed at a tile, not an entity, because grass is a layer (`Grass.ts`). A
   * cut takes `CUT_BITE` off the tile through `World.graze`, so a meadow that
   * has been mown looks mown and a herd arriving later finds less to eat; the
   * thatch is what `cordage` turns into rope and what the bed will be made of.
   * When the tile is down to its root they move to the nearest tall one, the
   * way mowing goes, and stop only when there is none within reach.
   *
   * A pull is a few ticks, so the interruption check lives on every cut and
   * nothing here needs to bank progress: the tile's height *is* the progress.
   */
  private doCutGrass(person: Person, ctx: ActionContext): void {
    if (person.targetX === null || person.targetY === null) {
      this.abandon(person, 'grass_gone', ctx);
      return;
    }
    if ((ctx.snowDepth ?? 0) >= SNOW_BURY_AT) {
      this.abandon(person, 'grass_under_snow', ctx);
      return;
    }
    const tx = Math.floor(person.targetX);
    const ty = Math.floor(person.targetY);
    if (ctx.world.grassAt(tx, ty) < CUT_FLOOR + 0.05) {
      // The tile they were sent to has been cropped already, by them or by
      // a herd. Look for more before giving up.
      const next = ctx.world.findTallGrass(person.x, person.y, 4, CUT_ABOVE);
      if (!next) {
        this.stop(person, 'grass_cut', ctx);
        return;
      }
      person.targetX = next.x;
      person.targetY = next.y;
    }
    if (!this.travel(person, ctx)) return;
    const owner = ctx.territoryOwnerAt(person.targetX, person.targetY);
    if (owner !== null && owner !== person.bandId) ctx.onTerritoryUse(person, owner);

    if (person.actionTimer <= 0) person.actionTimer = Math.ceil(10 / person.skillFactor('forage'));
    person.actionTimer--;
    person.workedTicks++;
    if (person.actionTimer > 0) return;

    const room = Math.max(0, Math.min(
      person.carryCapacity - person.carrying,
      itemCapacityFor(person, ctx.carry, 'thatch') - person.inventory.count('thatch'),
    ));
    if (room === 0) {
      this.stop(person, 'hands_full', ctx);
      return;
    }
    const here = Math.floor(person.targetX);
    const there = Math.floor(person.targetY);
    const standing = ctx.world.grassAt(here, there);
    const bite = Math.min(CUT_BITE, Math.max(0, standing - CUT_FLOOR));
    const taken = ctx.world.graze(here, there, bite);
    const units = Math.min(room, Math.max(1, Math.round(taken * THATCH_PER_HEIGHT * person.skillFactor('forage'))));
    person.inventory.add('thatch', units);
    person.practice('forage', 0.4);
    telemetry.count('grass_cut');

    const stop = this.interruption(person, ctx, { lookaheadTicks: Math.ceil(10 / person.skillFactor('forage')) });
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }
    person.actionTimer = Math.ceil(10 / person.skillFactor('forage'));
  }

  /**
   * Setting a fruit tree - M15 phase 24, the first investment in the game
   * that pays a generation later. One piece of fruit (the pip or the nut is in
   * it) goes into the ground on a tile beside the camp and a seedling stands
   * there; it is the same `Tree` the forest seeds, so it ages, bears and dies
   * by `ForestSystem` with nothing special-cased.
   *
   * Short enough (`PLANT_TICKS`) that nothing needs banking on the ground, and
   * it checks for interruption like any other work. Every way it can stop has a
   * worded reason, because a person standing over a hole they did not dig is the
   * silent refusal this project has been burned by before.
   */
  private doPlant(person: Person, ctx: ActionContext): void {
    if (person.targetX === null || person.targetY === null) {
      this.abandon(person, 'nowhere_to_plant', ctx);
      return;
    }
    if (techPower(person, 'arboriculture') <= 0) {
      this.abandon(person, 'dont_know_how', ctx);
      return;
    }
    const fruit = plantable(person);
    if (!fruit) {
      this.abandon(person, 'no_fruit_to_plant', ctx);
      return;
    }
    // Nothing takes root in frozen ground, and a sapling set into it is a piece
    // of fruit thrown away.
    if (ctx.seasonGrowth <= 0) {
      this.abandon(person, 'wrong_season', ctx);
      return;
    }
    const tx = Math.floor(person.targetX);
    const ty = Math.floor(person.targetY);
    const refusal = plantingRefusal(
      { world: ctx.world, treeHash: ctx.treeHash, built: ctx.buildingAt }, tx, ty);
    if (refusal) {
      this.abandon(person, refusal, ctx);
      return;
    }
    if (!this.travel(person, ctx)) return;
    const owner = ctx.territoryOwnerAt(person.targetX, person.targetY);
    if (owner !== null && owner !== person.bandId) ctx.onTerritoryUse(person, owner);

    const ticks = Math.ceil(PLANT_TICKS * orchardFactor(person) / person.skillFactor('farm'));
    if (person.actionTimer <= 0) person.actionTimer = ticks;
    person.actionTimer--;
    person.workedTicks++;
    person.practice('farm', 0.4);
    if (person.actionTimer > 0) {
      const stop = this.interruption(person, ctx, { lookaheadTicks: person.actionTimer });
      if (stop) this.stop(person, stop, ctx);
      return;
    }

    const tree = ctx.plantTree(fruit.species, tx, ty);
    if (!tree) {
      this.abandon(person, 'no_room_for_a_tree', ctx);
      return;
    }
    person.inventory.remove(fruit.item, 1);
    telemetry.count('tree_planted');
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t('planted a fruit tree'),
      kind: 'did',
    });
    this.finish(person);
  }

  /**
   * Digging a hole, one lift at a time — M15 phase 26c. The earth comes up into
   * the hands as `earth` and the ground goes down; the work is banked in the
   * ground itself (`World.offset`), which is what the AGENTS.md rule on long
   * actions asks for: stopped half-way, the hole stays half-dug and the next
   * order carries on from there.
   *
   * It stops, and says why, when the hole is deep enough to climb out of
   * (`DIG_TO`), when the hands are full of what has been dug, or when there is
   * no tool; ground that is water or rock is refused where the order is given.
   */
  private doDig(person: Person, ctx: ActionContext): void {
    if (person.targetBuildingId !== null) { this.doEarthwork(person, ctx); return; }
    if (person.targetX === null || person.targetY === null) {
      this.abandon(person, 'nowhere_to_dig', ctx);
      return;
    }
    if (person.action === 'dig_mud' && !canDigBankMud(ctx.world, person.targetX, person.targetY)) {
      this.abandon(person, 'no_mud_bank', ctx); return;
    }
    const interrupted = this.interruption(person, ctx);
    if (interrupted) { this.stop(person, interrupted, ctx); return; }
    const tool = digTool(person);
    if (!tool) {
      this.abandon(person, digToolFailure(person), ctx);
      return;
    }
    const tx = Math.floor(person.targetX);
    const ty = Math.floor(person.targetY);
    const biome = ctx.world.biomeAt(tx, ty);
    if (biome === 'water' || biome === 'rock') {
      this.abandon(person, 'ground_too_hard', ctx);
      return;
    }
    if (ctx.world.depthDug(tx, ty) >= DIG_TO - 1e-9) {
      this.stop(person, 'dug_deep_enough', ctx);
      return;
    }
    if (!this.travel(person, ctx)) return;
    const owner = ctx.territoryOwnerAt(person.targetX, person.targetY);
    if (owner !== null && owner !== person.bandId) ctx.onTerritoryUse(person, owner);

    const ticks = Math.ceil(DIG_TICKS / (person.skillFactor('build') * tool.power));
    if (person.actionTimer <= 0) person.actionTimer = ticks;
    person.actionTimer--;
    person.workedTicks++;
    if (person.actionTimer > 0) return;

    const depth = ctx.world.depthDug(tx, ty);
    const kind = person.action === 'dig_mud'
      ? { item: 'mud' as const, topsoil: depth < TOPSOIL_ITEMS * EARTH_UNIT, limit: LIFT }
      : liftKind(ctx.world, tx, ty, depth);
    const room = Math.max(0, Math.min(
      person.carryCapacity - person.carrying,
      itemCapacityFor(person, ctx.carry, kind.item) - person.inventory.count(kind.item),
    ));
    if (room === 0) {
      this.stop(person, 'hands_full', ctx);
      return;
    }
    // Never past the depth asked for: the last lift takes what is left.
    const left = Math.max(1, Math.round((DIG_TO - depth) / EARTH_UNIT));
    const lift = Math.min(room, kind.limit, left);
    this.takeEarth(person, ctx, tx, ty, lift, kind);
    if (ctx.world.isWater(tx, ty)) {
      // M15 phase 26d: the hole reached the water and filled. Whoever was
      // digging it is standing in the water now; put them on the bank and say so.
      telemetry.count('trench_flooded');
      const bank = ctx.world.findWalkableNear(tx, ty);
      if (bank) { person.x = bank.x + 0.5; person.y = bank.y + 0.5; }
      this.stop(person, 'water_came_in', ctx);
      return;
    }
    telemetry.count(kind.item === 'mud' ? 'mud_dug' : 'earth_dug', lift);

    const stop = this.interruption(person, ctx, { lookaheadTicks: ticks });
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }
    person.actionTimer = ticks;
  }

  /**
   * Putting earth down — the other half of `doDig`, and what makes a mound out
   * of it. Piled until the ground stands `PILE_TO` above what it was; past that
   * the order is refused with the reason, because a heap does not stand taller
   * than its footing without a wall. It carries on until the hands are empty.
   */
  private doPile(person: Person, ctx: ActionContext): void {
    if (person.targetBuildingId !== null) { this.doEarthwork(person, ctx); return; }
    if (person.targetX === null || person.targetY === null) {
      this.abandon(person, 'nowhere_to_put_the_earth', ctx);
      return;
    }
    if (person.inventory.count('earth') <= 0) {
      this.abandon(person, 'no_earth', ctx);
      return;
    }
    const tx = Math.floor(person.targetX);
    const ty = Math.floor(person.targetY);
    const biome = ctx.world.biomeAt(tx, ty);
    if (biome === 'water' || biome === 'rock') {
      this.abandon(person, 'nowhere_to_put_the_earth', ctx);
      return;
    }
    if (-ctx.world.depthDug(tx, ty) >= PILE_TO - 1e-9) {
      this.stop(person, 'piled_high_enough', ctx);
      return;
    }
    if (!this.travel(person, ctx)) return;
    const owner = ctx.territoryOwnerAt(person.targetX, person.targetY);
    if (owner !== null && owner !== person.bandId) ctx.onTerritoryUse(person, owner);

    const ticks = Math.ceil(PILE_TICKS / person.skillFactor('build'));
    if (person.actionTimer <= 0) person.actionTimer = ticks;
    person.actionTimer--;
    person.workedTicks++;
    if (person.actionTimer > 0) return;

    const headroom = Math.max(1, Math.round((PILE_TO + ctx.world.depthDug(tx, ty)) / EARTH_UNIT));
    const carried = person.inventory.count('earth');
    const lift = Math.min(LIFT, carried, headroom);
    this.setEarthDown(person, ctx, tx, ty, lift);
    if (person.inventory.count('earth') <= 0) {
      this.stop(person, 'earth_spent', ctx);
      return;
    }

    // Laden is the whole point of this verb, so it is the one long action that
    // does not read a full pack as a reason to stop.
    const stop = this.interruption(person, ctx, { lookaheadTicks: ticks, ignoreLaden: true });
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }
    person.actionTimer = ticks;
  }

  /**
   * One lift of earth out of a tile into the hands: the ground goes down, the
   * fertile layer (if it is the top) comes up with it, and what was dug is in
   * the pack. Shared by the single-tile `dig` and by the earthwork loop, so
   * there is one definition of what a lift does.
   */
  private takeEarth(
    person: Person, ctx: ActionContext, tx: number, ty: number, lift: number,
    kind: { item: 'earth' | 'mud'; topsoil: boolean }
  ): void {
    ctx.world.dig(tx, ty, lift * EARTH_UNIT);
    if (kind.topsoil) {
      // The fertile layer comes up with the earth and leaves the tile.
      const taken = ctx.world.soil.strip(ctx.world.index(tx, ty), lift / TOPSOIL_ITEMS);
      person.earthOrganic += taken.organic;
      person.earthNutrient += taken.nutrient;
    }
    person.inventory.add(kind.item, lift);
    person.practice('build', 0.3);
  }

  /**
   * The other half: `lift` items of carried earth set down on a tile. The earth
   * brings its richness, the average of what is in the hands, mixed into the
   * tile it is heaped on (subsoil dilutes it, so the mean falls).
   */
  private setEarthDown(person: Person, ctx: ActionContext, tx: number, ty: number, lift: number): void {
    const carried = person.inventory.count('earth');
    const organic = person.earthOrganic / carried;
    const nutrient = person.earthNutrient / carried;
    ctx.world.soil.bury(ctx.world.index(tx, ty), lift, organic, nutrient);
    person.earthOrganic -= organic * lift;
    person.earthNutrient -= nutrient * lift;
    ctx.world.pile(tx, ty, lift * EARTH_UNIT);
    person.inventory.remove('earth', lift);
    if (person.inventory.count('earth') <= 0) { person.earthOrganic = 0; person.earthNutrient = 0; }
    person.practice('build', 0.2);
    telemetry.count('earth_piled', lift);
  }

  /**
   * Working an earthwork — M15 phase 26c, and both earth verbs when they are
   * aimed at a design rather than at a tile. One lift at a time, each written
   * to the tile it was taken from or put on (`EarthworkTile.progress`) the
   * instant it is done: a digger stopped for a drink leaves the ditch half
   * dug, and whoever comes next carries on from there. The interruption check
   * follows every lift, laden or not, because a full armful is what this job
   * *is*.
   *
   * What the next lift is depends on the hands and on what is left of the plan,
   * and is decided afresh each tick from those two things, so it never needs
   * to remember a half-made decision:
   *
   *  1. earth in the hands and something left to heap: heap it;
   *  2. something left to dig: dig it, or, with the hands full of earth and
   *     nothing to heap, carry the spoil to a tile beside the work and put it
   *     down (a ditch grows a bank that way); with the hands full of mud, set
   *     it down where it is, since clay is not spoil;
   *  3. only heaping left and no earth: scrape some from ground near the plan.
   *
   * Stops, each with its reason on the screen: no tool, the plan finished,
   * the hands full of something that is not earth, nowhere to put the spoil
   * (`nowhere_to_put_the_earth`), nowhere to scrape from.
   */
  private doEarthwork(person: Person, ctx: ActionContext): void {
    const site = person.targetBuildingId === null ? undefined : ctx.buildingsById.get(person.targetBuildingId);
    if (!site || !site.earth) {
      this.abandon(person, 'site_gone', ctx);
      return;
    }
    if (site.complete) {
      this.stop(person, 'earthwork_done', ctx);
      return;
    }
    if (!site.def.earthwork && site.earthDone) {
      // A silo that has been dug is built next, by the same hands.
      person.action = 'build';
      person.actionTimer = 0;
      return;
    }
    const lacks = earthworkWorkRefusal(person, site);
    if (lacks) {
      this.abandon(person, lacks, ctx);
      return;
    }
    const world = ctx.world;
    const tool = digTool(person);
    const builtOn = (x: number, y: number): boolean => {
      for (const other of ctx.buildingsById.values()) if (other.contains(x, y)) return true;
      return false;
    };
    const digs = pendingTiles(site.earth, 'dig');
    const heaps = pendingTiles(site.earth, 'pile');
    const carried = person.inventory.count('earth');

    // --- What is the next lift, and where? -----------------------------------
    type Task = 'dig' | 'pile' | 'spoil' | 'borrow';
    let task: Task;
    let tile: { x: number; y: number };
    let planTile: EarthworkTile | null = null;
    let plannedStand: { x: number; y: number } | null = null;
    const reachable = (tiles: readonly EarthworkTile[], rimFor?: (tile: EarthworkTile) => boolean) => {
      let best: { tile: EarthworkTile; stand: { x: number; y: number }; distance: number } | null = null;
      for (const candidate of tiles) {
        const rim = rimFor?.(candidate) ?? false;
        const stand = rim
          ? standingForRim(world, candidate, person.x, person.y, site.earth!,
            { x: Math.floor(person.x), y: Math.floor(person.y) })
          : standingFor(world, candidate, person.x, person.y,
            { x: Math.floor(person.x), y: Math.floor(person.y) });
        if (!stand) continue;
        // The action is re-evaluated every tick. Keep walking toward the same
        // bank while it remains useful; otherwise a nearer tile can replace
        // the target on each step and make the worker wander between banks.
        const alreadyHeadingThere = person.targetX === stand.x && person.targetY === stand.y &&
          (Math.floor(person.x) !== stand.x || Math.floor(person.y) !== stand.y);
        const distance = alreadyHeadingThere ? -1
          : Math.abs(candidate.x - person.x) + Math.abs(candidate.y - person.y);
        if (!best || distance < best.distance) best = { tile: candidate, stand, distance };
      }
      return best;
    };
    const cutOff = (): void => {
      const waterAtTheBank = [...digs, ...heaps].some(candidate =>
        [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => (dx !== 0 || dy !== 0) &&
          world.isWater(candidate.x + dx, candidate.y + dy))));
      const reason = waterAtTheBank ? 'earthwork_water_cutoff' : 'earthwork_bank_unreachable';
      telemetry.count(reason);
      ctx.onEarthworkCutOff?.(person, site, reason);
      this.abandon(person, reason, ctx);
    };
    if (carried > 0 && heaps.length > 0) {
      task = 'pile';
      const choice = reachable(heaps);
      if (!choice) { cutOff(); return; }
      planTile = choice.tile;
      plannedStand = choice.stand;
      tile = planTile;
    } else if (digs.length > 0) {
      const choice = reachable(digs, candidate => candidate.goal * EARTH_UNIT >= world.pitDepth - 1e-9);
      if (!choice) { cutOff(); return; }
      planTile = choice.tile;
      plannedStand = choice.stand;
      if (world.isWater(planTile.x, planTile.y)) {
        // Water has been into this tile already and done the digging.
        this.finishTile(person, site, planTile, planTile.goal - planTile.progress);
        return;
      }
      const kind = liftKind(world, planTile.x, planTile.y, world.depthDug(planTile.x, planTile.y));
      const room = Math.max(0, Math.min(
        person.carryCapacity - person.carrying,
        itemCapacityFor(person, ctx.carry, kind.item) - person.inventory.count(kind.item),
      ));
      if (room > 0) {
        task = 'dig';
        tile = planTile;
      } else if (carried > 0) {
        const spoil = spoilTile(world, site.earth, person.x, person.y, builtOn);
        if (!spoil) {
          this.abandon(person, 'nowhere_to_put_the_earth', ctx);
          return;
        }
        task = 'spoil';
        tile = spoil;
        planTile = null;
      } else if (person.inventory.count('mud') > 0) {
        // Clay is not spoil. Set it down where they stand, for whoever wants it.
        const mud = person.inventory.count('mud');
        person.inventory.remove('mud', mud);
        ctx.dropAt(Math.floor(person.x), Math.floor(person.y), 'mud', mud);
        telemetry.count('mud_set_down', mud);
        return;
      } else {
        this.stop(person, 'hands_full', ctx);
        return;
      }
    } else if (heaps.length > 0) {
      const scrape = borrowTile(world, site.earth, person.x, person.y, builtOn);
      if (!scrape) {
        this.abandon(person, 'nowhere_to_dig', ctx);
        return;
      }
      task = 'borrow';
      tile = scrape;
    } else {
      this.stop(person, 'earthwork_done', ctx);
      return;
    }

    // --- Get there ------------------------------------------------------------
    // A tile that is to become a pit is worked from its rim: nobody stands in a
    // hole that is about to stop being ground. The rim is a walkable neighbour
    // that is not itself a tile still waiting to be dug.
    const rim = task === 'dig' && planTile !== null && planTile.goal * EARTH_UNIT >= world.pitDepth - 1e-9;
    const stand = plannedStand ?? (rim
      ? standingForRim(world, tile, person.x, person.y, site.earth)
      : standingFor(world, tile, person.x, person.y));
    if (!stand) {
      this.abandon(person, 'cannot_reach', ctx);
      return;
    }
    person.targetX = stand.x;
    person.targetY = stand.y;
    if (!this.travel(person, ctx)) return;
    const owner = ctx.territoryOwnerAt(tile.x, tile.y);
    if (owner !== null && owner !== person.bandId) ctx.onTerritoryUse(person, owner);

    const ticks = task === 'dig' || task === 'borrow'
      ? Math.ceil(DIG_TICKS / (person.skillFactor('build') * (tool?.power ?? 1)))
      : Math.ceil(PILE_TICKS / person.skillFactor('build'));
    if (person.actionTimer <= 0) person.actionTimer = ticks;
    person.actionTimer--;
    person.workedTicks++;
    if (person.actionTimer > 0) return;

    // --- The lift -------------------------------------------------------------
    let finished = false;
    if (task === 'dig' || task === 'borrow') {
      const depth = world.depthDug(tile.x, tile.y);
      const kind = liftKind(world, tile.x, tile.y, depth);
      const room = Math.max(0, Math.min(
        person.carryCapacity - person.carrying,
        itemCapacityFor(person, ctx.carry, kind.item) - person.inventory.count(kind.item),
      ));
      if (room === 0) { person.actionTimer = 0; return; }
      const left = task === 'dig'
        ? planTile!.goal - planTile!.progress
        : Math.max(1, BORROW_DEPTH - Math.round(depth / EARTH_UNIT));
      const lift = Math.min(room, kind.limit, left);
      this.takeEarth(person, ctx, tile.x, tile.y, lift, kind);
      const flooded = world.isWater(tile.x, tile.y);
      if (flooded) {
        // The cut reached the water and filled; whoever was standing in it is
        // put on the bank. For a moat that is the design working, not a refusal.
        telemetry.count('trench_flooded');
        const bank = world.findWalkableNear(tile.x, tile.y);
        if (bank && !world.isWalkable(person.x, person.y)) { person.x = bank.x + 0.5; person.y = bank.y + 0.5; }
      } else {
        telemetry.count(kind.item === 'mud' ? 'mud_dug' : 'earth_dug', lift);
      }
      telemetry.count('earthwork_lifts');
      if (task === 'dig') finished = site.addEarth(planTile!, flooded ? planTile!.goal - planTile!.progress : lift);
    } else {
      const headroom = Math.max(1, Math.round((PILE_TO + world.depthDug(tile.x, tile.y)) / EARTH_UNIT));
      const lift = Math.min(LIFT, carried, headroom,
        task === 'pile' ? planTile!.goal - planTile!.progress : LIFT);
      this.setEarthDown(person, ctx, tile.x, tile.y, lift);
      telemetry.count('earthwork_lifts');
      if (task === 'pile') finished = site.addEarth(planTile!, lift);
    }

    if (finished && !site.complete) {
      // The hollow of a storage pit is dug: carry on to lining it.
      telemetry.count('hollow_dug');
      person.action = 'build';
      person.actionTimer = 0;
      return;
    }
    if (finished) {
      telemetry.count('earthwork_completed');
      telemetry.count('completed_' + site.def.id);
      person.chronicle.push({
        tick: ctx.tick,
        ageDays: person.age,
        text: t('finished {thing}', { thing: aNoun(site.def.label.toLowerCase()) }),
        kind: 'did',
      });
      this.finish(person);
      return;
    }
    const stop = this.interruption(person, ctx, { lookaheadTicks: ticks, ignoreLaden: true });
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }
    person.actionTimer = 0;
  }

  /** A tile the water took before anyone reached it counts as dug: the work is done for it. */
  private finishTile(person: Person, site: Building, tile: EarthworkTile, items: number): void {
    if (site.addEarth(tile, items)) {
      telemetry.count('earthwork_completed');
      telemetry.count('completed_' + site.def.id);
      this.finish(person);
    }
  }

  /** Picking fruit off a standing tree. Same rhythm as any other harvest. */
  private doPickFruit(person: Person, ctx: ActionContext): void {
    const tree = person.targetTreeId === null ? null : ctx.treesById.get(person.targetTreeId);
    if (!tree || !tree.standing || tree.fruit < 1) {
      // Two different disappointments, and the player is owed the difference.
      // A tree that never had any is `no_fruit`; a tree whose crop is lying
      // rotten underneath it is a season having turned while somebody walked,
      // which reads as a bug unless the game says so. Since M9.6 phase 1c the
      // second is the common one in late autumn.
      const fallen = !!tree && tree.standing && tree.windfall > 0;
      this.abandon(person, fallen ? 'fruit_fallen' : 'no_fruit', ctx);
      return;
    }

    person.targetX = tree.x;
    person.targetY = tree.y;
    if (!this.travel(person, ctx, 'hunger')) return;
    const owner = ctx.territoryOwnerAt(tree.x, tree.y);
    if (owner !== null && owner !== person.bandId) ctx.onTerritoryUse(person, owner);

    if (person.actionTimer <= 0) {
      person.actionTimer = Math.ceil(9 / person.skillFactor('forage'));
    }
    person.actionTimer--;
    person.workedTicks++;
    telemetry.count('compact_food_work_ticks_gather');
    if (person.actionTimer > 0) return;

    const room = Math.max(0, Math.min(
      person.carryCapacity - person.carrying,
      itemCapacityFor(person, ctx.carry, tree.def.fruitItem ?? '') - person.inventory.count(tree.def.fruitItem ?? ''),
    ));
    const fruitId = tree.def.fruitItem;
    const yieldUnits = Math.max(1, Math.round(
      person.skillFactor('forage') * 2 * forageYieldFactor(person, 'fruit')
    ));
    let eatenAtSource = 0;
    if (fruitId && (ITEMS[fruitId]?.nutrition ?? 0) > 0 &&
      person.needs.hunger >= ctx.carry.eatAtSourceAt) {
      while (eatenAtSource < yieldUnits && person.needs.hunger >= ctx.carry.eatAtSourceAt &&
        tree.fruit > 0 && tree.pick(1) > 0) {
        consumeFoodAtSource(person, fruitId, ctx.tick, ctx.motivation.cravings, ctx.healthRng,
          ctx.world.waterKind !== undefined);
        person.handled.set(fruitId, ctx.tick);
        eatenAtSource++;
        telemetry.count('ate_at_source');
      }
    }
    const picked = tree.pick(Math.min(Math.max(0, yieldUnits - eatenAtSource), room));
    if (room === 0 && tree.fruit > 0) telemetry.count('hand_capacity_blocked');
    if ((picked > 0 || eatenAtSource > 0) && tree.def.fruitItem) {
      telemetry.count('compact_food_nutrition_gather', (ITEMS[tree.def.fruitItem]?.nutrition ?? 0) * (picked + eatenAtSource));
      if (picked > 0) person.inventory.add(tree.def.fruitItem, picked);
      person.yieldNutrition += (ITEMS[tree.def.fruitItem]?.nutrition ?? 0) * picked;
      person.practice('forage', 0.5);
      telemetry.count('picked_' + tree.def.fruitItem);
    }

    const stop = tree.fruit < 1
      ? 'tree_bare'
      : room === 0
        ? 'hands_full'
      : this.interruption(person, ctx, { answers: 'hunger' });
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }
    person.actionTimer = Math.ceil(9 / person.skillFactor('forage'));
  }

  /**
   * Felling a tree.
   *
   * Slow, and permanent. A grown oak is the better part of an in-game day's
   * work with bare hands, and when it goes down it does not come back — the
   * only new trees anywhere come from seed cast by trees still standing.
   */
  private doChop(person: Person, ctx: ActionContext): void {
    // Recheck each tick: a carried axe may be dropped, stolen or transferred
    // after the order is issued. Do not move or advance trunk progress barehanded.
    if (!hasFellingAxe(person)) {
      this.abandon(person, 'no_felling_axe', ctx);
      return;
    }
    const tree = person.targetTreeId === null ? null : ctx.treesById.get(person.targetTreeId);
    if (!tree || !tree.standing) {
      this.abandon(person, 'tree_gone', ctx);
      return;
    }

    if (person.yieldKey === null) person.yieldKey = 'yield:pick';
    person.targetX = tree.x;
    person.targetY = tree.y;
    if (!this.travel(person, ctx)) return;
    if (this.prepareTool(person, 'chop', ctx)) return;

    const owner = ctx.territoryOwnerAt(tree.x, tree.y);
    if (owner !== null && owner !== person.bandId) ctx.onTerritoryUse(person, owner);

    // Felling accumulates on the trunk instead of running down a single
    // uninterruptible timer. The timer version committed the woodcutter for
    // hundreds of ticks — long enough that the brain could not re-plan — and
    // people chopped steadily through to a hundred thirst and died holding the
    // axe. Progress on the trunk means the same work happens, but the person
    // is free to leave for a drink and come back to it.
    const required = tree.fellingTicks * axeFactor(person, ctx.carry.autoEquipTools);
    tree.chopProgress += person.skillFactor('build');
    person.workedTicks++;
    person.practice('build', 0.05);

    if (tree.chopProgress < required) {
      // `ignoreLaden`: a tree needs pack room only at the instant it falls, so
      // a full pack is no reason not to swing. It used to be — a laden feller
      // aborted on the very first tick, and the order died in silence.
      const stop = this.interruption(person, ctx, { ignoreLaden: true });
      if (stop) this.stop(person, stop, ctx);
      return;
    }

    // The trunk is down. Take what will fit and leave the rest where it fell:
    // this world's standing rule is that goods move rather than appearing and
    // vanishing, and a laden feller used to have the remainder simply cease to
    // exist.
    const wood = tree.woodYield;
    tree.standing = false;
    const room = Math.max(0, person.carryCapacity - person.carrying);
    const carried = Math.max(0, Math.min(wood, room,
      itemCapacityFor(person, ctx.carry, 'wood') - person.inventory.count('wood')));
    if (carried < wood) telemetry.count('hand_capacity_blocked');
    if (carried > 0) person.inventory.add('wood', carried);
    if (wood - carried > 0) ctx.dropAt(tree.x, tree.y, 'wood', wood - carried);
    person.practice('build', 2.5);
    telemetry.count('tree_felled');
    telemetry.count('wood_cut', wood);
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t(tree.isMature ? 'felled a grown {tree}' : 'felled a young {tree}', {
        tree: t(tree.def.label).toLowerCase(), g: genderOfNoun(tree.def.label),
      }),
      kind: 'did',
    });
    ctx.onTreeFelled(tree, person);
    this.finish(person);
  }

  private doFlee(person: Person, ctx: ActionContext): void {
    if (this.travel(person, ctx)) {
      telemetry.count('fled');
      this.finish(person);
    }
  }

  private doRest(person: Person, ctx: ActionContext): void {
    const wake = this.wakeReason(person, ctx);
    // Orders to sit and watch are held even when rested, but danger and urgent
    // needs must reach a committed rest just as they reach a committed sleep.
    if (wake && (wake !== 'rested' || !person.order)) {
      this.stop(person, wake, ctx, 'rest_ended_');
      return;
    }
    const seat = person.targetBuildingId === null
      ? null : this.reachBuilding(person, ctx, undefined, 'trespass');
    if (person.targetBuildingId !== null && !seat) return;
    const restQuality = seat?.def.furniture ? Math.max(1, seat.def.restQuality ?? 1) : 1;
    person.needs.fatigue = Math.max(0, person.needs.fatigue - 0.35 * restQuality);
    telemetry.count('rest');
    if (restQuality > 1) telemetry.count('rest_furniture');
  }

  // -------------------------------------------------------------------------
  // Building and storage
  // -------------------------------------------------------------------------

  /**
   * Walks to the structure this action is aimed at. Returns it once standing
   * on the footprint, or null while still travelling or if it is gone.
   *
   * `requirement` is M8.1, mechanism 4: a station recipe needs the target to be
   * a *finished quern* rather than merely a building that still exists, and the
   * five callers that predate stations pass nothing and are unaffected. The
   * reason travels with the predicate because a per-station id — the
   * `abandoned_no_station_quern` that falls out of this — is the only way to
   * find out that a station has been demolished and everybody is still walking
   * to where it was.
   */
  private reachBuilding(
    person: Person,
    ctx: ActionContext,
    requirement?: { ok: (building: Building) => boolean; reason: string },
    propertyEvent?: Extract<EventType, 'theft' | 'trespass' | 'sabotage'>
  ): Building | null {
    const building = person.targetBuildingId === null
      ? null
      : ctx.buildingsById.get(person.targetBuildingId);
    if (!building) {
      this.abandon(person, requirement?.reason ?? 'site_gone', ctx);
      return null;
    }
    if (requirement && !requirement.ok(building)) {
      this.abandon(person, requirement.reason, ctx);
      return null;
    }
    // A one-tile side ends at 0.5 but movement stops at 0.6. The drying
    // rack's short-side approach parked at y=11.51 forever, timer still zero.
    // Stations permit that physical working distance; rooms still require entry.
    if (building.contains(person.x, person.y) || building.def.station &&
        person.distanceTo({ x: building.centerX, y: building.centerY }) <= ARRIVAL_RADIUS) {
      if (propertyEvent) this.useProperty(person, building, propertyEvent, ctx);
      return building;
    }

    person.targetX = building.centerX;
    person.targetY = building.centerY;
    // `travel`'s own return is not the arrival signal here — `contains` above
    // already is, on the next call once it is true. What matters is that a
    // `Blocked` route now abandons instead of the six callers below walking
    // this person on the spot forever.
    this.travel(person, ctx);
    return null;
  }

  /**
   * Turns foreign use into a deed, witnessed by whoever is in sight of it.
   *
   * M11 phase 15a. This used to end the action with `property_guarded` the
   * moment an owner could see it, which made a watched store exactly as
   * impossible to use as the membership test phase 4 replaced — the reverse of
   * phase 4's own plan and of the owner's note 6. Being seen is now the cost
   * of the deed rather than a lock on it: `emit` records it in every witness's
   * memory and moves their opinion of the actor, which is the penalty the note
   * asks for, and what a witness then *does* about it is theirs to decide.
   *
   * The scorer still asks the same pure `mayUse` question before setting out,
   * and still will not plan a use somebody is watching: an NPC does not choose
   * to steal in front of the owner. What changed is here, at the building, for
   * a use already under way when somebody walks into view, and for the
   * player, who may do what they like and answer for it.
   *
   * One deed per action, as before — `propertyUseNoted` is what stops one
   * night under a foreign roof filling every memory forty-eight times over —
   * with one exception: a use that began unseen is announced once more when an
   * owner first comes into sight of it. Without that, an owner who walks in on
   * a thief halfway through emptying their store would never learn of it.
   */
  private useProperty(
    person: Person,
    building: Building,
    event: Extract<EventType, 'theft' | 'trespass' | 'sabotage'>,
    ctx: ActionContext
  ): void {
    const access = mayUse(person, building, ctx);
    if (access.ours) return;
    const noted = person.propertyUseNoted;
    if (noted === 'watched' || (noted === 'unseen' && !access.watched)) return;
    ctx.social.emit(event, person, null, 0.5, ctx.tick, ctx.peopleHash, ctx.sightRadius,
      true, building.ownerBandId);
    telemetry.count(access.watched ? 'property_used_watched' : 'property_used_unseen');
    person.propertyUseNoted = access.watched ? 'watched' : 'unseen';
    if (access.watched) ctx.onWatched(person, access);
  }

  /** Delivers carried materials to a construction site. */
  private doHaul(person: Person, ctx: ActionContext): void {
    const site = this.reachBuilding(person, ctx);
    if (!site) return;

    let delivered = 0;
    for (const [itemId] of person.inventory.entries()) {
      const needed = site.stillNeeds(itemId);
      if (needed <= 0) continue;
      const given = person.inventory.transferTo(site.delivered, itemId, Math.min(needed, person.inventory.count(itemId)));
      // M15 phase 11b: hauled to a site is handled, even once it leaves the pack.
      person.handled.set(itemId, ctx.tick);
      delivered += given;
    }

    if (delivered > 0) reconcileCarry(person, ctx.carry, ctx.dropAt);

    if (delivered === 0) {
      this.abandon(person, 'nothing_to_haul', ctx);
      return;
    }
    telemetry.count('materials_delivered', delivered);
    site.haulTrips++;
    telemetry.count('haul_trip_band_' + person.bandId);
    telemetry.count('haul_units_band_' + person.bandId, delivered);
    // A player who explicitly chose “Work on” is still carrying out that
    // order. NPCs get the same continuation from their backer score after a
    // haul, but a manually steered player is never replanned for them.
    if (person.isPlayer && person.order === 'build' && !site.complete) {
      person.action = 'build';
      person.actionTimer = 0;
      person.targetBuildingId = site.id;
      person.targetX = site.centerX;
      person.targetY = site.centerY;
      return;
    }
    this.finish(person);
  }

  /**
   * Works on a site. Materials must be on hand first — a person who arrives
   * with nothing to build with fetches instead of standing there, which is why
   * this hands off to gathering rather than simply failing.
   */
  private doBuild(person: Person, ctx: ActionContext): void {
    // Ground to be moved is not built: turn to the verb that works it, the way
    // `haul` is taken up below when a builder is carrying what the site wants.
    const dug = person.targetBuildingId === null ? undefined : ctx.buildingsById.get(person.targetBuildingId);
    if (dug?.earth && (dug.def.earthwork || !dug.earthDone)) {
      person.action = dug.def.earthwork?.kind ?? 'dig';
      return;
    }
    const site = this.reachBuilding(person, ctx);
    if (!site) return;

    if (site.complete) {
      // A damaged structure answers `build` too — repair, M11 phase 11b, and
      // deliberately not a separate verb. `already_built` is the right refusal
      // for a building with nothing left to do; a durability below full is
      // exactly a job still to do, and the same person who already reaches
      // for `build` on a half-raised frame should reach for it on a half-wrecked
      // wall. See `Building.repair` for why it asks for no fresh materials.
      if (site.durability !== null && site.durability < site.def.workTicks) {
        const stop = this.interruption(person, ctx, {
          answers: answersColdBuilding(site) ? 'cold' : undefined,
        });
        if (stop) {
          this.stop(person, stop, ctx);
          return;
        }
        const mend = person.skillFactor('build') * buildFactor(person);
        person.workedTicks++;
        person.practice('build', 0.2);
        if (site.repair(mend)) {
          ctx.onBuildingStateChanged?.(site);
          telemetry.count('building_repaired');
          person.chronicle.push({
            tick: ctx.tick,
            ageDays: person.age,
            text: t('repaired {thing}', { thing: aNoun(site.def.label.toLowerCase()) }),
            kind: 'did',
          });
          this.finish(person);
        }
        return;
      }
      this.abandon(person, 'already_built', ctx);
      return;
    }
    if (!site.materialsReady) {
      // Deliver what we carry, then go find the rest.
      if (site.wants(person.inventory)) {
        person.action = 'haul';
        return;
      }
      const fetch = person.order === 'build' ? ctx.onBuildNeedsMaterials?.(person, site) : null;
      if (fetch === 'started') return;
      this.abandon(person, fetch === 'unavailable' ? 'site_material_unavailable' : 'site_needs_materials', ctx);
      return;
    }

    // Every long job needs this. An ordered builder is `committed`, so the brain
    // will not re-plan for them, and without a check here a chief could put
    // someone on a hut and they would work through hunger, thirst and nightfall
    // until the roof went on or they died — which is what happened.
    const stop = this.interruption(person, ctx, {
      answers: answersColdBuilding(site) ? 'cold' : undefined,
    });
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }

    const work = person.skillFactor('build') * buildFactor(person);
    person.workedTicks++;
    person.practice('build', 0.25);
    if (site.addWork(work)) {
      ctx.onBuildingStateChanged?.(site);
      telemetry.count('building_completed');
      // Per design as well as in total: "did anybody ever finish a granary?" is
      // a question about whether a gated design is reachable, and an aggregate
      // cannot answer it.
      telemetry.count('completed_' + site.def.id);
      // A pen stocked with nothing is not a founded herd, it is an empty pen —
      // and growth in `Simulation.workHerds` is proportional to what is
      // already there, so it would stay empty for ever without this.
      if (site.def.herd) site.store.add(site.def.herd.item, site.def.herd.seed);
      person.chronicle.push({
        tick: ctx.tick,
        ageDays: person.age,
        text: t('finished building {thing}', { thing: aNoun(site.def.label.toLowerCase()) }),
        kind: 'did',
        built: site.def.id,
      });
      this.finish(person);
    }
  }

  /**
   * Wrecking a foreign building — M11 phase 11b, and the reason
   * `Building.durability` exists at all.
   *
   * The same shape `doBuild` already has, on purpose: an interruption check
   * and progress banked on the building itself, because tearing down anything
   * bigger than a windbreak takes far more than one uninterrupted pull —
   * `AGENTS.md`'s 140-tick ceiling, applied to demolition instead of
   * construction. A saboteur driven off by hunger, or a second saboteur
   * entirely, picks the job back up exactly where it was left, the same way a
   * half-raised hut waits for whoever next carries a load to the site.
   *
   * The property check is the one place this cannot reuse `useProperty`
   * wholesale. `mayUse`'s `ours` branch means "no offence, proceed" — correct
   * for storing your own goods in your own hut, and wrong here, since there is
   * no legitimate reading of "sabotaging your own band's building" for it to
   * excuse. That branch is refused explicitly, before the witnessed/unseen
   * question `useProperty` still answers unchanged once a target is confirmed
   * foreign.
   */
  private doSabotage(person: Person, ctx: ActionContext): void {
    const site = this.reachBuilding(person, ctx, {
      // A field is a target since M11 phase 17c: ruining one tramples what
      // was sown (`Crop.trampled`), and `doSow` will not sow it again until
      // it is mended. It was excluded while that was not so — a trampled
      // field sowed and reaped like any other, and a whole target category
      // that changes nothing does not earn its place.
      ok: b => b.complete && isStructure(b.def) && !b.ruined,
      reason: 'nothing_to_sabotage',
    }, 'sabotage');
    if (!site) return;

    // Checked again here, after `reachBuilding`'s own property gate: a target
    // that is `ours` (own band, or an ally close enough to count as one) was
    // let through as *unopposed access*, which is the wrong answer for a
    // deliberately hostile act. See the method's own note above.
    if (mayUse(person, site, ctx).ours) {
      this.abandon(person, 'not_foreign_property', ctx);
      return;
    }

    const stop = this.interruption(person, ctx);
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }

    const wreck = person.skillFactor('build') * buildFactor(person);
    person.workedTicks++;
    person.practice('build', 0.15);
    if (site.damage(wreck)) {
      ctx.onBuildingStateChanged?.(site);
      telemetry.count('building_sabotaged');
      if (site.crop) {
        site.crop.trampled();
        telemetry.count('field_trampled');
      }
      telemetry.count('sabotaged_' + site.def.id);
      // No second `ctx.social.emit` here. `reachBuilding`'s `useProperty` call
      // already registered the one deed this session — the same precedent
      // `doTake` sets for lifting goods from a foreign store: one property
      // event per approach, at arrival, not a second one on completion. A job
      // long enough to be interrupted and resumed earns a fresh deed each time
      // it is taken up again, exactly as a multi-visit theft would.
      person.chronicle.push({
        tick: ctx.tick,
        ageDays: person.age,
        text: t('wrecked {thing}', { thing: aNoun(site.def.label.toLowerCase()) }),
        kind: 'did',
      });
      this.finish(person);
    }
  }

  private doStore(person: Person, ctx: ActionContext): void {
    const store = this.reachBuilding(person, ctx, undefined, 'trespass');
    if (!store) return;

    // A trap is a place food comes from, not a place to put it: filling one
    // stops it catching, since a full trap accrues nothing. A pen is the same
    // refusal for the same reason — see `BuildingDef.herd`. The player can
    // still order it, and gets told why it did not happen — which is the whole
    // reason this refuses out loud rather than quietly dropping the order.
    if (!store.complete || store.def.storage === 0 || isTrap(store.def) || isHerd(store.def)) {
      this.abandon(person, 'not_a_store', ctx);
      return;
    }

    // A player order that named a specific item takes precedence — M9.3, the
    // same opt-in `doTake` already honours. No AI caller ever sets
    // `targetItemId` for `store` (`Brain.setup`'s `store` case sets only
    // `targetBuildingId`, and `BandSystem` commands carry `{ buildingId }`
    // alone), so this branch is reached only from a player's choice in the
    // radial menu; every AI-planned trip to the store still empties the pack.
    const requested = person.targetItemId;
    if (requested !== null) {
      if (person.inventory.count(requested) === 0) {
        this.abandon(person, 'store_item_gone', ctx);
        return;
      }
      const amount = person.targetItemCount ?? person.inventory.count(requested);
      const moved = store.accept(person.inventory, requested, amount);
      if (moved === 0) {
        this.abandon(person, 'store_full', ctx);
        return;
      }
      telemetry.count('stored', moved);
      if ((ITEMS[requested]?.nutrition ?? 0) > 0) this.noteFoodStored(person, store, moved, ctx);
      this.finish(person);
      return;
    }

    let moved = 0;
    let food = 0;
    for (const [itemId, count] of person.inventory.entries()) {
      const room = store.storageFree;
      if (room <= 0) break;
      const taken = person.inventory.transferTo(store.store, itemId, Math.min(count, room));
      moved += taken;
      if ((ITEMS[itemId]?.nutrition ?? 0) > 0) food += taken;
    }
    if (food > 0) this.noteFoodStored(person, store, food, ctx);

    if (moved === 0) {
      this.abandon(person, 'store_full', ctx);
      return;
    }
    telemetry.count('stored', moved);
    this.finish(person);
  }

  /**
   * M15 phase 38b: how much of a band's stored food goes to its temple,
   * against how much goes into its stores at all — `the-temple-gathers`
   * reads the pair.
   */
  private noteFoodStored(person: Person, store: Building, food: number, ctx: ActionContext): void {
    if (store.ownerBandId !== person.bandId) return;
    telemetry.count('food_stored_own', food);
    if (store.id !== ctx.templeByBand?.get(person.bandId)) return;
    telemetry.count('food_stored_temple', food);
    // `accounting`: the chief's ledger credits the giver's household.
    const chiefId = ctx.chiefByBand.get(person.bandId);
    const household = person.householdId === null ? null : ctx.householdsById.get(person.householdId) ?? null;
    if (recordContribution(household, food, chiefId === undefined ? null : ctx.peopleById.get(chiefId))) {
      telemetry.count('contribution_recorded', food);
    }
  }

  private doTake(person: Person, ctx: ActionContext): void {
    const store = this.reachBuilding(person, ctx, person.order === null
      ? { ok: b => b.complete && !b.ruined && b.def.storage > 0, reason: 'store_empty' }
      : undefined, 'theft');
    if (!store) return;

    // A chosen food can become known as poisonous while walking. Explicit
    // orders can still request it; autonomous food errands cannot.
    if (person.order === null && person.targetItemId !== null &&
        knowsPoisonous(person, person.targetItemId)) {
      this.abandon(person, 'no_food', ctx);
      return;
    }

    // Explicit orders and named lamp errands keep their exact requested item.
    // Ordinary autonomous food trips deliberately leave it unspecified; pens
    // keep their separate multi-product round when no item was requested.
    const requested = person.targetItemId;

    // A pen holds more than one kind of thing at once — meat that breeds,
    // milk that never stops accruing alongside it, wool the same — and
    // `bestFood` always preferring the single most nutritious stack left
    // milk piling up unbounded and never once eaten, because meat's 30
    // always outranks milk's 20: measured on `farmers`, 15 milk bred and 0
    // eaten across the whole run. Everything in the pen is shared rather
    // than one thing chosen, wool included even though it answers no need
    // at all — nothing sends anyone to a pen *for* wool specifically (there
    // is no "go and fetch material" scorer route the way foraging or
    // hauling get one), so a visit already under way for food is the only
    // opportunity wool has to leave the pen. Measured without this half:
    // wool bred but never woven, sitting in the pen the whole run, because
    // the first version of this fix filtered to edible stacks only.
    if (isHerd(store.def) && requested === null) {
      let shared = 0;
      for (const [itemId, count] of store.store.entries()) {
        if (person.order === null && knowsPoisonous(person, itemId)) continue;
        const room = Math.max(0, Math.min(
          person.carryCapacity - person.carrying,
          itemCapacityFor(person, ctx.carry, itemId) - person.inventory.count(itemId),
        ));
        const available = itemId === 'meat' ? availableDraftHeads(store, ctx.peopleById, ctx.buildingsById) : count;
        const amount = Math.min(6, count, available, room);
        const got = ITEMS[itemId]?.garment
          ? store.store.transferTo(person.inventory, itemId, amount)
          : store.store.remove(itemId, amount);
        if (got > 0) {
          if (!ITEMS[itemId]?.garment) stow(person, ctx.carry, itemId, got);
          person.handled.set(itemId, ctx.tick);
          shared += got;
        }
      }
      if (shared === 0) {
        const teamReserved = reservedDraftHeads(store, ctx.peopleById, ctx.buildingsById) > 0;
        this.abandon(person, teamReserved ? 'draft_team_busy' : store.store.total > 0 ? 'hands_full' : 'store_empty', ctx);
        return;
      }
      telemetry.count('withdrawn', shared);
      telemetry.count('herd_culled', shared);
      this.finish(person);
      return;
    }

    // Re-evaluate the actual shelf after walking. The old fallback could
    // take sticks after the food vanished; fixing the target at departure
    // instead made people ignore newly arrived, better food (M16 #58, band/2).
    // Only autonomous food errands use this fresh viability check: explicit
    // unspecified withdrawals retain the historical food/material fallback.
    const autonomousFood = requested === null && person.order === null;
    const itemId = requested ?? (autonomousFood
      ? withdrawableLarderFood(person, store, ctx.carry, ctx.peopleById, ctx.buildingsById)
      : store.store.bestFood() ?? store.store.entries()[0]?.[0]);
    if (!itemId || store.store.count(itemId) === 0) {
      const knownEdibleStock = autonomousFood && store.store.entries().some(([id, count]) =>
        count > 0 && (ITEMS[id]?.nutrition ?? 0) > 0 && !knowsPoisonous(person, id));
      this.abandon(person, requested !== null ? 'take_item_gone'
        : store.store.total === 0 || !autonomousFood ? 'store_empty'
        : knownEdibleStock ? 'hands_full' : 'no_food', ctx);
      return;
    }
    const amount = requested !== null && person.targetItemCount !== null
      ? person.targetItemCount
      : 6;
    const room = Math.max(0, Math.min(
      person.carryCapacity - person.carrying,
      itemCapacityFor(person, ctx.carry, itemId) - person.inventory.count(itemId),
    ));
    if (room === 0) {
      this.abandon(person, 'hands_full', ctx);
      return;
    }
    const available = isHerd(store.def) && itemId === 'meat'
      ? availableDraftHeads(store, ctx.peopleById, ctx.buildingsById)
      : store.store.count(itemId);
    if (available <= 0 && isHerd(store.def) && itemId === 'meat') {
      this.abandon(person, 'draft_team_busy', ctx);
      return;
    }
    const quantity = Math.min(amount, room, available);
    const taken = ITEMS[itemId]?.garment
      ? store.store.transferTo(person.inventory, itemId, quantity)
      : store.store.remove(itemId, quantity);
    if (!ITEMS[itemId]?.garment) stow(person, ctx.carry, itemId, taken);
    // M15 phase 11b: taking something off a shelf is handling it.
    if (taken > 0) person.handled.set(itemId, ctx.tick);
    telemetry.count('withdrawn', taken);
    // Counted apart from an ordinary withdrawal because it answers a different
    // question. A trap that fills and is never emptied stops catching, and from
    // the outside that is indistinguishable from a trap that works: the catch
    // counter keeps rising for a while and then quietly stops. This is the only
    // signal that the other half of the mechanism — somebody walking out to it —
    // is actually happening.
    if (isTrap(store.def)) telemetry.count('trap_emptied', taken);
    // The same signal, for the same reason, on a pen: `herd_bred` says a herd
    // is growing, and this is the only way to tell whether anybody is actually
    // culling it rather than letting it sit at capacity for ever.
    if (isHerd(store.def)) telemetry.count('herd_culled', taken);
    this.finish(person);
  }

  /**
   * Picking goods up off the ground — which means walking to them first.
   *
   * This used to happen on the click: `main.ts` called `Simulation.takeFromPile`
   * straight out of the radial menu, so a player could right-click a heap
   * across the camp and have it arrive in their pack without anybody moving.
   * The owner reported it in one line — "to pick things up npcs must go near
   * the object" — and the fix is not a distance check on the menu but a verb
   * like every other: an order, a walk, and a refusal that says why if the
   * heap is gone when they get there.
   *
   * Making it a verb is also what lets it be *ordered*. Until now the menu had
   * to refuse "you cannot order somebody else to pick that up", because there
   * was no such action for a subordinate to carry out.
   *
   * The chosen item and count ride on `targetItemId`/`targetItemCount`, the
   * same pair `take` and `store` already use, so an order and the amount the
   * player asked for travel together and survive being set aside and resumed.
   */
  private doPickup(person: Person, ctx: ActionContext): void {
    // Checked before the walk as well as after it: somebody whose hands are
    // already full should be told so where they stand, not after crossing the
    // camp. The check after arrival is the one that matters, since a walk is
    // long enough for a pack to fill on the way.
    const aimedPile = person.targetPileId === null ? null : ctx.pilesById.get(person.targetPileId) ?? null;
    const pickupReasons = person.targetItemId !== null
      ? [pickupRefusal(person, ctx.carry, person.targetItemId)]
      : aimedPile?.contents.entries().map(([itemId]) => pickupRefusal(person, ctx.carry, itemId)) ?? [];
    const blocked = pickupReasons.find(reason => reason === null) === undefined
      ? (pickupReasons[0] ?? (person.carrying >= person.carryCapacity ? 'pickup_full' : null))
      : null;
    if (blocked) {
      this.abandon(person, blocked, ctx);
      return;
    }

    const pile = person.targetPileId === null
      ? null
      : ctx.pilesById.get(person.targetPileId) ?? null;
    if (!pile || pile.empty) {
      this.abandon(person, 'goods_gone', ctx);
      return;
    }
    // The heap does not move, but it can be emptied while somebody walks to
    // it, so the aim is refreshed the way `doHunt` refreshes a quarry's — it
    // costs nothing and keeps one rule for where a walk is headed.
    person.targetX = pile.x;
    person.targetY = pile.y;
    if (!this.travel(person, ctx)) return;

    const requested = person.targetItemId;
    if (requested !== null && pile.contents.count(requested) === 0) {
      // Somebody else took that stack while this one was walking. Kept apart
      // from `goods_gone` for the same reason `take_item_gone` is kept apart
      // from `store_empty`: the heap may still hold plenty of everything else.
      this.abandon(person, 'pile_item_gone', ctx);
      return;
    }

    const moved = ctx.takeFromPile(
      person, pile,
      requested ?? undefined,
      person.targetItemCount ?? undefined);
    if (moved === 0) {
      const reason = requested !== null
        ? pickupRefusal(person, ctx.carry, requested)
        : pile.contents.entries().map(([itemId]) => pickupRefusal(person, ctx.carry, itemId))
          .find(candidate => candidate !== null) ?? 'pickup_full';
      this.abandon(person, reason ?? 'pickup_full', ctx);
      return;
    }
    // M15 phase 11b. `requested` is the only item id known here without
    // re-deriving what `takeFromPile` actually chose; an unrequested pickup
    // is still covered while it stays in the pack, through `holding` itself.
    if (requested !== null) person.handled.set(requested, ctx.tick);
    telemetry.count('pickup_ordered', moved);
    if (!person.isPlayer) telemetry.count('npc_pickup', moved);
    this.finish(person);
  }

  /** Waits out the cold indoors, and leaves once there is no longer a reason. */
  private doShelter(person: Person, ctx: ActionContext): void {
    const building = this.reachBuilding(person, ctx, undefined, 'trespass');
    if (!building) return;
    if (!hasRoomFor(building, person, ctx.peopleHash)) { this.stop(person, 'roof_full', ctx); return; }
    if (building.def.roofed && !isUnderRoof(building, person.x, person.y)) {
      person.targetX = building.centerX;
      person.targetY = building.centerY;
      this.travel(person, ctx);
      return;
    }
    telemetry.count('sheltering');
    // Being indoors is restful, so waiting out a cold night is not wasted time.
    person.needs.fatigue = Math.max(0, person.needs.fatigue - 0.2);

    // Warm again, or something more pressing than the cold: go.
    if (person.needs.cold < 8 || person.needs.thirst > 45 || person.needs.hunger > 55) {
      this.finish(person);
    }
  }

  /**
   * A hunt: close on a moving, fleeing animal, then roll for the kill.
   *
   * This is what replaced the `game` resource node. Standing next to a bush for
   * twenty-four ticks and receiving meat was not hunting; it was foraging with
   * a different skill attached. Here the animal runs faster than a person can,
   * so a hunt is won on approach — which is what finally gives `track` a job,
   * through `noticeRadius`.
   */
  private doHunt(person: Person, ctx: ActionContext): void {
    if (person.yieldKey === null) person.yieldKey = 'yield:hunt';
    const animal = person.targetAnimalId === null
      ? null
      : ctx.animalsById.get(person.targetAnimalId);
    if (!animal || !animal.alive) {
      this.abandon(person, 'quarry_gone', ctx);
      return;
    }

    // Projectiles are physically carried: a sling stone, arrow or atlatl dart
    // comes from this hunter's own inventory. Reject before equipping, walking
    // or rolling the hunt when the chosen weapon cannot be fired.
    // Select from the pack before `prepareTool` changes equipment. Restricting
    // this to currently equipped items would let an empty quiver start the
    // multi-tick setup before the bow is fitted.
    const carriedWeapon = weaponItemOf(person, true, false, 2, animal.species);
    const carriedAmmo = weaponAmmoItem(carriedWeapon);
    if (carriedAmmo !== null && !person.inventory.has(carriedAmmo)) {
      this.abandon(person, 'projectile_ammo_missing', ctx);
      return;
    }

    if (this.prepareTool(person, 'hunt', ctx, 'hunger')) return;

    const distance = person.distanceTo(animal);
    if (distance > PURSUIT_LIMIT * 2) {
      // Outrun. A chase that never ends is a person who never eats again.
      telemetry.count('hunt_lost');
      this.abandon(person, 'quarry_escaped', ctx);
      return;
    }

    // The chase is long, and every long action gets an interruption check.
    //
    // `answers: 'hunger'` because a hunt is *for* food: a hunter who breaks off
    // a chase because they are hungry has thrown away the meal they were three
    // minutes from catching.
    //
    // Reported through `stop` rather than counted and dropped. This was the one
    // long action that called `finish` directly, so a chase broken off by thirst
    // reached neither the player's floater nor `person.resume` — the standing
    // "if the simulation stops something, the UI says why" rule with a hole in
    // it, and the telemetry counter beside it is exactly what made the hole look
    // deliberate. The counter is kept because the health report reads it.
    const stop = this.interruption(person, ctx, { answers: 'hunger' });
    if (stop) {
      telemetry.count('hunt_ended_' + stop);
      this.stop(person, stop, ctx);
      return;
    }
    person.workedTicks++;
    telemetry.count('compact_food_work_ticks_game');

    // The weapon is chosen before the range test, not after, and that is M8.1
    // closing one of the three repairs the plan lists.
    //
    // `doHunt` used the bare `REACH` constant, so a bow's `reach: 1.6` did
    // nothing at all in the one place it should matter most: the archer walked
    // to arm's length of a deer like everybody else, and the field existed only
    // to win brawls. The atlatl arriving in this pass is a weapon whose *whole
    // point* is the throw, so leaving it would have shipped a third node with a
    // decorative stat.
    const weapon = weaponOf(person, true, ctx.carry.autoEquipTools, animal.species);
    const weaponItem = weaponItemOf(person, true, ctx.carry.autoEquipTools, 2, animal.species);
    if (distance > REACH + (weapon?.reach ?? 0)) {
      person.targetX = animal.x;
      person.targetY = animal.y;
      this.travel(person, ctx);
      return;
    }
    const owner = ctx.territoryOwnerAt(animal.x, animal.y);
    if (owner !== null && owner !== person.bandId) ctx.onTerritoryUse(person, owner);

    // Within reach: strike. Skill against the animal's evasion, so a novice
    // after a hare mostly goes hungry and an expert after a boar mostly does
    // not — and both outcomes happen, which is what makes it a hunt.
    person.practice('hunt', 0.6);
    person.practice('track', 0.2);
    // A blown animal is far easier to bring down than a fresh one, which is
    // what makes the chase itself worth something rather than just a delay.
    // The weapon term, and the intended answer to "hunting is rare". A fresh
    // deer outruns a person, so before this a hunt could only be won by draining
    // an animal's stamina, and a two-year run produced about three kills. A bow
    // is worth more here than a hand axe by a wide margin and less than one in a
    // brawl, which is what `weapon.hunt` is separate from `weapon.damage` for.
    const armed = weapon === null ? 1 : weapon.hunt * weapon.power;
    if (weapon !== null) telemetry.count('armed_hunt');
    // M8.1: and whoever came with you. A dog at the hunter's side is worth more
    // than any weapon in the game, which is the correct order — it cost a
    // season of feeding an animal that could have been eaten.
    const companion = companionBonus(person, ctx.animalsById.values());
    if (companion > 1) telemetry.count('hunt_with_companion');
    const chance = Math.max(0.05, Math.min(0.9,
      person.skillFactor('hunt') * (1 - animal.def.evasion) * armed * companion + 0.15
        + (1 - animal.stamina) * 0.35
    ));

    if (!ctx.rng.chance(chance * (ctx.huntLightFactor?.(person) ?? 1))) {
      telemetry.count('hunt_missed');
      // A miss costs the stalk: the herd is gone and the hunter is winded.
      person.needs.fatigue = Math.min(100, person.needs.fatigue + 4);
      animal.sleeping = false;
      animal.alarmedUntil = ctx.tick + 90;
      // M15 phase 23f: the stag and the boar turn on a hunter who has missed
      // and is still within reach, instead of running. Rarely: a cornered
      // animal is the exception, and the roll is the animal's `evasion` turned
      // round (a wary hare never, a stubborn boar often).
      if (animal.def.defends && ctx.healthRng && ctx.rng.chance(0.25 * (1.3 - animal.def.evasion))) {
        // Only a successful defence roll means the quarry counterattacks. The
        // preceding human hunt attempt must not animate the animal as a striker.
        animal.sleeping = false;
        animal.lastAttackAt = ctx.tick;
        animal.alarmedUntil = 0;
        rememberHurt(animal, person, ctx.tick);
        const hit = animalBlow(animal, person, ctx.tick, ctx.healthRng, ctx.rng);
        telemetry.count('hunter_turned_on_by_' + animal.species);
        ctx.onStopped(person, person.action, hit.killed ? 'gored' : 'gored_by_quarry');
      }
      return;
    }

    // A miss or an out-of-range chase leaves the carrier's projectile alone;
    // a landed shot consumes exactly the ammo declared on its weapon. The
    // preflight above makes this removal safe after the hit roll succeeds.
    const ammoItem = weaponAmmoItem(weaponItem);
    if (ammoItem !== null) person.inventory.remove(ammoItem, 1);

    // A landed shot does not always bring an animal down. Keep this first
    // wound deliberately small: it records the missing state in the old
    // kill-or-miss model without changing any hit odds or adding RNG draws.
    // The animal bolts on the wildlife pass, and the committed hunter can
    // pursue it; the next landed shot finishes a wounded quarry.
    if (animal.health >= animal.def.health) {
      animal.sleeping = false;
      animal.health = Math.max(0, animal.health - 1);
      animal.alarmedUntil = ctx.tick + 90;
      rememberHurt(animal, person, ctx.tick);
      telemetry.count('hunt_wounded');
      return;
    }

    animal.sleeping = false;
    animal.health = 0;
    animal.alive = false;
    ctx.onAnimalKilled(animal, person);
    // A spear is a spear. Far smaller than a blow landed on a person
    // (`doAttack`'s 1.2) or a deliberate bout (`SPAR_TRAIN`'s 0.6) — this is a
    // trickle, not a substitute for either — but it means a band that hunts
    // and never spars is not permanently defenceless either.
    person.practice('fight', HUNT_FIGHT_TRAIN);

    const yielded = Math.max(1, Math.round(animal.def.meat * person.skillFactor('hunt')));
    const room = person.carryCapacity - person.carrying;
    const meatTaken = Math.max(0, Math.min(yielded, room,
      itemCapacityFor(person, ctx.carry, 'meat') - person.inventory.count('meat')));
    if (meatTaken < yielded) telemetry.count('hand_capacity_blocked');
    person.inventory.add('meat', meatTaken);
    person.yieldNutrition += ITEMS.meat.nutrition * meatTaken;
    telemetry.count('compact_food_nutrition_game', ITEMS.meat.nutrition * meatTaken);
    telemetry.count('hunt_killed');
    telemetry.count('harvest_meat', yielded);
    // The skin comes off with the meat. Nothing consumed hides before M6b, and
    // that was the reason clothing's strongest spark — cold hands holding fur —
    // could never fire: the ingredient did not exist in the world.
    const hideRoom = Math.min(person.carryCapacity - person.carrying,
      itemCapacityFor(person, ctx.carry, 'hide') - person.inventory.count('hide'));
    if (hideRoom > 0) {
      person.inventory.add('hide', 1);
      telemetry.count('harvest_hide');
    } else {
      ctx.dropAt(animal.x, animal.y, 'hide', 1);
    }

    // Deer and wild boar are the reliable fat sources. Their fixed yields keep
    // this harvest addition from consuming another draw from the hunt stream.
    const fatYield = animal.species === 'deer' ? 1 : animal.species === 'boar' ? 2 : 0;
    if (fatYield > 0) {
      const fatRoom = Math.max(0, Math.min(person.carryCapacity - person.carrying,
        itemCapacityFor(person, ctx.carry, 'fat') - person.inventory.count('fat')));
      const fatTaken = Math.min(fatYield, fatRoom);
      if (fatTaken > 0) {
        person.inventory.add('fat', fatTaken);
        telemetry.count('harvest_fat', fatTaken);
      }
      if (fatTaken < fatYield) ctx.dropAt(animal.x, animal.y, 'fat', fatYield - fatTaken);
    }

    // M8.1: bone and sinew, and only for a butcher who knows what they are for.
    //
    // Gated on the knowledge rather than dropping off every kill, for two
    // reasons that happen to agree. It is honest — nobody strips sinew out of a
    // leg without a use for it, and a band that has never worked bone leaves the
    // carcass where it lies. And it is what keeps every world that has not
    // worked this out bit-identical to the one before this shipped: a pack
    // filling up with material nobody can use would move `isLaden`, and
    // `isLaden` moves everything.
    if (techPower(person, 'bone_working') > 0) {
      for (const [itemId, count] of [['bone', 3], ['sinew', 2]] as const) {
        if (person.carryCapacity - person.carrying > 0) {
          person.inventory.add(itemId, count);
          telemetry.count('harvest_' + itemId, count);
        } else {
          ctx.dropAt(animal.x, animal.y, itemId, count);
        }
      }
    }

    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t('brought down {thing}', { thing: aNoun(animal.def.label.toLowerCase()) }),
      kind: 'did',
    });
    this.finish(person);
  }

  // -------------------------------------------------------------------------
  // M8.1: music, medicine, and the animal that follows you home
  // -------------------------------------------------------------------------

  /**
   * Playing a flute.
   *
   * The first thing in this game that answers a need for *more than the person
   * doing it*. Every other social act is a pair: `SocialSystem.converse` sets
   * `company` to zero for exactly two people and nothing else touches it. A
   * player sitting by the fire relieves the loneliness of whoever is in
   * earshot, which is why one flute in a band is worth having and a second is
   * not — and it is also, at last, a use for company that does not require
   * somebody to be free to talk.
   *
   * It runs long and therefore has an interruption check, and it is under the
   * `AGENTS.md` ceiling for a single pull so there is nothing to bank.
   */
  private doPlay(person: Person, ctx: ActionContext): void {
    if (techPower(person, 'flute') <= 0 || !person.inventory.has('flute')) {
      this.abandon(person, 'nothing_to_play', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = PLAY_TICKS;
      return;
    }
    person.actionTimer--;
    person.workedTicks++;

    // Relief goes to the listeners every tick, in small amounts, rather than
    // in one lump at the end: somebody who walks past halfway through has still
    // heard half a tune, and a player interrupted has still done some good.
    const heard = ctx.peopleHash.queryRadius(person.x, person.y, EARSHOT);
    let listeners = 0;
    for (const other of heard) {
      if (!other.alive) continue;
      const before = other.needs.company;
      other.needs.company = Math.max(0, before - PLAY_RELIEF * techPower(person, 'flute'));
      if (other.id !== person.id && before > 0) listeners++;
    }
    telemetry.count('flute_listener_ticks', listeners);
    person.practice('build', 0.15);

    if (person.actionTimer > 0) {
      // `ignoreLaden` for the same reason crafting passes it: nothing goes into
      // the pack or comes out of it.
      const stop = this.interruption(person, ctx, { ignoreLaden: true });
      if (stop) this.stop(person, stop, ctx);
      return;
    }
    telemetry.count('flute_played');
    this.finish(person);
  }

  /**
   * `brewing`'s verb. A shared drink rather than a solitary one — see the
   * item comment on `beer` for why this exists at all rather than routing
   * through `doEat`: beer's nutrition is deliberately too low to ever win
   * `bestFood`'s comparison against real food, which is what makes it worth
   * carrying for the relief rather than the calories.
   *
   * One beer, one toast, relief in one lump at the end rather than accrued
   * tick by tick the way `doPlay`'s tune is — raising a cup is a moment, and
   * `TOAST_TICKS` is short enough that splitting the relief would round most
   * listeners down to nothing.
   */
  private doToast(person: Person, ctx: ActionContext): void {
    if (techPower(person, 'brewing') <= 0 || !person.inventory.has('beer')) {
      this.abandon(person, 'nothing_to_toast', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = TOAST_TICKS;
      return;
    }
    person.actionTimer--;
    person.workedTicks++;

    if (person.actionTimer > 0) {
      // `ignoreLaden` for the same reason `doPlay` passes it: nothing else
      // goes into or comes out of the pack until the cup itself is spent.
      const stop = this.interruption(person, ctx, { ignoreLaden: true });
      if (stop) this.stop(person, stop, ctx);
      return;
    }

    person.inventory.remove('beer', 1);
    const power = techPower(person, 'brewing');
    const heard = ctx.peopleHash.queryRadius(person.x, person.y, EARSHOT);
    let listeners = 0;
    for (const other of heard) {
      if (!other.alive) continue;
      const before = other.needs.company;
      other.needs.company = Math.max(0, before - TOAST_RELIEF * power);
      if (other.id !== person.id && before > 0) listeners++;
    }
    telemetry.count('toast_listeners', listeners);
    telemetry.count('toasted');
    this.finish(person);
  }

  /**
   * Holding a feast — M15 phase 38a, `brewing`'s second half. See
   * `social/Feast.ts` for why anybody does it.
   *
   * The host walks to the store (`Brain` aimed them at it with
   * `feastVenue`, and a player's order is given one the same way), then goes
   * round whoever has gathered, one portion every `SERVE_EVERY` ticks, out of
   * the store — the host's own cup if the store has none. Every guest is
   * served once. What the evening is worth is decided at the end, by the
   * deed: a `feast` that everybody in sight witnesses, which is how the
   * host's household gains renown and every guest's opinion of them rises.
   *
   * Short of `AGENTS.md`'s ~140-tick ceiling, so nothing is banked: an
   * interrupted feast is over, and whatever was served stays eaten.
   */
  private doFeast(person: Person, ctx: ActionContext): void {
    const templeId = ctx.templeByBand?.get(person.bandId);
    const temple = templeId === undefined ? null : ctx.buildingsById.get(templeId) ?? null;
    const isChief = ctx.chiefByBand.get(person.bandId) === person.id;
    if (!mayHostFeast(person, isChief, temple)) {
      this.abandon(person, 'dont_know_how', ctx);
      return;
    }
    const household = person.householdId === null ? null : ctx.householdsById.get(person.householdId) ?? null;
    if (person.targetBuildingId === null) {
      // A player order names no store; the same rule the scorer used picks one.
      const venue = feastVenue(person, household, isChief,
        [...ctx.buildingsById.values()], ctx.buildingsById, ctx.day, temple);
      if (!venue) {
        this.abandon(person, 'no_feast_to_give', ctx);
        return;
      }
      person.targetBuildingId = venue.id;
    }
    const store = this.reachBuilding(person, ctx, { ok: isLarder, reason: 'no_feast_to_give' });
    if (!store) return;

    if (person.feastServed === null) {
      person.feastServed = [];
      person.actionTimer = FEAST_TICKS;
      telemetry.count('feast_called');
      return;
    }
    person.actionTimer--;
    person.workedTicks++;

    const stop = this.interruption(person, ctx, { ignoreLaden: true });
    if (stop) {
      this.endFeast(person, household, ctx, stop);
      return;
    }

    if (person.actionTimer % SERVE_EVERY === 0) {
      const served = person.feastServed;
      // The guest who wants it most: hunger and loneliness together, so the
      // lonely get a cup and the hungry a plate. Ties by id.
      let guest: Person | null = null;
      let want = -1;
      for (const other of ctx.peopleHash.queryRadius(person.x, person.y, FEAST_SEAT * 2)) {
        if (!other.alive || other.id === person.id || served.includes(other.id)) continue;
        if (!canWalk(other, ctx.childhood)) continue;
        const wants = other.needs.hunger + other.needs.company;
        if (wants > want || (wants === want && guest !== null && other.id < guest.id)) {
          guest = other;
          want = wants;
        }
      }
      if (guest) {
        const fromStore = dishFor(guest, store.store);
        const dish = fromStore ?? (person.inventory.has('beer') ? 'beer' : null);
        if (dish === null) {
          // The table is bare: the feast ends here, with whoever was fed.
          this.endFeast(person, household, ctx);
          return;
        }
        if (fromStore !== null) store.store.remove(dish, 1);
        else person.inventory.remove(dish, 1);
        // `consumeFoodAtSource` eats one unit that never entered the pack —
        // the plate is set down and eaten, not carried off.
        consumeFoodAtSource(guest, dish, ctx.tick, ctx.motivation.cravings, ctx.healthRng,
          ctx.world.waterKind !== undefined);
        guest.needs.company = Math.max(0, guest.needs.company - FEAST_COMPANY -
          (dish === 'beer' ? FEAST_CUP_RELIEF * techPower(person, 'brewing') : 0));
        served.push(guest.id);
        telemetry.count('feast_portions');
        if (dish === 'beer') telemetry.count('feast_cups');
      }
    }

    if (person.actionTimer <= 0) this.endFeast(person, household, ctx);
  }

  /**
   * The end of a feast, however it came: the deed if anybody was fed, the
   * reason if nobody came. Shared by every way out of `doFeast` so that a
   * feast cut short by a wolf still counts for the guests who had eaten.
   */
  private endFeast(person: Person, household: Household | null, ctx: ActionContext, stop?: string): void {
    const served = person.feastServed?.length ?? 0;
    person.feastServed = null;
    if (household) household.lastFeastDay = ctx.day;
    if (served === 0) {
      if (stop) this.stop(person, stop, ctx);
      else this.abandon(person, 'nobody_came', ctx);
      return;
    }
    telemetry.count('feasts_held');
    telemetry.count('feast_guests', served);
    if (person.targetBuildingId !== null && person.targetBuildingId === ctx.templeByBand?.get(person.bandId)) {
      telemetry.count('temple_feasts');
    }
    ctx.social.emit('feast', person, null, Math.min(1, served / 8), ctx.tick, ctx.peopleHash, ctx.sightRadius);
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: served === 1
        ? t('held a feast, and one guest came')
        : t('held a feast for {n} guests', { n: served }),
      kind: 'did',
    });
    ctx.onInsight(person, t('holds a feast for {n}', { n: served }), 'gain');
    if (stop) this.stop(person, stop, ctx);
    else this.finish(person);
  }

  /**
   * Carrying a household's due to the temple — M15 phase 38b, `taxation`.
   *
   * Two legs. The first takes the due: out of the bearer's own hands when the
   * order names no building, or out of the household's home store when it
   * does (as much of `targetItemId` as was asked and as the hands will hold).
   * The second walks it to the temple and puts it in. Walking only, no long
   * work, so no interruption check beyond the walk's own; what is in hand when
   * an interruption comes stays in hand, and is the household's again.
   */
  private doRender(person: Person, ctx: ActionContext): void {
    if (person.renderTo === null) {
      // A tribute names its overlord's store; a tax goes to the band's own temple.
      const templeId = person.renderInto ?? ctx.templeByBand?.get(person.bandId);
      const temple = templeId === undefined ? null : ctx.buildingsById.get(templeId) ?? null;
      if (!temple || !isLarder(temple)) {
        this.abandon(person, 'no_temple', ctx);
        return;
      }
      const itemId = person.targetItemId;
      const wanted = person.targetItemCount ?? 1;
      let taken = 0;
      let garmentUnitIds: string[] | undefined;
      if (itemId !== null && person.targetBuildingId === null) {
        taken = Math.min(wanted, person.inventory.count(itemId));
        if (ITEMS[itemId]?.garment) {
          garmentUnitIds = person.inventory.garmentUnitsOf(itemId).slice(0, taken).map(unit => unit.unitId);
        }
      } else if (itemId !== null) {
        const home = this.reachBuilding(person, ctx, { ok: isLarder, reason: 'nothing_to_render' });
        if (!home) return;
        const room = Math.max(0, itemCapacityFor(person, ctx.carry, itemId) - person.inventory.count(itemId));
        const before = ITEMS[itemId]?.garment
          ? new Set(person.inventory.garmentUnitsOf(itemId).map(unit => unit.unitId))
          : null;
        taken = home.store.transferTo(person.inventory, itemId, Math.min(wanted, room));
        if (before) {
          garmentUnitIds = person.inventory.garmentUnitsOf(itemId)
            .filter(unit => !before.has(unit.unitId)).slice(0, taken).map(unit => unit.unitId);
        }
      }
      if (taken <= 0 || itemId === null) {
        this.abandon(person, 'nothing_to_render', ctx);
        return;
      }
      person.renderGoods = { itemId, count: taken, ...(garmentUnitIds ? { garmentUnitIds } : {}) };
      person.renderTo = temple.id;
      person.targetBuildingId = temple.id;
      return;
    }
    const temple = this.reachBuilding(person, ctx, { ok: isLarder, reason: 'no_temple' });
    if (!temple) return;
    const goods = person.renderGoods;
    const paid = goods
      ? temple.accept(person.inventory, goods.itemId, goods.count, goods.garmentUnitIds)
      : 0;
    if (paid <= 0) {
      this.abandon(person, 'store_full', ctx);
      return;
    }
    reconcileCarry(person, ctx.carry, ctx.dropAt);
    telemetry.count(person.renderInto !== null ? 'tribute_delivered' : 'tax_collected', paid);
    this.finish(person);
  }

  /**
   * Going to somebody's feast and waiting to be served — M15 phase 38a.
   *
   * Over as soon as the host is no longer feasting, or this guest has been
   * served: there is nothing more to stay for. Until then they walk to the
   * host and sit, and anything pressing breaks it off like any other wait.
   */
  private doAttend(person: Person, ctx: ActionContext): void {
    const host = person.targetPersonId === null ? null : ctx.peopleById.get(person.targetPersonId) ?? null;
    if (!host || !host.alive || host.action !== 'feast' || host.feastServed === null) {
      this.finish(person);
      return;
    }
    if (host.feastServed.includes(person.id)) {
      telemetry.count('feast_attended');
      this.finish(person);
      return;
    }
    if (person.distanceTo(host) > FEAST_SEAT) {
      person.targetX = host.x;
      person.targetY = host.y;
      this.travel(person, ctx);
      return;
    }
    const stop = this.interruption(person, ctx, { ignoreLaden: true });
    if (stop) this.stop(person, stop, ctx);
  }

  /**
   * Sitting with somebody who is hurt.
   *
   * **The first use the `heal` skill has ever had.** It has been in `SKILLS`
   * since the beginning, spent points on at character creation, inherited,
   * aged and never once practised by any action — which made it the clearest
   * piece of inert content left in the game.
   *
   * Health is otherwise recovered at a flat `needs.recoveryRate` and by nothing
   * else at all, so being badly hurt has always been a thing you wait out
   * alone. This is the alternative, and it is deliberately somebody *else's*
   * work: you cannot tend yourself, because the point of the node is that a
   * band with a healer in it is a different band.
   */
  private doTend(person: Person, ctx: ActionContext): void {
    const patient = person.targetPersonId === null
      ? null
      : ctx.peopleById.get(person.targetPersonId);
    if (!patient || !patient.alive || patient.id === person.id) {
      this.abandon(person, 'nobody_to_tend', ctx);
      return;
    }
    if (techPower(person, 'herbalism') <= 0) {
      this.abandon(person, 'dont_know_how', ctx);
      return;
    }
    if (patient.health >= 100 && !needsCare(patient, person)) {
      this.abandon(person, 'nothing_to_treat', ctx);
      return;
    }

    person.targetX = patient.x;
    person.targetY = patient.y;
    if (!this.travel(person, ctx)) return;

    // Once, on the tick tending actually begins, not once per tick of a bout
    // that can run for a while — the same discipline `propertyUseNoted` and
    // `useProperty` follow for a long action's one deed. `EVENT_TYPES` has
    // declared `help` since before this file existed; this is the first thing
    // that ever emits it. Magnitude is how badly hurt the patient was, the
    // same reading `theft`'s "how much was taken" gets.
    if (person.workedTicks === 0) {
      ctx.social.emit(
        'help', person, patient, 1 - patient.health / 100, ctx.tick, ctx.peopleHash, ctx.sightRadius
      );
    }

    person.workedTicks++;
    // M15 phase 21c: the hands do something about the wound itself — dress a
    // fresh one, ease a fever a grade — at the start of the bout and then each
    // `DRESS_EVERY` ticks while there is still something to dress.
    if (person.workedTicks === 1 || person.workedTicks % DRESS_EVERY === 0) {
      // M15 phase 21d: a herb in the healer's pack is spent when it does work
      // — it draws an infection out whatever the grade of the fever, or
      // lightens a poisoning by one grade. Dressing a wound comes first.
      const herb = person.inventory.has('herbs');
      const done = dress(patient.body, patient.conditions, herb);
      if (done?.herbUsed) {
        person.inventory.remove('herbs', 1);
        telemetry.count('herb_used_on_wound');
      }
      if (!done && herb && poisonGrade(patient.conditions) > 0) {
        const eased = soothe(patient.conditions);
        if (eased) {
          person.inventory.remove('herbs', 1);
          telemetry.count('herb_used_on_poison');
          telemetry.count('poison_' + eased);
          person.practice('heal', 1);
          person.chronicle.push({
            tick: ctx.tick, ageDays: person.age, kind: 'did',
            text: t('eased the sickness of {name} with herbs', { name: patient.name }),
          });
        }
      }
      if (done) {
        telemetry.count('wound_' + done.result);
        person.practice('heal', 1);
        person.chronicle.push({
          tick: ctx.tick, ageDays: person.age, kind: 'did',
          text: done.result === 'cured'
            ? t('cleaned the {part} wound of {name}, and the fever left', { part: partWord(done.part), name: patient.name })
            : done.result === 'eased'
              ? t('eased the fever of {name}', { name: patient.name })
              : t('dressed the {part} wound of {name}', { part: partWord(done.part), name: patient.name }),
        });
      }
    }
    const mended = TEND_RATE * techPower(person, 'herbalism')
      * (0.4 + person.skillFactor('heal'));
    patient.health = Math.min(100, patient.health + mended);
    person.practice('heal', 0.4);
    telemetry.count('tended_ticks');

    if (patient.health >= 100 && !needsCare(patient, person)) {
      telemetry.count('tended_to_health');
      person.chronicle.push({
        tick: ctx.tick,
        ageDays: person.age,
        text: t('nursed {name} back to health', { name: patient.name }),
        kind: 'did',
      });
      this.finish(person);
      return;
    }
    const stop = this.interruption(person, ctx, { ignoreLaden: true });
    if (stop) this.stop(person, stop, ctx);
  }

  /**
   * Offering food to an animal instead of a spear.
   *
   * Reads `Animal.fedBy` and `Animal.temperament`, which have sat on that class
   * since M6a doing nothing — deliberately, because adding them later would
   * have been a migration. `temperament` decides how many meals it takes: a
   * placid beast comes round in two and a wary one is never worth the meat.
   *
   * Deliberately expensive. It costs food, in a world where `bugs.md` says
   * total food is the constraint, and most attempts are simply thrown away —
   * which is the correct shape for the first domestication anybody attempted.
   */
  private doTame(person: Person, ctx: ActionContext): void {
    const animal = person.targetAnimalId === null
      ? null
      : ctx.animalsById.get(person.targetAnimalId);
    if (!animal || !animal.alive) {
      this.abandon(person, 'quarry_gone', ctx);
      return;
    }
    if (techPower(person, 'taming') <= 0) {
      this.abandon(person, 'dont_know_how', ctx);
      return;
    }
    if (animal.tamedBy !== null) {
      this.abandon(person, 'already_tame', ctx);
      return;
    }
    const food = person.inventory.bestFood();
    if (food === null) {
      this.abandon(person, 'nothing_to_offer', ctx);
      return;
    }

    // A wild animal will not stand still to be approached, so this is a chase
    // with a different ending. The interruption check comes first for the same
    // reason it does in `doHunt`.
    const stop = this.interruption(person, ctx);
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }
    person.workedTicks++;

    if (person.distanceTo(animal) > REACH) {
      person.targetX = animal.x;
      person.targetY = animal.y;
      this.travel(person, ctx);
      return;
    }

    person.inventory.remove(food, 1);
    animal.fedBy.add(person.id);
    animal.meals++;
    animal.lastMealAt = ctx.tick;
    animal.sleeping = false;
    person.practice('track', 0.8);
    telemetry.count('animal_fed');

    // How many meals it takes. `temperament` runs 0 to 1 and this maps it onto
    // four for the placid and ten for the wariest — scaled by how well the
    // feeder knows what they are doing, so a refined design is the difference
    // between a wolf that comes back and a wolf that does not.
    //
    // Meals rather than *feeders*, which is what it counted first and is the
    // reason nothing was ever tamed: `fedBy` is a `Set` of ids, so one person
    // feeding an animal all season put themselves in it once.
    const needed = Math.max(1, Math.round(
      (4 + animal.temperament * 6) / techPower(person, 'taming')));
    if (animal.meals >= needed) {
      animal.tamedBy = person.id;
      animal.sleeping = false;
      animal.alarmedUntil = 0;
      if (person.transportAnimalId === null && animal.species === 'donkey' && techPower(person, 'pack_animals') > 0) {
        claimTransportAnimal(person, animal, 'pack', ctx.animalsById);
      } else if (person.transportAnimalId === null && animal.species === 'horse' && techPower(person, 'horse_riding') > 0) {
        claimTransportAnimal(person, animal, 'riding', ctx.animalsById);
      }
      telemetry.count('animal_tamed');
      person.chronicle.push({
        tick: ctx.tick,
        ageDays: person.age,
        text: t('tamed {thing}', { thing: aNoun(animal.def.label.toLowerCase()) }),
        kind: 'milestone',
      });
    }
    this.finish(person);
  }

  /**
   * Putting seed in the ground - M8.2, and half of what `farming` is.
   *
   * Every refusal here reaches the player, and they are all different problems:
   * no seed is answered by gathering, tired ground by walking somewhere else,
   * and deep winter by waiting. A single "cannot sow" would be the defect the
   * owner has already had to report once.
   *
   * `SOW_TICKS` sits well under the roughly-140 ceiling `AGENTS.md` sets for one
   * uninterrupted pull, so there is nothing to bank: a person pulled off a
   * sowing by thirst starts it again rather than losing a season's work, and the
   * seed is not spent until the work is done.
   */
  private doSow(person: Person, ctx: ActionContext): void {
    const field = this.reachBuilding(person, ctx, {
      // M11 phase 17c: a ruined field is not sown until it is mended.
      ok: b => b.crop !== null && b.complete && !b.ruined,
      reason: 'field_ruined_or_gone',
    }, 'trespass');
    if (!field || !field.crop) return;

    if (techPower(person, 'farming') <= 0) {
      this.abandon(person, 'dont_know_how', ctx);
      return;
    }
    const ploughing = person.targetItemId === 'iron_plough';
    if (ploughing) {
      if (techPower(person, 'ploughshare') <= 0) {
        this.abandon(person, 'no_plough_knowledge', ctx); return;
      }
      if (!person.inventory.has('iron_plough')) {
        this.abandon(person, 'no_iron_plough', ctx); return;
      }
      if (!hasSeedContainer(person)) {
        this.abandon(person, 'no_seed_container', ctx); return;
      }
      if (person.draftPenId === null) {
        const pen = findDraftPen(person, ctx.buildingHash, ctx.peopleById, ctx.buildingsById);
        if (!pen) {
          this.abandon(person, hasBusyDraftPen(person, ctx.buildingHash, ctx.peopleById, ctx.buildingsById)
            ? 'draft_team_busy' : 'no_draft_team', ctx); return;
        }
        if (!claimDraftTeam(person, pen, ctx.peopleById, ctx.buildingsById)) {
          this.abandon(person, 'draft_team_busy', ctx); return;
        }
      }
      const pen = person.draftPenId === null ? null : ctx.buildingsById.get(person.draftPenId) ?? null;
      if (!pen || activeDraftLease(pen, ctx.peopleById, ctx.buildingsById)?.id !== person.id) {
        this.abandon(person, 'draft_team_lost', ctx); return;
      }
    }
    if (!field.crop.isFallow) {
      this.abandon(person, 'already_sown', ctx);
      return;
    }
    if (person.inventory.count('grain') < SOW_SEED) {
      this.abandon(person, 'no_seed', ctx);
      return;
    }
    // Nothing germinates in frozen ground. A crop already in the ground sits the
    // winter out - see `Crop.advance` - but starting one now is throwing seed
    // away, and the seed is the scarce thing.
    if (ctx.seasonGrowth <= 0) {
      this.abandon(person, 'wrong_season', ctx);
      return;
    }
    if (this.groundSpent(field, ctx)) {
      this.abandon(person, 'ground_spent', ctx);
      return;
    }

    const stop = this.interruption(person, ctx);
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }

    person.workedTicks++;
    telemetry.count('compact_production_work_ticks_farm');
    person.practice('farm', 0.5);
    if (person.workedTicks < SOW_TICKS) return;

    person.inventory.remove('grain', SOW_SEED);
    telemetry.count('compact_production_input_farm_grain', SOW_SEED);
    field.crop.sow(ctx.day, ploughing ? 1.2 : 1);
    if (ploughing) telemetry.count('field_ploughed');
    // The tilling, paid here rather than in a verb of its own - see the header
    // of `Field.ts`. Every tile of the plot, because the whole plot was broken.
    this.tillPlot(field, ctx);
    telemetry.count('field_sown');
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t('sowed a field'),
      kind: 'did',
    });
    this.finish(person);
  }

  /**
   * Taking the harvest off - the other half, and the only place grain comes
   * from in any quantity.
   *
   * The yield is deterministic: the ground, the hand and the grasp of the
   * technology, with no draw anywhere. A random harvest would make soil
   * exhaustion unreadable, and being able to *read* it - this field gave
   * twenty-six last year and eighteen this year - is the whole of the mechanism
   * the owner asked for.
   */
  private doReap(person: Person, ctx: ActionContext): void {
    const field = this.reachBuilding(person, ctx, {
      ok: b => b.crop !== null && b.complete,
      reason: 'no_field',
    }, 'theft');
    if (!field || !field.crop) return;

    if (!field.crop.isRipe) {
      this.abandon(person, 'not_ripe', ctx);
      return;
    }

    const stop = this.interruption(person, ctx);
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }

    person.workedTicks++;
    telemetry.count('compact_production_work_ticks_farm');
    person.practice('farm', 0.6);
    // `sickle`: a blade in hand shortens the countdown itself rather than the
    // yield at the end of it, which is the honest version of "a field
    // stripped in an afternoon instead of a day" — the yield still comes from
    // `harvestYield` below, unaffected by how it was cut.
    if (person.workedTicks < REAP_TICKS * reapFactor(person)) return;

    // Knowing how to farm makes a harvest better; it is not what makes one
    // possible. Anybody can pull the ears off a ripe crop, and a band whose only
    // farmer died between sowing and harvest should still get the harvest in.
    // The floor rather than a gate is the same call `fishing` made about a
    // spear.
    // `calendar` multiplies the grasp term rather than the floor: it is
    // knowledge about *when* to sow, not about whether a harvest is possible
    // at all, so it has no business raising the 0.5 floor a farmer-less band
    // still gets.
    const grasp = Math.max(0.5, techPower(person, 'farming')) * calendarFactor(person);
    const baseYield = harvestYield(
      this.plotFertility(field, ctx), person.skillFactor('farm'), grasp
    );
    const ploughFactor = field.crop.ploughYieldFactor ?? 1;
    const yielded = Math.round(baseYield * ploughFactor);
    telemetry.count('compact_production_output_farm_grain', yielded);
    if (ploughFactor > 1) telemetry.count('plough_grain_harvested', yielded);
    field.crop.reaped(yielded);
    this.reapPlot(field, ctx);

    if (yielded <= 0) {
      // A field that gives nothing is the strongest thing in the game telling a
      // player their ground is finished, and it must not pass in silence.
      telemetry.count('harvest_empty');
      ctx.onInsight(person, t('the field gave nothing back'), 'setback');
      this.abandon(person, 'nothing_to_reap', ctx);
      return;
    }

    const room = Math.max(0, person.carryCapacity - person.inventory.total);
    const carried = Math.min(room, yielded);
    if (carried > 0) person.inventory.add('grain', carried);
    // A harvest is bigger than a pack. What will not fit stays where it was cut,
    // which is what a heap of sheaves is, and `Brain`'s `pickup` scorer already
    // sends people back for goods on the ground.
    if (yielded > carried) {
      ctx.dropAt(field.centerX, field.centerY, 'grain', yielded - carried);
    }

    telemetry.count('field_reaped');
    telemetry.count('grain_harvested', yielded);
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t('took in a harvest of {n} grain', { n: yielded }),
      kind: 'did',
    });
    this.finish(person);
  }

  /**
   * Putting it back - M8.2's other half, and the only thing in the game that
   * makes ground better than it was yesterday.
   *
   * Two legs in one verb, and the hand-off is `doBuild`'s: somebody who means
   * to spread and has nothing to spread goes to fetch instead of standing in a
   * field looking at it. That is the same shape as a builder who arrives at a
   * site with empty hands and turns into a hauler, and it is what keeps the
   * chain - ripen, fetch, carry, spread - from being three separate things the
   * scorer has to choose in the right order.
   */
  private doSpread(person: Person, ctx: ActionContext): void {
    const field = person.targetBuildingId === null
      ? null
      : ctx.buildingsById.get(person.targetBuildingId);
    if (!field || field.crop === null || !field.complete) {
      this.abandon(person, 'no_field', ctx);
      return;
    }
    if (techPower(person, 'composting') <= 0) {
      this.abandon(person, 'dont_know_how', ctx);
      return;
    }

    // Committed, and it has to be. `Simulation` re-plans anybody whose
    // `actionTimer` has run out, and a two-legged errand with no commitment is
    // re-planned the moment the first leg ends — which is exactly what was
    // measured: people fetched compost, were re-aimed at something nearer while
    // standing at the heap, and `stewards` spread **nothing** across three
    // years with its heaps standing full. Refreshed every tick rather than set
    // once, so the commitment lasts exactly as long as the errand does and the
    // check above is always the way out of it.
    person.actionTimer = SPREAD_COMMIT;

    // The fetch, done inside this verb rather than by handing off to `take`.
    //
    // The hand-off was written first, on `doBuild`'s pattern, and **it did not
    // work**: `doBuild` hands off to `haul`, which is a verb the scorer also
    // chooses and aims for itself, so a re-plan lands somewhere sensible. There
    // is no such thing for compost. What happened instead is that `Brain.setup`
    // re-aimed the handed-off `take` at the larder on its next think tick, and
    // `stewards` spent ninety-nine thousand ticks taking food out of storage
    // pits while two compost heaps stood full for a hundred and sixteen days
    // and not one load was ever spread. Two legs in one verb cannot be
    // re-aimed by anything.
    if (person.inventory.count('compost') < SPREAD_LOAD) {
      const heap = this.nearestHeap(person, ctx);
      if (!heap) {
        this.abandon(person, 'no_compost', ctx);
        return;
      }
      if (!heap.contains(person.x, person.y)) {
        person.targetX = heap.centerX;
        person.targetY = heap.centerY;
        this.travel(person, ctx);
        return;
      }
      this.useProperty(person, heap, 'theft', ctx);
      // Arrived at the heap, which is the first of the errand's two waypoints
      // and therefore one of the two places a need is allowed to break it off.
      //
      // **Not every tick**, and that is a measured decision rather than a
      // convenience. The check was first written at the top of this method,
      // where it ran on every tick of both walks: `interruption` answers
      // "hungry" well before anybody is starving, so a band that was merely
      // peckish abandoned the errand roughly fifteen hundred times across three
      // years and spread one load. A walk of a dozen tiles with a check at each
      // end is the same bargain `doHarvest` strikes with its cycle.
      const pause = this.interruption(person, ctx);
      if (pause) {
        this.stop(person, pause, ctx);
        return;
      }
      const room = Math.max(0, Math.min(person.carryCapacity - person.inventory.total,
        itemCapacityFor(person, ctx.carry, 'compost') - person.inventory.count('compost')));
      const load = Math.min(SPREAD_LOAD * 2, heap.store.count('compost'), room);
      if (load <= 0) {
        this.abandon(person, room <= 0 ? 'hands_full' : 'no_compost', ctx);
        return;
      }
      heap.store.remove('compost', load);
      person.inventory.add('compost', load);
      telemetry.count('compost_fetched', load);
      return;
    }

    if (!field.contains(person.x, person.y)) {
      person.targetX = field.centerX;
      person.targetY = field.centerY;
      this.travel(person, ctx);
      return;
    }
    this.useProperty(person, field, 'trespass', ctx);

    // The second waypoint, and the working stretch this file checks everywhere
    // else. Once past it, seventy ticks is well under the ceiling `AGENTS.md`
    // sets for one uninterrupted pull.
    if (person.workedTicks === 0) {
      const stop = this.interruption(person, ctx);
      if (stop) {
        this.stop(person, stop, ctx);
        return;
      }
    }

    person.workedTicks++;
    person.practice('farm', 0.4);
    if (person.workedTicks < SPREAD_TICKS) return;

    person.inventory.remove('compost', SPREAD_LOAD);
    const power = techPower(person, 'composting');
    let enriched = 0;
    for (let dy = 0; dy < field.def.height; dy++) {
      for (let dx = 0; dx < field.def.width; dx++) {
        ctx.world.soil.enrich(
          ctx.world.index(field.x + dx, field.y + dy), COMPOST_ORGANIC * power);
        enriched++;
      }
    }
    telemetry.count('compost_spread');
    telemetry.count('soil_tiles_enriched', enriched);
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t('spread compost on a field'),
      kind: 'did',
    });
    this.finish(person);
  }

  /**
   * The nearest place this person's band keeps compost — heap or store.
   *
   * Not only heaps, and the reason is a measured one: `doStore` empties a whole
   * pack into the larder, so somebody who fetched eight loads and was pulled
   * away for a drink puts the muck in the storage pit on their way past. Asking
   * only the heaps left twenty-four loads fetched and one ever spread, with the
   * rest sitting in a pit nobody would look in. A band's compost is a band's
   * compost wherever it has ended up.
   */
  private nearestHeap(person: Person, ctx: ActionContext): Building | null {
    let best: Building | null = null;
    let bestAway = Infinity;
    for (const building of ctx.buildingsById.values()) {
      if (!building.complete) continue;
      if (!isHeap(building.def) && building.def.storage <= 0) continue;
      if (mayUse(person, building, ctx).watched) continue;
      if (building.store.count('compost') <= 0) continue;
      const away = person.distanceTo({ x: building.centerX, y: building.centerY });
      if (away < bestAway) {
        bestAway = away;
        best = building;
      }
    }
    return best;
  }

  /** Mean effective fertility under a plot: what the crop actually had. */
  private plotFertility(field: Building, ctx: ActionContext): number {
    let total = 0;
    let tiles = 0;
    for (let dy = 0; dy < field.def.height; dy++) {
      for (let dx = 0; dx < field.def.width; dx++) {
        total += ctx.world.effectiveFertilityAt(field.x + dx, field.y + dy);
        tiles++;
      }
    }
    return tiles === 0 ? 0 : total / tiles;
  }

  /**
   * True once the ground under a plot will not carry a crop worth the seed.
   *
   * Judged against what this ground would carry untouched rather than against a
   * bare number, through the same predicate the panel and the planner use: on
   * rich parent material a plot with nothing left in either pool still reads
   * 0.24, so an absolute threshold alone would have made this refusal
   * unreachable exactly where farming is worth doing.
   */
  private groundSpent(field: Building, ctx: ActionContext): boolean {
    const tiles: number[] = [];
    for (let dy = 0; dy < field.def.height; dy++) {
      for (let dx = 0; dx < field.def.width; dx++) tiles.push(ctx.world.index(field.x + dx, field.y + dy));
    }
    return ctx.world.soil.isPlotSpent(tiles);
  }

  /** Breaking the ground burns humus, over every tile of the plot. */
  private tillPlot(field: Building, ctx: ActionContext): void {
    for (let dy = 0; dy < field.def.height; dy++) {
      for (let dx = 0; dx < field.def.width; dx++) {
        ctx.world.soil.till(ctx.world.index(field.x + dx, field.y + dy));
      }
    }
  }

  /** Taking a crop off eats the fast pool, over every tile of the plot. */
  private reapPlot(field: Building, ctx: ActionContext): void {
    for (let dy = 0; dy < field.def.height; dy++) {
      for (let dx = 0; dx < field.def.width; dx++) {
        ctx.world.soil.reap(ctx.world.index(field.x + dx, field.y + dy));
      }
    }
  }

  /**
   * Sleeping, which is not the same thing as sheltering.
   *
   * `shelter` is standing indoors waiting out the cold and `rest` is sitting
   * down anywhere; neither is sleeping, and until now nobody in this world ever
   * went to bed. Warmth needs no special case here: `NeedsSystem.shelterAt`
   * reads position, so someone asleep in a hut is warm because of where they
   * are lying, not because sleeping is warm.
   */
  private doSleep(person: Person, ctx: ActionContext): void {
    // Check before walking too: a committed trip to bed must yield to danger
    // and urgent needs, rather than waiting until arrival to notice them.
    const wake = this.wakeReason(person, ctx);
    if (wake) {
      this.stop(person, wake, ctx, 'woke_');
      return;
    }
    const building = person.targetBuildingId === null
      ? null : this.reachBuilding(person, ctx, undefined, 'trespass');
    if (person.targetBuildingId !== null && !building) return;
    if (building && !hasRoomFor(building, person, ctx.peopleHash)) { this.stop(person, 'roof_full', ctx); return; }
    if (building && (building.def.interior || building.def.roofed) &&
        !isUnderRoof(building, person.x, person.y)) {
      // Being beside a roof is not being under it; walk beneath its eaves
      // or into its room before recording sleep or recovering fatigue.
      person.targetX = building.centerX;
      person.targetY = building.centerY;
      this.travel(person, ctx);
      return;
    }

    // Furniture is in the room but does not occupy a blocking tile. Route to
    // the best sleep surface before the first recovery tick so a house with a
    // bed is mechanically different from its bare floor.
    if (building?.def.interior && ctx.motivation.sleepQualityEffectsEnabled) {
      const pieces = ctx.buildingHash.queryRadius(building.centerX, building.centerY,
        Math.max(building.def.width, building.def.height) + 1)
        .filter(piece => piece.hostId === building.id && piece.complete && !piece.ruined &&
          (piece.def.sleepQuality ?? 0) > 0)
        .sort((a, b) => (b.def.sleepQuality ?? 0) - (a.def.sleepQuality ?? 0) ||
          Math.hypot(a.centerX - person.x, a.centerY - person.y) -
            Math.hypot(b.centerX - person.x, b.centerY - person.y) || a.id - b.id);
      const household = person.householdId === null ? null : ctx.householdsById.get(person.householdId) ?? null;
      const householdMembers = household?.memberIds
        .map(memberId => ctx.peopleById.get(memberId))
        .filter((member): member is Person => member !== undefined) ?? [];
      const surface = assignedSleepSurface(person, householdMembers, building, pieces) ?? pieces[0];
      if (surface && Math.hypot(surface.centerX - person.x, surface.centerY - person.y) > 0.3) {
        person.targetX = surface.centerX;
        person.targetY = surface.centerY;
        this.travel(person, ctx);
        return;
      }
      const physicalQuality = sleepQualityAt(building, person.x, person.y, pieces);
      const quality = effectiveSleepRecoveryQuality(physicalQuality, ctx.motivation.sleepQualityEffectsEnabled);
      telemetry.count('sleep_quality_' + Math.round(quality * 10));
      telemetry.count('homes_sleep_recovery_quality_samples');
      telemetry.count('homes_sleep_recovery_physical_quality_sum', physicalQuality);
      telemetry.count('homes_sleep_recovery_effective_quality_sum', quality);
      telemetry.count(surface ? 'sleeping_furniture' : 'sleeping');
      person.needs.fatigue = Math.max(0, person.needs.fatigue - SLEEP_RECOVERY * quality);
      return;
    }

    telemetry.count(building ? 'sleeping' : 'sleeping_open');
    const physicalQuality = building ? 1 : sleepQualityAt(null, person.x, person.y, [],
      ctx.hearthNear?.(person.x, person.y, 3) ?? false);
    const quality = effectiveSleepRecoveryQuality(physicalQuality, ctx.motivation.sleepQualityEffectsEnabled);
    telemetry.count('homes_sleep_recovery_quality_samples');
    telemetry.count('homes_sleep_recovery_physical_quality_sum', physicalQuality);
    telemetry.count('homes_sleep_recovery_effective_quality_sum', quality);
    person.needs.fatigue = Math.max(0, person.needs.fatigue - SLEEP_RECOVERY * quality);

    // Note what is *not* here: `person.workedTicks++`. Sleeping is not work, and
    // counting it toward `MAX_WORK_STRETCH` would eventually report that
    // somebody had been asleep long enough to need a break.

  }

  /** Put a carried bed or bedding on a free room tile, leaving the door open. */
  private doPlaceFurniture(person: Person, ctx: ActionContext): void {
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true });
    if (interrupted) { this.stop(person, interrupted, ctx, 'furniture_'); return; }
    const itemId = person.targetItemId;
    if (!itemId || !ITEMS[itemId]?.furniture) {
      this.abandon(person, 'no_furniture', ctx);
      return;
    }
    const host = this.reachBuilding(person, ctx, {
      ok: building => !!building.def.interior && building.complete && !building.ruined,
      reason: 'house_gone',
    }, 'trespass');
    if (!host) return;
    // A doorway satisfies contains(), but placement requires a room tile.
    // Keep the object carried throughout the interrupted trip inside.
    if (!houseInteriorContains(host, person.x, person.y)) {
      person.targetX = host.centerX; person.targetY = host.centerY;
      this.travel(person, ctx);
      return;
    }
    if (person.inventory.count(itemId) < 1) {
      this.abandon(person, 'lack_furniture', ctx);
      return;
    }
    const placed = ctx.placeFurniture?.(person, host, itemId) ?? null;
    if (!placed) {
      this.abandon(person, 'no_room', ctx);
      return;
    }
    person.inventory.remove(itemId, 1);
    person.handled.set(itemId, ctx.tick);
    telemetry.count('furniture_placed_' + itemId);
    if (!person.isPlayer) telemetry.count('homes_furniture_placed_' + itemId);
    this.finish(person);
  }

  /** Return a household sleep surface to its owner's inventory. */
  private doTakeFurniture(person: Person, ctx: ActionContext): void {
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true });
    if (interrupted) { this.stop(person, interrupted, ctx, 'furniture_'); return; }
    const furniture = this.reachBuilding(person, ctx, {
      ok: building => building.hostId !== null && (building.def.sleepQuality ?? 0) > 0,
      reason: 'furniture_gone',
    }, 'trespass');
    if (!furniture) return;
    // Check before removing the object so a full pack cannot destroy it.
    if (!canTake(person, ctx.carry, furniture.def.id, 1)) {
      this.abandon(person, t('You cannot carry any more'), ctx);
      return;
    }
    const refusal = ctx.takeFurniture
      ? ctx.takeFurniture(person, furniture)
      : t('That is not your household’s home');
    if (refusal) { this.abandon(person, refusal, ctx); return; }
    const itemId = furniture.def.id;
    person.inventory.add(itemId, 1);
    telemetry.count('furniture_removed_' + itemId);
    this.finish(person);
  }

  /** Refill and relight the household's fixed lamp in one deliberate order. */
  private doRefuelLamp(person: Person, ctx: ActionContext): void {
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true });
    if (interrupted) { this.stop(person, interrupted, ctx, 'lamp_'); return; }
    const lamp = this.reachBuilding(person, ctx, {
      ok: building => building.def.id === 'fat_lamp' && building.hostId !== null,
      reason: 'lamp_gone',
    }, 'trespass');
    if (!lamp) return;
    const homeId = person.householdId === null ? null
      : ctx.householdsById.get(person.householdId)?.homeBuildingId ?? null;
    const refusal = fatLampRefusal(person, lamp, homeId);
    if (refusal) { this.abandon(person, fatLampRefusalText(refusal), ctx); return; }
    const host = lamp.hostId === null ? null : ctx.buildingsById.get(lamp.hostId) ?? null;
    if (!host || !host.complete || host.ruined) {
      this.abandon(person, t('The house cannot be used right now'), ctx);
      return;
    }
    if (!houseInteriorContains(host, person.x, person.y)) {
      person.targetX = lamp.centerX;
      person.targetY = lamp.centerY;
      this.travel(person, ctx);
      return;
    }
    if (person.inventory.remove('fat', FAT_LAMP_REFILL_FAT) !== FAT_LAMP_REFILL_FAT) {
      this.abandon(person, 'need_fat', ctx);
      return;
    }
    lamp.fuelRemaining = FAT_LAMP_FUEL_TICKS;
    telemetry.count('fat_lamp_refuelled');
    this.finish(person);
  }

  /**
   * Why somebody wakes up.
   *
   * Reuses danger/family interruptions with pack and work-need gates disabled.
   * A laden sleeper needs no free hands, and fatigue is the need this action
   * answers; applying the ordinary work gates would abort sleep immediately.
   *
   * The thresholds sit above the working ones on purpose. You work through mild
   * thirst and stop at 35; you sleep through it and wake at 45. Waking for a
   * need you would not even have broken off work for is not rest.
   */
  private wakeReason(person: Person, ctx: ActionContext): string | null {
    const interrupted = this.interruption(person, ctx, { ignoreLaden: true, ignoreNeeds: true });
    if (interrupted) return interrupted;
    if (person.needs.thirst > 45) return 'thirsty';
    if (person.needs.hunger > 50) return 'hungry';
    // Cold is deliberately absent. The roof overhead is the thing that fixes
    // cold, and throwing somebody out of the hut for being cold in it is a
    // circle. `NeedsSystem.shelterAt` warms them where they lie.

    // Orders recover physical debt; autonomous sleep follows perceived debt.
    // Reaching zero during the night no longer causes a wake/sleep loop, and
    // daylight does not forbid a nap when exhaustion outweighs the clock.
    const fatigue = !person.order && ctx.motivation.nightSleep
      ? perceivedFatigue(person.needs.fatigue, ctx.dayFraction ?? (ctx.isNight ? 0 : 0.5), ctx.needs.circadianAmplitude)
      : person.needs.fatigue;
    if (fatigue <= 0) return 'rested';
    return null;
  }

  // -------------------------------------------------------------------------
  // Social
  // -------------------------------------------------------------------------

  /**
   * Walks to the person this action is aimed at. Returns them once in reach,
   * or null while still travelling or if they are gone.
   *
   * People move, so the target tile is refreshed every tick rather than fixed
   * at the moment of decision — otherwise you walk to where someone used to be.
   */
  private approach(person: Person, ctx: ActionContext): Person | null {
    const other = person.targetPersonId === null ? null : ctx.peopleById.get(person.targetPersonId);
    if (!other || !other.alive) {
      this.abandon(person, 'target_gone', ctx);
      return null;
    }
    // A weapon's reach widens what counts as close enough, and only for a blow.
    // This is how a spear beats a fist without ranged combat existing: the
    // spearman lands from a step further back than the other party can reach,
    // so a fight is decided partly by who has to close the distance.
    const weapon = person.action === 'attack' ? weaponOf(person, false) : null;
    const reach = REACH + (weapon?.reach ?? 0);
    if (person.distanceTo(other) <= reach) return other;

    person.targetX = other.x;
    person.targetY = other.y;
    // Same shape as `reachBuilding`: arrival is `distanceTo <= reach` above, on
    // the next call. What `travel` adds is a `Blocked` route abandoning
    // instead of every social verb below walking on the spot forever.
    this.travel(person, ctx);
    return null;
  }

  /**
   * A conversation takes time and is nobody else's business.
   *
   * Both properties were learned the hard way. The first version resolved a
   * conversation in a single tick and emitted a public event for it: people
   * standing next to each other talked on every step, fifty thousand times in a
   * twelve-day run, and every bystander dutifully recorded every one of them.
   * It flooded memory with worthless entries, crowded out the deeds worth
   * gossiping about, and cost more than the rest of the simulation combined.
   */
  private doTalk(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;

    if (person.actionTimer <= 0) {
      // The rung is chosen once, here, and held on the person for the rest of
      // the conversation: what it costs and what it is worth have to be the
      // same decision, and they are separated by up to ninety ticks.
      const rel = ctx.relationships.peek(person.id, other.id);
      const mode = talkModeOf(person, rel, ctx.tick);
      // A rung the player asked for that these two have no business having.
      // The menu greys it out when the player is acting for themselves, so
      // this is either an order given while they were better acquainted than
      // they are now — familiarity decays — or, the common case, one issued
      // down `Simulation.command`: how well a subordinate knows a third person
      // is not the player's to read, so the menu offers all four rungs blind
      // and the answer arrives here, out loud.
      if (!modeAllowed(rel, ctx.tick, mode)) {
        this.abandon(person, 'hardly_know_them', ctx);
        return;
      }
      person.talkMode = mode;
      person.actionTimer = CONVERSATION_MODES[mode].ticks;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      // The longest rung is ninety ticks, twice what a single conversation used
      // to cost, and `AGENTS.md` is explicit that a long action with no way in
      // is how the two worst bugs in this project's history happened. A talk
      // had none because forty-five ticks was short enough to get away with.
      // `ignoreLaden` because a full pack is a reason to stop picking berries
      // and no reason at all to stop mid-sentence — the same trap `doSleep`
      // records having fallen into.
      const stop = this.interruption(person, ctx, { ignoreLaden: true });
      if (stop) this.stop(person, stop, ctx, 'talked_');
      return;
    }

    const mode = talkModeOf(person, ctx.relationships.peek(person.id, other.id), ctx.tick);
    ctx.social.converse(person, other, ctx.tick, ctx.peopleById, mode);
    // A recipe is passed on in small talk (M15 phase 13b). Draws only when one
    // of the two holds a craft the other lacks, so it moves no stream until then.
    ctx.knowledge.conversationLesson(person, other, mode, ctx.tick, ctx.rng,
      (pupil, teacher) => ctx.relationships.opinion(pupil.id, teacher.id) / 100);
    // A place is passed on the way a recipe is (M15 phase 31): each tells the
    // other the freshest comarcas they have and the other has not. Draw-free;
    // a classic world has no `worldKnowledge` and skips it.
    if (mode !== 'greet' && person.worldKnowledge && other.worldKnowledge) {
      const stories = CONVERSATION_MODES[mode].stories;
      const toOther = person.worldKnowledge.tellTo(other.worldKnowledge, stories);
      const toPerson = other.worldKnowledge.tellTo(person.worldKnowledge, stories);
      if (toOther + toPerson > 0) telemetry.count('place_told', toOther + toPerson);
    }
    if (person.householdId !== null && person.householdId === other.householdId) {
      person.mood.add('belonging', 2, 'talked with family', ctx.tick);
      other.mood.add('belonging', 2, 'talked with family', ctx.tick);
      if (benchConversationBelonging(person, other, ctx.buildingsById) > 0) {
        person.mood.add('belonging', 2, 'talked with family on the bench', ctx.tick);
        other.mood.add('belonging', 2, 'talked with family on the bench', ctx.tick);
      }
    }
    person.practice('persuade', 0.3);
    // Both parties were in the conversation, so both wait before the next one,
    // and for as long as this kind of conversation is worth waiting after.
    const cooldown = CONVERSATION_MODES[mode].cooldown;
    other.socialCooldownUntil = ctx.tick + cooldown;
    this.finishSocial(person, ctx.tick, cooldown);
  }

  /** The sponsor asks one nearby bandmate to join this named project. */
  private doPropose(person: Person, ctx: ActionContext): void {
    if (person.targetRecipe === 'migration') {
      const direction = person.targetX === null || person.targetY === null ? null
        : edgeOfTile(ctx.world, Math.floor(person.targetX), Math.floor(person.targetY));
      if (!direction || !ctx.comarcaTravel?.propose) {
        this.abandon(person, t('There is nobody to discuss this migration with'), ctx); return;
      }
      const answers: LethalNeed = person.needs.thirst > person.needs.hunger ? 'thirst' : 'hunger';
      const stop = this.interruption(person, ctx, { ignoreLaden: true, answers });
      if (stop) { this.stop(person, stop, ctx, 'migration_proposal_'); return; }
      // Discussion banks its elapsed time on the person, like the other social
      // proposals, and cannot outrun urgent interruptions.
      if (person.actionTimer <= 0) { person.actionTimer = 40; person.workedTicks = 0; }
      if (++person.workedTicks < 40) { person.actionTimer = Math.max(1, 40 - person.workedTicks); return; }
      const reason = ctx.comarcaTravel.propose(person, direction);
      if (reason) this.abandon(person, reason, ctx);
      // An approved discussion changes the current order to leave_comarca;
      // finishing here would erase that newly agreed trip.
      else if (person.action === 'propose') this.finishSocial(person, ctx.tick);
      return;
    }
    const listener = this.approach(person, ctx);
    if (!listener) return;
    const site = person.targetBuildingId === null
      ? undefined : ctx.buildingsById.get(person.targetBuildingId);
    const sponsor = site?.sponsorId === null || site?.sponsorId === undefined
      ? undefined : ctx.peopleById.get(site.sponsorId);
    if (!site || site.complete || site.ownerBandId !== person.bandId ||
        site.sponsorId !== person.id || !sponsor?.alive || listener.bandId !== person.bandId ||
        listener.isChild || site.backers.includes(listener.id) ||
        site.backers.length >= ctx.motivation.backersWanted) {
      this.abandon(person, 'project_no_longer_available', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = 40;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stop = this.interruption(person, ctx, {
        ignoreLaden: true,
        answers: answersColdBuilding(site) ? 'cold' : undefined,
      });
      if (stop) this.stop(person, stop, ctx, 'proposed_');
      return;
    }

    const agrees = support(listener, sponsor, site, {
      relationships: ctx.relationships,
      chiefByBand: ctx.chiefByBand ?? new Map(),
      authority: (leader, hearer) => ctx.persuasionAuthority?.(leader, hearer) ?? 0.15,
    }) >= ctx.motivation.persuadeAt;
    const building = t(site.def.label).toLowerCase();
    const message = agrees
      ? t('{name} agreed to help with the {building}', { name: listener.name, building })
      : t('{name} was not convinced about the {building}', { name: listener.name, building });
    listener.chronicle.push({ tick: ctx.tick, ageDays: listener.age, text: message,
      kind: agrees ? 'did' : 'suffered' });
    sponsor.chronicle.push({ tick: ctx.tick, ageDays: sponsor.age, text: message,
      kind: agrees ? 'did' : 'suffered' });
    if (agrees) {
      site.backers.push(listener.id);
      telemetry.count('project_backer_added');
      ctx.onInsight(listener, message, 'gain');
    } else {
      telemetry.count('project_request_refused');
      ctx.onInsight(sponsor, message, 'setback');
      // The ordinary social cooldown only delays another approach briefly.
      // A refusal leaves the same project and pair eligible, so without this
      // the sponsor asks the same person again as soon as that timer expires.
      person.proposalCooldowns.set(`${site.id}:${listener.id}`,
        ctx.day + REJECTED_PROPOSAL_COOLDOWN_DAYS);
    }
    listener.socialCooldownUntil = ctx.tick + SOCIAL_COOLDOWN;
    person.practice('persuade', 0.3);
    this.finishSocial(person, ctx.tick, SOCIAL_COOLDOWN);
  }

  /**
   * Courtship: time spent together, and a proposal when both are sure.
   *
   * Romance is grown rather than decided. A marriage that can happen on a first
   * meeting makes the relationship graph meaningless; requiring both sides to
   * reach the threshold means a wedding is the record of a courtship that
   * actually took place, and that one party can be keen while the other is not.
   */
  private doCourt(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;

    if (other.spouseId !== null || person.spouseId !== null) {
      this.abandon(person, 'already_wed', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = COURT_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      this.interruptSocialWork(person, ctx, 'interrupted_court_');
      return;
    }

    // Charm helps, but only at the margin: being liked matters far more.
    const charm = 3 + person.skillFactor('persuade') * 6;
    ctx.social.courtship(person, other, charm, ctx.tick);
    person.practice('persuade', 0.4);
    other.socialCooldownUntil = ctx.tick + SOCIAL_COOLDOWN;
    this.finishSocial(person, ctx.tick);
  }

  /** A peaceful request to use a neighbour's marked ground for one day. */
  private doAskPermission(person: Person, ctx: ActionContext): void {
    const neighbour = this.approach(person, ctx);
    if (!neighbour) return;
    if (neighbour.bandId === person.bandId || neighbour.isChild) {
      this.abandon(person, 'not_a_foreign_neighbour', ctx);
      return;
    }
    if (!ctx.requestTerritoryPermission(person, neighbour)) {
      this.stop(person, 'permission_refused', ctx, 'asked_');
      return;
    }
    telemetry.count('territory_permission_asked');
    this.finishSocial(person, ctx.tick);
  }

  /** A deliberate peace offering, stronger for family than for a neighbour. */
  private doMakePeace(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;
    const opinion = ctx.relationships.opinion(person.id, other.id);
    if (opinion >= 0) {
      this.abandon(person, 'no_quarrel', ctx);
      return;
    }
    const amount = ctx.relationships.kinship(person.id, other.id) > 0
      ? 50 : person.bandId === other.bandId ? 30 : 20;
    ctx.relationships.addDeed(person.id, other.id, amount, ctx.tick);
    ctx.relationships.addDeed(other.id, person.id, amount, ctx.tick);
    telemetry.count('peace_offered');
    this.finishSocial(person, ctx.tick);
  }

  /**
   * A friendly training bout. See `SPAR_TICKS` for why this exists at all.
   *
   * Gated on the partner's own regard the same way `doDiscuss` gates an
   * argument: a grudging opponent is not a training partner, and the fix for
   * "nobody can become a better fighter than the person next to them" must
   * not itself be a way to hurt somebody you dislike under cover of practice.
   * Both people are practised, both are warmed by it, and nobody's health
   * moves — the whole point is that this is the safe half of the fix, and
   * `doHunt`'s small trickle is the other.
   */
  private doSpar(person: Person, ctx: ActionContext): void {
    // Not with a baby in anybody's arms (owner, 2026-09-30).
    if (person.armsTaken > 0) {
      this.abandon(person, 'holding_baby', ctx);
      return;
    }
    const other = this.approach(person, ctx);
    if (!other) return;
    if (other.armsTaken > 0) {
      this.abandon(person, 'partner_holding_baby', ctx);
      return;
    }

    const regard = ctx.relationships.opinion(other.id, person.id) / 100;
    if (regard < SPAR_MIN_REGARD) {
      this.abandon(person, 'partner_unwilling', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = SPAR_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      this.interruptSocialWork(person, ctx, 'interrupted_spar_');
      return;
    }

    person.practice('fight', SPAR_TRAIN);
    other.practice('fight', SPAR_TRAIN);
    telemetry.count('sparred');
    this.settleOverWork(person, other, ctx, SPAR_WARMTH, SPAR_RELIEF);
    other.socialCooldownUntil = ctx.tick + SOCIAL_COOLDOWN;
    this.finishSocial(person, ctx.tick);
  }

  /**
   * Passing on what you know.
   *
   * The only reliable way anything survives its discoverer. Deliberately slow
   * and deliberately social: both parties have to be present, willing and
   * patient, and how well the pupil thinks of the teacher matters as much as
   * how good the teacher is.
   */
  private doTeach(person: Person, ctx: ActionContext): void {
    const pupil = this.approach(person, ctx);
    if (!pupil) return;

    // The catalogue cannot know what a stranger already remembers. Offer the
    // lesson and discover this only once they have tried to sit down together.
    if (person.order !== null && !ctx.knowledge.canTeach(person, pupil)) {
      this.abandon(person, 'learned_nothing', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = TEACH_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      this.interruptSocialWork(person, ctx, 'interrupted_teach_');
      return;
    }

    const regard = ctx.relationships.opinion(pupil.id, person.id) / 100;
    const taught = ctx.knowledge.teach(person, pupil, regard, ctx.tick, ctx.rng);
    if (taught) {
      // Teaching is a gift, and it is received as one.
      ctx.social.emit('teach', person, pupil, 0.6, ctx.tick, ctx.peopleHash, ctx.sightRadius);
    }
    // Whether or not anything landed. An afternoon was spent side by side and
    // that is what `settle` is about — a lesson that failed to take is a
    // disappointment, not a reason to come away strangers.
    this.settleOverWork(person, pupil, ctx, LESSON_WARMTH, LESSON_RELIEF);
    pupil.socialCooldownUntil = ctx.tick + SOCIAL_COOLDOWN;
    this.finishSocial(person, ctx.tick);
  }

  /**
   * Asking somebody to show you how.
   *
   * The mirror of `doTeach`, started from the other end. Until M9 phase 3 a
   * lesson could only ever begin with the teacher: a person who could see
   * that the woman across the camp knew how to make fire had no way to ask,
   * and the player had none either. That is a strange gap in a game whose
   * central claim is that knowledge lives in heads and dies with them —
   * `next-steps.md` §0 names transmission as the tree's real bottleneck, and
   * this is a whole channel of it that did not exist.
   *
   * Two things separate it from being taught. The lesson is **the teacher's
   * to refuse**, on `opinion(teacher → pupil)` rather than the pupil's regard
   * for them, which is the opposite way round from `KnowledgeSystem.teach`'s
   * own roll and deliberately so: whether they will sit down with you and
   * whether you can follow them once they have are different questions, and
   * both are asked. And the pupil does the walking.
   *
   * What is *not* different: nothing here decides what gets taught or whether
   * it lands. That is `KnowledgeSystem.teach`, unchanged and shared, because a
   * second implementation of "what could you pass on to them" would drift from
   * the first and the drift would surface as a mystifying difference between
   * being taught and asking to be.
   */
  private doAsk(person: Person, ctx: ActionContext): void {
    const teacher = this.approach(person, ctx);
    if (!teacher) return;

    // A child holds what it knows at level zero and cannot explain it — the
    // rule `KnowledgeSystem.teach` already enforces, said out loud here so the
    // asker is told why rather than watching a lesson produce nothing.
    if (teacher.isChild) {
      this.abandon(person, 'too_young_to_teach', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = TEACH_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      this.interruptSocialWork(person, ctx, 'interrupted_ask_');
      return;
    }

    // Whether they agree at all. Their opinion of the asker, not the asker's of
    // them: being willing to spend an afternoon on somebody is a fact about the
    // teacher. A roll rather than a threshold, so that a cool relationship
    // makes a lesson unlikely rather than impossible — a flat cut-off would
    // make the whole channel unavailable to exactly the newcomers who most need
    // it, which is how a band of strangers stays a band of strangers.
    const standing = ctx.relationships.opinion(teacher.id, person.id) / 100;
    const willing = Math.min(0.95, Math.max(0.05,
      0.4 + standing * 0.5 + (teacher.traits.industriousness - 0.5) * 0.1));
    person.practice('persuade', 0.3);
    teacher.socialCooldownUntil = ctx.tick + SOCIAL_COOLDOWN;

    if (!ctx.rng.chance(willing)) {
      telemetry.count('ask_refused');
      this.stop(person, 'would_not_teach', ctx, 'asked_');
      return;
    }

    const regard = ctx.relationships.opinion(person.id, teacher.id) / 100;
    const taught = ctx.knowledge.teach(teacher, person, regard, ctx.tick, ctx.rng);
    if (!taught) {
      // Two different disappointments under one roof, and they are worth
      // telling apart: either the teacher had nothing the asker could follow,
      // or the explanation simply did not land this time. `teach` counts the
      // second itself as `teaching_failed`.
      telemetry.count('ask_taught_nothing');
      this.stop(person, 'learned_nothing', ctx, 'asked_');
      return;
    }

    telemetry.count('ask_taught');
    // Settled only on a lesson that actually happened. Being turned down is
    // not time spent in somebody's company, and the two refusals above return
    // before this line for that reason.
    this.settleOverWork(person, teacher, ctx, LESSON_WARMTH, LESSON_RELIEF);
    // The deed is the teacher's, because it is the teacher who gave something
    // away — the same gift `doTeach` emits, and it has to be attributed the
    // same way or asking would quietly be worth less socially than being
    // offered.
    ctx.social.emit('teach', teacher, person, 0.6, ctx.tick, ctx.peopleHash, ctx.sightRadius);
    ctx.onInsight(person, t('was shown how by {name}', { name: teacher.name }), 'gain');
    this.finishSocial(person, ctx.tick);
  }

  /**
   * Making something out of what is in the pack, to a recipe.
   *
   * Table-driven since the recipes moved to `RECIPES`. The hand axe used to be
   * written into this function, into the radial menu and into the scorer — the
   * same fact in three places, which is how two copies of an idea drift apart.
   *
   * **The interruption check is the point of this pass.** There was none.
   * `workTicks` divided by a novice's 0.35 `skillFactor` is 258 ticks, more
   * than a whole in-game day, and for every one of them the knapper was
   * `committed`: the brain does not re-plan while a timer runs, so with no
   * check inside nothing whatever could reach them. Not thirst, not hunger, not
   * cold, not being attacked. That is exactly the omission `AGENTS.md` blames
   * for the two worst bugs this project has had, and it had been sitting in the
   * one action nobody had looked at.
   *
   * It also meant a craft never called `stop()`, so it never reached the
   * player's floater and never set the order aside for `resume` to pick back
   * up — the whole of M6c was bypassed here.
   */
  private doCraft(person: Person, ctx: ActionContext): void {
    const recipe = person.targetRecipe === null ? null : RECIPES[person.targetRecipe];
    if (!recipe) {
      this.abandon(person, 'no_recipe', ctx);
      return;
    }
    if (recipe.operation !== undefined) {
      this.abandon(person, 'Choose a hide garment to dress', ctx);
      return;
    }
    if (recipeTechPower(person, recipe) <= 0) {
      this.abandon(person, 'dont_know_how', ctx);
      return;
    }
    if (!hasIngredients(person.inventory, recipe)) {
      this.abandon(person, 'lack_materials', ctx);
      return;
    }

    // M8.1, mechanism 4. Some things are made at a place, and this is the walk
    // to it.
    //
    // `doCraft` deliberately does not go looking for a station: buildings have
    // no spatial hash and `optimizations.md` owns the decision that those scans
    // stay linear, so whoever issued the order — the scorer, or the menu —
    // names the one to use. Checked before the timer is armed rather than after,
    // so that somebody sent to a quern that was demolished while they walked
    // gives up on arrival instead of grinding air.
    if (recipe.station !== undefined) {
      const stationId = recipe.station;
      const station = this.reachBuilding(person, ctx, {
        ok: building => building.complete && !building.ruined && isStationFor(building.def, stationId),
        reason: 'no_station_' + stationId,
      }, 'trespass');
      if (!station) return;
      // Recheck on every work tick: the hearth can be ruined after arrival.
      // This happens before banking or consuming anything, and drying stays fire-free.
      if (recipe.requiresFire && !ctx.hearthNear?.(station.centerX, station.centerY, 3)) {
        this.abandon(person, 'no_fire_near', ctx);
        return;
      }
      if (recipe.requiresSaltWater && !saltSourceNear(ctx.world, station.x, station.y, station.def.width, station.def.height)) {
        this.abandon(person, 'no_salt_water', ctx);
        return;
      }
    }

    // Hours already spent on this same recipe come off the timer.
    //
    // A novice's hand axe is 258 ticks and thirst reaches them at about 400 —
    // less than 200 after a resume — so an interrupted craft used to start again
    // from nothing, over and over. `AGENTS.md` puts the line for this at around
    // 140 workTicks. Building and felling bank on the site and the trunk, which
    // is better because anyone can take the job up; a craft has nothing to bank
    // on until the final tick, when the item appears, so it banks on the crafter.
    const bankKey = 'craft:' + recipe.id;
    if (person.actionTimer <= 0) {
      const total = Math.ceil(recipe.workTicks * awlFactor(person, recipe.id) / person.skillFactor(recipe.skill));
      person.actionTimer = Math.max(1, total - person.bankedFor(bankKey));
      return;
    }
    const pace = ctx.fineWorkPace?.(person) ?? 1;
    person.actionTimer -= pace;
    person.workedTicks++;
    // The optional measurement stays out of ordinary craft ticks: resolving
    // ingredient alternatives on every tick would add work even with counters off.
    const foodRecipe = telemetry.isEnabled() && (Object.keys(recipe.output).some(itemId => (ITEMS[itemId]?.nutrition ?? 0) > 0) ||
      [recipe.ingredients, ...(recipe.ingredientOptions ?? [])].some(ingredients =>
        Object.keys(ingredients).some(itemId => (ITEMS[itemId]?.nutrition ?? 0) > 0)));
    if (foodRecipe) {
      telemetry.count('compact_production_work_ticks_processing');
      telemetry.count('compact_production_work_ticks_recipe_' + recipe.id);
    }
    person.bankWork(bankKey, pace);
    if (person.actionTimer > 0) {
      // `ignoreLaden`, for the same reason felling passes it: nothing is taken
      // out of the pack and nothing is put into it until the final tick, so a
      // full pack is not a reason to stop — and an interrupted craft loses only
      // the walk back, because the hours are banked above.
      const stop = this.interruption(person, ctx, {
        ignoreLaden: true,
        answers: answersColdRecipe(recipe) ? 'cold' : undefined,
      });
      if (stop) {
        // Counted apart from the generic `work_ended_` tally so that
        // `crafting-is-interruptible` can tell whether this one action can be
        // reached at all — which, for the whole of the game's history, it
        // could not.
        telemetry.count('craft_interrupted');
        this.stop(person, stop, ctx);
      }
      return;
    }

    // M15 phase 11b: worked into a craft, whether it survives the recipe
    // (an ingredient) or is what came out of it (the product). `toggled_coat`
    // consumes a garment, so reconcile its worn unit inside the same rollback
    // boundary as the other ingredients.
    const ingredients = Object.entries(ingredientsFor(recipe, person.inventory) ?? recipe.ingredients);
    const equipmentBefore = Object.fromEntries(Object.entries(person.equipment)
      .map(([slot, item]) => [slot, item ? { ...item } : item])) as typeof person.equipment;
    try {
      person.inventory.consumeItems(ingredients, () => reconcileGarmentEquipment(person));
    } catch {
      person.equipment = equipmentBefore;
      this.abandon(person, 'lack_materials', ctx);
      return;
    }
    for (const [itemId, count] of ingredients) {
      person.handled.set(itemId, ctx.tick);
      if (foodRecipe) {
        telemetry.count('compact_production_input_processing_' + itemId, count);
        telemetry.count('compact_production_input_recipe_' + recipe.id + '_' + itemId, count);
      }
    }
    for (const [itemId, count] of Object.entries(recipe.output)) {
      person.inventory.add(itemId, count);
      if (!person.isPlayer && ITEMS[itemId]?.furniture) {
        telemetry.count('homes_furniture_crafted_' + itemId, count);
      }
      if (foodRecipe) {
        telemetry.count('compact_production_output_processing_' + itemId, count);
        telemetry.count('compact_production_output_recipe_' + recipe.id + '_' + itemId, count);
      }
      equipContainer(person, itemId);
      person.handled.set(itemId, ctx.tick);
    }
    if (recipe.output.torch || recipe.output.fat_torch) {
      // Making the design gives a first, tentative expectation; using it later
      // replaces that prior with the person's own observed light and warmth.
      person.beliefs.learn('light:torch', 0.35, 0.15, 'own', ctx.tick);
      person.beliefs.learn('warm:torch', 0.2, 0.15, 'own', ctx.tick);
    }
    if (recipe.id === 'roast_meat' || recipe.id === 'roast_fish') {
      const raw = recipe.id === 'roast_meat' ? 'meat' : 'fish';
      const cooked = recipe.id;
      const value = person.beliefs.expect('eat:' + raw).value + 10;
      person.beliefs.learn('eat:' + cooked, value, 0.3, 'own', ctx.tick);
    }
    person.practice(recipe.skill, 3);
    person.clearWorkBank();
    telemetry.count('crafted_' + recipe.id);
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t('made {thing}', { thing: aNoun(recipe.label.toLowerCase()) }),
      kind: 'did',
    });
    this.finish(person);
  }


  // -------------------------------------------------------------------------
  // Records
  // -------------------------------------------------------------------------

  /**
   * What this person could usefully write down.
   *
   * Something they know that is not already recorded anywhere. Recording what
   * is already on a stone across the valley is not worthless in the fiction —
   * two copies survive a fire better than one — but it is worthless to the
   * simulation, and a scorer that could not tell the difference would have a
   * literate band cutting the same word into every rock on the island.
   */
  private worthRecording(person: Person, ctx: ActionContext): string | null {
    for (const tech of person.knownTech) {
      if (!TECH[tech as Tech]) continue;
      if (ctx.recorded.has(tech)) continue;
      return tech;
    }
    return null;
  }

  /**
   * True if this person can make marks in this form, and take them back out.
   *
   * One function rather than the bare string `'writing'` written out in five
   * places. M8.1's `ochre` is the reason: a painted picture is legible to
   * anybody who can recognise what it is a picture of, so literacy stopped
   * being one question and became a property of the form. `InscriptionDef`
   * carries it, and the clay tablet's old hardcoded second gate folds into the
   * same field.
   */
  private canUse(person: Person, def: InscriptionDef): boolean {
    return techPower(person, def.literacy) > 0;
  }

  /** The best form this person can presently write on, or null. */
  private inscriptionForm(person: Person): InscriptionDef | null {
    // Clay first when it is known and affordable: it holds two and costs less
    // work. Stone next, the permanent one, so a band that has both writes its
    // cheap notes on clay and still has rock for what matters. Ochre last
    // despite being the cheapest, because it is the worst record of the three
    // and is only ever reached by somebody who cannot do better — which is
    // exactly the band that has never worked out writing at all, and is the
    // whole reason the node exists.
    const order: InscriptionForm[] = ['clay', 'stone', 'ochre'];
    for (const form of order) {
      const def = INSCRIPTIONS[form];
      if (!this.canUse(person, def)) continue;
      const affordable = Object.entries(def.materials)
        .every(([itemId, count]) => person.inventory.count(itemId) >= count);
      if (affordable) return def;
    }
    return null;
  }

  /**
   * Cutting something you know into something that will outlast you.
   *
   * The one channel in this game that is not a conversation, and the only way
   * anything survives a winter that kills everybody who understood it. It is
   * deliberately the most expensive of the four: materials, a long job, and a
   * reader at the other end who has to be literate before any of it counts.
   */
  private doInscribe(person: Person, ctx: ActionContext): void {
    // Asked of the *forms* rather than of `writing`, because since M8.1 they
    // are different questions: somebody who knows only `ochre` can leave a
    // painting on a rock and cannot cut a word into one.
    if (!Object.values(INSCRIPTIONS).some(def => this.canUse(person, def))) {
      this.abandon(person, 'cannot_write', ctx);
      return;
    }

    // A stone somebody has already started, walked to first. Half-cut records
    // are the normal state of affairs now that work banks on them — a carver
    // breaks off to drink and comes back, or somebody else finishes it — and a
    // scorer that could not aim at one would leave them lying about for ever.
    const aim = person.targetInscriptionId === null
      ? null
      : ctx.inscriptionsById.get(person.targetInscriptionId);
    if (aim && aim.unfinished) {
      // Per form, not in general. Walking across the valley to finish somebody
      // else's carved stone when all you know is how to grind red earth is the
      // sort of thing that would have gone unnoticed for months.
      if (!this.canUse(person, aim.def)) {
        this.abandon(person, 'cannot_write', ctx);
        return;
      }
      person.targetX = aim.x;
      person.targetY = aim.y;
      if (!this.travel(person, ctx)) return;
      this.cut(person, aim, ctx);
      return;
    }

    // The stone under their own hands, checked **before** asking what is worth
    // recording. That order is not cosmetic: a technology is claimed the moment
    // the first mark is made, so by the second tick "what is worth writing
    // down" no longer includes the thing they are in the middle of writing
    // down. Asked the other way round, a carver abandoned their own half-cut
    // stone on the tick after starting it, every time, with the reason
    // "everything they know is already written down".
    const started = ctx.unfinishedAt(person.x, person.y);
    if (started && this.canUse(person, started.def)) {
      this.cut(person, started, ctx);
      return;
    }

    const tech = this.worthRecording(person, ctx);
    if (tech === null) {
      this.abandon(person, 'nothing_to_record', ctx);
      return;
    }
    const def = this.inscriptionForm(person);
    if (!def) {
      this.abandon(person, 'lack_materials', ctx);
      return;
    }

    {
      // Nothing under way. Add to a record with room on it if there is one, and
      // start a fresh one otherwise — which is what makes a clay tablet's
      // capacity of two mean anything, and why a library fills rather than
      // sprawls.
      // A record under their feet with room left on it — a clay tablet holding
      // one of its two, say. Anything full is not worth walking round.
      const here = ctx.inscriptionAt(person.x, person.y);
      const spare = here && !here.isFull && here.def.id === def.id ? here : null;
      const fresh = spare ?? ctx.inscribe(def.id, person.x, person.y, person);
      if (!fresh || !fresh.begin(tech)) {
        this.abandon(person, 'nowhere_to_write', ctx);
        return;
      }
      // Claimed the moment the first mark is made, not at the next daily
      // recount. Two people who start on the same morning would otherwise both
      // pick the same word, and a run produced seven separate stones all saying
      // "writing" while half the things anybody knew went unrecorded.
      ctx.claimRecord(tech);
      // The materials go the moment the first mark is made. A carving abandoned
      // half way is flint spent, which is most of what makes writing a
      // commitment rather than a habit.
      for (const [itemId, count] of Object.entries(def.materials)) {
        person.inventory.remove(itemId, count);
      }
      this.cut(person, fresh, ctx);
    }
  }

  /** One tick of carving, wherever the record came from. */
  private cut(person: Person, target: Inscription, ctx: ActionContext): void {
    if (!target.unfinished) {
      this.abandon(person, 'nothing_to_record', ctx);
      return;
    }
    person.workedTicks++;
    if (!target.addWork(person.skillFactor(target.def.skill) * (ctx.fineWorkPace?.(person) ?? 1))) {
      // `ignoreLaden` for the same reason felling passes it: nothing goes into
      // the pack, so a full one is not a reason to put the chisel down. Being
      // stopped here costs only the ticks not yet spent — the work already done
      // is on the stone.
      const stop = this.interruption(person, ctx, { ignoreLaden: true });
      if (stop) this.stop(person, stop, ctx);
      return;
    }

    const done = target.techs[target.techs.length - 1]!;
    person.practice(target.def.skill, 2);
    telemetry.count('recorded_' + done);
    // Per form as well as per technology. M8.1's `ochre` is the only record in
    // the game that is not writing, and "did anybody paint anything?" cannot be
    // answered from a count of what was written down.
    telemetry.count('inscribed_' + target.def.id);
    const label = t(TECH[done as Tech].label).toLowerCase();
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t('cut {tech} into {record}', { tech: label, record: t(target.def.label).toLowerCase() }),
      kind: 'milestone',
    });
    ctx.onInsight(person, t('wrote down {tech}', { tech: label }), 'gain');
    this.finish(person);
  }

  /**
   * Reading what somebody else cut.
   *
   * **Literacy is the gate, and it is the point of the whole feature.** A
   * record grants nothing at all to somebody who cannot read, so a band can sit
   * on a library holding the answer to its own dark age and starve beside it.
   * That is what makes writing an exception bought on purpose rather than a
   * free second copy of `knownTech`.
   *
   * **What it grants once read is not the same for every form.** An
   * `instruction` record — stone, clay — hands over the finished design, same
   * as being taught. A `reminder` — `ochre` — only sparks an idea: the painting
   * shows that a thing was done, not how, so the reader still has to work it
   * out. See `InscriptionDef.fidelity`.
   */
  private doRead(person: Person, ctx: ActionContext): void {
    const record = person.targetInscriptionId === null
      ? null
      : ctx.inscriptionsById.get(person.targetInscriptionId);
    if (!record) {
      this.abandon(person, 'record_gone', ctx);
      return;
    }
    if (!this.canUse(person, record.def)) {
      this.abandon(person, 'cannot_read', ctx);
      return;
    }

    person.targetX = record.x;
    person.targetY = record.y;
    if (!this.travel(person, ctx)) return;

    // What is on it that they could take in. Checked before the work rather
    // than after, so nobody spends half a day staring at something they already
    // know — and `requires` gates a record exactly as it gates a lesson.
    //
    // A `reminder` record needs two more guards a lesson does not: it lands as
    // an idea rather than a finished design (see `remindFromRecord`), so it is
    // pointless to walk over and stare at a painting about something already
    // being thought through, or when both idea slots are already spoken for.
    const useful = record.techs.filter(tech =>
      !person.knownTech.has(tech) &&
      TECH[tech as Tech] !== undefined &&
      prerequisitesMet(tech as Tech, person.knownTech) &&
      (record.def.fidelity === 'instruction' ||
        (!person.ideaFor(tech) && person.ideas.length < MAX_IDEAS)));
    if (useful.length === 0) {
      this.abandon(person, 'nothing_new_on_it', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = Math.ceil(READ_TICKS / person.skillFactor('teach'));
      return;
    }
    person.actionTimer--;
    person.workedTicks++;
    if (person.actionTimer > 0) {
      const stop = this.interruption(person, ctx, { ignoreLaden: true });
      if (stop) this.stop(person, stop, ctx);
      return;
    }

    const tech = useful[0]! as Tech;
    person.practice('teach', 1);
    telemetry.count('read_' + tech);
    const label = t(TECH[tech].label).toLowerCase();
    if (record.def.fidelity === 'instruction') {
      ctx.knowledge.receiveFromRecord(person, tech);
      person.chronicle.push({
        tick: ctx.tick,
        ageDays: person.age,
        text: t('read {tech} off {record} cut by {name}', {
          tech: label, record: t(record.def.label).toLowerCase(), name: record.authorName,
        }),
        kind: 'milestone',
      });
      ctx.onInsight(person, t('read {tech} off a stone', { tech: label }), 'gain');
    } else {
      // A `reminder` gives a spark, not an answer: `remindFromRecord` only ever
      // fails when the guards above already ruled it out, so the boolean is not
      // branched on here.
      ctx.knowledge.remindFromRecord(person, tech, ctx.tick);
      person.chronicle.push({
        tick: ctx.tick,
        ageDays: person.age,
        text: t("saw {name}'s {record} and thought about {tech}", {
          name: record.authorName, record: t(record.def.label).toLowerCase(), tech: label,
        }),
        kind: 'milestone',
      });
      ctx.onInsight(person, t('an idea about {tech}, from a painting', { tech: label }), 'idea');
    }
    this.finish(person);
  }

  // -------------------------------------------------------------------------
  // Research
  // -------------------------------------------------------------------------

  /**
   * The idea this person would get furthest with by working on it.
   *
   * An idea being tested is excluded: there is nothing to think about while you
   * are waiting to find out whether the thing you built works. Everything else
   * — newly conceived, half researched, proven and being improved — is fair
   * game. Without a named player target, the same selector as Brain prefers
   * the unfinished idea that answers the strongest chronic motive.
   */
  private workableIdea(person: Person): Idea | null {
    // Named by the player, if they named one. `targetTech` is only ever set by
    // an order out of the radial menu, so every AI-planned think and argument
    // still falls through to the choice below and is unchanged.
    //
    // A named technology that is no longer workable — proven while they walked
    // over, or dropped as stale — deliberately does *not* fall back to
    // whatever else is in their head. Being handed a different conversation
    // from the one you asked for is worse than being told it is too late, and
    // the caller turns this null into a refusal that says so.
    return chooseWorkableIdea(person, person.targetTech);
  }

  /**
   * Sitting with a problem.
   *
   * Solitary research. Slow, free, and the only route available to somebody
   * with nobody to talk to — which, after a bad winter, is most people.
   */
  private doPonder(person: Person, ctx: ActionContext): void {
    const idea = this.workableIdea(person);
    if (!idea) {
      this.abandon(person,
        person.targetTech !== null ? 'idea_moved_on' : 'nothing_to_think_about', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = PONDER_TICKS;
      return;
    }
    person.actionTimer--;
    person.workedTicks++;
    idea.effort++;
    if (person.actionTimer > 0) {
      // Thinking needs a head, not hands, so a full pack is no reason to stop —
      // but hunger and cold still reach them, which is the whole point of this
      // check existing on every long action.
      const stop = this.interruption(person, ctx, {
        ignoreLaden: true,
        answers: answersColdTech(idea.tech) ? 'cold' : undefined,
      });
      if (stop) this.stop(person, stop, ctx);
      return;
    }

    const def = TECH[idea.tech];
    // Thinking goes better where the records are — the library's whole effect,
    // and the reason it is worth seven hundred ticks of building. Read as a
    // place rather than as a possession: anybody sitting in it gets it,
    // including somebody from the band across the valley.
    const shelvesNear = ctx.inLibrary(person.x, person.y);
    const chance = Math.min(0.85,
      (0.18 + person.traits.intelligence * 0.3 + person.traits.curiosity * 0.15
        + person.skillFactor(def.skill) * 0.2) * (shelvesNear ? LIBRARY_INSIGHT : 1));
    if (!ctx.rng.chance(chance)) {
      telemetry.count('ponder_nothing');
      // Nothing came of it, and the player is told so. An hour of a character's
      // day disappearing without explanation is the exact complaint this
      // project's standing rule about refusals exists to answer.
      this.stop(person, 'nothing_came_of_it', ctx, 'thought_');
      return;
    }

    person.practice(def.skill, 0.4);
    this.breakthrough(person, idea, BREAKTHROUGH, ctx, 'ponder');
    this.finish(person);
  }

  /**
   * Sitting with nothing in particular.
   *
   * Note 4, and the distinction the owner drew: *thinking is not the same as
   * wandering*. `doPonder` above needs a workable idea, so until this verb
   * existed a comfortable person with nothing in their head scored `wander` at
   * 0.02 and milled about camp — which reads on screen as idling, and which
   * meant the game had no way at all for an idea to *originate* in somebody
   * deciding to think. Every technology in the web had to be stumbled into
   * while doing something else.
   *
   * It produces nothing by itself, and that is deliberate. What it leaves
   * behind is a single fact — `noteDid('reflect')` putting `reflect` into
   * `lately` — which `KnowledgeSystem.tryConceive` and the spark table then
   * read. One mechanism, two readers. A version that rolled for an idea here
   * would be a second conception site competing with the daily one, and the
   * two would drift the first time either was tuned.
   *
   * No `workableIdea` check, no target, no partner: the whole point is that
   * this is the verb available to somebody who has none of those.
   */
  private doReflect(person: Person, ctx: ActionContext): void {
    if (person.actionTimer <= 0) {
      person.actionTimer = REFLECT_TICKS;
      // Started, not finished. An interrupted reflection still spends the
      // cooldown: the alternative is that being pulled away by hunger lets
      // somebody sit straight back down the moment they have eaten, which is
      // the per-tick loop this exists to prevent arriving by another door.
      person.reflectCooldownUntil = ctx.tick + REFLECT_COOLDOWN;
      return;
    }
    person.actionTimer--;
    person.workedTicks++;
    if (person.actionTimer > 0) {
      // `ignoreLaden` for `doPonder`'s reason: thinking needs a head, not
      // hands, so a full pack is no cause to stop — but hunger and cold still
      // reach them, which is what this check exists for on every long action.
      const stop = this.interruption(person, ctx, { ignoreLaden: true });
      if (stop) this.stop(person, stop, ctx);
      return;
    }

    telemetry.count('reflected');
    // Practised, not rolled. `doPonder` ends in a chance because it is trying
    // to crack a specific problem and can fail to; this has no problem to fail
    // at, so it always completes — and `finish` is what records it.
    this.finish(person);
  }

  /**
   * Arguing a problem out with somebody whose skills bear on it.
   *
   * Far faster than thinking alone and correspondingly harder to arrange: it
   * needs a willing partner, in reach, who actually knows something about the
   * thing — and it goes through the ordinary social cooldown, so nobody spends
   * their life in conversation.
   */
  private doDiscuss(person: Person, ctx: ActionContext): void {
    const idea = this.workableIdea(person);
    if (!idea) {
      this.abandon(person,
        person.targetTech !== null ? 'idea_moved_on' : 'nothing_to_think_about', ctx);
      return;
    }
    const partner = this.approach(person, ctx);
    if (!partner) return;

    const def = TECH[idea.tech];
    // What a partner brings: they have handled the materials, or they already
    // understand what the thing rests on. Somebody with neither is not being
    // rude, they simply have nothing to offer on this particular problem.
    const theirSkill = partner.skills[def.skill];
    const theirGrounding = def.requires.filter(r => partner.knownTech.has(r)).length;
    if (partner.isChild || (theirSkill < 12 && theirGrounding === 0)) {
      this.abandon(person, 'partner_ignorant', ctx);
      return;
    }
    const regard = ctx.relationships.opinion(partner.id, person.id) / 100;
    if (regard < -0.2) {
      this.abandon(person, 'partner_unwilling', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = DISCUSS_TICKS;
      return;
    }
    person.actionTimer--;
    idea.effort++;
    if (person.actionTimer > 0) {
      this.interruptSocialWork(person, ctx, 'interrupted_discuss_',
        answersColdTech(idea.tech) ? 'cold' : undefined);
      return;
    }

    const repeat = idea.discussedWith.includes(partner.id);
    if (!repeat) idea.discussedWith.push(partner.id);

    // `tallyFactor` is what `marking` buys, and it is deliberately applied to
    // the *arguer's* tallies rather than the partner's: it is your evidence you
    // are putting on the ground between you.
    const chance = Math.min(0.9,
      (0.2 + partner.skillFactor(def.skill) * 0.35
        + (partner.traits.intelligence - 0.5) * 0.4
        + Math.max(0, regard) * 0.3) * tallyFactor(person)
    ) * (repeat ? REPEAT_DISCUSSION : 1);

    partner.socialCooldownUntil = ctx.tick + SOCIAL_COOLDOWN;
    person.practice('persuade', 0.3);

    // Before the roll, so that both outcomes settle the same way: the hour was
    // spent either way, and an argument that went nowhere still leaves two
    // people who have spent an afternoon on the same problem.
    this.settleOverWork(person, partner, ctx, DISCUSS_WARMTH, DISCUSS_RELIEF);

    if (!ctx.rng.chance(chance)) {
      telemetry.count('discuss_nothing');
      this.stop(person, 'nothing_came_of_it', ctx, 'talked_');
      person.socialCooldownUntil = ctx.tick + SOCIAL_COOLDOWN;
      return;
    }

    // A conversation that produced something is worth more than an hour alone,
    // which is what makes a band with an expert in it different from a band of
    // strangers who happen to live together.
    partner.practice(def.skill, 0.3);
    this.breakthrough(person, idea, BREAKTHROUGH * 1.4, ctx, 'discuss');
    this.finishSocial(person, ctx.tick);
  }

  /** Insight jumps, and everybody watching is told about it. */
  private breakthrough(
    person: Person,
    idea: Idea,
    amount: number,
    ctx: ActionContext,
    route: string
  ): void {
    const def = TECH[idea.tech];
    telemetry.count('breakthrough_' + route);
    const refined = ctx.knowledge.advance(person, idea, amount, ctx.tick);
    if (refined) {
      ctx.onInsight(person, refined, 'gain');
      return;
    }
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t('saw further into {tech}', { tech: t(def.label).toLowerCase() }),
      kind: 'did',
    });
    ctx.onInsight(person, t('a breakthrough on {tech}', { tech: t(def.label).toLowerCase() }), 'gain');
  }

  /**
   * Building the first one.
   *
   * The step where an idea stops being talk and costs real materials. It does
   * not prove anything: a prototype works at half strength and unreliably, and
   * whether it is any good is settled later, in use.
   */
  private doPrototype(person: Person, ctx: ActionContext): void {
    const idea = person.ideas.find(
      candidate => candidate.stage === 'researching' &&
        candidate.insight >= PROTOTYPE_AT &&
        // A practice has no first one to build — it is tried by doing the
        // thing it is about, and `Person.noteDid` counts that. Skipped here
        // rather than refused below, because somebody with plant lore in one
        // hand and basketry in the other should build the basket.
        TECH[candidate.tech].kind === 'device'
    ) ?? null;
    if (!idea) {
      // Named apart when the reason is that the only idea they have is a
      // practice: "the idea is not ready to build" is a lie about plant lore,
      // and the whole of the owner's note is that the game kept telling it.
      const practice = person.ideas.some(candidate =>
        candidate.stage === 'researching' && TECH[candidate.tech].kind === 'practice');
      this.abandon(person, practice ? 'nothing_to_build' : 'nothing_to_build_yet', ctx);
      return;
    }

    const def = TECH[idea.tech];
    const missing = Object.entries(def.prototype)
      .some(([itemId, count]) => person.inventory.count(itemId) < count);
    if (missing) {
      this.abandon(person, 'lack_materials', ctx);
      return;
    }

    // Banked like a craft, and more urgently: at 120 base ticks a novice needs
    // 343 of them, which is most of a full stretch of thirst. Building the first
    // one of anything was among the longest single pulls in the game.
    const bankKey = 'prototype:' + idea.tech;
    if (person.actionTimer <= 0) {
      const total = Math.ceil(PROTOTYPE_TICKS / person.skillFactor(def.skill));
      person.actionTimer = Math.max(1, total - person.bankedFor(bankKey));
      return;
    }
    const pace = ctx.fineWorkPace?.(person) ?? 1;
    person.actionTimer -= pace;
    person.workedTicks++;
    person.bankWork(bankKey, pace);
    if (person.actionTimer > 0) {
      const stop = this.interruption(person, ctx, {
        ignoreLaden: true,
        answers: answersColdTech(idea.tech) ? 'cold' : undefined,
      });
      if (stop) this.stop(person, stop, ctx);
      return;
    }

    const equipmentBefore = Object.fromEntries(Object.entries(person.equipment)
      .map(([slot, item]) => [slot, item ? { ...item } : item])) as typeof person.equipment;
    try {
      // Prototype inputs are consumed, not transferred. Keep this as one
      // inventory transaction so a later bad input cannot destroy a worn
      // coat while leaving the idea and its other materials untouched.
      person.inventory.consumeItems(Object.entries(def.prototype), () => reconcileGarmentEquipment(person));
    } catch {
      person.equipment = equipmentBefore;
      this.abandon(person, 'lack_materials', ctx);
      return;
    }
    idea.stage = 'prototyped';
    person.clearWorkBank();
    person.practice(def.skill, 2);
    telemetry.count('prototyped_' + idea.tech);
    person.chronicle.push({
      tick: ctx.tick,
      ageDays: person.age,
      text: t('built the first {tech} anyone had ever built', { tech: t(def.label).toLowerCase() }),
      kind: 'did',
    });
    ctx.onInsight(person, t('built a {tech} to try', { tech: t(def.label).toLowerCase() }), 'idea');
    this.finish(person);
  }

  private doNurse(person: Person, ctx: ActionContext): void {
    const baby = person.targetPersonId === null ? null : ctx.peopleById.get(person.targetPersonId);
    if (!baby || !mayNurse(person, baby, ctx.peopleById, ctx.childhood)) {
      this.abandon(person, 'target_gone', ctx);
      return;
    }
    // With the baby carried (M15 phase 20) there is no trip home: she nurses
    // it where she stands, which is the point of carrying it.
    const home = ctx.motivation.babyToHouse && !ctx.childhood.carryBaby
      ? homeForMother(person, ctx.householdsById, ctx.buildingsById) : null;
    if (!home && !ctx.childhood.carryBaby && baby.carriedBy === person.id) baby.carriedBy = null;
    if (home && (baby.carriedBy === person.id || !home.contains(baby.x, baby.y))) {
      if (baby.carriedBy !== person.id) {
        if (!this.approach(person, ctx)) return;
        baby.carriedBy = person.id;
      }
      person.targetX = home.centerX;
      person.targetY = home.centerY;
      if (!this.travel(person, ctx)) return;
      baby.x = home.centerX;
      baby.y = home.centerY;
      baby.carriedBy = null;
      // Arrival completes delivery; nursing starts from inside the house on
      // the next tick, keeping the baby carried throughout the walk.
      this.finish(person);
      return;
    }
    // Only a crying baby is nursed (owner, 2026-10-01): one that has quietened
    // — somebody else fed it on the way — is left be.
    if (baby.needs.hunger < NURSING_HUNGER && baby.needs.thirst < NURSING_THIRST) {
      this.finish(person);
      return;
    }
    if (!this.approach(person, ctx)) return;

    if (person.actionTimer <= 0) person.actionTimer = NURSE_TICKS;
    person.actionTimer--;
    person.workedTicks++;
    if (person.actionTimer > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true, ignoreNeeds: true });
      if (stopped) this.stop(person, stopped, ctx);
      return;
    }

    // Milk is made from the nurse's own food, but as a rate rather than a
    // charge per feed: `childhood.lactationHunger` makes a woman with milk
    // hungrier for as long as she has it (owner, 2026-09-30), in
    // `NeedsSystem`. A per-feed charge made four feeds a day cost four times
    // one, and nothing in a real body works that way.
    baby.needs.hunger = Math.max(0, baby.needs.hunger - NURSING_HUNGER_RELIEF);
    baby.needs.thirst = Math.max(0, baby.needs.thirst - NURSING_THIRST_RELIEF);
    baby.lastNursedTick = ctx.tick;
    telemetry.count('nursing_sessions');
    if (baby.motherId !== person.id) {
      telemetry.count('wet_nursing_sessions');
      // A wet nurse who found a baby alone and has an arm free takes it with
      // her rather than leaving it where it lay. Its mother, if she is alive
      // and comes back, takes it back through `babyToCarry`.
      if (ctx.childhood.carryBaby && baby.carriedBy === null && person.armsTaken < 2 &&
          !canWalk(baby, ctx.childhood)) {
        baby.carriedBy = person.id;
        baby.laidDownBy = null;
        person.armsTaken++;
        telemetry.count('orphan_carried');
      }
    }
    telemetry.count('nursing_hunger_relief', NURSING_HUNGER_RELIEF);
    telemetry.count('nursing_thirst_relief', NURSING_THIRST_RELIEF);
    this.finish(person);
  }

  /**
   * A bout of play, M15 phase 20: what a child too young to find food does
   * with their day (owner, 2026-09-30).
   *
   * With another child, it is company the way a conversation is: both come
   * away less lonely. Alone, a little. Forty ticks is well short of the point
   * where a long action needs to bank progress, and it still asks
   * `interruption` every tick, so a child who gets thirsty or cold mid-game
   * stops.
   */
  private doRomp(person: Person, ctx: ActionContext): void {
    const mate = person.targetPersonId === null ? null : ctx.peopleById.get(person.targetPersonId);
    if (mate) {
      // A baby in somebody else's arms cannot be played with; one in your
      // own can (M15 phase 20: play and holding are what keep a baby from
      // being lonely).
      if (!mate.alive || (mate.carriedBy !== null && mate.carriedBy !== person.id)) {
        this.abandon(person, 'target_gone', ctx);
        return;
      }
      if (!this.approach(person, ctx)) return;
    }
    if (person.actionTimer <= 0) {
      person.actionTimer = ROMP_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stop = this.interruption(person, ctx, { ignoreLaden: true });
      if (stop) this.stop(person, stop, ctx, 'romp_');
      return;
    }
    const together = !!mate && person.distanceTo(mate) <= 3;
    person.needs.company = Math.max(0, person.needs.company - (together ? 30 : 8));
    if (together) mate.needs.company = Math.max(0, mate.needs.company - 30);
    telemetry.count(together ? 'romp_together' : 'romp_alone');
    this.finish(person);
  }

  /**
   * Picks up her own baby that cannot walk, M15 phase 20.
   *
   * The owner's rule: the mother carries the baby in one arm, and gathers with
   * the other. Before this the baby was left in the house (M13) and every cry
   * walked her back to it, which `npm run infants` measured as the largest
   * single cost of motherhood: nursing mothers dying at half again the rate of
   * men, most of it hunger.
   */
  private doCarryBaby(person: Person, ctx: ActionContext): void {
    const baby = person.targetPersonId === null ? null : ctx.peopleById.get(person.targetPersonId);
    // Her own, on her own account; anybody's baby of the band on an order
    // (owner, 2026-09-30: "pick him up from wherever he is"), taken out of
    // other arms if need be.
    const mayTake = !!baby && (baby.motherId === person.id ||
      (person.order === 'carry_baby' && !person.isChild && baby.bandId === person.bandId));
    if (!baby?.alive || !mayTake || canWalk(baby, ctx.childhood)) {
      this.abandon(person, 'target_gone', ctx);
      return;
    }
    if (baby.carriedBy === person.id) {
      this.finish(person);
      return;
    }
    if (person.armsTaken >= 2) {
      this.abandon(person, 'arms_full', ctx);
      return;
    }
    if (!this.approach(person, ctx)) return;
    const from = baby.carriedBy === null ? undefined : ctx.peopleById.get(baby.carriedBy);
    if (from) from.armsTaken = Math.max(0, from.armsTaken - 1);
    baby.carriedBy = person.id;
    baby.laidDownBy = null;
    person.armsTaken++;
    telemetry.count('baby_picked_up');
    this.finish(person);
  }

  /**
   * Lays the baby in their arms down where the player said: on the ground,
   * or inside a shelter (M15 phase 20, the owner's "leave him somewhere").
   * A walk first, asking `interruption` on the way like any other; then the
   * baby is put down and marked as laid down on purpose, which is what keeps
   * its mother from picking it straight back up (`Nursing.babyToCarry`).
   */
  private doPutDownBaby(person: Person, ctx: ActionContext): void {
    const baby = person.targetPersonId === null ? null : ctx.peopleById.get(person.targetPersonId);
    if (!baby?.alive || baby.carriedBy !== person.id) {
      this.abandon(person, 'not_holding_baby', ctx);
      return;
    }
    const stop = this.interruption(person, ctx, { ignoreLaden: true });
    if (stop) {
      this.stop(person, stop, ctx);
      return;
    }
    if (!this.travel(person, ctx)) return;
    baby.carriedBy = null;
    baby.x = person.x;
    baby.y = person.y;
    baby.laidDownBy = person.id;
    baby.laidDownTick = ctx.tick;
    person.armsTaken = Math.max(0, person.armsTaken - 1);
    telemetry.count('baby_laid_down');
    this.finish(person);
  }

  private doCarryBabyHome(person: Person, ctx: ActionContext): void {
    const baby = person.targetPersonId === null ? null : ctx.peopleById.get(person.targetPersonId);
    const home = ctx.motivation.babyToHouse
      ? homeForMother(person, ctx.householdsById, ctx.buildingsById) : null;
    if (!home && baby?.carriedBy === person.id) baby.carriedBy = null;
    if (!baby?.alive || !baby.isInfant || baby.motherId !== person.id || !home) {
      this.abandon(person, 'target_gone', ctx);
      return;
    }
    if (home.contains(baby.x, baby.y) && baby.carriedBy !== person.id) {
      this.finish(person);
      return;
    }
    if (baby.carriedBy !== person.id) {
      if (!this.approach(person, ctx)) return;
      baby.carriedBy = person.id;
    }
    person.targetX = home.centerX;
    person.targetY = home.centerY;
    if (!this.travel(person, ctx)) return;
    baby.x = home.centerX;
    baby.y = home.centerY;
    baby.carriedBy = null;
    this.finish(person);
  }

  private doGive(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;
    // The same predicate the scorer used to choose this, so the handover is a
    // meal whenever feeding was the reason for it (M15 phase 20).
    // M15 phase 20: somebody they care for, starving, is fed the same way —
    // a meal, not food pressed into hands that may already be full.
    const feedsStarving = person.targetItemId === null &&
      starvingInCare(person, other, ctx.relationships, ctx.childhood);
    const feedsDependentChild = person.targetItemId === null && (feedsStarving ||
      feederRole(person, other, ctx.childhood, ctx.peopleById, ctx.sightRadius) !== null);

    if (person.actionTimer <= 0) {
      person.actionTimer = GIVE_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      this.interruptSocialWork(person, ctx, 'interrupted_give_',
        feedsDependentChild ? 'hunger' : undefined, feedsDependentChild);
      return;
    }

    // M11 phase 17a: a gift of something that is not food — `Brain`'s `gift`,
    // which names the thing. `gift` in `EVENT_TYPES` had been declared since
    // phase 5b and never emitted; this is its first writer outside the Kit.
    const chosen = person.targetItemId;
    if (chosen !== null && (ITEMS[chosen]?.nutrition ?? 0) === 0) {
      const handed = person.inventory.transferTo(other.inventory, chosen, 1);
      if (handed === 0) {
        this.abandon(person, 'nothing_to_give', ctx);
        return;
      }
      reconcileCarry(person, ctx.carry, ctx.dropAt);
      ctx.social.emit('gift', person, other, giftWorth(chosen, handed),
        ctx.tick, ctx.peopleHash, ctx.sightRadius);
      telemetry.count('gift_of_goods');
      this.finishSocial(person, ctx.tick);
      return;
    }

    // A baby at the breast takes nothing else (owner, M15 phase 20), from its
    // mother or anybody: before weaning it is nursed, never fed by hand.
    if (ctx.motivation.motherOnlyFeeds && isNursling(other, ctx.childhood)) {
      this.abandon(person, 'still_nursing', ctx);
      return;
    }

    const foodId = bestFoodFor(person, undefined, ctx.motivation.cravings, ctx.motivation.beliefChoice);
    if (!foodId) {
      this.abandon(person, 'nothing_to_give', ctx);
      return;
    }
    const units = Math.max(1, Math.min(3, Math.floor(person.inventory.count(foodId) / 2)));
    const given = person.inventory.remove(foodId, units);
    if (given === 0) {
      this.abandon(person, 'nothing_to_give', ctx);
      return;
    }
    if (feedsDependentChild) {
      // Feeding is a meal, not a transfer into the child's hands. With the
      // smaller M15 hand limit, the old handover was immediately reconciled
      // out of a full child's inventory and dropped at their feet.
      for (let i = 0; i < given; i++) {
        consumeFoodAtSource(other, foodId, ctx.tick, ctx.motivation.cravings, ctx.healthRng,
          ctx.world.waterKind !== undefined);
      }
    } else {
      other.inventory.add(foodId, given);
    }

    const nutrition = (ITEMS[foodId]?.nutrition ?? 0) * given;
    ctx.social.emit(
      'share_food', person, other,
      Math.min(1, nutrition / 60),
      ctx.tick, ctx.peopleHash, ctx.sightRadius
    );
    telemetry.count('gift_given');
    if (feedsStarving) telemetry.count('starving_fed');
    if (person.starvingSeen?.id === other.id) {
      telemetry.count('starving_fed_remembered');
      person.starvingSeen = null;
    }
    this.finishSocial(person, ctx.tick);
  }

  /**
   * A mutual exchange of surplus food, M11 phase 7b's third engine.
   *
   * `EVENT_TYPES` declared `trade` for exactly this since phase 5b removed
   * the version nothing read; this is where it earns its place. Unlike
   * `give`, both sides hand something over — `Brain` only ever scores this
   * toward someone whose own carried nutrition shows spare, so nobody is
   * asked to trade away a meal they need. The point is not the goods
   * changing hands, which are token amounts either way: it is that `emit`'s
   * cross-band nudge already turns a positive `DEED_WEIGHT['trade']` into
   * two peoples thinking slightly better of each other, with no second
   * mechanism required.
   */
  private doTrade(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;

    if (person.actionTimer <= 0) {
      person.actionTimer = TRADE_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      this.interruptSocialWork(person, ctx, 'interrupted_trade_');
      return;
    }

    const myFood = person.inventory.bestFood();
    const theirFood = other.inventory.bestFood();
    if (!myFood || !theirFood) {
      this.abandon(person, 'nothing_to_trade', ctx);
      return;
    }
    const myUnits = Math.max(1, Math.min(2, Math.floor(person.inventory.count(myFood) / 3)));
    // M15 phase 36 (fase 18b): without `trade`, nobody is weighing the two
    // sides against each other — the old behaviour, two counts picked
    // independently of what either heap is worth. Knowing it balances the
    // swap by `ItemDef.baseValue` instead, which is the whole effect the
    // node declares.
    let theirUnits: number;
    if (techPower(person, 'trade') > 0) {
      const theirCap = Math.max(1, Math.floor(other.inventory.count(theirFood) / 3));
      const myValue = myUnits * (ITEMS[myFood]?.baseValue ?? 1);
      const theirValuePerUnit = ITEMS[theirFood]?.baseValue ?? 1;
      const fairUnits = Math.max(1, Math.round(myValue / theirValuePerUnit));
      theirUnits = Math.min(theirCap, fairUnits);
    } else {
      theirUnits = Math.max(1, Math.min(2, Math.floor(other.inventory.count(theirFood) / 3)));
    }
    const givenByMe = person.inventory.remove(myFood, myUnits);
    const givenByThem = other.inventory.remove(theirFood, theirUnits);
    if (givenByMe === 0 || givenByThem === 0) {
      // Put back whatever the failing side already gave, so a trade that
      // cannot complete on both legs leaves neither party out of pocket.
      if (givenByMe > 0) person.inventory.add(myFood, givenByMe);
      if (givenByThem > 0) other.inventory.add(theirFood, givenByThem);
      this.abandon(person, 'nothing_to_trade', ctx);
      return;
    }
    other.inventory.add(myFood, givenByMe);
    person.inventory.add(theirFood, givenByThem);

    const value =
      (ITEMS[myFood]?.nutrition ?? 0) * givenByMe + (ITEMS[theirFood]?.nutrition ?? 0) * givenByThem;
    ctx.social.emit(
      'trade', person, other,
      Math.min(1, value / 100),
      ctx.tick, ctx.peopleHash, ctx.sightRadius
    );
    telemetry.count('trade_made');
    this.finishSocial(person, ctx.tick);
  }

  private doSteal(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;

    if (person.actionTimer <= 0) {
      person.actionTimer = STEAL_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      this.interruptSocialWork(person, ctx, 'interrupted_steal_');
      return;
    }

    const carried = other.inventory.entries();
    if (carried.length === 0) {
      this.abandon(person, 'nothing_to_steal', ctx);
      return;
    }

    // Take the most valuable stack, not a random one — a thief chooses.
    let bestId = carried[0]![0];
    let bestValue = -1;
    for (const [id, count] of carried) {
      const value = (ITEMS[id]?.baseValue ?? 1) * count;
      if (value > bestValue) {
        bestValue = value;
        bestId = id;
      }
    }

    const units = Math.max(1, Math.ceil(other.inventory.count(bestId) / 2));
    const taken = other.inventory.transferTo(person.inventory, bestId, units);
    if (taken === 0) {
      this.abandon(person, 'nothing_to_steal', ctx);
      return;
    }
    reconcileCarry(other, ctx.carry, ctx.dropAt);
    reconcileCarry(person, ctx.carry, ctx.dropAt);

    const worth = (ITEMS[bestId]?.baseValue ?? 1) * taken;
    ctx.social.emit(
      'theft', person, other,
      Math.min(1, worth / 12),
      ctx.tick, ctx.peopleHash, ctx.sightRadius
    );
    this.owe(person, other, 'theft', worth, ctx, { itemId: bestId, count: taken });
    telemetry.count('theft_succeeded');
    this.finishSocial(person, ctx.tick);
  }

  /**
   * Demanding by menace, not by right — coercion that needs no technology.
   * Unlike `doSteal` this is not hidden: the demand is made to the victim's
   * face, which is exactly what lets `menaceOver` skip headship and
   * chieftainship and still work on a stranger or another band.
   *
   * The cost is paid whether or not the demand succeeds. `ctx.social.emit`
   * runs before the compliance roll, because making the threat is the
   * shameful act — a demand refused to your face was still made, and
   * witnesses judge it through their own band's norms either way.
   */
  /**
   * Warning an outsider off the band's ground, M11 phase 14b.
   *
   * A `threaten` with no demand in it: the same short wind-up, the same deed
   * emitted — so the intruder is frightened and comes to dread whoever warned
   * them, witnesses of their band see one of theirs menaced, and the two
   * peoples' standing takes the knock a threat always costs — and then it is
   * over. Nothing is taken. Whether a blow follows is `Brain`'s question, asked
   * again after `WARN_GRACE`; this only records that the warning was given.
   */
  private doWarn(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;

    if (person.actionTimer <= 0) {
      person.actionTimer = WARN_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      if (stopped) this.stop(person, stopped, ctx, 'warned_');
      return;
    }

    // M11 phase 15b: a warning can also be the first rung of the witness's
    // ladder — said to somebody seen taking, using or wrecking what belongs to
    // this person's people. Then it is an answer to a deed rather than a
    // threat out of nowhere: it does not count against the two peoples' standing
    // a second time (see `emit`'s `bandNudge`), and it is meant to *stop*
    // something. An offender still at it gives way or does not, on the same
    // roll a demand made with menace gets; the one who does not is who the
    // ladder's next rung is for.
    const answering = caughtOffender(person, ctx.tick) === other.id;
    if (answering) telemetry.count('intervened');
    ctx.social.emit('threaten', person, other, 1, ctx.tick, ctx.peopleHash, ctx.sightRadius,
      true, undefined, !answering);
    person.warnedOffId = other.id;
    person.warnedOffTick = ctx.tick;
    telemetry.count('warned_off');
    // M11 phase 15e: a guard seeing somebody off is a thing their own people
    // are glad to have watched. Only those who saw it — the owner's rule.
    if (person.job === 'guard') {
      for (const onlooker of ctx.peopleHash.queryRadius(person.x, person.y, ctx.sightRadius)) {
        if (!onlooker.alive || onlooker.id === person.id || onlooker.isChild) continue;
        if (onlooker.bandId !== person.bandId) continue;
        onlooker.mood.add('security', GUARD_REASSURES, 'guarded', ctx.tick);
      }
      telemetry.count('guard_warned_off');
    }
    if (answering && usingPropertyOf(other, person.bandId, id => ctx.buildingsById.get(id))) {
      if (ctx.rng.chance(menaceOver(person, other, ctx.tick).chance)) {
        telemetry.count('caught_gave_way');
        this.abandon(other, 'warned_off', ctx);
      } else {
        telemetry.count('caught_stood_ground');
      }
    }
    this.finish(person);
  }


  /**
   * A wrong done to somebody's face leaves a debt — M12 phase 2a, see
   * `social/Amends.ts`. Not for answering one: whoever struck back at their
   * assailant, beat the thief caught at their store, or robbed somebody who
   * had robbed their people owes nothing for it — `Restraint.hadItComing`,
   * off the doer's own memory, the same judgement phase 1 gave their people.
   */
  private owe(
    person: Person, other: Person, kind: 'theft' | 'threaten' | 'assault', worth: number,
    ctx: ActionContext, goods?: { itemId: string; count: number }
  ): void {
    if (hadItComing(person, other.id)) return;
    incur(person, other, kind, worth, ctx.tick, goods);
    telemetry.count('debt_incurred_' + kind);
  }

  /**
   * Paying for a wrong — M12 phase 2a. Walk up, set the goods down, say it;
   * the one owed takes them or does not.
   *
   * What is offered is `Amends.offerFor`: what was taken first, then the best
   * of what is carried, up to what is owed. Whether it is taken is one roll on
   * `Amends.acceptance` — the offer's adequacy and the temperament of whoever
   * was wronged. Taken, the goods change hands, the debt is gone, and the
   * payment is a deed (`amends`) that the one paid feels as a victim feels,
   * that whoever stands by sees, that the payer's household is known for, and
   * that between two peoples mends what the wrong cost them — all by `emit`'s
   * ordinary machinery. Refused, nothing moves but the offer's cooldown, and
   * the payer is told why.
   */
  private doMakeAmends(person: Person, ctx: ActionContext): void {
    const owed = this.approach(person, ctx);
    if (!owed) return;
    const debt = debtTo(person, owed.id);
    if (!debt) {
      this.abandon(person, 'owe_them_nothing', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = AMENDS_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      if (stopped) this.stop(person, stopped, ctx, 'amends_');
      return;
    }

    const offer = offerFor(person, debt);
    if (offer.value <= 0 || offer.value < debt.worth * OFFER_AT_LEAST) {
      this.abandon(person, 'amends_too_little', ctx);
      return;
    }
    const dread = ctx.relationships.dread(owed.id, person.id) / 100;
    if (!ctx.rng.chance(acceptance(owed, person, offer.value, debt.worth, dread))) {
      debt.refusedTick = ctx.tick;
      telemetry.count('amends_refused');
      this.abandon(person, 'amends_refused', ctx);
      return;
    }

    const transfer = transferBetweenPeople(person, owed, offer.items, ctx.carry, 'preserve-lit-torch');
    if (transfer.failure) {
      this.abandon(person, transfer.failure === 'recipient_no_free_hand' ? 'recipient_no_free_hand'
        : transfer.failure === 'recipient_full' ? 'recipient_full'
          : transfer.failure === 'recipient_torch_capacity' ? 'recipient_torch_capacity' : 'burning_torch', ctx);
      return;
    }
    if (transfer.moved === 0) {
      this.abandon(person, 'amends_too_little', ctx);
      return;
    }
    reconcileCarry(person, ctx.carry, ctx.dropAt);
    settleDebt(person, owed);
    ctx.social.emit('amends', person, owed, Math.min(1, offer.value / Math.max(1, debt.worth)),
      ctx.tick, ctx.peopleHash, ctx.sightRadius);
    telemetry.count('amends_made');
    if (owed.bandId !== person.bandId) telemetry.count('amends_made_abroad');
    this.finishSocial(person, ctx.tick);
  }

  /**
   * Taking something to the chief — M12 phase 2b. Either a wrong done to this
   * person that nobody has put right, or a demand another people's chief put
   * to them to carry home; the demand first, since it is not theirs to sit on.
   * Walk up, say it, and hear what the chief makes of it — the verdict is
   * `Simulation.hearComplaint`'s, and comes back as the reason this ended.
   */
  private doComplain(person: Person, ctx: ActionContext): void {
    const chief = this.approach(person, ctx);
    if (!chief) return;
    if (ctx.chiefByBand.get(person.bandId) !== chief.id) {
      this.abandon(person, 'not_the_chief', ctx);
      return;
    }
    const told = person.carriedDemand ?? caseOf(person, worstGrievance(person));
    if (!told) {
      this.abandon(person, 'nothing_to_complain_of', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = COMPLAIN_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      if (stopped) this.stop(person, stopped, ctx, 'complaint_');
      return;
    }

    if (person.carriedDemand) {
      person.carriedDemand = null;
      telemetry.count('demand_carried_heard');
    } else {
      const grievance = person.grievances.find(g => g.againstId === told.accusedId);
      if (grievance) grievance.lodged = true;
      // Keep the phase-1 check's numerator to a victim telling their own
      // chief. A demand brought home after a parley reaches a chief too, but
      // it is a different route and must not count as a victim complaint.
      telemetry.count('complaint_grievance_heard');
    }
    const outcome = ctx.onComplaint(person, chief, told);
    telemetry.count('complaint_heard');
    this.stop(person, outcome, ctx, 'complaint_');
  }

  /**
   * A chief putting a wrong done to their people to somebody of the people
   * who did it — M12 phase 2b. Whoever of them is at hand: their chief if
   * possible, and anybody else to carry it home if not.
   */
  private doParley(person: Person, ctx: ActionContext): void {
    const envoy = this.approach(person, ctx);
    if (!envoy) return;
    const index = person.docket.findIndex(c => c.accusedBandId === envoy.bandId);
    if (index < 0) {
      this.abandon(person, 'no_case_against_them', ctx);
      return;
    }

    if (person.actionTimer <= 0) {
      person.actionTimer = PARLEY_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      if (stopped) this.stop(person, stopped, ctx, 'parley_');
      return;
    }

    const [told] = person.docket.splice(index, 1);
    const outcome = ctx.onParley(person, envoy, told!);
    telemetry.count('parley_held');
    this.stop(person, outcome, ctx, 'parley_');
  }

  /**
   * Correcting a child of the band, the owner's note of 2026-09-24: "the
   * members of the tribe correct them, and the child does not do it again."
   *
   * Walk up, a few words, done. The child's `conscience` rises by
   * `CORRECTION_STEP` — kept for life, and what `Restraint.conscienceBrake`
   * reads — and whatever they were doing wrong stops, with a reason the
   * player is told if the child is theirs. No deed is emitted: nobody was
   * wronged, and a telling-off that soured anybody's opinion of anybody would
   * be the very spiral this exists to end.
   */
  private doCorrect(person: Person, ctx: ActionContext): void {
    const child = this.approach(person, ctx);
    if (!child) return;

    if (person.actionTimer <= 0) {
      person.actionTimer = CORRECT_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      if (stopped) this.stop(person, stopped, ctx, 'correct_');
      return;
    }

    // M12 phase 2d: which conscience the telling-off teaches is which people
    // the wrong was done to. One learned about strangers carries half over to
    // one's own people — somebody told not to rob a stranger has been told
    // something about robbing a neighbour too — and not the other way.
    if (person.mischiefAbroad) {
      child.conscienceAbroad = Math.min(1, child.conscienceAbroad + CORRECTION_STEP);
      child.conscience = Math.min(1, child.conscience + CORRECTION_STEP / 2);
      telemetry.count('corrected_abroad');
    } else {
      child.conscience = Math.min(1, child.conscience + CORRECTION_STEP);
    }
    if (person.mischiefId === child.id) person.mischiefId = null;
    const who = { actor: person.name, target: child.name };
    person.chronicle.push({
      tick: ctx.tick, ageDays: person.age, kind: 'did',
      text: t('{actor} corrected {target}', who),
    });
    child.chronicle.push({
      tick: ctx.tick, ageDays: child.age, kind: 'suffered',
      text: t('{actor} corrected {target}', who),
    });
    telemetry.count('corrected');
    if (child.propertyUseNoted !== null || MISCHIEF_ACTIONS.has(child.action)) {
      this.abandon(child, 'corrected', ctx);
    }
    this.finish(person);
  }

  /**
   * Holding somebody back, M11 phase 15b (owner's note 9).
   *
   * Three stages: close the distance; a short struggle; and, if it is won,
   * the hold itself. The struggle is decided once, on `actionRng` (no stream
   * of its own), between the fighting power of everybody grappling this same
   * person at that moment — which is what makes a crowd able to bring down
   * somebody none of them could hold alone — and the held person's, stiffened
   * by their temper. Nobody is hurt either way: this is the ladder's rung for
   * one's own people, and `restrain` does not wound (`m11_block_v_plan.md`,
   * risks).
   *
   * A won struggle stops whatever the held person was doing, with a reason
   * naming the holder, and freezes them for as long as the holder keeps it up.
   * Somebody already held by another is simply joined: the struggle has been
   * won.
   */
  private doRestrain(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;

    // Holding — unless somebody has tied them up meanwhile, and then there is
    // nothing left to hold.
    if (person.workedTicks > 0 && isBound(other, ctx.tick)) {
      this.release(person, other);
      this.finish(person);
      return;
    }
    if (person.workedTicks > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      // Held for as long as somebody is on their way with a rope, up to
      // `HOLD_FOR_ROPE` — "hold him while I get the rope". **Measured**: with
      // the plain `HOLD_TICKS`, every tying-up in the matrix failed with
      // `not_held`, because whoever carried a rope was seldom close enough
      // to cross the camp inside a quarter of an hour.
      const ropeComing = person.workedTicks < HOLD_FOR_ROPE &&
        ctx.peopleHash.queryRadius(other.x, other.y, ctx.sightRadius).some(binder =>
          binder.alive && binder.action === 'bind' && binder.targetPersonId === other.id);
      if (stopped || (person.workedTicks >= HOLD_TICKS && !ropeComing)) {
        this.release(person, other);
        if (stopped) this.stop(person, stopped, ctx, 'restrain_');
        else this.finish(person);
        return;
      }
      person.workedTicks++;
      // M11 phase 15d: a holder with a rope ties up an outsider they are
      // holding once the struggle has settled — the in-the-act and the raid
      // ways into captivity both end here. One of their own band they only
      // hold; tying a bandmate is somebody else's decision (`Brain`'s bind).
      if (other.bandId !== person.bandId && person.workedTicks >= BIND_TICKS &&
        person.inventory.count('rope') > 0 && techPower(person, 'cordage') > 0) {
        this.tie(person, other, ctx);
        this.release(person, other);
        this.finish(person);
        return;
      }
      // Committed, so the brain leaves them to it. `Simulation.step` re-plans
      // anybody with no timer and no order, and a hold has neither: without
      // this every hold lasted until the holder's next think, not
      // `HOLD_TICKS` — found when every tying-up in the matrix failed with
      // `not_held`, the holder already off foraging a tick earlier.
      person.actionTimer = 1;
      if (other.heldBy === null || !isHeld(other, ctx.tick)) other.heldBy = person.id;
      other.heldUntil = Math.max(other.heldUntil, ctx.tick + HOLD_RENEW);
      return;
    }

    // The struggle.
    if (person.actionTimer <= 0) {
      person.actionTimer = RESTRAIN_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      if (stopped) this.stop(person, stopped, ctx, 'restrain_');
      return;
    }

    // The ladder's hold, as against a capture or an order: counted for
    // `the-watched-intervene`.
    if (caughtOffender(person, ctx.tick) === other.id) telemetry.count('intervened');
    let won = isHeld(other, ctx.tick);
    if (!won) {
      let mine = 0;
      for (const helper of ctx.peopleHash.queryRadius(other.x, other.y, 2.5)) {
        if (!helper.alive || helper.action !== 'restrain' || helper.targetPersonId !== other.id) continue;
        mine += fightingPower(helper);
      }
      const theirs = fightingPower(other) * (0.8 + other.traits.aggression * 0.4);
      won = ctx.rng.chance(mine / Math.max(0.001, mine + theirs));
    }
    if (!won) {
      telemetry.count('restrain_lost');
      person.restrainFailedTick = ctx.tick;
      this.stop(person, 'broke_free', ctx, 'restrain_');
      return;
    }

    telemetry.count('restrain_won');
    person.practice('fight', 0.3);
    // Done with: a witness who has held the offender back is not moved to do
    // it again the moment the hold ends.
    if (person.caughtId === other.id) person.caughtId = null;
    if (!isHeld(other, ctx.tick)) other.heldBy = person.id;
    other.heldUntil = Math.max(other.heldUntil, ctx.tick + HOLD_RENEW);
    person.workedTicks = 1;
    person.actionTimer = 1;
    if (other.action !== 'idle') this.abandon(other, 'restrained', ctx);
    else ctx.onStopped(other, 'idle', 'restrained');
  }

  /**
   * A shout for help, M11 phase 15b.4 — the ladder's rung for a witness who
   * cannot hold one of their own alone.
   *
   * Everybody within `EARSHOT` hears that somebody is calling, and nothing
   * else: the owner's rule applied to sound. What it is about, they learn by
   * coming (`doAnswerCall`). The caller stays where they are; with enough of
   * their people standing by, the next thing their own ladder offers is the
   * hold they could not manage alone.
   */
  private doCallForHelp(person: Person, ctx: ActionContext): void {
    if (person.actionTimer <= 0) {
      person.actionTimer = CALL_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      if (stopped) this.stop(person, stopped, ctx, 'call_');
      return;
    }
    let heard = 0;
    for (const other of ctx.peopleHash.queryRadius(person.x, person.y, EARSHOT)) {
      if (!other.alive || other.id === person.id || other.isChild) continue;
      noteCall(other, person, ctx.tick);
      heard++;
    }
    person.calledForHelpTick = ctx.tick;
    telemetry.count('help_called');
    if (caughtOffender(person, ctx.tick) !== null) telemetry.count('intervened');
    telemetry.count('help_heard', heard);
    ctx.onCalledForHelp(person);
    this.finish(person);
  }

  /**
   * Going to whoever called for help, and being told on arrival what it was
   * about — the one telling phase 15b adds to the owner's rule. The caller
   * passes on who they caught (so the helper's own ladder has an offender to
   * act on) and the story of what that person did (so the helper knows it
   * the way anybody told a story knows it: less surely than having seen it).
   */
  private doAnswerCall(person: Person, ctx: ActionContext): void {
    const caller = this.approach(person, ctx);
    if (!caller) return;
    const offenderId = caughtOffender(caller, ctx.tick);
    if (offenderId !== null && offenderId !== person.id) {
      person.caughtId = offenderId;
      person.caughtTick = ctx.tick;
      const story = caller.memory.all().find(m =>
        m.actorId === offenderId && m.firsthand && INTERVENABLE.has(m.type));
      if (story) ctx.social.tellStory(caller, person, story, ctx.peopleById, ctx.tick);
      telemetry.count('help_told');
    }
    person.helpCallerId = null;
    telemetry.count('help_answered');
    this.finish(person);
  }

  /**
   * Tying up somebody who is being held, M11 phase 15c (owner's note 9, and
   * the owner's decision that `cordage` makes rope). Needs the technology and
   * a rope in the pack, and spends the rope. Only somebody already held: a
   * rope is not a way to bring anybody down, the struggle is.
   *
   * Tied up is `BOUND_TICKS` of the held state with nobody needed to keep it
   * up. The one tied is told who did it.
   */
  private doBind(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;
    if (techPower(person, 'cordage') <= 0) {
      this.abandon(person, 'dont_know_how', ctx);
      return;
    }
    if (person.inventory.count('rope') <= 0) {
      this.abandon(person, 'no_rope', ctx);
      return;
    }
    if (isBound(other, ctx.tick)) {
      this.finish(person);
      return;
    }
    if (!isHeld(other, ctx.tick)) {
      this.abandon(person, 'not_held', ctx);
      return;
    }
    if (person.actionTimer <= 0) {
      person.actionTimer = BIND_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      if (stopped) this.stop(person, stopped, ctx, 'bind_');
      return;
    }
    this.tie(person, other, ctx);
    this.finish(person);
  }

  /** A rescuer cuts a rope; unlike a hold, this has no timer or expiry roll. */
  private doUntie(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;
    if (person.isChild) {
      this.abandon(person, 'too_young', ctx);
      return;
    }

    if (!isBound(other, ctx.tick)) {
      this.abandon(person, 'not_bound', ctx);
      return;
    }
    other.boundBy = null;
    other.boundUntil = -9999;
    telemetry.count('untied');
    this.finish(person);
  }

  /**
   * Spends a rope and ties `other` up — shared by `doBind` and by a holder
   * who ties up the outsider they are holding. The simulation decides what a
   * rope from somebody of another band means (`onBound`): captivity.
   */
  private tie(person: Person, other: Person, ctx: ActionContext): void {
    person.inventory.remove('rope', 1);
    other.boundBy = person.id;
    other.boundUntil = ctx.tick + BOUND_TICKS;
    telemetry.count('bound');
    ctx.onStopped(other, other.action, 'bound');
    ctx.onBound(other, person);
  }

  /**
   * A guard walking the band's ground, M11 phase 15e: to the point `Brain`
   * chose on the round, then standing there `PATROL_LINGER` ticks, looking.
   * Nothing is detected here — the guard sees what anybody standing there
   * would, through the channels everybody's eyes already feed. The walk has
   * `travel`'s own abandon, the standing an interruption check every tick.
   */
  private doPatrol(person: Person, ctx: ActionContext): void {
    if (!this.travel(person, ctx)) return;
    const stopped = this.interruption(person, ctx, { ignoreLaden: true });
    if (stopped) {
      this.stop(person, stopped, ctx, 'patrol_');
      return;
    }
    person.workedTicks++;
    if (person.workedTicks < PATROL_LINGER) return;
    telemetry.count('patrol_rounds');
    this.finish(person);
  }

  /**
   * Cutting a body up past knowing, M11 phase 16b — the carcass's molde,
   * made long and banked on the body (`Corpse.dismemberWork`), because
   * `AGENTS.md` does not let a job this long live on the worker. Anybody who
   * comes back to it, or anybody else, picks it up where it was left.
   */
  private doDismember(person: Person, ctx: ActionContext): void {
    const corpse = person.targetCorpseId === null ? undefined : ctx.corpsesById.get(person.targetCorpseId);
    if (!corpse) {
      this.abandon(person, 'body_gone', ctx);
      return;
    }
    if (corpse.dismembered) {
      this.finish(person);
      return;
    }
    person.targetX = corpse.x;
    person.targetY = corpse.y;
    if (!this.travel(person, ctx)) return;
    const stopped = this.interruption(person, ctx, { ignoreLaden: true });
    if (stopped) {
      this.stop(person, stopped, ctx, 'dismember_');
      return;
    }
    corpse.dismemberWork += person.skillFactor('hunt');
    if (corpse.dismemberWork < DISMEMBER_WORK) return;
    corpse.dismembered = true;
    telemetry.count('body_dismembered');
    this.finish(person);
  }

  /**
   * Dragging a body to the water, where it is gone — M11 phase 16b. Two
   * legs: to the body, then with it to the nearest shore, the body following
   * a step behind. Every tick of the second leg has an interruption check,
   * and a drag broken off leaves the body wherever it had got to.
   */
  private doDrag(person: Person, ctx: ActionContext): void {
    const corpse = person.targetCorpseId === null ? undefined : ctx.corpsesById.get(person.targetCorpseId);
    if (!corpse) {
      this.abandon(person, 'body_gone', ctx);
      return;
    }
    if (person.workedTicks === 0) {
      person.targetX = corpse.x;
      person.targetY = corpse.y;
      if (!this.travel(person, ctx)) return;
      const shore = ctx.nearestShore(corpse.x, corpse.y);
      if (!shore) {
        this.abandon(person, 'no_water', ctx);
        return;
      }
      person.targetX = shore.x;
      person.targetY = shore.y;
      person.workedTicks = 1;
      return;
    }
    const stopped = this.interruption(person, ctx, { ignoreLaden: true });
    if (stopped) {
      ctx.onCorpseMoved();
      this.stop(person, stopped, ctx, 'drag_');
      return;
    }
    person.workedTicks++;
    // Committed for the walk, so the brain does not re-plan a dragger at
    // every think and leave the body halfway — the hold's defect (15c), not
    // repeated here.
    person.actionTimer = 1;
    const arrived = this.travel(person, ctx);
    corpse.x = person.x;
    corpse.y = person.y;
    if (!arrived) return;
    telemetry.count('body_sunk');
    ctx.removeCorpse(corpse);
    this.finish(person);
  }

  /**
   * Looking into a killing, M11 phase 16d: go to where the body was found,
   * stand there `ASK_TICKS` (an interruption check every tick), and ask
   * everybody within `ASK_RADIUS` who has not been asked yet. A witness
   * tells what they saw; everybody says what they know of grudges and of who
   * they saw bloodied. Enough evidence names somebody (`SocialSystem.accuse`)
   * and closes it; not enough leaves it open for another round, until
   * `untilTick` gives it up. See `Investigation.ts`.
   */
  private doInvestigate(person: Person, ctx: ActionContext): void {
    const open = person.investigation;
    const dead = open ? ctx.peopleById.get(open.deadId) : undefined;
    if (!open || !dead) {
      this.abandon(person, 'nothing_to_ask', ctx);
      return;
    }
    person.targetX = open.x;
    person.targetY = open.y;
    if (!this.travel(person, ctx)) return;
    const stopped = this.interruption(person, ctx, { ignoreLaden: true });
    if (stopped) {
      this.stop(person, stopped, ctx, 'investigate_');
      return;
    }
    person.workedTicks++;
    if (person.workedTicks < ASK_TICKS) return;

    const scores = new Map<number, number>();
    weighEvidence(person, dead, open.diedTick, false, person.id, scores);
    for (const other of ctx.peopleHash.queryRadius(person.x, person.y, ASK_RADIUS)) {
      if (!other.alive || other.id === person.id || other.isChild || open.asked.has(other.id)) continue;
      open.asked.add(other.id);
      telemetry.count('investigation_asked');
      for (const memory of other.memory.all()) {
        if (memory.type === 'murder' && memory.targetId === dead.id && memory.firsthand &&
          memory.actorId !== other.id) {
          ctx.social.tellStory(other, person, memory, ctx.peopleById, ctx.tick);
        }
      }
      weighEvidence(other, dead, open.diedTick, true, person.id, scores);
    }
    telemetry.count('investigation_rounds');
    const verdict = concludeFrom(scores);
    // A round that names nobody ends a player's order with the reason; an
    // NPC simply comes back to it another time.
    if (!verdict && person.order !== null) {
      this.abandon(person, 'no_one_named', ctx);
      return;
    }
    if (verdict) {
      const suspect = ctx.peopleById.get(verdict.suspectId);
      if (suspect) {
        // Already knows it for a killing — seen it, or been told by a witness
        // just now: nothing new to conclude, and a second story of the same
        // killing would count it twice.
        const known = person.memory.all().some(m =>
          m.type === 'murder' && m.targetId === dead.id && m.actorId === suspect.id);
        if (!known) ctx.social.accuse(person, suspect, dead, verdict.confidence, ctx.tick);
        // M11 phase 16e: what they came to believe, in their own words.
        ctx.onInsight(person, t('comes to believe {suspect} killed {dead}', {
          suspect: knowledgeOfPerson(person, suspect, ctx.relationships).displayName,
          dead: knowledgeOfPerson(person, dead, ctx.relationships).displayName,
        }), 'setback');
        // Whether they were right — read for the harness's count and nowhere
        // else. The investigator never sees it.
        telemetry.count(dead.lastHarmedBy === suspect.id ? 'murder_named_rightly' : 'murder_named_wrongly');
        person.investigation = null;
      }
    }
    this.finish(person);
  }

  /**
   * Slipping away from captivity, and the walk home after — M11 phase 15d.
   *
   * The first tick asks the one question captivity turns on: is anybody of
   * the captor band watching? The scorer asked it before choosing this, but
   * somebody can walk into view between the choice and the step, and then
   * the attempt is off (`escape_seen`) — the prisoner does not try in front
   * of a guard. Unwatched, they leave the band there and then (`onEscape`),
   * and walk toward the camp they were taken from until they are close
   * enough for it to take them back.
   *
   * The walk is long, so it has an interruption check on every tick: an
   * escapee stops to drink like anybody else, and the scorer puts them back
   * on the road.
   */
  private doEscape(person: Person, ctx: ActionContext): void {
    if (isBound(person, ctx.tick)) {
      this.abandon(person, 'bound', ctx);
      return;
    }
    if (isCaptive(person)) {
      const guard = captorWatching(person, ctx.peopleHash, ctx.sightRadius);
      if (guard) {
        telemetry.count('escape_seen');
        this.abandon(person, 'escape_seen', ctx);
        return;
      }
      telemetry.count('escaped');
      ctx.onEscape(person);
    }
    if (person.captiveFrom === null) {
      this.abandon(person, 'no_home', ctx);
      return;
    }
    const home = ctx.homeOf(person.captiveFrom);
    if (!home) {
      this.abandon(person, 'no_home', ctx);
      return;
    }
    if (Math.hypot(person.x - home.x, person.y - home.y) <= HOME_REACHED) {
      telemetry.count('escape_home');
      this.finish(person);
      return;
    }
    const stopped = this.interruption(person, ctx, { ignoreLaden: true });
    if (stopped) {
      this.stop(person, stopped, ctx, 'escape_');
      return;
    }
    person.targetX = home.x;
    person.targetY = home.y;
    this.travel(person, ctx);
  }

  /** Lets go of somebody this person was holding, if nobody else still is. */
  private release(person: Person, other: Person): void {
    if (other.heldBy !== person.id) return;
    other.heldBy = null;
    other.heldUntil = -9999;
  }

  private doThreaten(person: Person, ctx: ActionContext): void {
    const other = this.approach(person, ctx);
    if (!other) return;

    if (person.actionTimer <= 0) {
      person.actionTimer = THREATEN_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      // Short as this wind-up is, it still has to give way to thirst, hunger,
      // cold or a blow — every action that waits needs a way out.
      const stopped = this.interruption(person, ctx, { ignoreLaden: true });
      if (stopped) this.stop(person, stopped, ctx, 'threatened_');
      return;
    }

    let itemId: string | null = person.targetItemId;
    if (itemId === null || other.inventory.count(itemId) === 0) {
      // Nothing was named, or it is gone — demand whatever is worth the most,
      // the same choice an opportunist thief makes in `doSteal`.
      const carried = other.inventory.entries();
      if (carried.length === 0) {
        this.abandon(person, 'nothing_to_demand', ctx);
        return;
      }
      let bestId = carried[0]![0];
      let bestValue = -1;
      for (const [id, count] of carried) {
        const value = (ITEMS[id]?.baseValue ?? 1) * count;
        if (value > bestValue) {
          bestValue = value;
          bestId = id;
        }
      }
      itemId = bestId;
    }

    const available = other.inventory.count(itemId);
    const want = Math.max(1, Math.min(
      person.targetItemCount ?? Math.ceil(available / 2), available
    ));

    const worth = (ITEMS[itemId]?.baseValue ?? 1) * want;
    ctx.social.emit(
      'threaten', person, other,
      Math.min(1, worth / 10),
      ctx.tick, ctx.peopleHash, ctx.sightRadius
    );

    const compliance = menaceOver(person, other, ctx.tick);
    if (!ctx.rng.chance(compliance.chance)) {
      telemetry.count('threaten_refused');
      // The menace was made whether or not it worked: owed, as an insult.
      this.owe(person, other, 'threaten', THREAT_WORTH, ctx);
      this.stop(person, 'refused_demand', ctx, 'threatened_');
      return;
    }

    const transfer = transferBetweenPeople(other, person, [[itemId, want]], ctx.carry, 'preserve-lit-torch');
    if (transfer.failure) {
      this.owe(person, other, 'threaten', THREAT_WORTH, ctx);
      this.abandon(person, transfer.failure === 'recipient_no_free_hand' ? 'recipient_no_free_hand'
        : transfer.failure === 'recipient_full' ? 'recipient_full'
          : transfer.failure === 'recipient_torch_capacity' ? 'recipient_torch_capacity' : 'burning_torch', ctx);
      return;
    }
    const taken = transfer.moved;
    if (taken === 0) {
      this.abandon(person, 'nothing_to_demand', ctx);
      return;
    }
    // A demanded garment is the target's physical unit, and removing its last
    // owned copy also invalidates any worn layer and pocket capacity.
    reconcileCarry(other, ctx.carry, ctx.dropAt);
    reconcileCarry(person, ctx.carry, ctx.dropAt);
    this.owe(person, other, 'threaten',
      THREAT_WORTH + (ITEMS[itemId]?.baseValue ?? 1) * taken, ctx, { itemId, count: taken });
    telemetry.count('threaten_succeeded');
    this.finishSocial(person, ctx.tick);
  }

  /**
   * Telling somebody what you think of a third party — `slander` when the
   * story is bad, `praise` when it is good. Both share this body; only the
   * `sign` handed to `Memory.bestStoryAbout` differs.
   *
   * M11 phases 3c and 5c together. Two things happen, and they are different
   * questions: `tellStory` passes the underlying fact on as hearsay, exactly
   * as an ordinary conversation's gossip would, and `emit` records the act of
   * saying it as its own judged deed. The subject is *not* told automatically
   * — `emit`'s `notifyTarget: false` is the point of this whole pass: nobody
   * learns they were talked about unless they happen to be standing close
   * enough to overhear it, the same rule that already governs everything
   * else in this game.
   *
   * The story is re-fetched here rather than trusted from when the scorer
   * chose it, on the same principle `talkModeOf` already follows: the walk
   * over takes time, and by the time it ends the listener may have heard it
   * from somebody else, or it may have decayed below the telling floor.
   */
  private doGossipAbout(person: Person, ctx: ActionContext, sign: 'bad' | 'good'): void {
    const other = this.approach(person, ctx);
    if (!other) return;

    if (person.actionTimer <= 0) {
      person.actionTimer = GOSSIP_TICKS;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) {
      const stop = this.interruption(person, ctx, { ignoreLaden: true });
      if (stop) this.stop(person, stop, ctx, 'gossiped_');
      return;
    }

    const subjectId = person.targetSubjectId;
    const subject = subjectId === null ? null : ctx.peopleById.get(subjectId);
    if (!subject || !subject.alive) {
      this.abandon(person, 'subject_gone', ctx);
      return;
    }
    const story = person.memory.bestStoryAbout(subjectId!, other.memory, sign);
    if (!story) {
      this.abandon(person, 'nothing_to_tell', ctx);
      return;
    }

    ctx.social.tellStory(person, other, story, ctx.peopleById, ctx.tick);
    ctx.social.emit(
      sign === 'bad' ? 'slander' : 'praise', person, subject,
      Math.min(1, story.salience),
      ctx.tick, ctx.peopleHash, ctx.sightRadius,
      false
    );
    telemetry.count(sign === 'bad' ? 'slander_told' : 'praise_told');
    other.socialCooldownUntil = ctx.tick + SOCIAL_COOLDOWN;
    this.finishSocial(person, ctx.tick);
  }

  private doSlander(person: Person, ctx: ActionContext): void {
    this.doGossipAbout(person, ctx, 'bad');
  }

  private doPraise(person: Person, ctx: ActionContext): void {
    this.doGossipAbout(person, ctx, 'good');
  }

  private doAttack(person: Person, ctx: ActionContext): void {
    const quarry = person.targetPersonId === null
      ? null
      : ctx.peopleById.get(person.targetPersonId);
    // A body knocked out by the last blow cannot flee or turn to defend itself.
    // Let an explicit player order continue, but end an autonomous attack with
    // a reason: otherwise the victim stays frozen for `KNOCKOUT_TICKS` while
    // the attacker repeats a helpless beating.
    if (quarry && quarry.knockedOutUntil >= ctx.tick && person.order !== 'attack') {
      this.abandon(person, 'target_unconscious', ctx);
      return;
    }
    // Give up the chase. A victim who runs must be able to get away, or fleeing
    // is theatre: attacker and quarry move at the same speed, so a pursuit that
    // never ends is a death sentence with extra steps.
    //
    // Measured against where the chase began, and stopped through `abandon`
    // so the floater says the quarry got away. M11 phase 12b: this used to
    // test the bare limit on the first tick and `finish`, silently — for the
    // player an order on anyone ten tiles off ended where they stood, and for
    // everybody else `Brain`, which picks victims inside `sightRadius` (12),
    // lost every attack it scored between nine and twelve tiles and scored it
    // again the next tick. In `lean` that was about six lost attacks for
    // every blow landed.
    if (quarry) {
      const distance = person.distanceTo(quarry);
      if (person.pursuitFrom === null) person.pursuitFrom = distance;
      if (distance > Math.max(PURSUIT_LIMIT, person.pursuitFrom + PURSUIT_SLACK)) {
        telemetry.count('pursuit_abandoned');
        this.abandon(person, 'target_escaped', ctx);
        return;
      }
    }

    const other = this.approach(person, ctx);
    if (!other) return;

    // A swing costs a moment: without a wind-up, two people in reach trade
    // dozens of blows per second and every fight is instantly lethal.
    if (person.actionTimer <= 0) {
      person.actionTimer = ATTACK_WINDUP;
      return;
    }
    person.actionTimer--;
    if (person.actionTimer > 0) return;

    // Phase 41: snapshot the victim before this blow mutates health, action or
    // harm history. The initial/repeat split mirrors the public `answered`
    // denominator, while the state counters reveal whether the victim was
    // committed and whether the shared assailant query already saw danger.
    if (!other.isChild) {
      const repeat = other.lastHarmedBy === person.id &&
        ctx.tick - other.lastHarmedTick <= UNDER_ATTACK_TICKS &&
        !isHeld(other, ctx.tick) && other.captiveOf === null;
      recordBlowVictimState(
        repeat ? 'repeat' : 'initial',
        other,
        assailantOf(other, id => ctx.peopleById.get(id), ctx.tick) !== null,
      );
    }

    // Until phase 5 this line had **no item term at all**: a man with a spear hit
    // exactly as hard as a man with his hands, which made every weapon in the
    // game a decoration. The weapon is scaled through `techPower`, so a refined
    // design is worth more than a first attempt at one, and armour comes off the
    // blow at the far end.
    const weapon = weaponOf(person, false);
    const armed = 1 + (weapon === null ? 0 : weapon.damage * weapon.power);
    if (weapon !== null) telemetry.count('armed_blow');
    const attack = person.skillFactor('fight') *
      (0.6 + person.traits.aggression * 0.8) * armed;
    const defence = other.skillFactor('fight') * 0.7;
    // M15 phase 21a/21f: the blow lands on a part, drawn from `healthRng`, and
    // what is worn *on that part* turns some of it aside. Rolled before the
    // damage is known because the protection depends on where it lands; with no
    // stream (a unit test) the average over the body stands in.
    const part = ctx.healthRng ? strikePart(ctx.healthRng) : null;
    const turned = part === null ? armourOf(other) : protectionOf(other, part);
    const bare = Math.max(3, (attack - defence * 0.5) * 22 * ctx.rng.range(0.6, 1.4));
    // M15 phase 19: in her last third she may only be striking back
    // (`tooHeavyForHer`), and her blow is half of what it would be.
    const damage = bare * (1 - turned) * blowFactor(person);
    if (turned > 0) {
      telemetry.count('blow_armoured');
      telemetry.count('armour_turned_health', bare - damage);
    }

    other.health -= damage;
    if (part !== null) {
      wound(other.body, part, damage / 100);
      // M15 phase 21b: a blow to the head that is deep enough puts them out
      // for a while; one that destroys it kills. The arms' reading is in
      // `skillFactor('fight')` and the legs' in `speedOf`.
      if (part === 'head' && other.body.head.damage >= KNOCKOUT_AT && other.health > 0) {
        if (other.body.head.damage >= 1) {
          other.die('a blow to the head');
          telemetry.count('death_head_blow');
        } else {
          other.knockedOutUntil = ctx.tick + KNOCKOUT_TICKS;
          other.forgetPlans();
          other.action = 'idle';
          telemetry.count('knocked_out');
        }
      }
    }
    // M12 phase 2c, for `the-struck-respond`: a second blow from the same hand
    // landing on an adult who had time since the first to run or hit back,
    // and is doing neither. Somebody held, bound or kept cannot, and is not
    // counted; nor is the first blow, which nobody sees coming.
    if (!other.isChild && other.lastHarmedBy === person.id &&
      ctx.tick - other.lastHarmedTick <= UNDER_ATTACK_TICKS &&
      !isHeld(other, ctx.tick) && other.captiveOf === null) {
      telemetry.count('blow_repeat');
      // Keep the `answered` calibration actionable: the aggregate ratio alone
      // cannot tell whether a low result is mostly lessons, work, or another
      // committed action occupying the victim at the second blow.
      telemetry.count('blow_repeat_action_' + other.action);
      const answering = other.action === 'flee' ||
        (other.action === 'attack' && other.targetPersonId === person.id);
      if (!answering) {
        telemetry.count('blow_repeat_unanswered');
        telemetry.count('blow_repeat_unanswered_action_' + other.action);
      }
    }
    other.lastHarmedBy = person.id;
    other.lastHarmedTick = ctx.tick;
    person.practice('fight', 1.2);

    // Landing the blow takes some of the anger out of it.
    ctx.social.dischargeGrudge(person.id, other.id, GRUDGE_DISCHARGE, ctx.tick);
    other.practice('fight', 0.4);
    telemetry.count('blow_landed');

    if (other.health <= 0) {
      other.die('killed by ' + person.name);
      telemetry.count('death_murder');
      // M11 phase 16d: a killer carries the marks of it for a day.
      person.bloodiedUntil = ctx.tick + BLOODIED_TICKS;
      const killing = ctx.social.emit('murder', person, other, 1, ctx.tick, ctx.peopleHash, ctx.sightRadius);
      person.lastKillId = other.id;
      person.lastKillUnseen = killing.witnesses === 0;
      this.finish(person);
      return;
    }

    ctx.social.emit(
      'assault', person, other,
      Math.min(1, damage / 40),
      ctx.tick, ctx.peopleHash, ctx.sightRadius
    );
    this.owe(person, other, 'assault', ASSAULT_WORTH * (0.5 + Math.min(1, damage / 40) * 0.5), ctx);

    // Keep swinging. A fight is a sequence of blows; ending the action after
    // one meant an ordered attack stopped by itself after a couple of seconds
    // and the player had to re-issue it for every hit. An NPC finishes here
    // instead and re-scores next tick, so they can break off once the odds turn
    // against them — which is the whole point of the boldness term.
    if (person.order === 'attack') person.actionTimer = 0;
    else this.finish(person);
  }
}

/**
 * The grievance somebody most wants put right, M12 phase 2b: not yet taken to
 * the chief, the worst kind of wrong first and the latest of those.
 */
export function worstGrievance(person: Person): Grievance | null {
  const rank: Record<Grievance['kind'], number> = { theft: 1, threaten: 2, assault: 3 };
  let best: Grievance | null = null;
  for (const g of person.grievances) {
    if (g.lodged) continue;
    if (!best || rank[g.kind] > rank[best.kind] || (rank[g.kind] === rank[best.kind] && g.tick > best.tick)) {
      best = g;
    }
  }
  return best;
}

/** A grievance as a case put to a chief. */
function caseOf(person: Person, grievance: Grievance | null): Case | null {
  if (!grievance) return null;
  return {
    plaintiffId: person.id, plaintiffBandId: person.bandId,
    accusedId: grievance.againstId, accusedBandId: grievance.againstBandId,
    kind: grievance.kind, tick: grievance.tick,
  };
}
