/**
 * Utility AI: the decision layer.
 *
 * Every think tick a person scores each candidate action and takes the best.
 * This replaces the finite state machine used in the previous project for one
 * concrete reason: an FSM encodes *transitions* ("if hungry and not fleeing,
 * go to seek_food"), which explode combinatorially as behaviours are added,
 * while a utility score encodes *desire* ("food is worth this much to me right
 * now"), which composes. Adding stealing later means adding one scorer, not
 * auditing every transition.
 *
 * The scores are kept on the person for the inspector, because the single most
 * useful debugging question in a simulation like this is "why did she do that?"
 * and the honest answer is the score table.
 *
 * M0 implements the survival actions. M1 adds the social ones (give, trade,
 * steal, talk, attack, teach) on the same interface.
 */
import type { Person } from '../entities/Person.ts';
import { activeDiscoveryAudit } from '../knowledge/DiscoveryAudit.ts';
import type { ResearchSelection } from '../knowledge/ResearchAttentionAudit.ts';
import { localSupplyProbe } from '../knowledge/ResearchSupplyAudit.ts';
import { cannotRun, needsTending, poisonGrade } from '../entities/Body.ts';
import { RESOURCE_KINDS, type ResourceNode } from '../entities/ResourceNode.ts';
import { isBuried, SNOW_BURY_AT } from '../core/Snow.ts';
import { CUT_ABOVE } from '../core/Grass.ts';
import type { World } from '../core/World.ts';
import type { TimeManager } from '../core/TimeManager.ts';
import type { RNG } from '../core/RNG.ts';
import type { SpatialHash } from '../core/SpatialHash.ts';
import type { Relationship, RelationshipGraph } from '../social/Relationships.ts';
import { telemetry } from '../core/Telemetry.ts';
import { CONVERSATION_MODES, chooseMode } from '../social/Conversation.ts';
import { isTrap, isHeap, isHerd, isStationFor } from '../entities/Building.ts';
import { operationalWell } from '../core/WaterPolicy.ts';
import { assessMealStock, hasMealAmount } from '../core/MealPolicy.ts';
import { assessBodyEntry, admitBodyRows, bodyAdmissionApplies, type ExperimentalAdmissionPolicy } from './EntryAdmission.ts';
import { arbitrationPolicyFor, competingDriveRows, type ExperimentalArbitrationPolicy } from './DriveArbitration.ts';
import { earthworkWorkRefusal } from '../core/Earth.ts';
import { SOW_SEED, SPREAD_LOAD } from '../entities/Field.ts';
import { ORCHARD_SPACING, findPlantingSpot, plantable } from '../entities/Orchard.ts';
import type { Building } from '../entities/Building.ts';
import { hasRoomFor } from './Occupancy.ts';
import { hasFellingAxe } from '../knowledge/Felling.ts';
import { averageRenown, type Household } from '../entities/Household.ts';
import { statusPressure } from './Status.ts';
import { ATTEND, FEAST, FEAST_MIN_GUESTS, FEAST_RADIUS, feastVenue, mayHostFeast } from '../social/Feast.ts';
import { SOLDIER_DRILL, SOLDIER_FORAGE, SOLDIER_RATION_PULL } from '../social/Polity.ts';
import { storageHouseholdId, surplusTemplePreference, hasTempleRations, institutionalLarderPreference } from './InstitutionalStorageScoring.ts';
import { curiosityNeed } from './Temperament.ts';
import { possessionPressure } from './Possession.ts';
import type { BandRelations } from '../social/BandRelations.ts';
import type { Tree } from '../entities/Tree.ts';
import type { Animal } from '../entities/Animal.ts';
import { chooseCravingFood } from './FoodChoice.ts';
import { observeFoodDecision } from './FoodDecisionEvidence.ts';
import { decisionTraceFor, type DecisionSource, type EntryGateObservation } from './DecisionTrace.ts';
import { ITEMS } from '../entities/Item.ts';
import { GARMENT_SLOTS } from '../entities/Equipment.ts';
import { houseInteriorContains, houseInteriorTiles, seatedOnBench } from '../world/HouseInterior.ts';
import {
  TECH, techPower, prerequisitesMet, answerPressure, workableIdea as chooseWorkableIdea, type Tech,
  AXE_TOOLS, weaponItemOf,
} from '../knowledge/Tech.ts';
import { wantedOreKinds } from '../knowledge/Ore.ts';
import { torchInHand, torchIgnitionRefusal } from '../core/Torch.ts';
import { FAT_LAMP_REFILL_FAT } from '../core/FatLamp.ts';
import { planGarmentMending, planHideDressing, type GarmentMendingMethod } from '../core/ToolEquipment.ts';
import { hearthNear } from '../core/Light.ts';
import { saltSourceNear } from '../core/Preservation.ts';
import {
  RECIPES, hasIngredients, recipeFor, recipeUsing, preservingInputFor, nutritionPerUnit, recipeTechPower,
} from '../entities/Recipe.ts';
import { INSCRIPTIONS, type Inscription } from '../entities/Inscription.ts';
import { pressedByNeed, EARSHOT } from '../systems/ActionSystem.ts';
import type { NeedsConfig } from '../core/Config.ts';
import { DEFAULT_CONFIG } from '../core/Config.ts';
import { actionEnabled, moduleEnabled, type ModuleId } from '../core/SimulationModules.ts';
import { MAX_IDEAS, PROTOTYPE_AT, type Idea } from '../knowledge/Synthesis.ts';
import { JOBS, WORK_ACTIONS } from '../entities/Job.ts';
import { chooseAmongBest } from '../core/Choice.ts';
import { fightingPower, vulnerabilityOf } from '../social/Vulnerability.ts';
import { mayUse, mayTakeFromPile } from '../social/Property.ts';
import {
  homeward, fearOf, wariness, STRANGER_AVERSION, DREAD_FLEE_AT, DREAD_FLEE_RANGE,
  DEFEND_AT, DEFEND_BELOW_STANDING, WARN_GRACE, WARN_MEMORY, DEFEND_CEILING, INNER_SHARE,
} from '../social/Fear.ts';
import { INVESTIGATE, CONCEAL, CONCEAL_WATER_REACH } from '../social/Investigation.ts';
import type { Corpse } from '../entities/Corpse.ts';
import type { ItemPile } from '../entities/ItemPile.ts';
import type { CarryConfig } from '../core/Config.ts';
import { canTake } from '../core/Carry.ts';
import { planPantryUnload } from './PantryAccess.ts';
import {
  isCaptive, isEscapee, captorWatching, ESCAPE, ESCAPE_HOME, HOME_REACHED, CAPTURE_OVER_PREDATION,
} from '../social/Captivity.ts';
import { TERRITORY_RADIUS } from '../systems/BandSystem.ts';
import {
  caughtOffender, usingPropertyOf, isHeld, isBound, helpCaller, BIND_HELD, PATROL, PATROL_REACH,
  PATROL_LINGER, assailantOf, UNDER_ATTACK_TICKS, RESPOND,
  CAUGHT_WARN, CAUGHT_MEMORY, CAUGHT_RESTRAIN, RESTRAIN_NERVE, CALL_MEMORY, CALL_FOR_HELP, ANSWER_CALL,
} from '../social/Defence.ts';
import { recordUnderAttackDecision } from '../social/ViolenceDiagnostics.ts';
import { offerFor, OFFER_AT_LEAST, REFUSAL_COOLDOWN, AMENDS } from '../social/Amends.ts';
import { scoreInstitutionalJustice } from './InstitutionalJusticeScoring.ts';
import { scoreRaidCapture } from './RaidCaptureScoring.ts';
import { conversationNewsWeight, NEWS_PULL, NEWS_URGE } from './ConversationNewsScoring.ts';
import { scoreDirectedGossip } from './DirectedGossipScoring.ts';
import {
  ownPeopleLicence, tailLicence, conscienceBrake, strangerBrake, mischiefChild, CORRECT,
} from '../social/Restraint.ts';
import { drivePressures, urgencyCurve, type DrivePressures } from './Drives.ts';
import { actionsForDrive, carriesEdibleFood, chooseCommitmentDrive, commitmentGoal, COMMITMENT_DRIVES, type CommitmentDrive } from './Commitment.ts';
import { purposeAppetite, sensitivity } from './Temperament.ts';
import { appealOf, bestFoodFor, bestFoodToFeed, cravings, hydrationOf, knowsPoisonous, VARIETY_WEIGHT } from '../core/Macros.ts';
import type { ChildhoodConfig, MotivationConfig } from '../core/Config.ts';
import { anchorOf, childRadius, reachOf, withinReach, type Anchor } from './Anchor.ts';
import { cryOf, infantNeedingNursing } from './Nursing.ts';
import type { PlaceRecord } from '../social/PlaceMemory.ts';
import { CHILD_FEED_AT, feederRole, starvingInCare } from './Feeding.ts';
import { canDressSelf, canForage, canHunt, isNursling } from '../entities/LifeStage.ts';
import { HEAVY_ACTIONS, trimesterOf } from '../entities/Pregnancy.ts';
import { expectationRatio, garmentWarmthGain, techAppeal } from './Beliefs.ts';
import { bondBetween } from './Bond.ts';
import { support } from '../social/Persuasion.ts';
import { handsEmptyForSwimming } from '../core/Swimming.ts';
import { findDraftPen, claimDraftTeam, hasSeedContainer } from '../systems/Draft.ts';

export interface BrainContext {
  /** Only the controlled builder's material-fetch handoff supplies this. */
  orderedConstructionSiteId?: number;
  disabledModules?: readonly ModuleId[];
  observerSight?: (person: Person) => number;
  world: World;
  /** Cold/fatigue limit for the estimated swimming route. */
  drownAt?: number;
  time: TimeManager;
  rng: RNG;
  /**
   * The stream the final choice is drawn from, kept apart from `rng`.
   *
   * `rng` is drawn from inside `score` — `wander`'s jitter, and twice in
   * `setup` — and `score` runs for the player on every rendered frame. Keeping
   * the choice on its own stream is what makes "turn the softening off and land
   * back on the old world exactly" true rather than nearly true.
   */
  choiceRng: RNG;
  /** `Config.ai.choiceSpread`. See `core/Choice.ts`. */
  choiceSpread: number;
  commitmentEntryPressure?: number;
  commitmentBreakMargin?: number;
  commitmentTieMargin?: number;
  garmentHeatTemperature?: number;
  garmentHeatCold?: number;
  garmentHeatWeight?: number;
  nodeHash: SpatialHash<ResourceNode>;
  peopleHash: SpatialHash<Person>;
  shoreHash: SpatialHash<{ x: number; y: number }>;
  /** Fresh banks for thirst; `shoreHash` also serves non-drinking water work. */
  freshShoreHash?: SpatialHash<{ x: number; y: number }>;
  /** M11 phase 16: the bodies, for a killer hiding one. */
  corpseHash?: SpatialHash<Corpse>;
  relationships: RelationshipGraph;
  buildings: Building[];
  buildingHash: SpatialHash<Building>;
  treeHash: SpatialHash<Tree>;
  animalHash: SpatialHash<Animal>;
  /** Ground goods are indexed separately; never scan every pile per person. */
  pileHash?: SpatialHash<ItemPile>;
  /** Avoid even an empty spatial query until the first dropped good exists. */
  pilesById?: ReadonlyMap<number, ItemPile>;
  inscriptionHash: SpatialHash<Inscription>;
  /** Everything written down anywhere, so nobody cuts the same word twice. */
  recorded: ReadonlySet<string>;
  /**
   * How much of its resting fertility a plot still has, 0 to 1.
   *
   * A callback into `Simulation.soilReport` rather than sixteen tile reads in
   * the scorer: this is asked on every think tick and the simulation already
   * computes it for the panel and the health report. One implementation of
   * "how tired is this ground" was the point of `soilReport` in the first
   * place.
   */
  soilWear: (field: Building) => number;
  sightRadius: number;
  /**
   * Need rates and the base work limits.
   *
   * Here so the scorer asks `pressedByNeed` the same question `ActionSystem`
   * will ask a tick later. Before the limits moved into config the two shared a
   * module constant; they must not come apart now that a scenario can move them.
   */
  needs: NeedsConfig;
  /** The same source-eating gate used by ActionSystem's forage and pick. */
  eatAtSourceAt: number;
  carry?: CarryConfig;
  /** Highest hunger among this person's hungry dependent children. */
  dependentHunger: (person: Person) => number;
  /**
   * Somebody this person last saw starving, while the sighting is fresh
   * (M15 phase 20); see `Person.starvingSeen`.
   */
  starvingSeen?: (person: Person) => Person['starvingSeen'];
  /** Baseline nutrition consumed by one person over seven days. */
  weeklyFoodNeedPerPerson: number;
  /**
   * Who leads each band, so that standing with the person who leads yours is
   * something anybody can want rather than something only `BandSystem` knows.
   *
   * `BandSystem.chiefByBand` itself, handed straight in rather than copied:
   * `Band.chiefId` is written at the same moment and two readings of who leads
   * a band is one too many.
   */
  chiefByBand: ReadonlyMap<number, number>;
  /** Each band's temple store, M15 phase 38b. Optional for hand-built contexts. */
  templeByBand?: ReadonlyMap<number, number>;
  /** How deep the snow lies right now, and whether that is allowed to hide
   * anything — see `Snow.ts` and `Simulation.isBuried`. */
  snowDepth: number;
  snowBuries: boolean;
  /** For `store`'s hoarding term: which building a person's own household calls home. */
  householdsById: ReadonlyMap<number, Household>;
  /** Same-tick peer averages, computed once instead of once per person's score. */
  averageRenownByBand?: ReadonlyMap<number, number>;
  buildingsById: ReadonlyMap<number, Building>;
  motivation: MotivationConfig;
  /** Existing order authority, used to judge a request to help with work. */
  persuasionAuthority?: (sponsor: Person, listener: Person) => number;
  /**
   * Everybody, living or dead, by id.
   *
   * Required. It was optional from M12 until M15 phase 11d, and `Simulation`
   * never passed it, so every reader here quietly saw an empty world: a
   * child never anchored to its carer, a parent never had their reach cut to
   * `parentReach`, a heap's owner was never found, and the chief's larder
   * never knew who the chief was. Nothing threw, and each of those features
   * was measured as if it were running. A lookup table the scorer cannot work
   * without is not optional.
   */
  peopleById: ReadonlyMap<number, Person>;
  childhood: ChildhoodConfig;
  /** For `mayUse`'s reading of how two bands currently stand. */
  bandRelations: BandRelations;
  /**
   * `sabotage`'s candidates, already filtered and grouped by owner —
   * `Simulation.sabotageCandidatesByBand`'s own comment explains why this is
   * computed once per tick rather than once per person.
   */
  sabotageCandidatesByBand: ReadonlyMap<number, Building[]>;
  /**
   * Each founding band's camp, for M11 phase 14's readers of fear: how far a
   * frightened person will range from it, and which way they drift back.
   * Optional so that a test building a context by hand need not invent a
   * camp; absent, fear has nowhere to pull anybody toward.
   */
  homes?: ReadonlyMap<number, { x: number; y: number }>;
}

export interface ScoredAction {
  id: string;
  score: number;
}

/** Last think's score table, for the inspector. Not part of simulation state. */
export const lastScores = new Map<number, ScoredAction[]>();
/** Last scored motive pressures, for `why` and the inspector. Not simulation state. */
export const lastDrives = new Map<number, DrivePressures>();

interface FoundTargets {
  immediateDefence: ScoredAction | null;
  water: { x: number; y: number } | null;
  foodToEat: string | null;
  garmentItem: string | null;
  garmentMendingItem: string | null;
  garmentMendingUnitId: string | null;
  garmentMendingMethod: GarmentMendingMethod | null;
  hideDressingItem: string | null;
  hideDressingUnitId: string | null;
  torchItem: string | null;
  furnitureItem: string | null;
  furnitureHome: Building | null;
  /** Household home whose fireplace materials this gather trip is for. */
  fireplaceGatherHome: Building | null;
  fireplaceGatherItem: string | null;
  fireplaceGatherCount: number | null;
  furnitureRecipe: string | null;
  waterQuestionPeer: Person | null;
  explorePoint: { x: number; y: number } | null;
  waterExplorePoint: { x: number; y: number } | null;
  bringFoodPoint: { x: number; y: number } | null;
  foodNode: ResourceNode | null;
  pickupPile: ItemPile | null;
  pickupItem: string | null;
  quarry: Animal | null;
  matNode: ResourceNode | null;
  /** Tall grass to cut for a site that wants thatch, M15 phase 23b. */
  grassSpot: { x: number; y: number } | null;
  /** Ground beside the camp to set a fruit tree in, M15 phase 24. */
  plantSpot: { x: number; y: number } | null;
  site: Building | null;
  shelter: Building | null;
  restShelter: Building | null;
  restFurniture: Building | null;
  fruitTree: Tree | null;
  fellTree: Tree | null;
  storeTarget: Building | null;
  storeItemId: string | null;
  storeItemCount: number | null;
  pantryUnload: boolean;
  larderTarget: Building | null;
  /** A household fat store selected specifically to keep its lamp lit. */
  lampFatStore: Building | null;
  takeItemId: string | null;
  takeItemCount: number | null;
  lampToRefuel: Building | null;
  /** Whose building a `sabotage` is aimed at — M11 phase 11b. */
  sabotageTarget: Building | null;
  companion: Person | null;
  suitor: Person | null;
  /** A willing training partner for `spar`. See the scorer for why it is same-band only. */
  sparPartner: Person | null;
  student: Person | null;
  /** The child a `teach_child` is aimed at. See the scorer for why it is separate. */
  childPupil: Person | null;
  /** Whoever an `ask` would be addressed to: the teacher, not the pupil. */
  mentor: Person | null;
  colleague: Person | null;
  /**
   * Whoever a `steal` or a `threaten` is aimed at: the one carrying something.
   *
   * Separate from `foe` since M11 phase 2c, and it had to be. Both were read
   * off this one field, and `steal` writes it unconditionally while the old
   * `attack` line wrote it only `if (!victim)` — so somebody who had both a
   * laden neighbour and a hated one in sight scored `attack` against the enemy
   * and then swung at the neighbour. The grudge that justified the blow and the
   * person who received it were two different people.
   */
  victim: Person | null;
  /** Whoever an `attack` is aimed at. Never merged with `victim`; see above. */
  foe: Person | null;
  /** Which route chose `foe` — revenge, predation, territory or caught. Telemetry only. */
  attackRoute: string;
  /**
   * The outsider a `warn` is aimed at, M11 phase 14b. Its own field rather
   * than `foe`, because the revenge and predation routes overwrite `foe`
   * after the territorial one has chosen, and a warning must go to the person
   * it was scored against.
   */
  intruder: Person | null;
  /** One of this person's own people a `restrain` is aimed at, M11 phase 15b. */
  restrainee: Person | null;
  /** A chosen kin-protection route, for separate health-report telemetry. */
  kinDefence: string;
  /** A child of the band a `correct` is aimed at. See `Restraint.ts`. */
  correctee: Person | null;
  /** Whoever a `make_amends` goes to, M12 phase 2a. See `Amends.ts`. */
  amendsTo: Person | null;
  /** The chief a `complain` goes to, and whoever a `parley` is put to — M12 phase 2b. */
  complainTo: Person | null;
  parleyWith: Person | null;
  /** A rival chosen for the fear-driven peace offering, M15 phase 8. */
  peaceWith: Person | null;
  /** Whoever an `answer_call` goes to, M11 phase 15b.4. */
  helpCallerTarget: Person | null;
  /** Somebody held by one of this person's own, for a `bind`, M11 phase 15c. */
  bindTarget: Person | null;
  /** Where on the band's ground a guard's `patrol` goes next, M11 phase 15e. */
  patrolPoint: { x: number; y: number } | null;
  /** Where the body was found, for an `investigate`, M11 phase 16d. */
  investigatePoint: { x: number; y: number } | null;
  /** The body a killer means to hide, for a `drag` or a `dismember`. */
  concealCorpse: Corpse | null;
  /** Who a `gift` goes to, and what, M11 phase 17a. */
  giftee: Person | null;
  /** The store a `feast` is held from, and the host an `attend` goes to — M15 phase 38a. */
  feastStore: Building | null;
  feastHost: Person | null;
  giftItem: string | null;
  beneficiary: Person | null;
  /** Another child to play with, M15 phase 20. */
  playmate: Person | null;
  /** The mother's hungry infant, for urgent nursing. */
  nursingChild: Person | null;
  /**
   * Who a `trade` is aimed at. Not merged with `beneficiary`: `give` and
   * `trade` can both be scored in the same tick, toward different people —
   * one need-driven, one not — and `setup` must send `trade` to the partner
   * it was actually scored against.
   */
  tradePartner: Person | null;
  fleeFrom: Person | null;
  /** Where a `flee` runs to, found while scoring — `escapeFrom`. */
  fleePoint: { x: number; y: number } | null;
  /** Which entry of `RECIPES` a chosen `craft` would make. */
  recipe: string | null;
  /** The station a `craft` is to be done at, for the recipes that need one. */
  craftStation: Building | null;
  /** The plot a `sow` or a `reap` is aimed at. One field, two different verbs. */
  fieldTarget: Building | null;
  /** The record a chosen `read` is aimed at. */
  record: Inscription | null;
  /** A half-cut record a chosen `inscribe` should go and finish. */
  unfinished: Inscription | null;
  /** Who a `tend` is aimed at, and which beast a `tame` is coaxing. */
  patient: Person | null;
  strayAnimal: Animal | null;
  /**
   * Who a `slander` or a `praise` is *about*. The listener is `companion`,
   * the same person `talk` would have gone to — see the scorer for why
   * sharing that pick is deliberate rather than a shortcut. Two fields
   * because both can be scored in the same tick — a person can have grounds
   * for both at once, about two different people.
   */
  slanderSubjectId: number | null;
  praiseSubjectId: number | null;
  proposalListener: Person | null;
  proposalSite: Building | null;
}

/** Match a ground tool only to the kind of work that can use it. */
export function toolOpportunityScore(
  itemId: string,
  needsAxe: boolean,
  needsWeapon: boolean,
  chopScore: number,
  huntScore: number,
  handsForWeapon: 1 | 2,
): number {
  if (AXE_TOOLS.some(tool => tool.item === itemId)) return needsAxe ? chopScore : 0;
  const item = ITEMS[itemId];
  return needsWeapon && item?.weapon && item.hand.hands <= handsForWeapon ? huntScore : 0;
}

/** A drive may retain only an action whose chosen target actually answers it. */



function actionAnswersDrive(drive: CommitmentDrive, action: string, found: FoundTargets, ctx: BrainContext, person: Person): boolean {
  switch (drive) {
    case 'hunger':
      if (action === 'eat') return found.foodToEat !== null && (ITEMS[found.foodToEat]?.nutrition ?? 0) > 0;
      if (action === 'forage') return found.foodNode !== null;
      if (action === 'pick') return found.fruitTree !== null;
      if (action === 'hunt') return found.quarry !== null;
      if (action === 'reap') return found.fieldTarget !== null;
      if (action === 'take') return found.larderTarget !== null;
      if (action === 'store') return found.pantryUnload && found.storeTarget !== null && found.storeItemId !== null;
      if (action === 'pickup') return found.pickupPile !== null && found.pickupItem !== null &&
        (ITEMS[found.pickupItem]?.nutrition ?? 0) > 0;
      if (action === 'bring_food') return found.bringFoodPoint !== null && carriesEdibleFood(person);
      if (action === 'feed' || action === 'give') return found.beneficiary !== null && carriesEdibleFood(person);
      return false;
    case 'thirst':
      if (action === 'drink') return found.water !== null;
      if (action === 'ask_water') return found.waterQuestionPeer !== null;
      if (action === 'explore') return found.waterExplorePoint !== null;
      return action === 'eat' && found.foodToEat !== null &&
        hydrationOf(found.foodToEat, ctx.world.waterKind !== undefined) > 0;
    case 'rest': return action === 'sleep' || action === 'rest';
    case 'warmth':
      if (action === 'shelter') return found.shelter !== null;
      if (action === 'gather_for_site') return found.fireplaceGatherHome !== null &&
        found.fireplaceGatherItem !== null;
      if (action === 'craft') return found.recipe === 'fireplace';
      return action === 'place_furniture' && found.furnitureItem === 'fireplace' &&
        found.furnitureHome !== null;
    case 'company':
      if (action === 'talk') return found.companion !== null;
      if (action === 'court') return found.suitor !== null;
      if (action === 'propose') return found.proposalListener !== null;
      if (action === 'romp') return found.playmate !== null;
      if (action === 'attend') return found.feastHost !== null;
      return false;
    case 'home': return action === 'go_home' || action === 'wander';
    case 'safety': return action === 'flee' && found.fleePoint !== null;
  }
}

function protectedNeedAction(action: string, found: FoundTargets, person: Person): boolean {
  return (action === 'nurse' && found.nursingChild !== null) ||
    ((action === 'feed' || action === 'give') && found.beneficiary !== null && carriesEdibleFood(person)) ||
    (action === 'bring_food' && found.bringFoodPoint !== null && carriesEdibleFood(person)) ||
    (action === 'answer_call' && found.helpCallerTarget !== null) ||
    (action === 'flee' && found.fleePoint !== null) ||
    (action === 'attack' && found.foe !== null);
}

function effectiveDriversForAction(action: string, found: FoundTargets, ctx: BrainContext, person: Person): CommitmentDrive[] {
  return COMMITMENT_DRIVES.filter(drive => actionAnswersDrive(drive, action, found, ctx, person));
}
function commitmentGoalOf(person: Person): string {
  return commitmentGoal(person.action, person);
}

/**
 * Urgency curve. Squaring makes low needs nearly ignorable and high needs
 * overwhelming, which is what stops people from constantly interrupting useful
 * work to top off a need that is only at 30.
 */
/**
 * Ticks before a person will strike up a conversation with the same neighbour.
 *
 * No longer one number. It was 500 flat, chosen when every conversation in the
 * game cost forty-five ticks and answered loneliness outright; with the rungs
 * of `Conversation.ts` the same figure meant a band could nod at each other
 * once a fortnight and never climb off the bottom rung — familiarity never
 * reached `chat`, so no story was ever passed on and the gossip channel closed
 * altogether. How soon you can say something to somebody again depends on what
 * you last said to them, so the gate is the rung's own cooldown: a greeting is
 * repeatable within the hour, an evening is not.
 */
function talkGate(rel: Relationship, tick: number): number {
  return CONVERSATION_MODES[chooseMode(rel, tick)].cooldown;
}

/**
 * The pull toward one's own people, and toward whoever leads them.
 *
 * Note 2: the owner wanted a reason to cultivate a relationship with the tribe
 * and its leader, and there was none. Every social scorer read `opinion`, which
 * is a fact about two individuals — so a band was a set of people who happened
 * to share a camp, and its chief was somebody the band system elected daily and
 * nobody had any reason to go and talk to.
 *
 * Loyalty is what turns belonging into a motive, and grievance is what undoes
 * it: the account is `grievance * (1 - loyalty)`, exactly the `defiance` figure
 * `BandSystem.considerRebellion` already spends when somebody refuses their
 * chief, leaves over him, or challenges him outright. One account, so that a
 * person on the edge of walking out is visibly the same person who has stopped
 * seeking him out — rather than two unrelated numbers that happen to point the
 * same way.
 *
 * The chief's figure is not much larger than a bandmate's. It is a reason to
 * cross the camp, not a reason to do nothing else: a band where everybody
 * queues to talk to the chief is a court, and this is a stone age.
 */
/** Status is a nudge toward friendly practice, not a reason to spar all day. */
const STATUS_READER_PULL = 0.0001;
const STATUS_SPAR_PULL = 0.00001;

/** Relative household standing, softened by the person's recent public deeds. */
function statusPull(person: Person, ctx: BrainContext): number {
  const household = person.householdId === null ? null : ctx.householdsById.get(person.householdId) ?? null;
  const average = ctx.averageRenownByBand?.get(person.bandId) ?? averageRenown(person.bandId, ctx.householdsById);
  return statusPressure(person, household, average) * sensitivity(person, 'status');
}

/** A low belonging mood creates a modest pull toward one's own people. */
function belongingNeed(person: Person): number {
  const pressure = Math.max(0, Math.min(1, -person.mood.belonging / 60));
  return pressure * sensitivity(person, 'belonging');
}

/**
 * How much a hunt is worth, before the odds and the size of the animal.
 *
 * Tuned against the score table rather than by feel. Below about 6 nothing in
 * the world ever hunts at all — berry bushes outnumber animals six to one, so
 * they are always nearer, and proximity alone settled every comparison. Around
 * 9, hunting tops the table for roughly one think in forty, which is a band
 * that eats meat sometimes and does not abandon the bushes.
 */
const HUNT_APPETITE = 9;

/**
 * How much a trip to the store is worth, before distance and stock.
 *
 * Above `forage`'s 1.6 on purpose: a stocked pit is a certainty and a bush is a
 * walk and a gamble, and in winter the bushes are not regrowing at all.
 */
const TAKE_APPETITE = 4.2;

/** Items in a store above which it is fully worth crossing the camp for. */
const LARDER_WORTH_THE_WALK = 40;

/**
 * The least nourishing fruit that existed before M8.1 hung acorns on the oak.
 *
 * Used as the divisor in `worthRatio`, so that every fruit the game already had
 * scores exactly as it did and only the inedible ones are discounted. See the
 * note there — the whole reason for the constant is that it makes a change to
 * the commonest tree on the island invisible to every world that cannot grind.
 */
const LEANEST_FRUIT = 13;

/**
 * How hurt somebody has to be before anyone will sit with them.
 *
 * Not 100. `needs.recoveryRate` mends a scratch on its own in a few hundred
 * ticks, and a healer who downs tools for every graze is a healer who never
 * forages — the same reasoning the larder floor uses about walking to a store
 * that holds one berry.
 */
const TEND_WORTH_IT = 80;
/** How many herbs somebody who tends the sick tries to keep by them (21d). */
const HERB_STOCK = 4;

/**
 * How full a trap has to be before anybody walks out to it, 0-1.
 *
 * Not zero, because a trap holding one fish is a walk for one fish, and not one,
 * because a trap that has to be brimming is a trap that spends its life full and
 * catching nothing.
 */
const TRAP_WORTH_A_ROUND = 0.4;

/**
 * What emptying a full trap is worth to somebody who is not hungry.
 *
 * Sits between storing (0.35) and the pull of an actual appetite, because that
 * is what it is: a chore worth more than tidying a pit and less than a meal.
 * Traps are the only thing in the game that produces while nobody watches, and
 * they are also the only thing that stops producing when nobody comes.
 */
const TRAP_ROUND = 1.1;

/** Nutrition a person keeps for themselves before giving any away. */
const GIVING_RESERVE = 90;
/** Food kept in hand when banking surplus with bare hands. */
const HAND_FOOD_RESERVE = 20;

/**
 * How many tiles of extra walk a fully greedy person will accept to store at
 * their own household's home rather than the nearest band store.
 *
 * M11 phase 6b: the commit that makes `Household.homeBuildingId` matter
 * rather than merely exist. Without this term every store is interchangeable
 * and wealth comes out identically distributed across every household in the
 * band, which is a phase about inequality shipping with nothing that produces
 * any. Scaled by `greed` the same way the willingness to store at all already
 * is, so the two pull in the direction the trait's name promises: a greedy
 * person is not just reluctant to give food to the band, they would rather
 * carry it a little further and keep it where only their own family can draw
 * on it.
 */
const HOARD_PULL = 8;
/** A reserve should bias routine storage without deciding a band-wide raid's fate. */
const POSSESSION_PULL_SCALE = 0.75;

/** Food reserve across a person's household, compared with seven days of need. */
function possessionPull(person: Person, ctx: BrainContext): number {
  const household = person.householdId === null ? null : ctx.householdsById.get(person.householdId) ?? null;
  const members = household?.memberIds
    .map(id => ctx.peopleById?.get(id))
    .filter((member): member is Person => !!member?.alive) ?? [];
  if (!members.some(member => member.id === person.id)) members.push(person);

  let carriedNutrition = 0;
  for (const member of members) {
    for (const [itemId, count] of member.inventory.entries()) {
      carriedNutrition += (ITEMS[itemId]?.nutrition ?? 0) * count;
    }
  }
  const home = household?.homeBuildingId === null || household?.homeBuildingId === undefined
    ? undefined : ctx.buildingsById.get(household.homeBuildingId);
  let storedNutrition = 0;
  if (home) {
    for (const [itemId, count] of home.store.entries()) {
      storedNutrition += (ITEMS[itemId]?.nutrition ?? 0) * count;
    }
  }
  return possessionPressure(carriedNutrition, storedNutrition,
    ctx.weeklyFoodNeedPerPerson * members.length) * sensitivity(person, 'possession');
}

/**
 * The same, for one's own small children. Far lower, deliberately.
 *
 * A day's food held back before being generous with a neighbour is prudence.
 * The same reserve applied to a hungry two-year-old of your own household is
 * how a band fails to raise a second generation.
 */
const DEPENDANT_RESERVE = 15;

/**
 * The base of a parent's `feed` score, M15 phase 20: above the most a hungry
 * parent's own `eat` can reach (3.2 at full hunger, plus the variety term),
 * so that the owner's "parents feed the child first" holds at every hunger.
 */
const PARENT_FEEDS_FIRST = 3.6;

/**
 * The base of `feed` for somebody cared for and seen starving, M15 phase 20:
 * below `PARENT_FEEDS_FIRST`, and with the need term above a feeder's own
 * `eat` at the same hunger, so a hungry husband feeds his starving wife.
 */
const STARVING_FEED = 2.2;
/** The base of `bring_food`: walking back with food to somebody left starving. */
const BRING_FOOD = 1.6;

/**
 * What a child under `childhood.forageYears` may do, M15 phase 20. The owner:
 * at that age children only play, and they cannot get food for themselves.
 * `explore` and `ask_water` stay out: a lost toddler looking for water is the
 * thing the anchor to their carer exists to prevent.
 */
const YOUNG_CHILD_ACTIONS: ReadonlySet<string> = new Set([
  'romp', 'eat', 'drink', 'go_home', 'rest', 'sleep', 'shelter', 'flee', 'talk', 'idle', 'wander',
]);

/**
 * The verbs `industriousness` pulls away from.
 *
 * Named sets rather than a flag on each `add` call because the scorer has two
 * dozen terms and a per-call argument would have been forgotten at half of
 * them. Social verbs are in neither: wanting to work is not the same as being
 * unsociable, and folding the two together made industrious people into
 * hermits, which then suppressed both teaching and courtship. The other half of
 * the pair, `WORK_ACTIONS`, moved to `Job.ts` when `SocialSystem` gained a
 * second use for it.
 *
 * `ponder`, `reflect` and `discuss` are in neither set, for the reason the
 * social verbs are not: wanting to be *working* is not the same as wanting to
 * think, and an industrious person who would not sit down with a problem is a
 * worse caricature than the one this trait already risks. `reflect` is the
 * closest call of the three — it looks like doing nothing — but an
 * industriousness penalty on it would mean the hardest workers are the people
 * ideas never occur to, which is a claim about the world nobody made.
 * `prototype` is work — it is a person building a thing out of materials — and
 * is weighted as such.
 */
const IDLE_ACTIONS = new Set(['rest', 'wander']);

/** The ways of finding one's own food, which a soldier fed by the temple leaves to others. */
const FOOD_GETTING = new Set(['forage', 'pick', 'hunt']);

/**
 * How much a settled job leans someone toward its own work and away from
 * everyone else's.
 *
 * A smaller pair measured as "close to 1" only shifted `jobs-bias-work`'s
 * margin a few points either side of zero on `crowded` and `harsh-winter` —
 * both scenarios where survival stress and the chief's own `directWork`
 * orders already crowd the action distribution, so a gentle lean was noise
 * beside them. This is the value that held a positive margin across every
 * scenario in `sim:check:all` while leaving `ai-uses-many-actions`'
 * distribution intact — a forager who is starving still eats first, and a
 * hunter still helps build in a hard winter.
 */
/**
 * How worn a plot has to be before anybody thinks of spreading compost on it.
 *
 * As a share of what the same ground carries untouched — the same statistic the
 * panel shows and `isGroundSpent` judges on, so "in good heart" means one thing
 * in this game and not three. At 0.97 a plot is worth dressing as soon as it
 * has given one harvest, which is what a farmer would actually do.
 */
const COMPOST_WANTED = 0.97;

/**
 * The ceiling on preying upon somebody weaker, and it is low on purpose.
 *
 * Revenge is scored from `grudge * grudge * boldness * (0.5 + aggression *
 * 2.5)`, which reaches roughly 3 for a furious, well-matched aggressor.
 * Predation's own terms already cost it an order of magnitude before this is
 * applied — squared helplessness, a nerve term half the population fails, and
 * a privacy divisor — and this holds what is left well under a hungry person's
 * reasons to go and find food instead.
 *
 * The number to watch when changing it is not how often anybody fights. It is
 * the age distribution of the dead: this route aims itself at children and
 * elders by construction, so a value that is too high shows up first as a world
 * that has stopped having old people in it.
 *
 * **Swept, because the window turned out to be narrow.** Murders over one run,
 * and people alive at the end against the peak:
 *
 *     value   lean                century
 *     none    43/46,  0 murders   64/64,  2 murders
 *     0.55    35/46,  0           -
 *     0.9     43/46,  0           59/59,  7
 *     1.3     41/45,  0           50/50, 14
 *     1.8     33/48,  5           25/35, 23
 *     3       27/43, 25           -
 *     10       4/37, 42           -
 *
 * Between "never fires once" and "the band consumes itself" there is less than
 * a factor of four, which is the same cliff the revenge route's own comment
 * describes from the other side. Above about 1.3 the feedback loop takes over:
 * a killing gives every onlooker a grudge, the grudges feed the *revenge*
 * route, and the revenge route needs no defenceless target at all.
 *
 * One property worth keeping, because it was not designed and is better than
 * what was: **`lean` sees no murders at all until 1.8, while the comfortable
 * `century` sees seven at 0.9.** Predation is leisure, not desperation — a
 * hungry person goes and forages, because `hunger` outscores this by a wide
 * margin. Scarcity in this world produces theft; it is *ease* that produces
 * predators.
 *
 * **0.7 rather than 0.9, and the twenty-seed cohort is why.** The two buy the
 * same violence — seven murders on `century` and 59 alive of a peak of 59,
 * identically — but one of them is nearly free and the other is not:
 *
 *                        none     0.7      0.9
 *     mean survival     100.0%   99.9%    98.3%
 *     technologies       11.8    11.8     11.4
 *     past the roots     11.1    10.4      9.7
 *     taught            674.6   671.0    608.3
 *
 * A tenth of all teaching in the world is not a price worth paying for
 * violence that 0.7 already supplies. Anyone raising this should check the
 * transmission column before the death count: it moves first, and it moves
 * because teaching needs somebody with years to be taught.
 */
const PREDATION = 0.7;

/**
 * The verbs `ActionSystem.interruption` can end on the tick after they begin,
 * for a need past the working line or a blow, and that answer no need of
 * their own — so a scorer that offered them then would watch them stop and
 * offer them again. Every work verb already asks `pressedByNeed` on its own
 * route, with the need it answers exempted; these never did. M12 phase 2c.
 */
/**
 * `escapeFrom`'s fan: straight away first, then ever wider either side, up to
 * a right angle and a little past it — running *across* an attacker's path is
 * still running, and running toward them is not.
 */
const ESCAPE_TURNS = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.1, -2.1];
const ESCAPE_DISTANCES = [14, 10, 7, 4];

const CUT_OFF_AT_ONCE: ReadonlySet<string> = new Set([
  'talk', 'warn', 'threaten', 'slander', 'praise', 'correct', 'make_amends', 'complain', 'parley',
]);
/**
 * Everything else `ActionSystem.interruptSocialWork` stops on its first tick
 * for a need past the working line, M15 phase 11d.
 *
 * `CUT_OFF_AT_ONCE` was written for conversation and its comment tells the
 * story: chosen, cut off, chosen again, while the person stood there thirsty.
 * The same loop ran through every other verb on that path. Measured on three
 * `lean` seeds: 24,827 spars, 2,805 requests to be taught, 2,637 lessons,
 * 903 courtships and 887 discussions were each started and cut off by the
 * need the chooser was already past, and `spar` was a tenth of every adult's
 * waking time in a world where adults were dying of hunger at one in a
 * hundred a day. Kept apart from `CUT_OFF_AT_ONCE` only because that set also
 * applies to somebody being hit, and these need not.
 */
const CUT_OFF_BY_NEED: ReadonlySet<string> = new Set([
  'spar', 'teach', 'ask', 'court', 'discuss',
]);
/** Routes whose value is lost if the scorer replaces them before arrival. */
/** A crying baby's pull on the woman who would nurse it, per unit of cry. */
const NURSE_OWN = 1.6;
const NURSE_OTHER = 1.1;

const ROUTE_COMMIT_ACTIONS: ReadonlySet<string> = new Set(['drink', 'take', 'store', 'go_home', 'refuel_lamp']);

/**
 * How recently somebody must have hit this person for hitting back to be
 * self-defence rather than revenge, in ticks — a few exchanges of blows
 * (`ATTACK_WINDUP` apart), not a day. And the grudge self-defence is treated
 * as carrying, whatever opinion says: just past the revenge gate, so the blow
 * is weighed by boldness like any other but is never refused for want of a
 * grievance. The owner's note of 2026-09-24.
 */
const SELF_DEFENCE_WINDOW = 30;
const SELF_DEFENCE_GRUDGE = 0.7;

/**
 * How much dread of somebody holds back a blow nursed against them. At full
 * dread a grudge is worth under a third of its weight: the man who broke your
 * arm is the man you do not go looking for.
 */
const DREAD_BRAKE = 0.7;

/**
 * How defenceless somebody has to look before predation is considered at all.
 *
 * A hard floor rather than a smooth falloff, because the thing being modelled
 * is a decision a person makes about somebody in front of them — "they could
 * not stop me" — and a smooth curve turns that into a faint, permanent
 * inclination to hurt everybody slightly weaker, which is a different and much
 * worse world.
 */
const PREY_AT = 0.45;

const JOB_BIAS_UP = 1.3;
const JOB_BIAS_DOWN = 0.85;

// #234: isolated opt-in target experiment. This is not a new arbitration,
// source lookup, water authority or production default.
const coveredWellTargetWorlds = new WeakSet<World>();
export function setExperimentalCoveredWellTarget(world: World, enabled: boolean): void {
  if (enabled) coveredWellTargetWorlds.add(world);
  else coveredWellTargetWorlds.delete(world);
}

function canUseCoveredWellTarget(person: Person, water: { x: number; y: number }, ctx: BrainContext): boolean {
  return coveredWellTargetWorlds.has(ctx.world) &&
    !person.isPlayer && !person.isChild && person.order === null &&
    person.distanceTo(water) <= ctx.sightRadius &&
    ctx.buildings.some(well => operationalWell(well) &&
      well.centerX === water.x && well.centerY === water.y && well.contains(person.x, person.y, 2)) &&
    ctx.buildings.some(home => home.complete && !home.ruined && home.def.shelter > 0 &&
      houseInteriorContains(home, person.x, person.y));
}

export class Brain {
  // Experiment-only, opt-in on the isolated Brain instance. Not game config,
  // checkpoint data or an observer-controlled decision. The normal default
  // and all production callers remain legacy until owner review.
  private experimentalAdmission: ExperimentalAdmissionPolicy = 'legacy';
  private experimentalArbitration: ExperimentalArbitrationPolicy = 'dominant';
  setExperimentalArbitrationPolicy(policy: ExperimentalArbitrationPolicy): void {
    this.experimentalArbitration = policy;
  }
  setExperimentalEntryPolicy(policy: ExperimentalAdmissionPolicy): void {
    this.experimentalAdmission = policy;
  }
  private readonly knownNodeCandidates: { node: ResourceNode; amount: number | null }[] = [];
  private readonly nearbyPiles: ItemPile[] = [];
  private readonly knownNodeIds = new Set<number>();
  private readonly rememberedNodeTargets = new Set<number>();
  private readonly toldNodeTargets = new Set<number>();
  private knownNodeCandidatesFor: number | null = null;
  /** Reused for point lookups around one remembered node at a time. */
  /**
   * Chooses and sets up an action. Returns the chosen action id.
   *
   * `allowed`, when given, restricts the choice to those verbs and returns
   * **null** rather than falling back to `wander` when none of them scored.
   * That distinction is the whole reason the parameter exists: it is how the
   * player's character in `urgent` autonomy goes to the water without also
   * wandering off whenever there is no water — see `sim/ai/Autonomy.ts`. A
   * filtered call that found nothing has left the person exactly as it found
   * them, and the caller is the one that knows what to say about it.
   */
  think(person: Person, ctx: BrainContext, allowed?: ReadonlySet<string>): string | null {
    const trace = decisionTraceFor(person);
    const entryChecks: EntryGateObservation[] | undefined = trace ? [] : undefined;
    const answeringAssailant = telemetry.isEnabled() && assailantOf(
      person, id => ctx.peopleById?.get(id), ctx.time.tick,
    ) !== null;
    const attention = activeDiscoveryAudit?.researchAttention;
    let selection: ResearchSelection | undefined;
    const recordDecision = (action: string | null): string | null => {
      if (answeringAssailant) recordUnderAttackDecision(action);
      trace?.finish(person);
      return action;
    };
    const { scores, found } = this.score(person, ctx,
      attention && !person.isChild && person.ideas.length > 0
        ? value => { selection = value; } : undefined,
      entryChecks ? value => { entryChecks.push(value); } : undefined);
    // `score` sorts descending and only keeps positive scores, so the best
    // thing this person is inclined to do is at the front of whichever list
    // survives the filter — and the filtered list is still sorted, which is
    // what `chooseAmongBest` needs.
    //
    // The filter allocates, so it only runs when there is one: an unrestricted
    // think is by far the common case and walks the original array.
    const permittedPool = allowed ? scores.filter(s => allowed.has(s.id)) : scores;
    const enforceEntry = bodyAdmissionApplies(this.experimentalAdmission, person, allowed !== undefined);
    // Evaluate once, using the same body predicate as actual continuation.
    // The observer receives the very results used by admission, never a rescore.
    const bodyChecks = enforceEntry || entryChecks ? assessBodyEntry(scores, person.needs, !!person.order,
      ctx.motivation.nightSleep, ctx.time.dayFraction ?? (ctx.time.isNight ? 0 : 0.5),
      ctx.needs.circadianAmplitude, enforceEntry,
      this.experimentalAdmission === 'thirst_gate' ? 'thirsty' : undefined) : undefined;
    if (entryChecks && bodyChecks) entryChecks.push(...bodyChecks);
    const pool = enforceEntry && bodyChecks ? admitBodyRows(permittedPool, bodyChecks) : permittedPool;
    const entryPressure = ctx.commitmentEntryPressure ?? DEFAULT_CONFIG.ai.commitmentEntryPressure;
    const tieMargin = ctx.commitmentTieMargin ?? DEFAULT_CONFIG.ai.commitmentTieMargin;
    const pressures = lastDrives.get(person.id);
    let decisionPool = pool;
    let preferredDrive: CommitmentDrive | null = null;
    const arbitrationPolicy = arbitrationPolicyFor(this.experimentalArbitration, enforceEntry);
    let competingDrives: CommitmentDrive[] | null = null;
    let jointNeedPool: ScoredAction[] | null = null;
    const rngBeforeArbitration = trace ? ctx.choiceRng.getState() : null;
    const observeDecision = (action: string | null, source: DecisionSource,
      chosenRow: ScoredAction | undefined, rngBeforeChoice: readonly number[] | null) => {
      trace?.record({
        person, tick: ctx.time.tick, scores, permitted: permittedPool, admitted: pool, final: decisionPool, allowed,
        admissionPolicy: enforceEntry ? this.experimentalAdmission : 'legacy',
        arbitrationPolicy, competingDrives, jointNeedPool,
        pressures, preferredDrive, chosen: action, chosenRow, source,
        rngBeforeArbitration, rngBeforeChoice, rngAfterSelection: ctx.choiceRng.getState(),
        entryChecks: entryChecks ?? [],
        offers: {
          water: found.water, food: found.foodToEat, foodNodeId: found.foodNode?.id ?? null,
          fruitTreeId: found.fruitTree?.id ?? null, pickupPileId: found.pickupPile?.id ?? null,
          pickupItem: found.pickupItem, larderId: found.larderTarget?.id ?? null,
          takeItem: found.takeItemId, takeCount: found.takeItemCount,
          shelterId: found.shelter?.id ?? null, restShelterId: found.restShelter?.id ?? null,
          restFurnitureId: found.restFurniture?.id ?? null, quarryId: found.quarry?.id ?? null,
          recipe: found.recipe, beneficiaryId: found.beneficiary?.id ?? null,
          nursingChildId: found.nursingChild?.id ?? null, waterQuestionPeerId: found.waterQuestionPeer?.id ?? null,
          explore: found.explorePoint, waterExplore: found.waterExplorePoint,
        },
      });
      if (telemetry.isEnabled()) {
        observeFoodDecision(person, found, scores, permittedPool, decisionPool, action,
          ctx.world.waterKind !== undefined, allowed !== undefined);
      }
      if (attention && selection) {
        attention.observeDecision(person, selection, scores, permittedPool, decisionPool, action);
        // Observe actual choices only, before setup changes targets. A matching
        // material errand is an incidental match, not inferred research intent.
        activeDiscoveryAudit?.researchSupply.observeDecision(person, () => localSupplyProbe(
          person, ctx, !pressedByNeed(person, ctx.needs.workLimits),
          action === 'gather' || action === 'gather_for_site' ? found.matNode?.itemId ?? null :
          action === 'forage' ? found.foodNode?.itemId ?? null :
          action === 'pickup' ? found.pickupItem :
          action === 'take' ? found.takeItemId :
          action === 'cut_grass' && found.grassSpot ? 'thatch' : null,
        ));
      }
    };
    const saveCommitment = (action: string) => {
      if (person.isPlayer || allowed || person.order !== null || person.targetX === null || person.targetY === null) {
        person.commitment = null;
        return;
      }
      const effective = effectiveDriversForAction(action, found, ctx, person);
      let drive: CommitmentDrive | null = effective[0] ?? null;
      for (const candidate of effective) {
        if (drive === null || pressures![candidate] > pressures![drive]) drive = candidate;
        else if (pressures![candidate] === pressures![drive] && ctx.choiceRng.next() < 0.5) drive = candidate;
      }
      if (preferredDrive !== null && effective.includes(preferredDrive)) drive = preferredDrive;
      let baselinePressure = pressures
        ? Math.max(...COMMITMENT_DRIVES.map(id => pressures[id])) : 0;
      // Care routes answer a hunger somebody else is carrying. Anchor them to
      // that visible or remembered need, rather than the traveller's own low
      // hunger, so ordinary company pressure cannot turn them back mid-trip.
      const careHunger = action === 'bring_food' ? ctx.starvingSeen?.(person)?.hunger ?? null
        : (action === 'feed' || action === 'give') ? found.beneficiary?.needs.hunger ?? null : null;
      if (careHunger !== null && carriesEdibleFood(person)) {
        drive = null;
        baselinePressure = Math.max(baselinePressure, urgencyCurve(careHunger));
      }
      person.commitment = { action: person.action, drive, baselinePressure, goal: commitmentGoalOf(person) };
    };
    // Reader lists are an outer filter only. Confirm that the selected target
    // actually serves the drive, so meat can never be a thirst commitment.
    if (arbitrationPolicy !== 'dominant' && pressures) {
      const competition = competingDriveRows(arbitrationPolicy, pool, pressures, entryPressure,
        (drive, action) => actionAnswersDrive(drive, action, found, ctx, person),
        action => protectedNeedAction(action, found, person));
      decisionPool = competition.pool;
      competingDrives = competition.eligible;
      jointNeedPool = competition.needPool;
      // The dominant drive now only orients the existing route commitment
      // when the chosen action answers it. It no longer erases competitors.
      // Same seeded tie chooser; no additional pressure in the score.
      preferredDrive = chooseCommitmentDrive(pressures, entryPressure, tieMargin, ctx.choiceRng, competition.eligible);
    } else if (!allowed && !person.isPlayer && pressures) {
      const remaining = COMMITMENT_DRIVES.filter(drive => pressures[drive] >= entryPressure);
      // Only needs with a real, scored answer can steer the trip; if the
      // strongest need has no known candidate, try the next eligible one.
      while (remaining.length) {
        const viable = remaining.filter(drive => pool.some(row =>
          actionsForDrive(drive).includes(row.id) && actionAnswersDrive(drive, row.id, found, ctx, person)));
        const drive = chooseCommitmentDrive(pressures, entryPressure, tieMargin, ctx.choiceRng, viable);
        if (!drive) break;
        const candidates = pool.filter(row =>
          (actionsForDrive(drive).includes(row.id) && actionAnswersDrive(drive, row.id, found, ctx, person)) ||
          protectedNeedAction(row.id, found, person));
        if (candidates.length) {
          decisionPool = candidates;
          preferredDrive = drive;
          break;
        }
        remaining.splice(remaining.indexOf(drive), 1);
      }
    }
    // A route has already paid its travel cost. Keep it while its action is
    // still a valid option, or the next think can send the person back the
    // way they came before they reach either destination. Severe thirst is
    // the escape hatch: when known water is available, it outranks the route
    // home or to the larder immediately. Movement still abandons blocked or
    // invalid targets through ActionSystem, so this is not a permanent lock.
    //
    // A crying baby is the one thing weighed against that hatch rather than
    // under it (owner, 2026-10-01): a mother at thirst 45 whose baby has
    // cried itself to hunger 60 feeds it first, because that is what the two
    // scores say. It used to be moot, since the cry seized her outright.
    // Opt-in comparison only: wider need competition can leave urgent
    // drinking beside the response to an actual blow. Select the scorer's
    // admitted response first, not an arbitrary patrol, fear or feud row.
    const immediateDefence = arbitrationPolicy !== 'dominant' && found.immediateDefence &&
      decisionPool.includes(found.immediateDefence) ? found.immediateDefence : null;
    if (immediateDefence) {
      const chosen = immediateDefence.id;
      observeDecision(chosen, 'immediate_defence', immediateDefence, null);
      this.setup(person, chosen, ctx, found);
      saveCommitment(chosen);
      return recordDecision(chosen);
    }
    const drinkRow = decisionPool.find(row => row.id === 'drink');
    const nurseRow = decisionPool.find(row => row.id === 'nurse');
    const urgentDrink = person.needs.thirst >= ctx.needs.workLimits.thirst &&
      found.water !== null && drinkRow !== undefined && !(nurseRow && nurseRow.score > drinkRow.score);
    // In the paired lab only, an urgent drink must not bypass the winning
    // warmth response by sending an already covered actor to exposed water.
    // A drink that can use the current covered tile retains the old shortcut.
    const retainCover = urgentDrink && arbitrationPolicy !== 'dominant' &&
      coveredWellTargetWorlds.has(ctx.world) && !person.isPlayer && !person.isChild && person.order === null &&
      preferredDrive === 'warmth' && decisionPool[0]?.id === 'shelter' &&
      found.shelter !== null && houseInteriorContains(found.shelter, person.x, person.y) &&
      !houseInteriorContains(found.shelter, found.water!.x, found.water!.y) &&
      !canUseCoveredWellTarget(person, found.water!, ctx);
    if (retainCover) {
      observeDecision('shelter', 'retain_covered_shelter', decisionPool[0], null);
      this.setup(person, 'shelter', ctx, found);
      saveCommitment('shelter');
      return recordDecision('shelter');
    }
    const exploreRow = pool.find(row => row.id === 'explore');
    // The 20-seed lean audit found starving adults with a real forage/eat
    // target repeatedly choosing rest or shelter, which often ended as idle
    // on the same tick. At this pressure, choose the best self-feeding action
    // directly; below it the calibrated scorer still balances meals with rest.
    const urgentFoodRow = !person.isChild && person.needs.hunger >= 70 &&
      person.needs.thirst <= ctx.needs.workLimits.thirst
      ? pool.find(row => row.id !== 'explore' && row.id !== 'feed' && row.id !== 'give' &&
        row.id !== 'bring_food' && actionAnswersDrive('hunger', row.id, found, ctx, person))
      : undefined;
    const restingWouldWin = decisionPool[0] !== undefined &&
      (decisionPool[0].id === 'rest' || decisionPool[0].id === 'sleep' || decisionPool[0].id === 'shelter');
    const urgentFoodAction = urgentFoodRow !== undefined && restingWouldWin &&
      !(nurseRow && nurseRow.score > urgentFoodRow.score);
    // An idle person can still retain a rest commitment from the tick before
    // fatigue recovered. That commitment used to filter out food discovery,
    // even when hunger had stopped work and no food was known. Treat this as
    // the same survival escape hatch as urgent drinking; a crying child whose
    // nursing score is stronger still gets cared for first.
    const urgentFoodExplore = !person.isChild &&
      person.needs.hunger > ctx.needs.workLimits.hunger &&
      person.needs.thirst <= ctx.needs.workLimits.thirst &&
      found.waterExplorePoint === null &&
      !pool.some(row => row.id !== 'explore' && actionAnswersDrive('hunger', row.id, found, ctx, person)) &&
      found.explorePoint !== null && exploreRow !== undefined &&
      !(nurseRow && nurseRow.score > exploreRow.score);
    const continuingRoute = ROUTE_COMMIT_ACTIONS.has(person.action) &&
      person.targetX !== null && person.targetY !== null &&
      decisionPool.some(row => row.id === person.action);
    if (urgentDrink || urgentFoodAction || urgentFoodExplore || continuingRoute) {
      const chosen = urgentDrink ? 'drink' : urgentFoodAction ? urgentFoodRow!.id :
        urgentFoodExplore ? 'explore' : person.action;
      observeDecision(chosen, urgentDrink ? 'urgent_drink' : urgentFoodAction ? 'urgent_food' :
        urgentFoodExplore ? 'urgent_food_explore' : 'continue_route',
        urgentDrink ? drinkRow : urgentFoodAction ? urgentFoodRow : urgentFoodExplore ? exploreRow : undefined, null);
      this.setup(person, chosen, ctx, found);
      saveCommitment(chosen);
      return recordDecision(chosen);
    }
    // At `choiceSpread: 0` this is `pool[0]` and takes no draw, which is why
    // the commit that introduced it was bit-identical. Above 0 it picks among
    // the options within a band of the best — see `core/Choice.ts` for why a
    // band and not a temperature, and for why the draw is here in `think`
    // rather than in `score`.
    const rngBeforeChoice = trace ? ctx.choiceRng.getState() : null;
    const chosenRow = chooseAmongBest(decisionPool, ctx.choiceRng, ctx.choiceSpread);
    // Explicit experiment fallback: preserve the existing unrestricted wander
    // and restricted no-action result. Not a claim that wandering is safe,
    // nor a new permanent suppression when all known offers are refused.
    const chosen = chosenRow?.id ?? (allowed ? null : 'wander');
    observeDecision(chosen, chosenRow ? 'utility_choice' : chosen === null ? 'restricted_no_action' : 'fallback_wander',
      chosenRow, rngBeforeChoice);
    if (chosen === null) return recordDecision(null);
    this.setup(person, chosen, ctx, found);
    saveCommitment(chosen);
    return recordDecision(chosen);
  }

  /**
   * Scores the options without acting on them, and records the table.
   *
   * Split out from `think` for the player: their body is driven by input, not
   * by the scorer, but they are still a person with appetites, and the HUD
   * shows what their character is inclined to do. It also means the debugging
   * surface and the game surface are the same code path, so a score table that
   * looks wrong in play is the same one the tools print.
   */
  score(person: Person, ctx: BrainContext,
    onResearch?: (selection: ResearchSelection) => void,
    onEntryGate?: (check: EntryGateObservation) => void): { scores: ScoredAction[]; found: FoundTargets } {
    const scores: ScoredAction[] = [];
    this.rememberedNodeTargets.clear();
    this.toldNodeTargets.clear();
    const anchorCtx = { world: ctx.world, peopleById: ctx.peopleById ?? new Map(), buildingsById: ctx.buildingsById,
      householdsById: ctx.householdsById, homes: ctx.homes ?? new Map(), motivation: ctx.motivation };
    const anchor = anchorOf(person, anchorCtx);
    const reach = reachOf(person, anchorCtx);
    this.knownNodeCandidatesFor = null;
    const homeCtx = { ...anchorCtx, time: ctx.time, needs: ctx.needs };
    const drive = drivePressures(person, homeCtx);
    const status = statusPull(person, ctx);
    const possession = possessionPull(person, ctx) * POSSESSION_PULL_SCALE;
    // Hysteresis: whatever you are already doing is worth a little more than
    // starting something else. Without this people dither on the spot, walking
    // half way to the water, half way to a bush, and satisfying neither need.
    const current = person.action;
    // Industriousness is appetite for work, not speed at it.
    //
    // It biases the *scorer* and nothing else: it never touches how fast a job
    // actually goes. Work rates set the whole food economy, which is measured
    // across ten seeds rather than in one run, so a trait quietly moving them
    // would not show up until a population collapsed and nobody would know why.
    // Kept to a narrow band for the reason every coefficient here is: they are
    // calibrated against each other, and a wide multiplier on half the verbs
    // would silently disable gates elsewhere.
    const industriousAppetite = purposeAppetite(person);
    const idle = 2 - industriousAppetite;
    // Only `WORK_ACTIONS` are biased by a job. Damping social or research
    // verbs for a hunter would make a job a personality change rather than a
    // work assignment, and eating, drinking and fleeing must never be leaned
    // against by an occupation.
    const job = person.job ? JOBS[person.job] : null;
    // M15 phase 38b: a soldier whose temple has food in it is fed from it, and
    // does not go looking for their own. Measured: with the job bias alone a
    // soldier on `polity` spent a quarter of their samples foraging and
    // carried food three samples in four, so never once went to the temple.
    const rationed = hasTempleRations(person, ctx);
    const add = (id: string, score: number) => {
      if (!actionEnabled(id, ctx.disabledModules)) return;
      const appetite = WORK_ACTIONS.has(id) ? industriousAppetite : IDLE_ACTIONS.has(id) ? idle : 1;
      const jobBias = job && WORK_ACTIONS.has(id)
        ? (job.actions.includes(id) ? JOB_BIAS_UP : JOB_BIAS_DOWN)
        : 1;
      const ration = rationed && FOOD_GETTING.has(id) ? SOLDIER_FORAGE : 1;
      const weighted = (id === current ? score * 1.25 : score) * appetite * jobBias * ration;
      if (weighted > 0) scores.push({ id, score: weighted });
    };

    let fruitTree: Tree | null = null;
    let fellTree: Tree | null = null;
    // Keep the material-work opportunity even when a tool is missing: it
    // motivates picking up an available axe without offering an impossible chop.
    let chopOpportunity = 0;
    let pickupPile: ItemPile | null = null;
    let pickupItem: string | null = null;
    // The score the current `pickupPile` earned, so a second reason to pick
    // something up (a site's missing material) only replaces the target when it
    // is genuinely the better errand rather than whichever was scored last.
    let pickupBest = 0;
    let garmentItem: string | null = null;
    let garmentMendingItem: string | null = null;
    let garmentMendingUnitId: string | null = null;
    let garmentMendingMethod: GarmentMendingMethod | null = null;
    let hideDressingItem: string | null = null;
    let hideDressingUnitId: string | null = null;
    let garmentToRemove: string | null = null;
    let torchItem: string | null = null;

    const thirst = drive.thirst;
    const hunger = drive.hunger;
    const fatigue = drive.rest;
    const variety = drive.variety;

    // --- Drink -------------------------------------------------------------
    const water = this.findWater(person, ctx, onEntryGate);
    if (water) {
      add('drink', thirst * 3.0 * this.proximityBonus(person, water, ctx.sightRadius));
    }

    // --- Eat what you already carry ---------------------------------------
    // Weighted well above foraging: eating from your own pack costs no travel,
    // so a hungry person holding berries should always eat before setting out
    // for more. Getting this wrong is subtle and lethal — people harvested
    // plenty, carried it around, and starved with full packs.
    // Route autonomous eating through the same appeal and perishability rule
    // as the action itself. `Inventory.bestFood()` is nutrition-only and kept
    // selecting the first stack on exact ties, bypassing the reserve-aware
    // choice in `bestFoodFor()` before `doEat` ever got a target.
    const carriedFood = bestFoodFor(person, undefined,
      ctx.motivation.cravings, ctx.motivation.beliefChoice);
    const winterReserveFood = this.winterReserveFood(person, ctx);
    let hydratingFood: string | null = null;
    let hydration = 0;
    for (const [itemId, count] of person.inventory.entries()) {
      const candidate = hasMealAmount(count) ? hydrationOf(itemId, ctx.world.waterKind !== undefined) : 0;
      if (candidate > hydration) {
        hydration = candidate;
        hydratingFood = itemId;
      }
    }
    const foodToEat = thirst > hunger && person.needs.hunger < 25 && hydratingFood
      ? hydratingFood : winterReserveFood ?? carriedFood;
    if (onEntryGate) {
      // Inspect only the actual shared target and its own-pack quantity.
      // No new selection veto; the hydration/poison discrepancy stays visible.
      const amount = foodToEat === null ? null : person.inventory.count(foodToEat);
      const stock = foodToEat === null || amount === null ? null : assessMealStock(foodToEat, amount);
      onEntryGate({ action: 'eat', phase: 'entry', scope: 'own_pack', mode: 'shadow',
        status: stock === null ? 'uncertain' : stock === 'admissible' ? 'admissible' : 'physically_impossible',
        reason: stock === null ? 'no_known_offer' : stock === 'admissible' ? null : stock,
        itemId: foodToEat, knownAmount: amount,
        knownPoison: foodToEat === null ? null : knowsPoisonous(person, foodToEat) });
    }
    if (carriedFood || winterReserveFood) {
      const ordinaryEatScore = hunger * 3.2 + hunger * variety * 0.35;
      // Seeing food rot teaches the person why a durable ration matters. In
      // winter, a moderately hungry person spends that learned reserve rather
      // than leaving it untouched behind a more nourishing fresh meal.
      add('eat', winterReserveFood ? Math.max(ordinaryEatScore, 1.2) : ordinaryEatScore);
    }

    // Clothing is a direct answer to cold only once it is worn. Compare learned
    // estimates within the same slot, with a bounded curiosity trial for
    // untested layers. Replacing a layer leaves the displaced item in inventory.
    // The action is short and remains below every lethal need.
    if (person.needs.cold > 10 && canDressSelf(person)) {
      let bestGain = 0;
      for (const [itemId, count] of person.inventory.entries()) {
        const garment = count > 0 ? ITEMS[itemId]?.garment : undefined;
        if (!garment) continue;
        const current = person.equipment[garment.slot];
        if (current?.item === itemId) continue;
        const gain = garmentWarmthGain(person, itemId,
          current && person.inventory.count(current.item) > 0 ? current.item : null);
        if (gain > bestGain) {
          bestGain = gain;
          garmentItem = itemId;
        }
      }
      if (garmentItem) add('wear_garment', drive.warmth * 1.4 * bestGain / 0.4);
    }
    // Preserve hide clothing before it wears out, but only spend real fat on
    // a physical unit the person can treat. The action banks work on that unit,
    // so interruption and later resumption do not waste the investment.
    if (!person.isPlayer && canDressSelf(person) && person.knownTech.has('hide_dressing') &&
        person.inventory.has('fat') && !pressedByNeed(person, ctx.needs.workLimits)) {
      let bestRemaining = 0;
      for (const [itemId, count] of person.inventory.entries()) {
        if (count <= 0 || ITEMS[itemId]?.garment?.material !== 'hide') continue;
        const plan = planHideDressing(person, itemId);
        if (typeof plan === 'string') continue;
        const unit = person.inventory.garmentUnitsOf(itemId).find(candidate => candidate.unitId === plan.unitId);
        if (!unit) continue;
        const remaining = 1 - (unit.dressingProgress ?? 0) / RECIPES.hide_dressing!.workTicks;
        if (remaining > bestRemaining) {
          bestRemaining = remaining;
          hideDressingItem = itemId;
          hideDressingUnitId = unit.unitId;
        }
      }
      if (hideDressingItem) add('dress_hide', 0.9 * bestRemaining);
    }
    // Repair only an unworn unit this adult carries. The unit owns its work
    // bank, so interruption or later transfer does not lose progress. Avoid
    // starting a rope repair on a nearly pristine unit when its 0.25 cap
    // would waste most of the only condition it can restore.
    if (!person.isPlayer && !person.isChild && !pressedByNeed(person, ctx.needs.workLimits)) {
      let bestRepair = 0;
      for (const unit of person.inventory.garmentUnitsOf()) {
        const plan = planGarmentMending(person, unit.itemId, unit.unitId);
        if (typeof plan === 'string') continue;
        if (plan.method === 'cordage' && unit.repairProgress <= 0 && unit.wear > 0.75) continue;
        const score = Math.min(1, 1 - unit.wear + unit.repairProgress / 100 * 0.1);
        if (score <= bestRepair) continue;
        bestRepair = score;
        garmentMendingItem = unit.itemId;
        garmentMendingUnitId = unit.unitId;
        garmentMendingMethod = plan.method;
      }
      if (garmentMendingItem) add('mend_garment', bestRepair);
    }
    // Warmth has no separate overheating meter yet. The physical cold ledger
    // is still a real thermal signal: in warm weather, once it is almost empty,
    // a personally proven insulating layer is no longer buying useful relief.
    // Use only own evidence so a public winter guess cannot make somebody shed
    // clothing, and leave protective garments on for their separate purpose.
    const garmentHeatTemperature = ctx.garmentHeatTemperature ?? DEFAULT_CONFIG.ai.garmentHeatTemperature;
    const garmentHeatCold = ctx.garmentHeatCold ?? DEFAULT_CONFIG.ai.garmentHeatCold;
    const garmentHeatWeight = ctx.garmentHeatWeight ?? DEFAULT_CONFIG.ai.garmentHeatWeight;
    if (!person.isPlayer && canDressSelf(person) && person.needs.cold <= garmentHeatCold &&
        ctx.time.temperature >= garmentHeatTemperature) {
      let mostUsefulLayer = 0;
      for (const slot of GARMENT_SLOTS) {
        const worn = person.equipment[slot];
        if (!worn || person.inventory.count(worn.item) < 1) continue;
        const def = ITEMS[worn.item];
        if (!def?.garment || def.garment.slot !== slot || def.garment.warmth <= 0 ||
            def.id === 'hide_armour' || def.armourTech) continue;
        const learned = person.beliefs.get('warm:' + worn.item);
        if (learned?.source !== 'own' || learned.value <= mostUsefulLayer) continue;
        mostUsefulLayer = learned.value;
        garmentToRemove = worn.item;
      }
      if (garmentToRemove) {
        const remainingCold = Math.max(0, 1 - person.needs.cold / garmentHeatCold);
        garmentItem = garmentToRemove;
        add('take_off_garment', garmentHeatWeight * mostUsefulLayer / 0.4 * remainingCold);
      }
    }
    if (hydratingFood && person.needs.thirst > 35) {
      // Fruit buys one drink tick at most. It helps when no known source exists,
      // while any real water target remains the better answer.
      add('eat', thirst * 1.8 * Math.min(1, hydration / 6));
      telemetry.count('hydrating_food_candidate');
    }

    // --- Forage / hunt -----------------------------------------------------
    // Data-driven rather than `n.kind === 'berries'`, so fish count as food
    // too — see `nodeWorth` below and m8_plan_the_ages.md, mechanism 2.
    //
    // **Food is what this person can make food out of**, which is not the same
    // question as what is edible where it stands — see `nodeWorth`. That is the
    // only thing M8.2 changed here, and the alternative was measured and
    // rejected: a version that chose the *best* food in sight rather than the
    // nearest one looked obviously smarter and killed the whole processing
    // branch of the game, because a forager who walks past poor food never
    // gathers anything a quern could ever be used on. On `millers` it took the
    // things made at a station from 26 to nothing. Foraging is opportunistic,
    // and the technologies that turn what is underfoot into food depend on it
    // being so.
    const desperateForFood = pressedByNeed(person, ctx.needs.workLimits, 'hunger');
    // `nodeWorth` depends on this thinker and the harvest item, not the node.
    // A camp can have dozens of berry bushes, and each of the food/protein
    // searches used to repeat the same craving and belief work for every one.
    // This map lives only for this score call: neither a later need change nor
    // another person can reuse a stale appetite.
    const worthByItem = new Map<string, number>();
    const foodWorth = (node: ResourceNode): number => {
      const itemId = node.itemId;
      if (worthByItem.has(itemId)) return worthByItem.get(itemId)!;
      const worth = this.nodeWorth(person, node, ctx);
      worthByItem.set(itemId, worth);
      return worth;
    };
    const isFoodNode = (n: ResourceNode) => !n.depleted && foodWorth(n) > 0;
    const strongProteinCraving = cravings(person, ctx.motivation.cravings).protein > 0.5;
    const proteinFood = (n: ResourceNode) =>
      !n.depleted && foodWorth(n) > 0 && this.nodeProteinFraction(person, n) >= 0.3;
    // The four searches share one local spatial walk. Keep each result's own
    // nearest-distance winner, then run remembered-place fallbacks in their
    // historical order below; those fallbacks update target telemetry/sets.
    const requests: { filter: (node: ResourceNode) => boolean; enforceReach: boolean }[] = [
      { filter: isFoodNode, enforceReach: !desperateForFood },
    ];
    const ordinaryFoodIndex = !desperateForFood ? requests.push({ filter: isFoodNode, enforceReach: false }) - 1 : -1;
    const reachableProteinIndex = strongProteinCraving
      ? requests.push({ filter: proteinFood, enforceReach: true }) - 1 : -1;
    const proteinSearchIndex = strongProteinCraving
      ? requests.push({ filter: proteinFood, enforceReach: false }) - 1 : -1;
    const localFood = this.findNodeLocals(person, ctx, requests, anchor, reach);
    const rememberedFood = (index: number): ResourceNode | null => {
      const local = localFood[index] ?? null;
      if (local || person.isChild) return local;
      const request = requests[index]!;
      return this.findRememberedNode(person, ctx, node =>
        request.filter(node) && this.canTravelTo(person, node.x, node.y, ctx) &&
        !(node.def.groundLevel && ctx.snowBuries && isBuried(node.x, node.y, ctx.snowDepth, ctx.treeHash)) &&
        (!request.enforceReach || withinReach(anchor, reach, node.x, node.y)), anchor, reach);
    };
    const inReachFood = rememberedFood(0);
    // If the home-distance filter leaves somebody with no edible destination,
    // let them make the longer food walk before starvation is imminent. The
    // old behaviour made them wait until `desperateForFood` disabled the filter
    // entirely, which coupled home pressure and reach into a food-access dead
    // zone measured by the M15 1c cohort.
    const ordinaryFoodNode = inReachFood ?? (ordinaryFoodIndex >= 0
      ? rememberedFood(ordinaryFoodIndex) : null);
    const reachableProtein = reachableProteinIndex >= 0
      ? rememberedFood(reachableProteinIndex) : null;
    const proteinInSearch = strongProteinCraving && !reachableProtein
      ? rememberedFood(proteinSearchIndex) : null;
    const foodNode = chooseCravingFood(ordinaryFoodNode, reachableProtein ?? proteinInSearch,
      strongProteinCraving, n => this.nodeProteinFraction(person, n));
    if (telemetry.isEnabled()) {
      if (foodNode) telemetry.count('food_accessible_at_think');
      else telemetry.count('food_absent_in_search_at_think');
      if (!inReachFood && foodNode) {
        // M15 phase 1d: a non-urgent forager can see edible food in the search
        // radius, but the home-distance filter removes the candidate it can
        // reach. The fallback keeps the missed food from becoming a dead zone.
        telemetry.count('food_blocked_by_reach_at_think');
        telemetry.count('food_reach_fallback_at_think');
      }
    }
    // M15 phase 1d: distinguish a weak craving weight from an empty local
    // choice set. Use the same spatial search and reach rule as forage, and
    // keep the audit out of ordinary play where telemetry is disabled.
    if (telemetry.isEnabled() && strongProteinCraving) {
      telemetry.count('craving_protein_search');
      if (reachableProtein) {
        telemetry.count('craving_protein_reachable');
        if (foodNode && this.nodeProteinFraction(person, foodNode) >= 0.3) {
          telemetry.count('craving_protein_reachable_selected');
        } else if (foodNode) {
          telemetry.count('craving_protein_reachable_ignored');
        }
      }
      else if (proteinInSearch) {
        telemetry.count('craving_protein_outside_reach');
        if (inReachFood) {
          telemetry.count('craving_protein_masked_by_reachable_food');
          if (foodNode === proteinInSearch) telemetry.count('craving_protein_override_selected');
        }
      }
      else telemetry.count('craving_protein_absent');
    }
    const foodBlockedByLoad = person.carrying >= person.carryCapacity &&
      person.needs.hunger < ctx.eatAtSourceAt;
    const carriedNutritionForFood = this.carriedNutrition(person);
    const dependentHunger = ctx.dependentHunger(person);
    const familyFoodDrive = carriedNutritionForFood <
      person.needs.hunger + dependentHunger + DEPENDANT_RESERVE
      ? urgencyCurve(dependentHunger) : 0;
    if (foodNode && !foodBlockedByLoad) {
      // Hunger drives foraging only to the extent it is not already answered by
      // what you carry — but the reserve is generous. A first attempt cut the
      // drive as soon as a person held two berries, so they picked one meal at a
      // time, walked back and forth all day and starved anyway. People forage in
      // bulk: keep picking until the pack covers the current deficit plus a
      // day's buffer.
      const shortfall = Math.max(0.15, 1 - carriedNutritionForFood / (person.needs.hunger + 70));
      // Greed is a standing wish to stockpile past immediate need — the seed of
      // hoarders, traders, and people worth stealing from.
      const stockpileWish = possession * 0.25;
      add(
        'forage',
        (Math.max(hunger * 1.6 * shortfall, familyFoodDrive * 1.6) + stockpileWish) *
          (1 + variety * 0.2) *
          (ctx.motivation.beliefChoice
            ? expectationRatio(person, foodNode.kind === 'fish' ? 'yield:fish' : 'yield:forage') : 1) *
          this.proximityBonus(person, foodNode, ctx.sightRadius)
      );
    }

    // M15 phase 11d: food dropped by a dead or overloaded forager is still
    // food. Restrict this first pass to edible goods and use the pile hash so
    // scavenging cannot become a world-wide entity scan on every think tick.
    if (ctx.pileHash && ctx.pilesById?.size && ctx.carry &&
        person.carrying < person.carryCapacity && hunger > 0.15) {
      for (const pile of ctx.pileHash.queryRadius(person.x, person.y, ctx.sightRadius, this.nearbyPiles)) {
        if (pile.empty || !ctx.world.sameRegion(person.x, person.y, pile.x, pile.y)) continue;
        if (!mayTakeFromPile(person, pile, ctx.peopleById, ctx)) continue;
        const item = pile.contents.entries().find(([id, count]) => count > 0 &&
          (ITEMS[id]?.nutrition ?? 0) > 0 && canTake(person, ctx.carry!, id, 1));
        if (!item) continue;
        const [itemId, count] = item;
        const score = hunger * 1.9 * Math.min(1, (ITEMS[itemId]?.nutrition ?? 0) / 20)
          * Math.min(1, count / 3)
          * this.proximityBonus(person, pile, ctx.sightRadius);
        if (score > pickupBest) {
          pickupBest = score;
          pickupPile = pile;
          pickupItem = itemId;
        }
      }
    }

    // --- Pick fruit --------------------------------------------------------
    // Orchard fruit is worth more per trip than berries and only exists in its
    // season, which is what gives the year a shape: a glut in autumn worth
    // storing, and nothing on the branches in spring.
    const shortfall = Math.max(0.15, 1 - carriedNutritionForFood / (person.needs.hunger + 70));
    const pickScore = (tree: Tree): number => {
      // A laden fruit tree is a far better haul than a bush, and only exists
      // for part of the year, so it should pull people off berries while it
      // lasts. That seasonal swing is most of what gives the year a shape.
      const laden = Math.min(1, tree.fruit / 8);
      return (Math.max(hunger * 2.3 * shortfall, familyFoodDrive * 2.3) + possession * 0.35)
        * (0.6 + laden * 0.7)
        * (1 + variety * 0.2)
        * this.worthRatio(this.fruitWorth(person, tree, ctx))
        * (ctx.motivation.beliefChoice ? expectationRatio(person, 'yield:pick') : 1)
        * this.proximityBonus(person, tree, ctx.sightRadius);
    };
    // Two candidates rather than one, and the reason is worth recording because
    // the single-candidate version was written first and measured.
    // `findNearest` returns the *nearest* match, so widening one predicate to
    // include acorns quietly replaced the apple two steps further on with an
    // oak underfoot — everywhere, all autumn. Total fruit picked fell by a fifth
    // and not one acorn was ground, because the oak won the search and then lost
    // the score. Scoring the nearest edible tree against the nearest tree worth
    // anything at all fixes it, and in a world where nobody can grind the two
    // queries return the same tree and this costs one extra hash lookup.
    const reachable = (t: Tree): boolean =>
      t.standing && t.fruit >= 1 && ctx.world.sameRegion(person.x, person.y, t.x, t.y) &&
      (desperateForFood || withinReach(anchor, reach, t.x, t.y));
    const edible = ctx.treeHash.findNearest(person.x, person.y, ctx.sightRadius,
      t => reachable(t) && (ITEMS[t.def.fruitItem ?? '']?.nutrition ?? 0) > 0);
    const worthwhile = ctx.treeHash.findNearest(person.x, person.y, ctx.sightRadius,
      t => reachable(t) && this.fruitWorth(person, t, ctx) > 0);
    fruitTree = !edible ? worthwhile
      : !worthwhile || worthwhile.id === edible.id ? edible
      : pickScore(worthwhile) > pickScore(edible) ? worthwhile : edible;
    if (fruitTree && !foodBlockedByLoad) add('pick', pickScore(fruitTree));

    // --- Gather materials --------------------------------------------------
    let grassSpot: { x: number; y: number } | null = null;
    let matNode = this.findNode(person, ctx,
      n => (n.kind === 'flint' || n.kind === 'sticks') && !n.depleted, true, anchor, reach);
    // M15 phase 21d: somebody who tends the sick keeps a few herbs by them, and
    // gathers more when the stock runs low and a yarrow is at hand. Taken in
    // preference to a stone or a stick, which a healer can do without.
    if (techPower(person, 'herbalism') > 0 && person.inventory.count('herbs') < HERB_STOCK) {
      const herbNode = this.findNode(person, ctx,
        n => n.itemId === 'herbs' && !n.depleted, true, anchor, reach);
      if (herbNode) matNode = herbNode;
    }
    // M15 phase 37: the metals. What a person goes looking for in the ground is
    // read off the recipe table (`Ore.wantedOreKinds`): somebody who can make a
    // thing they are short of, and lacks the ore it takes, goes to the nearest
    // seam they know of. Nobody else does, which is the point.
    if (!person.isChild) {
      const wantedOre = wantedOreKinds(person);
      if (wantedOre.length > 0) {
        const oreNode = this.findNode(person, ctx,
          n => !n.depleted && wantedOre.includes(n.kind), true, anchor, reach);
        if (oreNode) matNode = oreNode;
      }
    }
    if (matNode) {
      // Only the genuinely comfortable pick up rocks and firewood. The gate is
      // hard rather than gradual because the first version used a soft
      // "1 - urgency" term, which still scored 0.64 for someone at hunger 55:
      // bands spent their lives stacking deadwood they had no use for and
      // starved next to the woodpile.
      const comfort = 1 - Math.max(
        person.needs.hunger, person.needs.thirst, person.needs.fatigue
      ) / 100;
      const idleness = Math.max(0, comfort - 0.5) * 2;
      add('gather', idleness * idleness * (0.15 + curiosityNeed(person) * 0.3)
        * this.proximityBonus(person, matNode, ctx.sightRadius));
    }

    // --- Social ------------------------------------------------------------
    // Everyone near enough to see **and reach**.
    //
    // The region test is the same one `findNode`, the fruit picker, the shelter
    // search, the animal search and the shore search all apply, and people were
    // the one kind of candidate in the whole scorer that never got it. On an
    // island map that is not academic: somebody across a narrow channel is
    // comfortably inside `sightRadius` and cannot be walked to at all, so every
    // social verb — talk, teach, ask, give, steal, threaten, attack — could be
    // scored, chosen and set up against a target the router will then refuse.
    //
    // It surfaced when `untold` landed, and the mechanism is worth recording
    // because it is exactly the kind that hides: **a stranger you have never
    // spoken to is, by definition, someone who has not heard your news**, so a
    // term that pulls toward an uninformed listener pulls hardest toward the
    // unreachable one. `stewards` went from 0 stuck walking ticks in 252,542 to
    // 3,267 in 225,107, with `walk_blocked` and `abandoned_cannot_reach` going
    // 0 -> 76 and recovery attempts 0 -> 298, none of which found a route.
    //
    // Filtered here rather than in seven scorers, for the reason the house
    // style gives: seven copies of a predicate is how seven answers drift.
    const neighbours = ctx.peopleHash
      .queryRadius(person.x, person.y, ctx.sightRadius)
      .filter(other => other.alive && other.id !== person.id &&
        ctx.world.sameRegion(person.x, person.y, other.x, other.y));
    // Asking or exploring scored above eating even at lethal thirst, so a
    // continental traveller kept a hydrating apple while searching for water.
    // Spend the carried food bridge first; once consumed, the next plan can
    // seek a lasting source. Preserve the classic scorer's seeded choices.
    const carriedWaterBridge = ctx.world.waterKind !== undefined && hydratingFood !== null;
    const thirstyWithoutWater = drive.thirst > 0.35 && water === null && !carriedWaterBridge;
    const waterQuestionPeers = thirstyWithoutWater
      ? neighbours.filter(other => other.bandId === person.bandId &&
        person.distanceTo(other) <= 6 && !person.waterQuestionAttempts.has(other.id))
      : [];
    const waterQuestionPeer = this.pickBest(waterQuestionPeers, other => {
      const knowsWater = other.placeMemory.nearest('water', other.x, other.y,
        place => ctx.world.isFreshShore(place.x, place.y) &&
          ctx.world.sameRegion(person.x, person.y, place.x, place.y)) !== null;
      return (knowsWater ? 100 : 0) - person.distanceTo(other);
    });
    const waterExplorePoint = thirstyWithoutWater && !waterQuestionPeer
      ? this.findExplorePoint(person, ctx, { urgentWater: true })
      : null;
    const idleForExploration = 1 - Math.max(
      person.needs.hunger, person.needs.thirst, person.needs.fatigue,
    ) / 100;
    const curiousEnoughToExplore = idleForExploration > 0.45 && person.traits.curiosity > 0.5;
    const hungryEnoughToSearch = drive.hunger > 0.25;
    // Once hunger has stopped ordinary work, discovery must leave the same
    // home-radius fence as the known-food search. Waiting for the critical
    // answer threshold left hungry people with no visible food choosing a
    // short rest that ended immediately, then appearing idle until starvation.
    const urgentFoodSearch = !person.isChild &&
      person.needs.hunger > ctx.needs.workLimits.hunger &&
      foodToEat === null && foodNode === null && fruitTree === null && pickupPile === null;
    const curiosityExplorePoint = !thirstyWithoutWater && !foodNode &&
      (curiousEnoughToExplore || hungryEnoughToSearch)
      ? this.findExplorePoint(person, ctx, urgentFoodSearch ? { urgentFood: true } : { anchor, reach })
      : null;
    const explorePoint = waterExplorePoint ?? curiosityExplorePoint;
    if (waterQuestionPeer) {
      add('ask_water', drive.thirst * 4.2
        * this.proximityBonus(person, waterQuestionPeer, ctx.sightRadius));
      telemetry.count('water_question_offered');
    } else if (explorePoint) {
      const waterUrgency = waterExplorePoint ? drive.thirst * 4.0 : 0;
      const discoveryInterest = curiosityExplorePoint
        ? Math.max(
          curiousEnoughToExplore ? idleForExploration * (0.08 + person.traits.curiosity * 0.22) : 0,
          hungryEnoughToSearch ? drive.hunger * 0.28 : 0,
        )
        : 0;
      add('explore', Math.max(waterUrgency, discoveryInterest));
      telemetry.count('water_exploration_offered');
      telemetry.count(person.isChild ? 'water_exploration_offered_child' : 'water_exploration_offered_adult');
      if (urgentFoodSearch && curiosityExplorePoint) {
        telemetry.count('food_exploration_offered');
        if (!withinReach(anchor, reach, curiosityExplorePoint.x, curiosityExplorePoint.y)) {
          telemetry.count('food_exploration_beyond_home_offered');
        }
      }
    }


    const loneliness = Math.max(drive.company, belongingNeed(person));

    // --- Play (M15 phase 20) ------------------------------------------------
    // What a small child does with their day. Another child of the band in
    // sight is the better game; alone, a child plays where they are. Not
    // offered to children old enough to forage, whose day has work in it.
    let playmate: Person | null = null;
    if (person.isChild && !canForage(person, ctx.childhood)) {
      playmate = this.pickBest(
        ctx.peopleHash.queryRadius(person.x, person.y, ctx.sightRadius).filter(other =>
          other.alive && other.id !== person.id && other.isChild && other.bandId === person.bandId &&
          other.carriedBy === null && ctx.world.sameRegion(person.x, person.y, other.x, other.y)),
        other => -person.distanceTo(other));
      add('romp', (0.25 + loneliness * 0.6) *
        (playmate ? this.proximityBonus(person, playmate, ctx.sightRadius) : 0.6));
    }
    let companion: Person | null = null;
    let victim: Person | null = null;
    let foe: Person | null = null;
    let beneficiary: Person | null = null;
    let nursingChild: Person | null = null;
    nursingChild = ctx.motivation.urgentNursing
      ? infantNeedingNursing(person, ctx.peopleById, ctx.world, ctx.childhood, ctx.peopleHash, ctx.sightRadius)
      : null;
    if (nursingChild) {
      // A crying baby weighs heavily, and more the longer it cries, but it is
      // weighed (owner, 2026-10-01). At the cry line it is worth what a drink
      // is to a woman at thirst 73 or a meal at hunger 70: she answers it
      // before anything she merely wants, and after a need of her own that
      // has become as pressing. It used to score a thousand and win against
      // everything, so a baby at five of a hundred took its mother away from
      // every other job. Somebody else's baby, wet-nursed, counts for less.
      const own = nursingChild.motherId === person.id ? NURSE_OWN : NURSE_OTHER;
      add('nurse', own * cryOf(nursingChild));
    }
    let tradePartner: Person | null = null;
    let fleeFrom: Person | null = null;
    let fleePoint: { x: number; y: number } | null = null;
    let intruder: Person | null = null;
    let restrainee: Person | null = null;
    let kinDefence = '';
    let correctee: Person | null = null;
    let amendsTo: Person | null = null;
    let peaceWith: Person | null = null;
    let helpCallerTarget: Person | null = null;
    let bindTarget: Person | null = null;
    let patrolPoint: { x: number; y: number } | null = null;
    let investigatePoint: { x: number; y: number } | null = null;
    let concealCorpse: Corpse | null = null;
    let giftee: Person | null = null;
    let giftItem: string | null = null;
    let feastStore: Building | null = null;
    let feastHost: Person | null = null;
    let site: Building | null = null;
    let craftRecipe: string | null = null;
    let craftStation: Building | null = null;
    let craftScore = 0;
    let record: Inscription | null = null;
    let unfinished: Inscription | null = null;
    let shelter: Building | null = null;
    let restShelter: Building | null = null;
    let restFurniture: Building | null = null;
    let storeTarget: Building | null = null;
    let storeItemId: string | null = null;
    let storeItemCount: number | null = null;
    let pantryUnload = false;
    let larderTarget: Building | null = null;
    let lampFatStore: Building | null = null;
    let takeItemId: string | null = null;
    let takeItemCount: number | null = null;
    let lampToRefuel: Building | null = null;
    let sabotageTarget: Building | null = null;
    let suitor: Person | null = null;
    let sparPartner: Person | null = null;
    let student: Person | null = null;
    let childPupil: Person | null = null;
    let mentor: Person | null = null;
    let patient: Person | null = null;
    let strayAnimal: Animal | null = null;
    let slanderSubjectId: number | null = null;
    let praiseSubjectId: number | null = null;
    let proposalListener: Person | null = null;
    let proposalSite: Building | null = null;


    // Deliberate social approaches are rationed; violence and flight are not.
    // Bring food: back to where they last saw somebody they care for
    // starving, once they have some to give (M15 phase 20, the owner's "goes
    // and fetches her food"). The fetching is the forage drive, raised by
    // `dependentHunger`; this is the walk back. Only while that person is out
    // of sight: in sight, `feed` answers it.
    let bringFoodPoint: { x: number; y: number } | null = null;
    const starvingSeen = ctx.starvingSeen?.(person) ?? null;
    if (starvingSeen && !neighbours.some(other => other.id === starvingSeen.id) &&
        this.carriedNutrition(person) > 0) {
      bringFoodPoint = { x: starvingSeen.x, y: starvingSeen.y };
      add('bring_food', (BRING_FOOD + (starvingSeen.hunger / 100) * 1.4)
        * this.proximityBonus(person, bringFoodPoint, ctx.sightRadius * 3));
    }
    const socialReady = ctx.time.tick >= person.socialCooldownUntil;

    if (neighbours.length > 0 && socialReady) {
      // Talk to whoever you like most nearby. Talking is how loneliness is
      // answered and, not incidentally, how every rumor in the world travels.
      // Somebody you have not just spoken to. Without this cooldown two people
      // standing together re-open the same conversation forever and never do
      // anything else.
      const untold = conversationNewsWeight(person, ctx.disabledModules);

      // M11 phase 14b: a frightened person keeps to their own — as a
      // preference over company, never a refusal. See `STRANGER_AVERSION`.
      // Since 2026-09-24 nobody is quite at ease with a stranger: see
      // `Fear.wariness`.
      const freshCompany = neighbours.filter(other => {
        const rel = ctx.relationships.peek(person.id, other.id);
        if (!rel) return true;
        return ctx.time.tick - rel.lastContact > talkGate(rel, ctx.time.tick);
      });
      companion = this.pickBest(freshCompany, other =>
        ctx.relationships.opinion(person.id, other.id) + 5 - person.distanceTo(other)
        - (other.bandId === person.bandId ? 0 : wariness(person,
          ctx.bandRelations.standing(person.bandId, other.bandId)) * STRANGER_AVERSION)
        // Worth about a dozen tiles of walking toward whoever leads your band,
        // and a couple toward anybody else in it. In opinion's units because
        // everything else in this comparison is.
        + this.bond(person, other, ctx) * 12
        // A family member already seated on the household bench is easy
        // company for somebody who feels detached; prefer that conversation
        // over an equally close family member who is elsewhere.
        + (person.householdId !== null && person.householdId === other.householdId &&
          seatedOnBench(other, ctx.buildingsById) ? 8 : 0)
        // And toward somebody who has not heard it yet. Weaker than `bond`, on
        // purpose: news decides *which* of two equally close friends you go to,
        // it does not send you across the camp to a stranger. The person who
        // has already heard it is still perfectly good company — they are just
        // not who you would pick if you had a choice.
        + untold(other) * NEWS_PULL
      );
      if (companion) {
        const regard = ctx.relationships.opinion(person.id, companion.id) / 100;
        // How much of the loneliness this particular conversation would
        // actually answer. A greeting settles a quarter of it, and pulling
        // somebody across the camp with the full weight of their loneliness to
        // collect a quarter of it is how the rungs first cost this world
        // people: the six ticks of a greeting are nothing beside the thirty
        // spent walking to deliver it, and across twenty seeds that walk
        // doubled starvation while `talk` itself rose by under two per cent of
        // all ticks. The price of a rung lives in `Conversation.ts`, and the
        // scorer has to read it or the cheap rungs are not cheap at all.
        const worth = CONVERSATION_MODES[
          chooseMode(ctx.relationships.peek(person.id, companion.id), ctx.time.tick)
        ].relief;
        // The floor matters more than the loneliness term. People with nothing
        // pressing to do should talk, not wander: conversation is the only
        // channel gossip travels down, and a band that never chats never learns
        // anything about anyone. It is deliberately *not* scaled by the rung —
        // striking up an acquaintance with somebody you barely know is the
        // whole of what the floor is for.
        // Note that `bond` is deliberately absent here, and present in the
        // choice of companion above. Belonging decides *who* you cross the
        // camp for; it is not a reason to spend more of the day talking, and
        // when it was one — a `* (1 + bond * 0.6)` on this line — twenty seeds
        // said so: transmission fell from 416.3 lessons passed on to 395.9 and
        // technologies known from 10.3 to 10.1, because the same social
        // cooldown that rations conversation rations arguing a design out, and
        // talk won more of it. The pull toward one's own people costs nothing
        // if it only redirects a conversation that was going to happen anyway.
        // Having something to say is a reason to say it, and it is added to
        // the floor rather than multiplied into the loneliness term: somebody
        // who has just been robbed wants to tell people *whether or not* they
        // are lonely, and a multiplier would have given the news nothing to
        // work with in exactly the case it matters most — a comfortable,
        // well-companioned person who has just been wronged.
        const news = untold(companion);
        add('talk', (loneliness * 1.8 * worth + 0.09 + news * NEWS_URGE)
          * (1 + regard * 0.5)
          * this.proximityBonus(person, companion, ctx.sightRadius)
          + (person.householdId !== null && person.householdId === companion.householdId &&
            seatedOnBench(companion, ctx.buildingsById) ? belongingNeed(person) * 0.08 : 0));

        if (moduleEnabled('directedGossip', ctx.disabledModules)) {
          ({ slanderSubjectId, praiseSubjectId } = scoreDirectedGossip(person, companion, ctx, status, STATUS_READER_PULL, {
            add,
            proximityBonus: target => this.proximityBonus(person, target, ctx.sightRadius),
          }));
        }
      }

      // A project needs people who have heard why it matters before it can
      // gather voluntary workers. The sponsor spends a social turn on one
      // nearby adult who has not already backed the site.
      if (!person.isChild && person.order === null) {
        let proposalScore = -Infinity;
        const projects = ctx.buildings.filter(building =>
          !building.complete && building.sponsorId === person.id &&
          building.backers.length < ctx.motivation.backersWanted);
        for (const project of projects) {
          for (const listener of neighbours) {
            if (listener.isChild || listener.bandId !== person.bandId ||
                listener.id === person.id || project.backers.includes(listener.id) ||
                (person.proposalCooldowns.get(`${project.id}:${listener.id}`) ?? 0) > ctx.time.day) continue;
            const supportNow = support(listener, person, project, {
              relationships: ctx.relationships,
              chiefByBand: ctx.chiefByBand,
              authority: (sponsor, hearer) => ctx.persuasionAuthority?.(sponsor, hearer) ?? 0.15,
            });
            const score = (0.12 + status * 0.35 + Math.max(0, supportNow) * 0.12 +
              (project.backers.length === 0 ? 0.55 : -0.12))
              * this.proximityBonus(person, listener, ctx.sightRadius);
            if (score > proposalScore) {
              proposalScore = score;
              proposalListener = listener;
              proposalSite = project;
            }
          }
        }
        if (proposalListener && proposalSite) add('propose', proposalScore);
      }

      // Court: unmarried adults, not close kin, who already think well of each
      // other. Courtship is slow on purpose — romance accumulates over many
      // meetings rather than being decided in one, so a marriage is the record
      // of a relationship rather than a dice roll.
      if (!person.isChild && person.spouseId === null) {
        const suitors = neighbours.filter(other =>
          !other.isChild &&
          other.spouseId === null &&
          other.sex !== person.sex &&
          ctx.relationships.kinship(person.id, other.id) < 25 &&
          ctx.relationships.opinion(person.id, other.id) > 5
        );
        const match = this.pickBest(suitors, other =>
          ctx.relationships.opinion(person.id, other.id) +
          ctx.relationships.romance(person.id, other.id) -
          person.distanceTo(other) * 2
        );
        if (match) {
          const regard = ctx.relationships.opinion(person.id, match.id) / 100;
          const ardour = ctx.relationships.romance(person.id, match.id) / 100;
          add('court', (0.25 + regard * 0.7 + ardour * 0.9)
            * this.proximityBonus(person, match, ctx.sightRadius));
          suitor = match;
        }
      }

      // Spar: a willing bandmate to train against. Note 5's "no warriors"
      // problem (docs/bugs.md, M11 phase 2) had two honest fixes, and the
      // owner chose both — this is the deliberate half. Same-band only,
      // because the point is internal training, not a proxy for the real
      // thing `attack` already covers between rivals.
      //
      // Two independent reasons to want it: aggression, a trait that
      // otherwise only ever points toward hurting somebody, and being
      // outmatched — `skillFactor('fight')` sits at its floor of 0.35 for
      // almost everyone today, so `outmatched` will read near zero for a
      // while and grow meaningful only once this verb and `doHunt`'s trickle
      // have actually spread the skill out.
      if (!person.isChild && person.armsTaken === 0) {
        const willing = neighbours.filter(other =>
          !other.isChild && other.bandId === person.bandId && other.armsTaken === 0 &&
          ctx.relationships.opinion(person.id, other.id) >= 0);
        const partner = this.pickBest(willing, other =>
          ctx.relationships.opinion(person.id, other.id) - person.distanceTo(other) * 2);
        if (partner) {
          const outmatched = Math.max(0, 0.5 - person.skillFactor('fight'));
          // M15 phase 38b: drill is a soldier's work.
          const drill = person.job === 'soldier' ? SOLDIER_DRILL : 1;
          add('spar', drill * (0.1 + person.traits.aggression * 0.5 + outmatched * 0.6 + status * STATUS_SPAR_PULL)
            * this.proximityBonus(person, partner, ctx.sightRadius));
          sparPartner = partner;
        }
      }

      // Teach: passing something on to somebody who lacks it.
      //
      // Weighted by the teacher's own skill and by tradition — the people most
      // inclined to hand knowledge on are the ones who value continuity — and
      // sharply by age. An elder with something to pass on and not many years
      // left to do it in is the single most valuable person in a band.
      if (!person.isChild && person.knownTech.size > 0) {
        // Something they could actually take in, not merely something they do
        // not have: `KnowledgeSystem.teach` drops anything whose prerequisites
        // the pupil is missing, so without this the scorer would keep sending
        // people to teach a lesson that cannot land. It matters far more for
        // children, who start with nothing to build on.
        const canLearn = (other: Person) =>
          [...person.knownTech].some(t =>
            TECH[t as Tech] !== undefined &&
            !other.knownTech.has(t) &&
            prerequisitesMet(t as Tech, other.knownTech));

        const pupils = neighbours.filter(other => !other.isChild && canLearn(other));
        const pupil = this.pickBest(pupils, other =>
          ctx.relationships.opinion(person.id, other.id) +
          (other.knownTech.size < person.knownTech.size ? 20 : 0) -
          person.distanceTo(other) * 2
        );
        if (pupil) {
          const urgency = person.isElder ? 1.6 : 1;
          const appeal = [...person.knownTech].reduce((best, t) =>
            !pupil.knownTech.has(t as Tech) && TECH[t as Tech] &&
              prerequisitesMet(t as Tech, pupil.knownTech)
              ? Math.max(best, techAppeal(person, t as Tech)) : best, 0);
          add('teach', (0.2 + person.skillFactor('teach') * 0.4)
            * (0.5 + person.traits.tradition) * urgency
            * (1 + appeal)
            * this.proximityBonus(person, pupil, ctx.sightRadius));
          student = pupil;
        }

        // Teaching a child, scored separately from teaching an adult.
        //
        // Its own term rather than a wider filter on the one above, because the
        // two are not the same act and must not compete on the same weights: an
        // adult is chosen for how much they lack and how well you get on, and a
        // child is chosen because it is *yours*. A shared scorer would have
        // every elder in the band teaching the same brightest child, and nobody
        // teaching their own.
        //
        // Rewritten to `teach` in `setup`, the idiom `feed` and
        // `gather_for_site` already use: the action system does not need to
        // know the difference, only the scorer does.
        const young = neighbours.filter(other => other.isChild && canLearn(other));
        const heir = this.pickBest(young, other =>
          (other.motherId === person.id || other.fatherId === person.id ? 40 : 0) +
          ctx.relationships.kinship(person.id, other.id) * 0.5 +
          ctx.relationships.opinion(person.id, other.id) * 0.3 -
          person.distanceTo(other) * 2
        );
        if (heir) {
          const mine = heir.motherId === person.id || heir.fatherId === person.id;
          // An elder with something to hand on and not many years left to do it
          // in is the most valuable person in a band, and handing it to their
          // own grandchildren is the whole shape of a dynasty.
          const urgency = person.isElder ? 1.8 : 1;
          const appeal = [...person.knownTech].reduce((best, t) =>
            !heir.knownTech.has(t as Tech) && TECH[t as Tech] &&
              prerequisitesMet(t as Tech, heir.knownTech)
              ? Math.max(best, techAppeal(person, t as Tech)) : best, 0);
          add('teach_child', (0.08 + person.skillFactor('teach') * 0.16)
            * (0.5 + person.traits.tradition) * urgency * (mine ? 1.5 : 0.7)
            * (1 + appeal)
            * this.proximityBonus(person, heir, ctx.sightRadius));
          childPupil = heir;
        }
      }

      // Ask: the same lesson, wanted from the other end.
      //
      // Outside the `knownTech.size > 0` block above on purpose, because the
      // person with the most to gain from asking is the one who knows nothing
      // — a child, who cannot teach and until now had no way to seek anything
      // out either. Children weigh it higher than adults for the same reason
      // `teach_child` weighs an elder higher: that is where the channel
      // actually carries anything.
      //
      // Curiosity rather than tradition, which is the axis `teach` uses.
      // Wanting to know and wanting things to carry on are different
      // dispositions, and a band where the same trait drove both ends of a
      // lesson would have the incurious never learning from anyone.
      {
        const couldShowMe = (other: Person) =>
          [...other.knownTech].some(t =>
            TECH[t as Tech] !== undefined &&
            !person.knownTech.has(t) &&
            prerequisitesMet(t as Tech, person.knownTech));

        // The willingness roll in `doAsk` is on the teacher's opinion of the
        // asker, so somebody who cannot stand them is a wasted afternoon. The
        // scorer refuses to send anyone there rather than paying ninety ticks
        // to find out, which is the same courtesy `discuss` already extends.
        const mentors = neighbours.filter(other =>
          !other.isChild &&
          couldShowMe(other) &&
          ctx.relationships.opinion(other.id, person.id) >= -20);
        const found = this.pickBest(mentors, other => {
          const value = [...other.knownTech].reduce((best, t) =>
            !person.knownTech.has(t as Tech) && TECH[t as Tech] &&
              prerequisitesMet(t as Tech, person.knownTech)
              ? Math.max(best, techAppeal(person, t as Tech)) : best, 0);
          return other.knownTech.size * 2 + value +
            ctx.relationships.opinion(person.id, other.id) - person.distanceTo(other) * 2;
        });
        if (found) {
          const appeal = [...found.knownTech].reduce((best, t) =>
            !person.knownTech.has(t as Tech) && TECH[t as Tech] &&
              prerequisitesMet(t as Tech, person.knownTech)
              ? Math.max(best, techAppeal(person, t as Tech)) : best, 0);
          add('ask', (0.1 + person.traits.curiosity * 0.26)
            * (person.isChild ? 1.6 : 1)
            * (1 + appeal)
            * this.proximityBonus(person, found, ctx.sightRadius));
          mentor = found;
        }
      }

      // Give: generosity toward people you already like. Cheap for the giver
      // and worth a great deal to the receiver, which is what makes gifts the
      // strongest social lever available before there is any currency.
      // A day's food is kept back before anyone is generous with the rest. The
      // first version reserved almost nothing, so two well-fed people passed the
      // same handful of berries between them twenty-six thousand times in a
      // twelve-day run — each transfer a public act of generosity that every
      // bystander dutifully admired.
      //
      // Feeding your own small children is not generosity and is not governed
      // by the same reserve. An infant cannot forage, cannot walk to a bush and
      // cannot ask; it eats what a parent hands it or it does not eat. With one
      // reserve for everybody, the people starving in a long run were newborns
      // and toddlers — ages 0, 0, 0, 1, 3, 3, 5 in one two-year sample — while
      // their parents walked around holding food they were not desperate enough
      // to part with.
      //
      // M15 phase 20 (owner, 2026-09-30): parents feed their child *first*.
      // The old gate fed a child only when it was hungrier than the parent by
      // five, from food above the parent's own hunger plus a reserve; in a
      // famine the parent is always the hungrier, so the child was never fed.
      // A parent now hands over whatever they carry, and the score sits above
      // their own `eat` (at most 3.2 plus the variety term), so the child eats
      // before they do. A bandmate feeds a small child found hungry with no
      // parent in sight, from what they can spare; see `feederRole`.
      const carriedNut = this.carriedNutrition(person);
      const roleOf = (other: Person) => other.needs.hunger >= CHILD_FEED_AT
        ? feederRole(person, other, ctx.childhood, ctx.peopleById, ctx.sightRadius) : null;
      // Scope this new gate to a refusal by the eater. A null carriedFood
      // already meant an impossible offer before this fix; do not change
      // those unrelated legacy decision opportunities here. The executor
      // still refuses them. Reuse the donor's normal selection above, and
      // rescan only if the recipient recognizes that food as poisonous.
      const canFeed = (other: Person) => carriedFood === null ||
        !knowsPoisonous(other, carriedFood) ||
        bestFoodToFeed(person, other, ctx.motivation.cravings, ctx.motivation.beliefChoice) !== null;
      const ownChildren = carriedNut > 0
        ? neighbours.filter(other => roleOf(other) === 'parent' && canFeed(other)) : [];
      const bandChildren = ownChildren.length === 0 &&
        carriedNut - person.needs.hunger - DEPENDANT_RESERVE > 0
        ? neighbours.filter(other => roleOf(other) === 'band' && canFeed(other)) : [];
      const spareFood = carriedNut - person.needs.hunger - GIVING_RESERVE;
      // M15 phase 20 (owner, 2026-09-30): somebody they care for, seen dying
      // of hunger, is fed from what they carry, reserve or none. After their
      // own children and before anybody else's.
      const starvingLoved = ownChildren.length === 0 && carriedNut > 0
        ? neighbours.filter(other => starvingInCare(person, other, ctx.relationships, ctx.childhood) &&
          canFeed(other)) : [];

      if (ownChildren.length > 0) {
        beneficiary = this.pickBest(ownChildren,
          other => other.needs.hunger - person.distanceTo(other) * 2);
        if (beneficiary) {
          add('feed', (PARENT_FEEDS_FIRST + (beneficiary.needs.hunger / 100) * 1.4)
            * this.proximityBonus(person, beneficiary, ctx.sightRadius));
        }
      } else if (starvingLoved.length > 0) {
        beneficiary = this.pickBest(starvingLoved,
          other => other.needs.hunger - person.distanceTo(other) * 2);
        if (beneficiary) {
          // Above a hungry feeder's own `eat` until they are starving too:
          // what is in their hands goes to the one who is dying first.
          add('feed', (STARVING_FEED + (beneficiary.needs.hunger / 100) * 1.4)
            * this.proximityBonus(person, beneficiary, ctx.sightRadius));
        }
      } else if (bandChildren.length > 0) {
        beneficiary = this.pickBest(bandChildren,
          other => other.needs.hunger - person.distanceTo(other) * 2);
        if (beneficiary) {
          // Scored as feeding used to be for one's own: well above ordinary
          // giving and barely weighted by temperament.
          add('feed', (0.8 + (beneficiary.needs.hunger / 100) * 1.4)
            * (1 - person.traits.greed * 0.25)
            * this.proximityBonus(person, beneficiary, ctx.sightRadius));
        }
      } else if (spareFood > 0) {
        // And only ever to someone hungrier than you. Generosity that flows
        // uphill is just an infinite loop with good manners.
        const hungrier = neighbours.filter(other =>
          !isNursling(other, ctx.childhood) && other.needs.hunger > person.needs.hunger + 15 &&
          // Unnamed give uses the same direct-meal route for a child or
          // starving loved one. Do not retry a refused meal as a gift.
          (!(starvingInCare(person, other, ctx.relationships, ctx.childhood) ||
            feederRole(person, other, ctx.childhood, ctx.peopleById, ctx.sightRadius) !== null) ||
            canFeed(other))
        );
        beneficiary = this.pickBest(hungrier, other => {
          const regard = ctx.relationships.opinion(person.id, other.id);
          // Kin first, and children before anyone. A band that would not feed
          // its own young does not have a second generation.
          const kin = ctx.relationships.kinship(person.id, other.id);
          const young = other.isChild ? 40 : 0;
          // And one's own band before strangers, which is the half of note 2
          // that is about the tribe rather than the leader. Well under `kin`:
          // a gift is how you court a chief and blood still comes first.
          return regard + kin + young + this.bond(person, other, ctx) * 12
            + other.needs.hunger * 0.4 - person.distanceTo(other) * 2;
        });
        if (beneficiary) {
          const regard = Math.max(0, ctx.relationships.opinion(person.id, beneficiary.id)) / 100;
          const theirNeed = beneficiary.needs.hunger / 100;
          add('give', (0.3 + regard * 0.8 + theirNeed * 0.5
              + this.bond(person, beneficiary, ctx) * 0.6) *
            (1 - person.traits.greed * 0.7) * (0.3 + person.traits.loyalty)
            * this.proximityBonus(person, beneficiary, ctx.sightRadius));
        }
      }

      // Trade: a mutual exchange of surplus with somebody from another band,
      // or between distinct specialists in the same band. M12 phase 7b makes
      // division of labour social position by letting unlike specialists
      // exchange what their households produce. Deliberately not
      // an `else if` beside `give` above — a person can have both a hungry
      // neighbour to feed and a spare basket to trade away in the same
      // think, toward two different people, the same shape `slanderSubjectId`
      // /`praiseSubjectId` already keep separate. Gated on the *other*
      // person's own surplus too, read directly off their carried food
      // rather than guessed at, so nobody is scored toward a partner with
      // nothing to trade back.
      if (spareFood > 0 && actionEnabled('trade', ctx.disabledModules)) {
        const partners = neighbours.filter(other =>
          other.bandId !== person.bandId ||
          (other.householdId !== person.householdId && person.job !== null &&
            other.job !== null && other.job !== person.job));
        tradePartner = this.pickBest(partners, other => {
          const theirSpare = this.carriedNutrition(other) - other.needs.hunger - GIVING_RESERVE;
          if (theirSpare <= 0) return -Infinity;
          return theirSpare - person.distanceTo(other) * 2;
        });
        if (tradePartner) {
          const regard = Math.max(0, ctx.relationships.opinion(person.id, tradePartner.id)) / 100;
          add('trade', (0.25 + regard * 0.5) * (1 - person.traits.greed * 0.4)
            * this.proximityBonus(person, tradePartner, ctx.sightRadius));
        }
      }

      // Steal: wanting what someone else has, weighed against being seen.
      // The privacy term is the interesting one — it makes thieves wait for an
      // empty clearing, and it means a crowded camp polices itself.
      // The owner's note of 2026-09-24: robbing one's own people is the far
      // tail of greed, or desperation, and nothing else — so somebody without
      // that licence does not so much as look at a bandmate's pack, and a
      // laden stranger further off is still a candidate. See `Restraint.ts`.
      const robOwn = ownPeopleLicence(person, person.traits.greed, person.needs.hunger / 100);
      const carrier = this.pickBest(
        robOwn > 0 ? neighbours : neighbours.filter(other => other.bandId !== person.bandId),
        other => other.inventory.total - person.distanceTo(other) * 2
      );
      if (carrier && carrier.inventory.total > 0) {
        const ownPeople = carrier.bandId === person.bandId;
        // A child who has been corrected holds back — from their own people's
        // packs by one conscience, from a stranger's by the other, which only
        // a people that minds such things teaches (M12 phase 2d). An adult's
        // upbringing about their own is already inside `robOwn`; about
        // strangers it is `strangerBrake`, and weaker, because need comes
        // first against another people.
        const restraint = ownPeople
          ? robOwn * (person.isChild ? conscienceBrake(person) : 1)
          : person.isChild ? conscienceBrake(person, true) : strangerBrake(person);
        const onlookers = ctx.peopleHash
          .queryRadius(carrier.x, carrier.y, ctx.sightRadius)
          .filter(o => o.alive && o.id !== person.id && o.id !== carrier.id &&
            o.distanceTo(carrier) <= (ctx.observerSight?.(o) ?? ctx.sightRadius)).length;
        // Thieves prefer privacy but do not require solitude; an opportunist
        // will risk a crowd for something worth having.
        const privacy = 1 / (1 + onlookers * 0.45);
        const dislike = Math.max(0, -ctx.relationships.opinion(person.id, carrier.id)) / 100;
        // Who the target is, and not only what they are carrying.
        //
        // Until this term existed `steal` was the one predatory verb in the
        // game that read nothing at all about its victim: a laden elder and a
        // laden warrior scored identically, and proximity decided between
        // them. `attack` and `threaten` had both always weighed the odds.
        //
        // It is an **addend, not a multiplier**, and that is the whole design.
        // A multiplier would make robbing an equal impossible rather than
        // merely less attractive, which is wrong twice over: hunger should
        // still drive a desperate person to rob somebody who can fight back,
        // and a `steal` that can only ever be aimed downward would make the
        // strongest person in a band untouchable. So weakness is one more
        // reason among the existing three, not a gate on any of them.
        //
        // Weighted below `hunger` on purpose. Need is still the main engine of
        // theft in this world; opportunism is a thumb on the scale.
        const easyMark = vulnerabilityOf(carrier, person);
        // M11 phase 7c, Brain's one reader of `BandRelations`, and the last
        // of the three — see this method's own note on why it is alone in
        // its commit. 0 at neutral or friendly standing, so it never props
        // up a score that used to stand on its own; up to 1 at open
        // hostility, where it is worth about as much as `dislike` already
        // is. Deliberately one-sided: a good relationship between two bands
        // does not make stealing from a stranger *more* appealing than it
        // already reads as, only a bad one makes it appeal more.
        const bandHostility = this.bandHostility(person, carrier.bandId, ctx);
        add('steal',
          (hunger * 0.8 + person.traits.greed * 0.35 + dislike * 0.4 +
            easyMark * person.traits.greed * 0.5 + bandHostility * 0.3) *
          (1 - person.traits.loyalty * 0.6) * privacy * restraint *
          this.proximityBonus(person, carrier, ctx.sightRadius));
        victim = carrier;

        // Threaten: the same want, met by menace instead of stealth. It gets
        // no help from privacy — a demand is made to the victim's face — but
        // it only appeals once the demander could plausibly make it stick,
        // which is the fight-skill gap `menaceOver` itself reads: below a
        // real edge, biting off more than you can chew, and the safer
        // stealthy option is preferred. A loyal person still will not do it;
        // an aggressive one barely needs the excuse `dislike` provides.
        const edge = person.skillFactor('fight') - carrier.skillFactor('fight');
        // Menacing one's own is the tail of aggression, not of greed.
        const menace = ownPeople
          ? ownPeopleLicence(person, person.traits.aggression, person.needs.hunger / 100)
          : strangerBrake(person);
        if (edge > 0.05 && menace > 0 && !person.isChild) {
          add('threaten',
            (hunger * 0.7 + person.traits.greed * 0.3 + dislike * 0.35 + bandHostility * 0.25) *
            (0.4 + person.traits.aggression * 1.2) * (1 - person.traits.loyalty * 0.55) *
            Math.min(1.3, 0.3 + edge * 2.5) * menace *
            this.proximityBonus(person, carrier, ctx.sightRadius));
        }
      }

    }

    // --- Sabotage ------------------------------------------------------------
    // The building-shaped half of predation, M11 phase 11b: wrecking what a
    // rival band leans on rather than what one member of it happens to be
    // carrying. `bandHostility` gates the whole thing at the door — it is
    // zero at neutral or friendly standing by design, so this never fires
    // between bands with no quarrel, only ever amplifying a hostility that
    // already exists, the same one-sided rule `attack`'s cross-band term
    // already follows. No `hunger` term: `steal` is need answering itself,
    // this is a band's standing grudge acting on a building instead of a
    // person, and mixing the two would make a well-fed pacifist band start
    // burning huts the moment its granary ran low.
    //
    // Walks `sabotageCandidatesByBand` rather than `ctx.buildings` directly —
    // see `Simulation.sabotageCandidatesByBand`'s own comment. That map is
    // already grouped by owner and already excludes anything not worth
    // considering regardless of who is asking, so the only work left here is
    // per *band*, not per *building*: skip this person's own band and any
    // band it has no quarrel with — one `Map` lookup each, `bandHostility`'s
    // whole cost — before ever touching that band's buildings, and only then
    // pay for `sameRegion` and `mayUse`'s spatial query on the few that remain.
    {
      let sabotageCandidate: Building | null = null;
      let sabotageDistance = Infinity;
      for (const [ownerBandId, owned] of ctx.sabotageCandidatesByBand) {
        if (ownerBandId === person.bandId) continue;
        if (this.bandHostility(person, ownerBandId, ctx) <= 0) continue;
        for (const b of owned) {
          if (!ctx.world.sameRegion(person.x, person.y, b.centerX, b.centerY) ||
            !withinReach(anchor, reach, b.centerX, b.centerY)) continue;
          const access = mayUse(person, b, ctx);
          if (access.watched || access.ours) continue;
          const d = person.distanceTo({ x: b.centerX, y: b.centerY });
          if (d < sabotageDistance) {
            sabotageDistance = d;
            sabotageCandidate = b;
          }
        }
      }
      if (sabotageCandidate) {
        const hostility = this.bandHostility(person, sabotageCandidate.ownerBandId, ctx);
        add('sabotage',
          hostility * (0.3 + person.traits.aggression * 1.3) *
          (1 - person.traits.loyalty * 0.5) *
          // Always another people's building: the conscience about strangers.
          (person.isChild ? conscienceBrake(person, true) : strangerBrake(person)) *
          this.proximityBonus(person, sabotageCandidate, ctx.sightRadius));
        sabotageTarget = sabotageCandidate;
      }
    }

    // --- Violence ----------------------------------------------------------
    // Scored outside the social cooldown: a fight is a rapid exchange of blows,
    // and someone who has just handed over a gift must still be able to defend
    // themselves.
    let attackScore = 0;
    // Which of the four routes below won `foe`, counted only if `attack` is
    // the action finally chosen — `npm run sim:check` reports it, and without
    // it there is no telling a revenge killing from a predator's.
    let attackRoute = '';
    // The owner's note of 2026-09-24, measured: before this, 534 of 1018
    // blows chosen in `century` were aimed at a child, and a child is
    // corrected, never beaten (`correct` below). Nor does a child pick a
    // fight: one who is hit runs, which `flee` already answers. Filtered
    // before the pick rather than after it, so that a hated child in view
    // cannot hide the hated adult behind them.
    const adults = person.isChild ? [] : neighbours.filter(other =>
      !other.isChild && other.knockedOutUntil < ctx.time.tick,
    );
    // Whoever is hitting this person right now comes first, whoever else is
    // hated more: the owner's note that "some do not defend themselves". A
    // blow that had not yet soured opinion past the revenge gate below left
    // its victim standing there taking the next one. Striking back is not a
    // question anybody's temperament or band gets a say in; whether they can
    // win still is, and somebody outmatched runs instead (`flee`).
    const assailant = person.lastHarmedBy === null ||
      ctx.time.tick - person.lastHarmedTick > SELF_DEFENCE_WINDOW
      ? undefined
      : adults.find(other => other.id === person.lastHarmedBy);
    const feudSuspect = person.feudTargetId === null ? undefined :
      adults.find(other => other.id === person.feudTargetId);
    const enemy = assailant ?? feudSuspect ?? (adults.length === 0 ? null : this.pickBest(adults, other =>
      -ctx.relationships.opinion(person.id, other.id) - person.distanceTo(other)
    )) ;
    if (enemy) {
      const selfDefence = enemy === assailant;
      const familyFeud = enemy === feudSuspect;
      const grudge = Math.max(selfDefence ? SELF_DEFENCE_GRUDGE : 0,
        familyFeud ? 0.6 : 0,
        -ctx.relationships.opinion(person.id, enemy.id) / 100);
      // The bar is high, and deliberately so. The first version let a single
      // witnessed theft justify violence, and a band would consume itself in a
      // fortnight: one theft produced a revenge beating, the beating gave every
      // onlooker a grudge, and the grudges produced more beatings. Most
      // ill-feeling should produce gossip and avoidance, not blood.
      if (grudge > 0.5) {
        // Nobody picks a fight they expect to lose. This protects a thief's
        // victim from being murdered by a stronger neighbour, and makes a crowd
        // genuinely protective: allies standing nearby are counted, so
        // hostility in a full camp stays verbal.
        // `fightingPower` is this exact expression, moved to
        // `social/Vulnerability.ts` so that `steal` can ask the same question
        // rather than growing a second answer to it. Unchanged here, on
        // purpose: the commit that extracted it was bit-identical.
        const myPower = fightingPower(person);
        const theirPower = fightingPower(enemy);
        const theirFriends = neighbours.filter(other =>
          other.id !== enemy.id &&
          ctx.relationships.opinion(other.id, enemy.id) > 15
        ).length;
        const boldness = Math.max(0, myPower - theirPower * 0.8) / (1 + theirFriends);

        // Stashed rather than added, because predation below competes for the
        // same verb and the winner has to set `foe` as well as the score. Two
        // `add('attack', ...)` calls would put two rows with one id into a
        // table the HUD and `npm run why` both read as a list of distinct
        // options, and mutating the row after the fact would bypass the
        // appetite and hysteresis multipliers `add` applies.
        //
        // M11 phase 7c: a multiplier, not a second addend beside `grudge`,
        // and deliberately after the `grudge > 0.5` gate rather than folded
        // into it — the gate stays a question about this one enemy, and
        // `bandHostility` only ever amplifies a blow already justified by
        // personal grievance, up to 1.5x at open war between the two bands.
        // Inside a band, a grudge is answered with gossip, avoidance, a
        // faction or exile — and with a blow only by the far tail of the
        // temperament curve (`Restraint.IN_GROUP_TAIL`), about one person in
        // a hundred. Across a band line the grudge stands as it always has.
        const licence = selfDefence || enemy.bandId !== person.bandId
          ? 1 : tailLicence(person.traits.aggression) * conscienceBrake(person);
        // And fear of this particular person holds a hand back: somebody who
        // has hurt you before is somebody you expect to hurt you again. The
        // owner's "fear should brake the attacks too". Not when they are
        // hurting you now — that is when fear turns into fighting back or
        // running, and `flee` is scored below.
        const dread = selfDefence ? 0 : ctx.relationships.dread(person.id, enemy.id) / 100;
        attackScore = grudge * grudge * boldness *
          (0.5 + person.traits.aggression * 2.5) *
          (1 + this.bandHostility(person, enemy.bandId, ctx) * 0.5) *
          licence * (1 - dread * DREAD_BRAKE)
          * this.proximityBonus(person, enemy, ctx.sightRadius);
        foe = enemy;
        attackRoute = selfDefence ? 'self_defence' : 'revenge';
      }
    }

    // --- Predation ---------------------------------------------------------
    // The second half of the owner's note: someone aggressive, facing someone
    // defenceless, does not need a grudge first.
    //
    // The revenge route above is the only way to `attack` there has ever been,
    // and it is gated on `grudge > 0.5` — opinion below -50. **Nothing reaches
    // it.** The `lean` scenario exists precisely to put the world under
    // pressure, it runs at 23% hostile relationships against the default
    // world's 5%, and on the build where that scenario was introduced `attack`
    // did not appear in its action table at all. A world three times more
    // bitter than normal produced no violence whatsoever, because bitterness is
    // not what that gate measures. So this is not a coefficient that wants
    // raising; it is a route that does not exist.
    //
    // Everything about this one is built to keep it rare and keep it ugly:
    //
    //  - **It picks the weakest neighbour, not the most hated.** A different
    //    question needs a different candidate, and pointing predation at the
    //    enemy the revenge route already found would just be revenge with a
    //    lower bar.
    //  - **`helpless` is squared.** A slight edge is worth almost nothing; this
    //    only speaks up for somebody who is genuinely defenceless.
    //  - **`aggression` is thresholded at the midpoint, not scaled from zero.**
    //    Traits are drawn around 0.5, so roughly half of everyone alive can
    //    never take this route at all, however convenient the target. That is
    //    the difference between a world with predators in it and a world where
    //    everyone is one.
    //  - **Never against kin.** Blood is the one line this does not cross,
    //    checked on `kinship` rather than on household so it holds for a
    //    brother in another band.
    //  - **Their allies stop it**, exactly as in revenge, and being seen makes
    //    it worse rather than better — `privacy` is borrowed from `steal`,
    //    because this is the same fear a thief has and not the fear a brawler
    //    has. A man avenging an insult wants witnesses; a man beating a
    //    cripple for their pack does not.
    //
    // It is scored as a candidate against the revenge route rather than added
    // beside it, because two `add('attack', ...)` calls would put two rows with
    // one id into a table the HUD and `npm run why` both read as a list of
    // distinct options.
    // Never a child, and one's own people only by the far tail — the same
    // two lines the revenge route above now keeps.
    const preyLicence = tailLicence(person.traits.aggression) * conscienceBrake(person);
    const candidates = adults.filter(other => other.bandId !== person.bandId || preyLicence > 0);
    const prey = candidates.length === 0 ? null : this.pickBest(candidates, other =>
      vulnerabilityOf(other, person) * 12 - person.distanceTo(other)
    );
    if (prey) {
      const score = this.predationAppeal(person, prey, neighbours, ctx) *
        (prey.bandId === person.bandId ? preyLicence : strangerBrake(person));
      // Only if it beats what revenge already offered, and only then does the
      // blow change hands — so the score and the target never come apart, the
      // way they did before `foe` existed.
      if (score > attackScore) {
        attackScore = score;
        foe = prey;
        attackRoute = 'predation';
      }
    }

    // --- Territory -----------------------------------------------------------
    // M11 phase 14b, the third route to `attack` and the last reader of fear:
    // a frightened person defends the band's ground. See `DEFEND_AT` in
    // `Fear.ts` for the order — warned first, struck only if they stay.
    //
    // `warn` is stashed rather than added for the same reason `attack` is:
    // since phase 15b a second route offers it too, and two rows with one id
    // would read in `npm run why` as two distinct options.
    let warnScore = 0;
    // `restrain` has three routes since phase 15d — one of your own caught at
    // it, an outsider caught at it, and a captive to be taken — stashed for
    // the same reason `warn` and `attack` are.
    let restrainScore = 0;
    {
      const home = ctx.homes?.get(person.bandId);
      const fear = fearOf(person);
      if (home && fear >= DEFEND_AT && !person.isChild) {
        const innerSq = (TERRITORY_RADIUS * INNER_SHARE) ** 2;
        const trespasser = this.pickBest(neighbours.filter(other =>
          other.bandId !== person.bandId && !other.isChild &&
          ctx.homes!.has(other.bandId) &&
          (other.x - home.x) ** 2 + (other.y - home.y) ** 2 <= innerSq &&
          ctx.bandRelations.standing(person.bandId, other.bandId) < DEFEND_BELOW_STANDING &&
          ctx.relationships.kinship(person.id, other.id) === 0
        ), other => -person.distanceTo(other));
        if (trespasser) {
          const since = ctx.time.tick - person.warnedOffTick;
          const warned = person.warnedOffId === trespasser.id && since < WARN_MEMORY;
          if (!warned) {
            warnScore = (0.3 + fear) * (0.5 + person.traits.aggression) *
              this.proximityBonus(person, trespasser, ctx.sightRadius);
            intruder = trespasser;
          } else if (since >= WARN_GRACE) {
            // Nobody picks a fight they expect to lose, here as in revenge.
            // Their allies count against it; the defender's own band standing
            // round them is what makes a camp dangerous to walk into.
            const myPower = fightingPower(person);
            const theirPower = fightingPower(trespasser);
            const mine = neighbours.filter(other =>
              other.bandId === person.bandId && other.id !== person.id && !other.isChild).length;
            const theirs = neighbours.filter(other =>
              other.bandId === trespasser.bandId && other.id !== trespasser.id && !other.isChild).length;
            const boldness = Math.max(0, myPower * (1 + mine * 0.25) - theirPower * 0.8) / (1 + theirs);
            const score = Math.min(DEFEND_CEILING, fear * boldness * (0.5 + person.traits.aggression * 2)) *
              this.proximityBonus(person, trespasser, ctx.sightRadius);
            if (score > attackScore) {
              attackScore = score;
              foe = trespasser;
              attackRoute = 'territory';
              telemetry.count('defend_territory_chosen');
            }
          }
        }
      }
    }

    // --- Caught in the act ---------------------------------------------------
    // M11 phase 15b, the witness's ladder, outsider rung (owner's note 9).
    // Somebody who saw an outsider take, use or wreck what belongs to their
    // people (`Defence.noteCaught`) warns them off, and strikes if they are
    // still there once `WARN_GRACE` has passed — the same two steps and the
    // same bookkeeping as the defence of the ground above, because it is the
    // same act with a different reason for it. What is different is the
    // trigger: this needs no fear and no inner territory, only to have seen
    // it. A thief caught at a store on the edge of the band's land is caught
    // all the same.
    //
    // Only while the offender is in sight: a thief who has got away is a
    // grievance, and grievances already have revenge.
    {
      const caughtId = caughtOffender(person, ctx.time.tick);
      const offender = caughtId === null || person.isChild
        ? undefined
        : neighbours.find(other => other.id === caughtId);
      // A child of the band is `correct`'s, below, and not held down; a
      // child of another people is warned off and never struck.
      if (offender && offender.bandId === person.bandId && !offender.isChild) {
        // M11 phase 15b.3, the rung for one of the witness's own people: hold
        // them back rather than warn them off. Only somebody the witness can
        // hope to hold, with the bandmates standing by them; the one who
        // cannot — or who tried and lost — is 15b.4's, calling for help. Kin
        // are not exempt, unlike every blow in this file: holding back your
        // own brother is exactly what a brother does.
        //
        // Not while a need would break the struggle off. **Measured**: without
        // this gate `century` offered the rung 581 times and won 21 holds,
        // while 102 struggles stopped for thirst and 77 for cold on their
        // first tick — the scorer kept choosing a hold the executor would not
        // let them begin, the ping-pong `pressedByNeed` exists to prevent.
        const tick = ctx.time.tick;
        if (!isHeld(offender, tick) && tick - person.restrainFailedTick > CAUGHT_MEMORY &&
          !pressedByNeed(person, ctx.needs.workLimits)) {
          const standingBy = neighbours.filter(other =>
            other.bandId === person.bandId && other.id !== offender.id && !other.isChild &&
            other.distanceTo(offender) <= 4).length;
          const mine = fightingPower(person) * (1 + standingBy * 0.5);
          if (mine >= fightingPower(offender) * RESTRAIN_NERVE) {
            restrainScore = CAUGHT_RESTRAIN * (0.5 + person.traits.loyalty) *
              this.proximityBonus(person, offender, ctx.sightRadius);
            restrainee = offender;
            telemetry.count('caught_restrain_offered');
          } else if (tick - person.calledForHelpTick > CALL_MEMORY) {
            // M11 phase 15b.4: too strong to hold alone — call for help.
            add('call_for_help', CALL_FOR_HELP * (0.5 + person.traits.loyalty));
            telemetry.count('caught_call_offered');
          }
        } else if (!isHeld(offender, tick) && tick - person.calledForHelpTick > CALL_MEMORY &&
          !pressedByNeed(person, ctx.needs.workLimits)) {
          // Tried to hold them and lost: the next rung is the same shout.
          add('call_for_help', CALL_FOR_HELP * (0.5 + person.traits.loyalty));
          telemetry.count('caught_call_offered');
        }
      } else if (offender && offender.bandId !== person.bandId &&
        ctx.relationships.kinship(person.id, offender.id) === 0) {
        const fear = fearOf(person);
        const since = ctx.time.tick - person.warnedOffTick;
        const warned = person.warnedOffId === offender.id && since < WARN_MEMORY;
        if (!warned) {
          const score = CAUGHT_WARN * (1 + fear) * (0.5 + person.traits.aggression) *
            this.proximityBonus(person, offender, ctx.sightRadius);
          if (score > warnScore) {
            warnScore = score;
            intruder = offender;
            telemetry.count('caught_warn_offered');
          }
        } else if (since >= WARN_GRACE && !offender.isChild &&
          usingPropertyOf(offender, person.bandId, id => ctx.buildings.find(b => b.id === id))) {
          // The same sizing-up as the defence of the ground, with the stake
          // of having seen it in place of the fear that route needs.
          //
          // Only against somebody still at it, warned and back at the store
          // or the hut. **Measured**: the first version struck anybody
          // caught and still in sight once the grace was up, and across
          // twenty seeds of `century` it cost twelve points of survival,
          // raised blows between peoples by a fifth and murders by nearly a
          // third, and moved the violence *away* from the camps — a thief
          // who had stopped and wandered off was beaten wherever the witness
          // next saw them, and every such beating seeded a revenge.
          const myPower = fightingPower(person);
          const theirPower = fightingPower(offender);
          const mine = neighbours.filter(other =>
            other.bandId === person.bandId && other.id !== person.id && !other.isChild).length;
          const theirs = neighbours.filter(other =>
            other.bandId === offender.bandId && other.id !== offender.id && !other.isChild).length;
          // M11 phase 15d, capture in the act: with a rope in hand, a warned
          // offender still at it is held and tied rather than struck — the
          // holder ties them (`ActionSystem.doRestrain`) and the rope makes
          // them this band's captive. Same nerve test as holding one's own.
          if (person.inventory.count('rope') > 0 && techPower(person, 'cordage') > 0 &&
            !isHeld(offender, ctx.time.tick) && !pressedByNeed(person, ctx.needs.workLimits) &&
            myPower * (1 + mine * 0.5) >= theirPower * RESTRAIN_NERVE) {
            const score = CAUGHT_RESTRAIN * (0.5 + person.traits.loyalty) *
              this.proximityBonus(person, offender, ctx.sightRadius);
            if (score > restrainScore) {
              restrainScore = score;
              restrainee = offender;
              telemetry.count('caught_capture_offered');
            }
          }
          const boldness = Math.max(0, myPower * (1 + mine * 0.25) - theirPower * 0.8) / (1 + theirs);
          const score = Math.min(DEFEND_CEILING,
            (0.5 + fear * 0.5) * boldness * (0.5 + person.traits.aggression * 2)) *
            this.proximityBonus(person, offender, ctx.sightRadius);
          if (score > attackScore) {
            attackScore = score;
            foe = offender;
            attackRoute = 'caught';
            telemetry.count('caught_attack_offered');
          }
        }
      }
    }
    if (warnScore > 0) add('warn', warnScore);

    // --- Correcting a child --------------------------------------------------
    // The owner's note of 2026-09-24: "if a child does something wrong — steals,
    // say — the members of the tribe correct them, and the child does not do
    // it again." Any adult of the band who saw it (`Restraint.noteMischief`),
    // not only a parent: a band raises its children together. Not while a need
    // would break it off, the gate every rung of the witness's ladder keeps.
    {
      const childId = person.isChild ? null : mischiefChild(person, ctx.time.tick);
      const child = childId === null ? undefined : neighbours.find(other => other.id === childId);
      if (child && child.isChild && child.bandId === person.bandId &&
        !pressedByNeed(person, ctx.needs.workLimits)) {
        add('correct', CORRECT * (0.5 + person.traits.loyalty) *
          this.proximityBonus(person, child, ctx.sightRadius));
        correctee = child;
        telemetry.count('correct_offered');
      }
    }

    // --- Making amends ---------------------------------------------------------
    // M12 phase 2a. A debt is paid when three things meet: the one owed is
    // here and still minds it, there is enough in hand to make a real offer
    // (`OFFER_AT_LEAST`), and something in this person wants it squared.
    // Inside a band that is loyalty and upbringing; toward another people it
    // is the upbringing their own people gave them about strangers (phase 2d)
    // and fear of the one they wronged — wergild was always partly the price
    // of not being paid back in kind. Greed holds on to the goods.
    if (!person.isChild && person.debts.length > 0 && !pressedByNeed(person, ctx.needs.workLimits)) {
      let best = 0;
      for (const debt of person.debts) {
        if (ctx.time.tick - debt.refusedTick < REFUSAL_COOLDOWN) continue;
        const owed = neighbours.find(other => other.id === debt.toId);
        if (!owed) continue;
        // Nobody pays a debt nobody minds: read off the face of the one owed.
        const resentment = Math.min(1, Math.max(0, -ctx.relationships.opinion(owed.id, person.id) / 50));
        if (resentment <= 0) continue;
        const offer = offerFor(person, debt);
        if (offer.value < debt.worth * OFFER_AT_LEAST) continue;
        const dread = ctx.relationships.dread(person.id, owed.id) / 100;
        const duty = owed.bandId === person.bandId
          ? (0.3 + person.traits.loyalty) * (0.5 + person.conscience)
          : 0.2 + person.conscienceAbroad * 0.8 + dread * 0.8;
        const score = AMENDS * duty * resentment * (1 - person.traits.greed * 0.6) *
          this.proximityBonus(person, owed, ctx.sightRadius);
        if (score > best) {
          best = score;
          amendsTo = owed;
        }
      }
      if (best > 0) {
        add('make_amends', best);
        telemetry.count('amends_offered');
      }
    }

    const { complainTo, parleyWith } = scoreInstitutionalJustice(person, neighbours, ctx, ctx.time.tick, drive.safety, {
      add,
      pressedByNeed: () => pressedByNeed(person, ctx.needs.workLimits),
      proximityBonus: target => this.proximityBonus(person, target, ctx.sightRadius),
      pickBest: (candidates, score) => this.pickBest(candidates, score),
    });

    // M15 phase 8: a costly feud leaves fear behind. When the person also
    // holds a personal grievance against a reachable rival, that fear can
    // turn into a peace offering instead of another blow.
    if (!person.isChild && person.captiveOf === null && drive.safety > 0.15 &&
      !pressedByNeed(person, ctx.needs.workLimits)) {
      const rival = this.pickBest(neighbours.filter(other => other.bandId !== person.bandId &&
        !other.isChild && other.captiveOf === null &&
        ctx.bandRelations.standing(person.bandId, other.bandId) < 0 &&
        ctx.relationships.opinion(person.id, other.id) < 0), other =>
        ctx.relationships.opinion(person.id, other.id) - person.distanceTo(other));
      if (rival) {
        add('make_peace', drive.safety * (0.25 + person.traits.tradition * 0.25) *
          this.proximityBonus(person, rival, ctx.sightRadius));
        peaceWith = rival;
        telemetry.count('make_peace_offered');
      }
    }

    // --- Taking captives -------------------------------------------------------
    // M11 phase 15d. Two routes; the third way in, capture in the act, is the
    // witness's ladder above.
    //
    // The first: somebody carrying a rope, among a people this one is at odds
    // with, who finds one of them defenceless. The predation route's own appeal (`predationAppeal`), so
    // the same victim is weighed the same way, raised by
    // `CAPTURE_OVER_PREDATION` — with a rope in hand a captive is worth more
    // than a beating, and the capture displacing the blow is what keeps this
    // from adding to the killing. Held, then tied by the holder, then theirs.
    if (!person.isChild && person.captiveOf === null && person.inventory.count('rope') > 0 &&
      techPower(person, 'cordage') > 0 && !pressedByNeed(person, ctx.needs.workLimits)) {
      const tick = ctx.time.tick;
      const quarry = this.pickBest(neighbours.filter(other =>
        other.bandId !== person.bandId && !isHeld(other, tick) &&
        this.bandHostility(person, other.bandId, ctx) > 0
      ), other => vulnerabilityOf(other, person) * 12 - person.distanceTo(other));
      if (quarry) {
        const score = this.predationAppeal(person, quarry, neighbours, ctx) * CAPTURE_OVER_PREDATION;
        if (score > restrainScore) {
          restrainScore = score;
          restrainee = quarry;
          telemetry.count('capture_offered');
        }
      }
    }
    ({ restrainScore, restrainee } = scoreRaidCapture(person, neighbours, ctx, restrainScore, restrainee, {
      pressedByNeed: () => pressedByNeed(person, ctx.needs.workLimits),
      pickBest: (candidates, score) => this.pickBest(candidates, score),
      proximityBonus: target => this.proximityBonus(person, target, ctx.sightRadius),
    }));
    if (restrainScore > 0) add('restrain', restrainScore);

    // --- Patrol ------------------------------------------------------------------
    // M11 phase 15e. A guard walks the band's ground — past its own
    // buildings, stores first, because that is where a thief or a saboteur
    // comes. **Measured**: the first round was a ring at half the territory's
    // radius, and `guards-see` failed on three of the four scenarios with
    // guards in them — a guard out on the ring found strangers no more often
    // than anybody working near camp, because strangers came *to* the camp.
    //
    // The round is a fixed walk, not a search: which building, or which point
    // of the ring for a band with none, comes from the time and the guard's
    // own id, so rounds spread and two guards walk different ones — no draw,
    // because nothing about a patrol is chance and a draw here would move
    // every stream after `actionRng`.
    if (person.job === 'guard' && !person.isChild && person.captiveOf === null &&
      !pressedByNeed(person, ctx.needs.workLimits)) {
      const home = ctx.homes?.get(person.bandId);
      if (home) {
        const round = Math.floor(ctx.time.tick / PATROL_LINGER) + person.id * 7;
        const own = ctx.buildings.filter(b =>
          b.ownerBandId === person.bandId && b.complete && !b.ruined &&
          ctx.world.sameRegion(person.x, person.y, b.centerX, b.centerY));
        if (own.length > 0) {
          own.sort((a, b) => (b.def.storage > 0 ? 1 : 0) - (a.def.storage > 0 ? 1 : 0) || a.id - b.id);
          const stores = own.filter(b => b.def.storage > 0).length;
          // Every other round at a store, when there is one.
          const pool = stores > 0 && round % 2 === 0 ? own.slice(0, stores) : own;
          const at = pool[round % pool.length]!;
          patrolPoint = { x: at.centerX, y: at.centerY };
        }
        for (let k = 0; k < 6 && !patrolPoint; k++) {
          const angle = (round + k) * 2.399963;
          const x = home.x + Math.cos(angle) * TERRITORY_RADIUS * PATROL_REACH;
          const y = home.y + Math.sin(angle) * TERRITORY_RADIUS * PATROL_REACH;
          if (ctx.world.isWalkable(x, y) && ctx.world.sameRegion(person.x, person.y, x, y)) {
            patrolPoint = { x, y };
          }
        }
        if (patrolPoint) add('patrol', PATROL);
      }
    }

    // --- Investigating a killing ---------------------------------------------------
    // M11 phase 16d. An open investigation draws its investigator back to
    // where the body was found until it is solved or given up. See
    // `Investigation.ts`.
    if (person.investigation) {
      const open = person.investigation;
      if (ctx.time.tick > open.untilTick) {
        person.investigation = null;
        telemetry.count('murder_unsolved');
      } else if (!person.isChild && !pressedByNeed(person, ctx.needs.workLimits) &&
        ctx.world.sameRegion(person.x, person.y, open.x, open.y)) {
        add('investigate', INVESTIGATE);
        investigatePoint = { x: open.x, y: open.y };
      }
    }

    // --- A gift -------------------------------------------------------------------
    // M11 phase 17a: wealth into standing. Somebody carrying more of a made
    // thing than they want for themselves (`RecipeDef.keep`) gives the spare
    // to one of their own who has none — the big man's generosity, and a
    // deed (`gift`) that raises their household's renown (6c) and warms
    // whoever sees it. Weighed like giving food, by regard, bond, greed and
    // loyalty; only ever to somebody without one, so nobody is loaded with a
    // second axe they will only give away again.
    if (!person.isChild && !pressedByNeed(person, ctx.needs.workLimits)) {
      for (const recipe of Object.values(RECIPES)) {
        if (recipe.keep <= 0) continue;
        const itemId = Object.keys(recipe.output)[0]!;
        if (person.inventory.count(itemId) <= recipe.keep) continue;
        const to = this.pickBest(neighbours.filter(other =>
          other.bandId === person.bandId && !other.isChild && other.inventory.count(itemId) === 0 &&
          other.carrying < other.carryCapacity
        ), other => ctx.relationships.opinion(person.id, other.id) + this.bond(person, other, ctx) * 12 -
          person.distanceTo(other) * 2);
        if (!to) continue;
        const regard = Math.max(0, ctx.relationships.opinion(person.id, to.id)) / 100;
        add('gift', (0.3 + regard * 0.8 + this.bond(person, to, ctx) * 0.6) *
          (1 - person.traits.greed * 0.7) * (0.3 + person.traits.loyalty) * (1 + status * STATUS_READER_PULL) *
          this.proximityBonus(person, to, ctx.sightRadius));
        giftee = to;
        giftItem = itemId;
        telemetry.count('gift_offered');
        break;
      }
    }

    // --- A feast (M15 phase 38a) ---------------------------------------------------
    // `brewing`'s second half, and the surplus `gift` was missing: not a spare
    // in the pack but a store with more in it than the household eats. Worth
    // calling when there is a table's worth of food, a cup to pour and enough
    // of one's own people in sight of the store to make an evening of it.
    // What makes somebody *want* to is the big man's motive — their household
    // standing below the band's (`status`) — and lonely people about them;
    // greed holds it back, because a feast is the store going down. See
    // `social/Feast.ts`.
    const templeId = ctx.templeByBand?.get(person.bandId);
    const temple = templeId === undefined ? null : ctx.buildingsById.get(templeId) ?? null;
    const isChief = ctx.chiefByBand.get(person.bandId) === person.id;
    if (!person.isChild && !pressedByNeed(person, ctx.needs.workLimits) && mayHostFeast(person, isChief, temple)) {
      const household = person.householdId === null ? null : ctx.householdsById.get(person.householdId) ?? null;
      const venue = feastVenue(person, household, isChief, ctx.buildings, ctx.buildingsById, ctx.time.day, temple);
      if (venue) {
        const guests = ctx.peopleHash.queryRadius(venue.centerX, venue.centerY, FEAST_RADIUS)
          .filter(other => other.alive && other.id !== person.id && other.bandId === person.bandId &&
            !other.isChild).length;
        if (guests >= FEAST_MIN_GUESTS) {
          const lonelyNear = neighbours.reduce(
            (worst, other) => other.bandId === person.bandId
              ? Math.max(worst, other.needs.company / 100, belongingNeed(other)) : worst, 0);
          add('feast', FEAST * (0.2 + status * 1.2 + lonelyNear * 0.4) * (1 - person.traits.greed * 0.6) *
            this.proximityBonus(person, { x: venue.centerX, y: venue.centerY }, ctx.sightRadius));
          feastStore = venue;
          telemetry.count('feast_considered');
        }
      }
    }
    // And going to one. Anybody who can see a feast under way and has not yet
    // been served: the hungry for the plate, the lonely for the company, and
    // whoever thinks well of the host for the host. One's own people, kin or
    // a friend — a stranger's feast is not one you walk into.
    {
      const host = ctx.peopleHash.queryRadius(person.x, person.y, FEAST_RADIUS).find(other =>
        other.alive && other.action === 'feast' && other.feastServed !== null &&
        !other.feastServed.includes(person.id) && other.id !== person.id &&
        ctx.world.sameRegion(person.x, person.y, other.x, other.y) &&
        (other.bandId === person.bandId || ctx.relationships.kinship(person.id, other.id) > 0 ||
          ctx.relationships.opinion(person.id, other.id) > 15));
      if (host) {
        const regard = Math.max(0, ctx.relationships.opinion(person.id, host.id)) / 100;
        add('attend', ATTEND * (0.3 + hunger * 0.8 + person.needs.company / 100 * 0.8 + regard * 0.5) *
          this.proximityBonus(person, host, ctx.sightRadius));
        feastHost = host;
      }
    }

    // --- Hiding a body -------------------------------------------------------------
    // M11 phase 16's gate. A killer whose killing nobody saw, still marked by
    // it, with nobody else about, hides the body: into the water if there is
    // water within reach of it, cut up past knowing if not. **Measured, and
    // the reason it exists**: without it `bodies-are-found` found every body
    // in `lean`, `craft` and `stewards` — a killing nobody saw could no longer
    // be a perfect crime by construction, but it could not be one by effort
    // either, which is the half of the owner's note the finding makes matter.
    if (person.lastKillId !== null && person.lastKillUnseen && ctx.corpseHash &&
      ctx.time.tick < person.bloodiedUntil && !person.isChild &&
      !pressedByNeed(person, ctx.needs.workLimits) &&
      !neighbours.some(other => !other.isChild)) {
      const victim = person.lastKillId;
      const body = ctx.corpseHash.queryRadius(person.x, person.y, ctx.sightRadius * 2)
        .find(c => c.person.id === victim && !c.dismembered);
      if (body) {
        const water = ctx.shoreHash.findNearest(body.x, body.y, CONCEAL_WATER_REACH,
          tile => ctx.world.sameRegion(body.x, body.y, tile.x, tile.y));
        add(water ? 'drag' : 'dismember', CONCEAL * (0.5 + person.traits.malice));
        concealCorpse = body;
        telemetry.count(water ? 'conceal_drag_offered' : 'conceal_cut_offered');
      }
    }

    // --- Escape ------------------------------------------------------------------
    // M11 phase 15d. A captive with nobody of the captor band in sight slips
    // away — the mirror of `mayUse`, attention and not permission — and a
    // cowed one is less likely to try. Once away, the same verb is the walk
    // home, picked back up after every drink until the old camp is near.
    if (!person.isChild && !pressedByNeed(person, ctx.needs.workLimits)) {
      if (isCaptive(person)) {
        if (!captorWatching(person, ctx.peopleHash, ctx.sightRadius)) {
          add('escape', ESCAPE * (1 - fearOf(person) * 0.7));
          telemetry.count('escape_offered');
        }
      } else if (isEscapee(person)) {
        const home = ctx.homes?.get(person.captiveFrom!);
        if (home && Math.hypot(person.x - home.x, person.y - home.y) > HOME_REACHED) {
          add('escape', ESCAPE_HOME);
        }
      }
    }

    // --- Tying up -------------------------------------------------------------
    // M11 phase 15c. Somebody who knows `cordage` and carries a rope ties up
    // a person one of their own is holding. Never their own kin — tying a
    // brother is a step past holding him back — and only a person held by
    // this band, so a rope is never how anybody joins somebody else's fight.
    if (!person.isChild && person.inventory.count('rope') > 0 && techPower(person, 'cordage') > 0 &&
      !pressedByNeed(person, ctx.needs.workLimits)) {
      const tick = ctx.time.tick;
      const held = this.pickBest(neighbours.filter(other => {
        if (!isHeld(other, tick) || isBound(other, tick) || other.heldBy === null) return false;
        if (ctx.relationships.kinship(person.id, other.id) > 0) return false;
        const holder = neighbours.find(h => h.id === other.heldBy);
        return holder !== undefined && holder.bandId === person.bandId;
      }), other => -person.distanceTo(other));
      if (held) {
        add('bind', BIND_HELD * this.proximityBonus(person, held, ctx.sightRadius));
        bindTarget = held;
        telemetry.count('bind_offered');
      }
    }

    // --- Answering a call ----------------------------------------------------
    // M11 phase 15b.4. Somebody heard a shout for help. Only from one of their
    // own people, kin, or a friend: a stranger's shout is a stranger's
    // business. They come not knowing what it is about; the caller tells them
    // when they get there (`ActionSystem.doAnswerCall`).
    {
      const callerId = helpCaller(person, ctx.time.tick);
      if (callerId !== null && !person.isChild && !pressedByNeed(person, ctx.needs.workLimits)) {
        const caller = ctx.peopleHash
          .queryRadius(person.x, person.y, EARSHOT * 1.5)
          .find(other => other.id === callerId && other.alive);
        if (caller && ctx.world.sameRegion(person.x, person.y, caller.x, caller.y) &&
          (caller.bandId === person.bandId ||
            ctx.relationships.kinship(person.id, caller.id) > 0 ||
            ctx.relationships.opinion(person.id, caller.id) > 15)) {
          add('answer_call', ANSWER_CALL * (0.5 + person.traits.loyalty) *
            this.proximityBonus(person, caller, ctx.sightRadius));
          helpCallerTarget = caller;
        }
      }
    }

    // Defending kin is a separate route into the existing verbs: bandmates
    // restrain a local aggressor, while a child's family confronts an outsider.
    // The child's parent outranks household and band ties; self-defence below
    // still has final say when the person is the one being hit.
    if (ctx.motivation.kinDefence && !person.isChild) {
      let protectedPerson: Person | null = null;
      let attacker: Person | null = null;
      let protectedKind: 'child' | 'household' | 'band' = 'band';
      let rank = -1;
      for (const child of neighbours) {
        if (!child.isChild || child.lastHarmedBy === null ||
          ctx.time.tick - child.lastHarmedTick > UNDER_ATTACK_TICKS) continue;
        const kind = person.childIds.includes(child.id) ? 'child'
          : person.householdId !== null && child.householdId === person.householdId ? 'household'
          : child.bandId === person.bandId ? 'band' : null;
        if (!kind) continue;
        const aggressor = assailantOf(child, id => neighbours.find(other => other.id === id), ctx.time.tick);
        if (!aggressor || aggressor.id === person.id) continue;
        const candidateRank = kind === 'child' ? 3 : kind === 'household' ? 2 : 1;
        telemetry.count('kin_attack_seen_' + kind);
        if (candidateRank > rank || (candidateRank === rank && protectedPerson &&
          person.distanceTo(child) < person.distanceTo(protectedPerson))) {
          protectedPerson = child;
          attacker = aggressor;
          protectedKind = kind;
          rank = candidateRank;
        }
      }
      if (protectedPerson && attacker) {
        const priority = protectedKind === 'child' ? RESPOND
          : protectedKind === 'household' ? RESPOND * 0.9
          : (0.4 + person.traits.aggression * 0.6 + person.traits.loyalty * 0.4);
        if (attacker.bandId === person.bandId) {
          const row = scores.find(candidate => candidate.id === 'restrain');
          if (row) row.score = Math.max(row.score, priority);
          else scores.push({ id: 'restrain', score: priority });
          restrainee = attacker;
          kinDefence = 'restrain';
        } else {
          const myPower = fightingPower(person);
          const theirPower = fightingPower(attacker);
          const theirFriends = neighbours.filter(other => other.id !== attacker.id &&
            ctx.relationships.opinion(other.id, attacker.id) > 15).length;
          const odds = Math.max(0, myPower - theirPower * 0.8) / (1 + theirFriends);
          if (protectedKind !== 'child' && odds < 0.2) {
            const row = scores.find(candidate => candidate.id === 'call_for_help');
            if (row) row.score = Math.max(row.score, priority);
            else scores.push({ id: 'call_for_help', score: priority });
            kinDefence = 'call_for_help';
          } else {
            const defenceScore = priority * (protectedKind === 'child' ? 1 : Math.max(0.2, odds));
            if (defenceScore > attackScore) {
              attackScore = defenceScore;
              foe = attacker;
              attackRoute = 'defend_kin';
              kinDefence = 'attack';
            }
          }
        }
      }
    }

    // One row, whichever reason won it, with `foe` naming the person that
    // reason was about.
    if (attackScore > 0) add('attack', attackScore);

    // --- Building ----------------------------------------------------------
    // Unfinished work in camp draws comfortable people. Deliberately scored
    // just above idle gathering, so a band gets its huts up during the good
    // weather rather than only when someone is already freezing.
    const comfortNow = 1 - Math.max(
      person.needs.hunger, person.needs.thirst, person.needs.fatigue
    ) / 100;
    if (comfortNow > 0.45) {
      site = this.pickBest(
        ctx.buildings.filter(b =>
          (ctx.orderedConstructionSiteId === undefined || b.id === ctx.orderedConstructionSiteId) &&
          (!b.complete ||
          // M11 phase 11b: a sabotaged building of one's own band draws the
          // same builder a fresh frame would, at the same skill and the same
          // comfort gate — a hut does not know the difference between never
          // having walls and having lost them, and `materialsReady` is
          // trivially true on anything already once delivered, so this falls
          // straight into the `ready` branch below and needs no branch of its
          // own. Not a foreign building: `Building.repair` asks nobody's
          // permission, but nothing here should send someone across a band
          // line to volunteer for it either.
          (b.durability !== null && b.durability < b.def.workTicks &&
            b.ownerBandId === person.bandId)) &&
          b.ownerBandId === person.bandId &&
          (b.sponsorId === person.id || b.backers.includes(person.id) ||
            (person.order !== null && person.targetBuildingId === b.id))),
        b => -person.distanceTo({ x: b.centerX, y: b.centerY })
      );
      if (site && site.def.earthwork) {
        // M15 phase 26c: ground to be moved is worked with the earth verbs, on
        // the same score a frame draws a builder at, and only by somebody who
        // could start (a tool in hand and the idea of how to use it). Nobody is
        // sent for materials: an earthwork has none.
        if (!earthworkWorkRefusal(person, site)) {
          add(site.def.earthwork!.kind,
            (comfortNow - 0.45) * 1.4 * (0.4 + person.skillFactor('build'))
              * this.proximityBonus(person, { x: site.centerX, y: site.centerY }, ctx.sightRadius));
        }
      } else if (site) {
        // A storage pit is dug before it is lined: nobody builds on a hollow
        // that is not there, so it is not `ready` until the digging is done,
        // and whoever can dig it scores the dig on the same terms as a builder.
        const unDug = site.earth !== null && !site.earthDone;
        const digger = unDug && !earthworkWorkRefusal(person, site);
        const ready = site.materialsReady && !unDug;
        const canHelp = ready || site.wants(person.inventory);
        if (digger) {
          add('dig', (comfortNow - 0.45) * 1.4 * (0.4 + person.skillFactor('build'))
            * this.proximityBonus(person, { x: site.centerX, y: site.centerY }, ctx.sightRadius));
        }
        if (canHelp) {
          add(ready ? 'build' : 'haul',
            (comfortNow - 0.45) * 1.4 * (0.4 + person.skillFactor('build'))
              * this.proximityBonus(person, { x: site.centerX, y: site.centerY }, ctx.sightRadius));
        } else {
          // Nothing to build with: go and fetch what the site is short of.
          const pending = site;
          const missing = Object.keys(pending.def.materials)
            .find(id => pending.stillNeeds(id) > 0);
          // A heap somebody already dropped is the shortest way to a material:
          // the log a forager felled and could not carry, the flint left at a
          // dead person's feet. It competes with the node or tree below on the
          // same proximity term, so a nearer heap wins and a distant one does
          // not pull anybody off a bush at their elbow.
          if (missing && ctx.pileHash && ctx.carry && person.carrying < person.carryCapacity) {
            const short = recipeFor(missing);
            const carry = ctx.carry;
            const wantsHere = new Set(short && techPower(person, short.tech) > 0
              ? Object.keys(short.ingredients) : [missing]);
            for (const pile of ctx.pileHash.queryRadius(person.x, person.y, ctx.sightRadius, this.nearbyPiles)) {
              if (pile.empty || !ctx.world.sameRegion(person.x, person.y, pile.x, pile.y)) continue;
              if (!mayTakeFromPile(person, pile, ctx.peopleById, ctx)) continue;
              const itemId = pile.contents.entries().find(([id, count]) => count > 0 &&
                wantsHere.has(id) && canTake(person, carry, id, 1))?.[0];
              if (!itemId) continue;
              const score = (comfortNow - 0.45) * 1.5 * (0.4 + person.skillFactor('build'))
                * this.proximityBonus(person, pile, ctx.sightRadius);
              if (score > pickupBest) {
                pickupBest = score;
                pickupPile = pile;
                pickupItem = itemId;
              }
            }
          }
          // Timber comes from a standing tree and nothing else; everything
          // else is picked up off the ground.
          if (missing === 'wood') {
            // Prefer the biggest tree that is actually worth the axe. Felling
            // saplings for a hut is how a wood becomes a clearing.
            const candidate = ctx.treeHash.findNearest(
              person.x, person.y, ctx.sightRadius * 3,
              t => t.standing && t.isMature &&
                // The wider material search can revisit a remembered tree,
                // but shrinking night sight must not reveal an unseen wood.
                (person.distanceTo(t) <= ctx.sightRadius || person.placeMemory.hasNear('tree', t.x, t.y)) &&
                ctx.world.sameRegion(person.x, person.y, t.x, t.y) && withinReach(anchor, reach, t.x, t.y)
            );
            if (candidate) {
              chopOpportunity = (comfortNow - 0.45) * 1.5 * (0.4 + person.skillFactor('build'))
                * this.proximityBonus(person, candidate, ctx.sightRadius);
              // Before acquiring a usable hafted axe, do not walk to a tree
              // and repeatedly abort. Retain the opportunity for axe pickup.
              if (hasFellingAxe(person)) add('chop', chopOpportunity);
              fellTree = candidate;
            }
          } else {
            const kindFor: Record<string, string> = {
              sticks: 'sticks', thatch: 'reeds', mud: 'clay', flint: 'flint',
            };
            // A material the site wants may be something nobody can pick up.
            // The granary asks for six pots, and a pot is made rather than
            // found: `kindFor` had no entry for it, so `wantedKind` came out
            // undefined, `gather_for_site` was never scored, and the site sat
            // six pots short for ever. That is how a building could be gated
            // behind a real technology, listed in the build menu, and still be
            // unbuildable — the same shape of defect as the longhouse, and just
            // as silent.
            //
            // Fetch what the recipe is made of instead; the craft scorer below
            // turns the parts into the thing once they are in the pack.
            let wanted = missing;
            const short = wanted ? recipeFor(wanted) : null;
            if (short) {
              wanted = techPower(person, short.tech) > 0
                ? Object.keys(short.ingredients)
                  .find(id => person.inventory.count(id) < short.ingredients[id]!)
                : undefined;
            }
            const wantedKind = wanted ? kindFor[wanted] : undefined;
            if (wantedKind) {
              const source = this.findNode(person, ctx, n => n.kind === wantedKind && !n.depleted, true, anchor, reach);
              if (source) {
                add('gather_for_site', (comfortNow - 0.45) * 1.2
                  * this.proximityBonus(person, source, ctx.sightRadius));
                matNode = source;
              } else if (wantedKind === 'reeds' && ctx.snowDepth < SNOW_BURY_AT) {
                // M15 phase 23b: no reed bed in sight, but the meadow is
                // thatch too. Mown only where the site's own reach allows.
                const spot = ctx.world.findTallGrass(person.x, person.y, ctx.sightRadius, CUT_ABOVE);
                if (spot && withinReach(anchor, reach, spot.x, spot.y)) {
                  add('cut_grass', (comfortNow - 0.45) * 1.0
                    * this.proximityBonus(person, spot, ctx.sightRadius));
                  grassSpot = spot;
                }
              }
            }
          }
        }
      }
    }

    // --- Sow, spread and reap ----------------------------------------------
    //
    // M8.2. Two verbs over one target, and the target is chosen by what is
    // standing on it: a ripe field wants reaping and a bare one wants sowing,
    // and no plot is ever both. Both are scored the way `store` and `take` are,
    // on proximity against the band's own ground, because **proximity dominates
    // this scorer** — a field sited across the valley is the fish trap that
    // filled up and was never emptied again, and the planner sites plots near
    // the fire for exactly that reason.
    let fieldTarget: Building | null = null;
    const plots = ctx.buildings.filter(b =>
      b.crop !== null && b.complete && !b.ruined && this.canUse(person, b, ctx));
    if (plots.length > 0) {
      const nearestPlot = (want: (b: Building) => boolean): Building | null =>
        this.pickBest(plots.filter(want),
          b => -person.distanceTo({ x: b.centerX, y: b.centerY }));

      // Reaping first, and it wins ties with sowing by being worth more: a ripe
      // crop is food standing in a field with a week to live, and a bare plot
      // will still be bare tomorrow. Hunger raises it the way it raises
      // foraging, and `greed` carries the rest — bringing in a harvest is the
      // most stockpiling act in the game.
      const ripe = nearestPlot(b => b.crop!.isRipe);
      if (ripe) {
        add('reap',
          (0.9 + hunger * 1.4 + person.traits.greed * 0.4) *
            this.proximityBonus(person, { x: ripe.centerX, y: ripe.centerY }, ctx.sightRadius));
        fieldTarget = ripe;
      }

      // Spreading, which pays nothing this year either, and is the only thing
      // anybody ever does for the sake of a field their grandchildren will
      // reap. Scored on how worn the ground actually is, so a band with a heap
      // and a plot in good heart leaves it alone — `doSpread` refuses on the
      // same test, and a scorer that sent people to spread compost on ground
      // that wants none is a band walking back and forth all season.
      //
      // Above sowing and below reaping: a tired plot is worth putting right
      // before it is worth sowing again, and a ripe crop is worth more than
      // either because it is food with a week to live.
      if (techPower(person, 'composting') > 0 &&
          (person.inventory.count('compost') >= SPREAD_LOAD || this.hasCompost(person, ctx))) {
        const worn = this.pickBest(
          plots.filter(b => ctx.soilWear(b) < COMPOST_WANTED),
          b => -person.distanceTo({ x: b.centerX, y: b.centerY }));
        if (worn) {
          // Weighted like a harvest rather than like a chore, and it is the
          // scarcity of compost that makes that safe: a heap makes about one
          // load a day and a spreading costs four, so a band can do this once
          // every few days however much it wants to. Measured first at half
          // this, where `stewards` rotted down twenty-one loads over three
          // years, left its heaps standing full for a hundred and twenty-four
          // days and spread **nothing** — the option was on the table and
          // never once beat being slightly hungry.
          add('spread',
            (2.2 + (1 - ctx.soilWear(worn)) * 2.0) *
              this.proximityBonus(person, { x: worn.centerX, y: worn.centerY }, ctx.sightRadius));
          fieldTarget = worn;
        }
      }

      // Sowing, which pays nothing today. It is gated on everything `doSow`
      // refuses on — the knowledge, the seed in hand, the season — because a
      // scorer that sends somebody across the camp to be turned away is how a
      // band spends a spring walking to a field and back. The ground itself is
      // *not* tested here: `groundSpent` is sixteen tile reads and this runs on
      // every think tick, so a plot worked out is caught by the refusal, which
      // then tells the player something they need to hear.
      if (!ripe && ctx.time.growth > 0 && techPower(person, 'farming') > 0 &&
          person.inventory.count('grain') >= SOW_SEED) {
        const bare = nearestPlot(b => b.crop!.isFallow);
        if (bare) {
          add('sow',
            (0.55 + person.traits.industriousness * 0.35) *
              this.proximityBonus(person, { x: bare.centerX, y: bare.centerY }, ctx.sightRadius));
          fieldTarget = bare;
        }
      }
    }

    // --- Plant a tree ------------------------------------------------------
    //
    // M15 phase 24. An investment that pays a generation later, so it is
    // weighed like sowing - low, and only when nothing urgent is pulling - and
    // it is gated on everything `doPlant` refuses on, because a scorer that
    // sends somebody across the camp to be turned away is how a band spends a
    // spring walking to a patch and back. Only adults with a piece of fruit in
    // the pack and an anchor to plant beside; the fruit is the price, so a
    // hungry person eats it instead (`comfortNow` is below the line).
    let plantSpot: { x: number; y: number } | null = null;
    if (!person.isChild && anchor && ctx.time.growth > 0 && comfortNow > 0.5 &&
        techPower(person, 'arboriculture') > 0 && plantable(person)) {
      const spot = findPlantingSpot({
        world: ctx.world, treeHash: ctx.treeHash,
        built: (x, y) => ctx.buildingHash.queryRadius(x, y, 8).some(b => b.contains(x, y)),
        claimed: (x, y) => ctx.peopleHash.queryRadius(x, y, ORCHARD_SPACING + 12).some(p =>
          p.id !== person.id && p.alive && p.action === 'plant' &&
          p.targetX !== null && p.targetY !== null &&
          Math.hypot(p.targetX - x, p.targetY - y) < ORCHARD_SPACING),
      }, person, anchor, person.id);
      if (spot) {
        add('plant',
          (0.5 + person.traits.industriousness * 0.3) *
            this.proximityBonus(person, spot, ctx.sightRadius));
        plantSpot = spot;
      }
    }

    // --- Store and withdraw ------------------------------------------------
    // The two halves of surviving a winter. Storing is a comfortable-weather
    // job; withdrawing is what you do when you are hungry and the bushes are
    // bare, which in winter is most of the time.
    const stores = ctx.buildings.filter(b => b.complete && b.def.storage > 0);
    const householdHomeId = person.householdId === null ? null
      : ctx.householdsById.get(person.householdId)?.homeBuildingId ?? null;
    const householdHome = householdHomeId === null ? null
      : ctx.buildingsById.get(householdHomeId) ?? null;
    const householdHomePieces = !person.isChild && householdHome?.complete && !householdHome.ruined
      ? ctx.buildingHash.queryRadius(householdHome.centerX, householdHome.centerY,
        Math.max(householdHome.def.width, householdHome.def.height) + 1)
        .filter(piece => piece.hostId === householdHome.id && piece.complete && !piece.ruined)
      : [];
    lampToRefuel = householdHomePieces.find(piece => piece.def.id === 'fat_lamp' &&
      !piece.playerPlaced && piece.fuelRemaining === 0) ?? null;
    // Hunting overflow is already a physical item on the ground. When a real
    // empty lamp needs its last unit, recover nearby fat through the ordinary
    // pile pickup route instead of inventing stock or starting a hunt for it.
    if (lampToRefuel && person.inventory.count('fat') < FAT_LAMP_REFILL_FAT &&
        ctx.pileHash && ctx.pilesById?.size && ctx.carry &&
        person.carrying < person.carryCapacity) {
      for (const pile of ctx.pileHash.queryRadius(person.x, person.y, ctx.sightRadius, this.nearbyPiles)) {
        if (pile.empty || !ctx.world.sameRegion(person.x, person.y, pile.x, pile.y) ||
            !mayTakeFromPile(person, pile, ctx.peopleById, ctx) ||
            pile.contents.count('fat') < 1 || !canTake(person, ctx.carry, 'fat', 1)) continue;
        const score = 0.8 * this.proximityBonus(person, pile, ctx.sightRadius);
        if (score > pickupBest) {
          pickupBest = score;
          pickupPile = pile;
          pickupItem = 'fat';
        }
      }
    }
    // A hunt's fixed deer/boar yield is already real, edible fat. When that
    // small yield cannot refill an empty lamp yet, bring it to this household's
    // own shelf through the ordinary `store` transfer; do not pull from a
    // public pile or turn another family's hunt into our lamp supply.
    const lampFatDeliveryStore = lampToRefuel && person.inventory.count('fat') > 0 &&
      person.inventory.count('fat') < FAT_LAMP_REFILL_FAT
      ? householdHomePieces.find(piece => piece.def.storage > 0 && piece.storageFree > 0 &&
        this.canUse(person, piece, ctx)) ?? null
      : null;
    if (stores.length > 0) {
      const carried = this.carriedNutrition(person);
      // A handload of sticks and flint used to make `store` impossible: the
      // food-surplus gate below cannot pass with no food, while `forage` still
      // sends the person to a bush that has no room to yield anything. Unload
      // the largest unequipped material stack while hunger is still below the
      // point at which eating straight from the bush answers the need.
      const blockedFood = foodBlockedByLoad && (foodNode !== null || fruitTree !== null);
      const equipped = blockedFood
        ? new Set(Object.values(person.equipment).filter(Boolean).map(item => item!.item))
        : null;
      const unloadItem = blockedFood
        ? person.inventory.entries()
          .filter(([id, count]) => count > 0 && (ITEMS[id]?.nutrition ?? 0) === 0 && !equipped!.has(id))
          .sort(([a, ac], [b, bc]) => bc - ac ||
            (ITEMS[a]?.baseValue ?? 0) - (ITEMS[b]?.baseValue ?? 0))[0]?.[0] ?? null
        : null;
      // The gift reserve is too large for a bare-hand larder. Keep today's
      // hunger plus a small meal in the carrier's hands, and name only the
      // surplus stack so doStore cannot empty the rest of the inventory.
      const foodExcess = carried - person.needs.hunger - HAND_FOOD_RESERVE;
      const foodToStore = comfortNow > 0.4 && foodExcess > 0
        ? person.inventory.entries()
          .map(([id, count]) => ({ id, count: Math.min(count,
            Math.floor(foodExcess / (ITEMS[id]?.nutrition || Infinity))) }))
          .filter(row => row.count > 0)
          .sort((a, b) => b.count - a.count)[0] ?? null
        : null;
      if (lampFatDeliveryStore) {
        // Keep this as an item-scoped store order: doStore otherwise empties
        // the whole pack, which could consume clothes or food needed en route.
        add('store', 0.8 * this.proximityBonus(person,
          { x: lampFatDeliveryStore.centerX, y: lampFatDeliveryStore.centerY }, ctx.sightRadius));
        storeTarget = lampFatDeliveryStore;
        storeItemId = 'fat';
        storeItemCount = person.inventory.count('fat');
      } else if (unloadItem !== null || foodToStore !== null) {
        // Which building this person's own household calls home, so a greedy
        // person can be pulled toward it below. Null for anyone whose
        // household has never slept under a roof yet.
        // M15 phase 39b: a serf's work goes to the household that owns them.
        const keeper = storageHouseholdId(person);
        const home = keeper === null
          ? null
          : ctx.householdsById.get(keeper)?.homeBuildingId ?? null;

        // A trap is somewhere food comes *from*. Filling one with berries would
        // be a person carefully stopping their own snare line from catching
        // anything, because a full trap stops accruing. A pen is the same
        // argument — see `BuildingDef.herd`.
        // M15 phase 38b: the temple pulls too, against the pull of home.
        // Only surplus food is the temple's business — a load of sticks is
        // put down wherever is nearest, as it always was.
        const { templeId, toTemple } = surplusTemplePreference(person, ctx, foodToStore !== null && unloadItem === null);
        const store = this.pickBest(
          stores.filter(b => b.storageFree > 0 && this.canUse(person, b, ctx) &&
            !isTrap(b.def) && !isHerd(b.def) && !isHeap(b.def)),
          b => -person.distanceTo({ x: b.centerX, y: b.centerY }) +
            (home !== null && b.id === home ? possession * HOARD_PULL : 0) +
            (b.id === templeId ? toTemple : 0)
        );
        if (store) {
          add('store', (unloadItem !== null
            ? hunger * 1.6 + 20
            : foodToStore !== null && person.isLaden ? 3
            : 0.35 * (1 - person.traits.greed * 0.5)) *
            this.proximityBonus(person, { x: store.centerX, y: store.centerY }, ctx.sightRadius));
          storeTarget = store;
          storeItemId = unloadItem ?? foodToStore?.id ?? null;
          storeItemCount = unloadItem === null ? foodToStore?.count ?? null : null;
        }
      }

      // Two different reasons to walk to a store, scored against each other and
      // added once, because `take` can only aim at one building.
      const nearness = (b: Building): number =>
        this.proximityBonus(person, { x: b.centerX, y: b.centerY }, ctx.sightRadius);
      let bestTake = 0;
      let takeTarget: Building | null = null;
      const wantTake = (b: Building | null, score: number, itemId: string | null = null, itemCount: number | null = null): void => {
        if (b && score > bestTake) {
          bestTake = score;
          takeTarget = b;
          takeItemId = itemId;
          takeItemCount = itemCount;
        }
      };

      // A lamp is a household fixture, and its upkeep may draw only on that
      // household's own completed-home storage. Do not turn the band's shared
      // food route into a way to withdraw household goods, or take from a
      // foreign shelf merely because it is nearby.
      if (lampToRefuel && person.inventory.count('fat') < FAT_LAMP_REFILL_FAT && ctx.carry &&
          canTake(person, ctx.carry, 'fat', FAT_LAMP_REFILL_FAT)) {
        const fatStore = householdHomePieces.find(piece => piece.def.storage > 0 &&
          piece.store.count('fat') >= FAT_LAMP_REFILL_FAT && this.canUse(person, piece, ctx)) ?? null;
        if (fatStore) wantTake(fatStore, 0.8 * nearness(fatStore), 'fat', FAT_LAMP_REFILL_FAT);
      }

      // 1. Hunger. What you are carrying, measured against what you need — not
      //    merely whether you hold a single berry.
      //
      //    The gate used to be `!carriedFood`, so one berry in the pack ruled
      //    the store out entirely. In winter people forage more or less
      //    constantly and therefore almost always hold *something*, which is how
      //    a band came to starve beside a pit holding fourteen hundred items:
      //    over a two-year run `take` accounted for a thousand ticks out of a
      //    million.
      //
      //    The candidate is the nearest store with food in it, and that ranking
      //    is deliberately left alone. Ranking it by expected score instead —
      //    fullness times nearness, which is what the trap round below uses —
      //    looks more principled and measured eight points of mean survival
      //    worse across ten seeds of the default scenario, in worlds with no
      //    traps in them at all. Traps get walked to by the separate route
      //    below rather than by bending this one.
      if (carried < person.needs.hunger && person.needs.hunger > 25) {
        const { elite, ration } = institutionalLarderPreference(person, ctx);
        const larder = this.pickBest(
          stores.filter(b => this.canUse(person, b, ctx) && b.store.bestFood() !== null),
          b => -person.distanceTo({ x: b.centerX, y: b.centerY }) + (elite ? 12 : 0) +
            (b.id === ration ? SOLDIER_RATION_PULL : 0)
        );
        if (larder && larder.id === ration) telemetry.count('soldier_fed_from_temple');
        // Weighted well above foraging, and scaled by how well stocked it is. A
        // full pit is a certainty; a bush in February is a walk and a gamble.
        if (larder) {
          wantTake(larder,
            hunger * TAKE_APPETITE * (0.4 + 0.6 * this.stocked(larder)) * nearness(larder));
          if (elite) telemetry.count('elite_larder_preferred');
        }
      }

      // 2. The round. Emptying a trap is a chore somebody does because it is
      //    theirs and it is full, not because they are hungry — and without this
      //    the whole of mechanism 3 quietly fails.
      //
      //    Measured, before it existed: across ten seeds traps stood full for
      //    fifty trap-days a run while people went hungry beside them, because
      //    hunger is what put anybody near a store and a trap is out at the
      //    treeline. A full trap has also stopped catching, so the food that is
      //    in it is costing more food.
      //
      //    A pen gets the same route, for the same reason, measured the same
      //    way: `farmers` bred 27 meat into a pen and culled none of it before
      //    this, sitting at capacity for 43 of the run's days, because the
      //    ordinary hungry-larder route below picks the *nearest* store with
      //    food in it and a general granary sitting closer than the pen made
      //    the pen invisible regardless of what was in it — exactly the trap
      //    failure, one building along.
      //
      //    Behind the same comfort gate as storing, and it is the same idea: a
      //    round of the traps and pens is a fair-weather job, and somebody who
      //    is cold, parched or exhausted has better things to do than walk out
      //    to the treeline or the fence.
      if (comfortNow > 0.4) {
        const round = this.pickBest(
          stores.filter(b => (isTrap(b.def) || isHerd(b.def)) && this.canUse(person, b, ctx) &&
            b.store.bestFood() !== null && this.stocked(b) >= TRAP_WORTH_A_ROUND),
          b => this.stocked(b) * nearness(b)
        );
        if (round) wantTake(round, TRAP_ROUND * this.stocked(round) * nearness(round));
      }

      if (takeTarget) {
        add('take', bestTake);
        storeTarget = storeTarget ?? takeTarget;
        if (takeItemId === 'fat') lampFatStore = takeTarget;
        else larderTarget = takeTarget;
      }
    }

    // Refill an existing NPC-owned household lamp. The action itself rechecks
    // home ownership and carries the fat, so this score cannot bypass property
    // rules. Player-placed lamps are deliberately left under player control.
    if (lampToRefuel && person.inventory.count('fat') >= FAT_LAMP_REFILL_FAT) {
      add('refuel_lamp', 0.8 * this.proximityBonus(person,
        { x: lampToRefuel.centerX, y: lampToRefuel.centerY }, ctx.sightRadius));
    }

    // --- Hunt --------------------------------------------------------------
    // Meat is worth several times what a handful of berries is, and a hunt can
    // fail, so this is scored on expected return rather than on hunger alone:
    // a poor hunter should keep picking berries and a good one should go out.
    let quarry: Animal | null = null;
    if (!person.isChild && !person.isLaden) {
      quarry = this.findQuarry(person, ctx, anchor, reach, desperateForFood);
      // Do not *begin* a chase already over the line, the same rule crafting
      // learned. A hunt checks its interruption during the work rather than
      // between pulls, so a thirsty hunter arms a chase, is stopped on the next
      // tick, re-scores, and picks the same quarry again. It cost 786 abandoned
      // attempts per finished axe when crafting had this shape; when thirst
      // started answering to exertion it cost a two-year run **eleven thousand**
      // broken-off chases and the whole population, because a world of people
      // starting hunts is a world where nobody forages.
      //
      // `'hunger'` because hunting is *for* food: being hungry is the reason to
      // go, not a reason to stay. Thirst and cold still hold somebody back.
      if (quarry && !pressedByNeed(person, ctx.needs.workLimits, 'hunger')) {
        const odds = Math.max(0.05, Math.min(0.9,
          person.skillFactor('hunt') * (1 - quarry.def.evasion) + 0.15
        ));
        // Expected return, not appetite. A kill is worth several bushes and a
        // hunt can fail, so the two terms have to be multiplied out or the
        // scorer cannot tell a boar from a hare — and with hunger alone driving
        // it, foraging won every single time and nobody in the world ever
        // hunted at all.
        const craving = cravings(person, ctx.motivation.cravings);
        const meatMacros = ITEMS.meat!.macros!;
        const payoff = quarry.def.meat / 20 * (1 + VARIETY_WEIGHT *
          (craving.protein * meatMacros.protein + craving.fat * meatMacros.fat));
        // A household's empty, NPC-owned lamp is a small additional reason to
        // hunt when the usual food need is calm. The hunt still has to find
        // reachable prey and pass the ordinary thirst/cold gates; its actual
        // fat yield remains the existing physical deer/boar drop.
        const lampFatNeed = lampToRefuel && person.inventory.count('fat') < FAT_LAMP_REFILL_FAT
          ? 0.9 : 0;
        add('hunt', (hunger * HUNT_APPETITE + lampFatNeed) * odds * payoff
          * (ctx.motivation.beliefChoice ? expectationRatio(person, 'yield:hunt') : 1)
          * this.proximityBonus(person, quarry, ctx.sightRadius));
      }
    }

    // M15 phase 11d: a useful tool on the ground should be reachable by the
    // worker who has a real job for it. Keep this tied to an already-scored
    // chop/hunt opportunity; otherwise tools become another stockpiling urge.
    // The selected item is still transferred by the ordinary `pickup` action,
    // which rechecks ownership rules and carry capacity at execution time.
    if (!person.isPlayer && ctx.pileHash && ctx.pilesById?.size && ctx.carry &&
        person.carrying < person.carryCapacity && (fellTree || quarry)) {
      const chopScore = fellTree ? chopOpportunity : 0;
      const huntScore = quarry ? scores.find(row => row.id === 'hunt')?.score ?? 0 : 0;
      const needsAxe = chopScore > 0 && !hasFellingAxe(person);
      const handsForWeapon = person.armsTaken === 0 ? 2 : 1;
      const needsWeapon = huntScore > 0 &&
        weaponItemOf(person, true, false, handsForWeapon) === null;
      if (needsAxe || needsWeapon) {
        const wantedTools = new Set<string>();
        if (needsAxe) for (const tool of AXE_TOOLS) {
          if (techPower(person, tool.tech) > 0) wantedTools.add(tool.item);
        }
        if (needsWeapon) for (const [itemId, def] of Object.entries(ITEMS)) {
          if (def.weapon && def.hand.hands <= handsForWeapon &&
              techPower(person, def.weapon.tech as Tech) > 0) wantedTools.add(itemId);
        }
        if (wantedTools.size > 0) {
          for (const pile of ctx.pileHash.queryRadius(person.x, person.y, ctx.sightRadius, this.nearbyPiles)) {
            if (pile.empty || !ctx.world.sameRegion(person.x, person.y, pile.x, pile.y) ||
                !mayTakeFromPile(person, pile, ctx.peopleById, ctx)) continue;
            for (const [itemId, count] of pile.contents.entries()) {
              if (count <= 0 || !wantedTools.has(itemId) || !canTake(person, ctx.carry, itemId, 1)) continue;
              const workScore = toolOpportunityScore(
                itemId, needsAxe, needsWeapon, chopScore, huntScore, handsForWeapon);
              if (workScore <= 0) continue;
              // Acquiring the missing tool must win over beginning the same job;
              // after pickup, the ordinary work score becomes selectable again.
              const score = workScore * 1.15 * this.proximityBonus(person, pile, ctx.sightRadius);
              if (score > pickupBest) {
                pickupBest = score;
                pickupPile = pile;
                pickupItem = itemId;
              }
            }
          }
        }
      }
    }
    // All pickup motives share one action row and the target with the best
    // matching score. Adding one row per motive inflated its choice weight and
    // could pair a high food score with a lower-scoring building/tool target.
    if (pickupPile && pickupItem && pickupBest > 0) add('pickup', pickupBest);

    // --- Shelter and sleep -------------------------------------------------
    // Fatigue can call for a nap in daylight too. Use a local spatial query,
    // even with no cold: gating this search on night left tired people resting
    // outside a roof they were already standing beside.
    // M15 close: how much the dark raises the want to sleep under a roof. Zero
    // `nightExposure` is the old scorer exactly. Night is the same 0-1 dusk
    // ramp `go_home` uses, so the two pulls rise and fall together.
    const nightNow = Math.max(0, Math.min(1, 1 - ctx.time.daylight / 0.35));
    // The dark may tip a choice between rest and work, never outrank an
    // emergency: it is scaled down by every urgent need and vanishes while the
    // person is being hurt (a sleeper beside an attacker scored sleep 6.2
    // against flee 3.4 before this).
    // The same goes for a baby crying to be fed and for a starving companion in sight.
    const calm = ctx.time.tick - person.lastHarmedTick < 300 || nursingChild || person.starvingSeen ? 0 :
      1 - Math.max(drive.hunger, drive.thirst, drive.warmth, drive.safety);
    const dark = 1 + ctx.motivation.nightExposure * nightNow * calm;
    if (fatigue > 0) {
      const homeId = person.householdId === null ? null :
        ctx.householdsById.get(person.householdId)?.homeBuildingId ?? null;
      const home = homeId === null ? null : ctx.buildingsById.get(homeId) ?? null;
      if (home?.def.interior && home.complete && !home.ruined) {
        restFurniture = this.pickBest(ctx.buildingHash.queryRadius(person.x, person.y, ctx.sightRadius + 4)
          .filter(piece => piece.hostId === home.id && piece.complete && !piece.ruined &&
            (piece.def.restQuality ?? 0) > 0 &&
            person.distanceTo({ x: piece.centerX, y: piece.centerY }) <= ctx.sightRadius &&
            ctx.world.sameRegion(person.x, person.y, piece.centerX, piece.centerY) && this.canUse(person, piece, ctx)),
          piece => (piece.def.restQuality ?? 1) * 10 -
            person.distanceTo({ x: piece.centerX, y: piece.centerY }));
      }
      restShelter = this.pickBest(ctx.buildingHash.queryRadius(person.x, person.y, ctx.sightRadius + 4)
        .filter(b => b.complete && !b.ruined && b.def.shelter > 0.2 &&
          hasRoomFor(b, person, ctx.peopleHash) && person.distanceTo({ x: b.centerX, y: b.centerY }) <= ctx.sightRadius &&
          ctx.world.sameRegion(person.x, person.y, b.centerX, b.centerY) && this.canUse(person, b, ctx)),
        b => {
          const pieces = ctx.buildingHash.queryRadius(b.centerX, b.centerY,
            Math.max(b.def.width, b.def.height) + 1)
            .filter(piece => piece.hostId === b.id && piece.complete && !piece.ruined);
          const roomQuality = ctx.motivation.sleepQualityEffectsEnabled && b.def.interior
            ? Math.max(0.9, ...pieces.map(piece => piece.def.sleepQuality ?? 0))
            : 1;
          // A better sleep surface can win over a slightly warmer hut; doSleep
          // routes the last room tiles to that surface before fatigue recovers.
          // Safety in company: a shelter with the person's own band already
          // around it is a safer place to lie down, weighted by how much this
          // person needs belonging (the loyal gather, the independent shrug).
          // Counted only in the dark, and capped, so a crowd is a comfort and
          // not a magnet that empties every other roof.
          const company = ctx.motivation.nightExposure > 0 && nightNow > 0
            ? Math.min(5, ctx.peopleHash.queryRadius(b.centerX, b.centerY, 6).filter(other =>
              other.id !== person.id && other.alive && !other.isChild && other.bandId === person.bandId).length)
            : 0;
          return b.def.shelter * 40 + roomQuality *
            (10 + (ctx.motivation.sleepQualityEffectsEnabled ? drive.comfort : 0)) -
            person.distanceTo({ x: b.centerX, y: b.centerY }) +
            company * 2 * nightNow * sensitivity(person, 'belonging');
        });
      if (restShelter && !(urgentFoodSearch && curiosityExplorePoint)) {
        const nearness = this.proximityBonus(person,
          { x: restShelter.centerX, y: restShelter.centerY }, ctx.sightRadius);
        // A comfort deficit can justify using a real shelter even before
        // fatigue is high. Both values are on the same 0–100 pressure scale;
        // the existing sleep weight and destination quality still decide how
        // strongly and where the person sleeps.
        add('sleep', Math.max(fatigue, drive.comfort * 100) * 3.2 * nearness * dark);
      } else if (!restShelter && !(urgentFoodSearch && curiosityExplorePoint) && anchor &&
          Math.hypot(person.x - anchor.x, person.y - anchor.y) <= ctx.motivation.nightRadius) {
        add('sleep', fatigue * 3.2 * 0.8 * dark);
      }
    }
    // Cold can still justify a journey to a more distant refuge. It is a
    // separate destination from the nearby bed used for sleep and rest.
    if (person.needs.cold > 25 && !(person.needs.hunger > 55 && curiosityExplorePoint)) {
      shelter = this.pickBest(
        // `!b.ruined`, M11 phase 11b: sent to a sabotaged roof, the scorer's
        // own promise — warmer the moment they arrive — would simply be false,
        // the same wasted-trip failure a ruined well's exclusion above avoids.
        ctx.buildings.filter(b =>
          b.complete && !b.ruined && b.def.shelter > 0.2 && hasRoomFor(b, person, ctx.peopleHash) && this.canUse(person, b, ctx)),
        b => b.def.shelter * 40 - person.distanceTo({ x: b.centerX, y: b.centerY })
      );
      if (shelter) {
        const nearness =
          this.proximityBonus(person, { x: shelter.centerX, y: shelter.centerY }, ctx.sightRadius);
        add('shelter', drive.warmth * 2.6 * shelter.def.shelter * nearness);
      }
    }

    // A carried flame is an errand at the hearth, not a passive warmth item.
    // Let learned expectations decide whether the small, local benefit is
    // worth three work ticks; firemaking makes that expectation available when
    // the person first turns either torch into something useful.
    const currentTorch = torchInHand(person);
    const heldUnlitTorch = (['left', 'right'] as const).find(slot => {
      const held = person.equipment[slot];
      return held && (held.item === 'torch' || held.item === 'fat_torch') && (held.lit ?? 0) <= 0;
    });
    const candidateTorch = heldUnlitTorch && person.inventory.count(person.equipment[heldUnlitTorch]!.item) >= 1
      ? person.equipment[heldUnlitTorch]!.item : person.inventory.count('fat_torch') > 0 ? 'fat_torch'
      : person.inventory.count('torch') > 0 ? 'torch' : null;
    const nearbyHearth = hearthNear(ctx.buildingHash, person.x, person.y, 2);
    if (!currentTorch && candidateTorch && nearbyHearth &&
      torchIgnitionRefusal(person, candidateTorch) === null) {
      const warmBelief = person.beliefs.expect('warm:torch').value;
      const lightBelief = person.beliefs.expect('light:torch').value;
      const warmthNeed = person.needs.cold > 10 ? person.needs.cold / 100 * warmBelief * 4 : 0;
      const darkness = Math.max(0, 1 - ctx.time.daylight / 0.35);
      const lightNeed = darkness * lightBelief * 1.5;
      const torchScore = Math.max(warmthNeed, lightNeed);
      if (torchScore > 0) {
        add('light_torch', torchScore * this.proximityBonus(person,
          { x: person.x, y: person.y }, ctx.sightRadius));
        torchItem = candidateTorch;
      }
    }

    // --- Flee --------------------------------------------------------------
    // Being hurt outranks everything. A fight the loser can walk away from is
    // the normal outcome; a fight neither party can leave is always a killing.
    const recentlyHarmed = ctx.time.tick - person.lastHarmedTick < 300;
    const threat = person.lastHarmedBy === null
      ? null
      : neighbours.find(other => other.id === person.lastHarmedBy) ?? null;
    // M12 phase 2c: only where there is somewhere to run. See `escapeFrom`.
    const escapeFromThreat = recentlyHarmed && threat ? this.escapeFrom(person, threat, ctx, anchor) : null;
    if (recentlyHarmed && threat && escapeFromThreat) {
      const hurt = 1 - person.health / 100;
      const outmatched = Math.max(
        0,
        threat.skillFactor('fight') * threat.health / 100 -
          person.skillFactor('fight') * person.health / 100
      );
      add('flee', (hurt * 2.5 + outmatched * 2 + 0.4) * sensitivity(person, 'safety'));
      fleeFrom = threat;
      fleePoint = escapeFromThreat;
    } else if (!(recentlyHarmed && threat)) {
      // M11 phase 14b: somebody you dread, close by, is reason enough to go,
      // whether or not they have raised a hand today. The most dreaded one,
      // weighed against how near they are. Below the fresh-harm case above,
      // which is a person bleeding; this is a person remembering.
      const reach = ctx.sightRadius * DREAD_FLEE_RANGE;
      let dreaded: Person | null = null;
      let worst = 0;
      for (const other of neighbours) {
        const dread = ctx.relationships.dread(person.id, other.id);
        if (dread < DREAD_FLEE_AT) continue;
        const distance = person.distanceTo(other);
        if (distance > reach) continue;
        const weight = dread * (1 - distance / (reach + 1));
        if (weight > worst) {
          worst = weight;
          dreaded = other;
        }
      }
      const away = dreaded ? this.escapeFrom(person, dreaded, ctx, anchor) : null;
      if (dreaded && away) {
        const dread = ctx.relationships.dread(person.id, dreaded.id) / 100;
        add('flee', (dread * 1.5 + 0.2) * sensitivity(person, 'safety'));
        fleeFrom = dreaded;
        fleePoint = away;
        telemetry.count('fled_from_dread_considered');
      }
    }

    // --- Research ----------------------------------------------------------
    // Thinking, arguing and building the first one. All three are gated on
    // comfort the way gathering is, and for the same reason: a person with an
    // idea and an empty stomach should be foraging. The risk this whole section
    // carries is stealing ticks from food, and if survival drops across twenty
    // seeds after this milestone, the cause is here rather than in the
    // synthesis maths.
    let colleague: Person | null = null;
    const idea = this.workableIdea(person);
    // Devices only. A practice reaches the same stage by being used — see
    // `KnowledgeSystem.settleIntoPractice` — and scoring a `prototype` for one
    // would send somebody off to build a plant lore, which is the sentence the
    // owner's note was about.
    const buildable = person.ideas.find(candidate =>
      candidate.stage === 'researching' && candidate.insight >= PROTOTYPE_AT &&
      TECH[candidate.tech].kind === 'device') ?? null;

    // Note 4: the verb for somebody with nothing in their head. Strictly the
    // complement of `ponder` below — `idea` is null here and non-null there —
    // so the two never compete, and the risk this carries is not that it beats
    // thinking but that it beats *foraging*. Priced well under `ponder` for
    // that reason: sitting with a real problem should be worth more of a day
    // than sitting with none, and `Brain.ts` already records what happened the
    // one time thinking was priced too near work.
    //
    // The "not fatigued" half of the condition is already in `comfortNow`,
    // which is one minus the worst of hunger, thirst and fatigue: at the 0.45
    // gate a person is below 55 fatigue. A second explicit test would be a
    // second opinion about the same thing.
    if (comfortNow > 0.45 && !idea && ctx.time.tick >= person.reflectCooldownUntil) {
      const spare = (comfortNow - 0.45) * 2;
      add('reflect', spare * spare * (0.10 + curiosityNeed(person) * 0.16)
        * (0.4 + person.traits.intelligence));
    }

    const ideaPressure = idea ? answerPressure(person, idea.tech) : 0;
    const answersChronicWant = ideaPressure >= ctx.motivation.wantAt;
    const researchComfort = answersChronicWant ? ctx.motivation.needComfort : 0.45;
    if (idea && comfortNow > researchComfort) {
      const spare = (comfortNow - researchComfort) * 2;
      const motiveBonus = answersChronicWant ? 1 + ideaPressure : 1;
      // Deliberately close to `gather`, which is the other thing a comfortable
      // person does with a spare hour. It was half again higher on a first pass
      // and thinking became the sixth most common activity in the world, ahead
      // of building and sleeping, which is not a stone age.
      add('ponder', spare * spare * (0.18 + curiosityNeed(person) * 0.3)
        * (0.4 + person.traits.intelligence) * motiveBonus);

      if (socialReady && neighbours.length > 0) {
        const def = TECH[idea.tech];
        // Somebody who has handled the materials or understands what the thing
        // rests on. A partner with neither has nothing to offer, and the action
        // would refuse on arrival — the scorer should not send anyone there.
        const informed = neighbours.filter(other =>
          !other.isChild &&
          (other.skills[def.skill] >= 12 ||
            def.requires.some(required => other.knownTech.has(required))) &&
          ctx.relationships.opinion(other.id, person.id) >= -20
        );
        colleague = this.pickBest(informed, other =>
          other.skills[def.skill] +
          ctx.relationships.opinion(person.id, other.id) -
          person.distanceTo(other) * 2
        );
        if (colleague) {
          add('discuss', spare * (0.3 + person.traits.curiosity * 0.4)
            * this.proximityBonus(person, colleague, ctx.sightRadius) * motiveBonus);
        }
      }
    }

    if (buildable) {
      const def = TECH[buildable.tech];
      const ready = Object.entries(def.prototype)
        .every(([itemId, count]) => person.inventory.count(itemId) >= count);
      if (ready) {
        // Scored like crafting, and for the same reason: the materials are
        // already in hand, the payoff is large, and leaving a finished design
        // unbuilt while carrying everything it needs is the one outcome here
        // that would read as broken.
        add('prototype', 0.6 * (0.4 + person.skillFactor(def.skill)));
      }
    }

    // Only actual think calls request this observation; inspector score reads do not.
    if (onResearch) onResearch({ idea, buildable,
      comfortAllowed: comfortNow > researchComfort, partnerFound: colleague !== null,
      rawResearch: scores.some(row => row.id === 'ponder' || row.id === 'discuss'),
      rawPrototype: scores.some(row => row.id === 'prototype'),
    });

    // --- Craft -------------------------------------------------------------
    // Actual placed pieces end the residents' keep loop. This first ladder
    // supplies one shared surface; individual bed assignments follow later.
    const homeId = person.householdId === null ? null :
      ctx.householdsById.get(person.householdId)?.homeBuildingId ?? null;
    const home = homeId === null ? null : ctx.buildingsById.get(homeId) ?? null;
    let furnitureItem: string | null = null;
    let furnitureHome: Building | null = null;
    let furnitureRecipe: string | null = null;
    let fireplaceGatherHome: Building | null = null;
    let fireplaceGatherItem: string | null = null;
    let fireplaceGatherCount: number | null = null;
    const ordinaryFurnitureWorkAllowed = !pressedByNeed(person, ctx.needs.workLimits);
    const fireplaceWorkAllowed = !pressedByNeed(person, ctx.needs.workLimits, 'cold');
    if (!person.isChild && home?.def.interior && home.complete && !home.ruined &&
      (ordinaryFurnitureWorkAllowed || (person.needs.cold > 0 && fireplaceWorkAllowed &&
        recipeTechPower(person, RECIPES.fireplace!) > 0))) {
      const pieces = ctx.buildingHash.queryRadius(home.centerX, home.centerY,
        Math.max(home.def.width, home.def.height) + 1).filter(piece => piece.hostId === home.id);
      const physicalQuality = pieces.reduce((best, piece) => piece.complete && !piece.ruined
        ? Math.max(best, piece.def.sleepQuality ?? 0) : best, 0);
      const quality = ctx.motivation.sleepQualityEffectsEnabled ? physicalQuality : 1.1;
      const free = houseInteriorTiles(home).some(tile => ctx.world.isWalkable(tile.x, tile.y) &&
        !pieces.some(piece => piece.x === Math.floor(tile.x) && piece.y === Math.floor(tile.y)));
      if (free) {
        // An indoor hearth is the direct answer to an active cold need, so it
        // takes priority over comfort furnishings such as a second bed. The
        // same recipe/ownership gates still prevent speculative house work.
        const hasUsableFireplace = pieces.some(piece => piece.def.id === 'fireplace' &&
          piece.complete && !piece.ruined);
        if (!hasUsableFireplace && person.needs.cold > 0 &&
            recipeTechPower(person, RECIPES.fireplace!) > 0) {
          if (person.inventory.count('fireplace') > 0) furnitureItem = 'fireplace';
          else furnitureRecipe = 'fireplace';
        }
        if (ordinaryFurnitureWorkAllowed) {
          const canMakeBed = recipeTechPower(person, RECIPES.bed!) > 0;
          const canMakeRug = recipeTechPower(person, RECIPES.rug!) > 0;
          if (!furnitureItem && !furnitureRecipe && quality < 1.1 && person.inventory.count('bed') >= 1) furnitureItem = 'bed';
          else if (!furnitureItem && !furnitureRecipe && quality < 1 && person.inventory.count('bedding') >= 1 &&
            !(canMakeBed && hasIngredients(person.inventory, RECIPES.bed!))) furnitureItem = 'bedding';
          else if (!furnitureItem && !furnitureRecipe && quality < 1 && person.inventory.count('rug') >= 1 &&
            person.inventory.count('bedding') < 1) furnitureItem = 'rug';
          if (quality < (canMakeBed ? 1.1 : 1) && !furnitureItem && !furnitureRecipe) {
            furnitureRecipe = canMakeBed && hasIngredients(person.inventory, RECIPES.bed!) ? 'bed' :
              person.inventory.count('bedding') < 1 &&
                (hasIngredients(person.inventory, RECIPES.bedding!) || !canMakeRug ||
                  !hasIngredients(person.inventory, RECIPES.rug!)) ? 'bedding' :
              canMakeRug && hasIngredients(person.inventory, RECIPES.rug!) ? 'rug' : null;
          }
          if (!furnitureItem && !furnitureRecipe && !pieces.some(piece => piece.def.id === 'bench')) {
            if (person.inventory.count('bench') > 0) furnitureItem = 'bench';
            else if (recipeTechPower(person, RECIPES.bench!) > 0 && hasIngredients(person.inventory, RECIPES.bench!)) {
              furnitureRecipe = 'bench';
            }
          }
          if (!furnitureItem && !furnitureRecipe && !pieces.some(piece => piece.def.id === 'shelf')) {
            if (person.inventory.count('shelf') > 0) furnitureItem = 'shelf';
            else if (recipeTechPower(person, RECIPES.shelf!) > 0 && hasIngredients(person.inventory, RECIPES.shelf!)) {
              furnitureRecipe = 'shelf';
            }
          }
          // A household lamp is a final furnishing, after the basic sleep,
          // seating and storage needs. Placement charges it through the same
          // lifecycle as a player-placed lamp; it is not a free permanent light.
          if (!furnitureItem && !furnitureRecipe && !pieces.some(piece => piece.def.id === 'fat_lamp')) {
            if (person.inventory.count('fat_lamp') > 0) furnitureItem = 'fat_lamp';
            else if (recipeTechPower(person, RECIPES.fat_lamp!) > 0 &&
                hasIngredients(person.inventory, RECIPES.fat_lamp!)) {
              furnitureRecipe = 'fat_lamp';
            }
          }
        }
        if (furnitureItem) {
          furnitureHome = home;
          const furnishingDrive = furnitureItem === 'fireplace' ? drive.warmth : drive.comfort;
          add('place_furniture', 0.8 * (1 + furnishingDrive) * this.proximityBonus(person,
            { x: home.centerX, y: home.centerY }, ctx.sightRadius));
        }
      }
    }
    // Fireplace parts are both gathered directly from ordinary clay/flint
    // nodes. Bound the pull to this recipe's remaining quantity so a clay bank
    // cannot fill both hands before the scorer gets a chance to fetch flint.
    if (furnitureRecipe === 'fireplace' && site === null && ctx.orderedConstructionSiteId === undefined &&
        ctx.nodeHash && ctx.time !== undefined && ctx.carry && fireplaceWorkAllowed) {
      const recipe = RECIPES.fireplace!;
      const missing = Object.entries(recipe.ingredients)
        .find(([itemId, count]) => person.inventory.count(itemId) < count);
      const kindFor: Record<string, string> = { mud: 'clay', flint: 'flint' };
      const missingItem = missing?.[0] ?? null;
      const kind = missingItem ? kindFor[missingItem] : undefined;
      const node = kind ? this.findNode(person, ctx, candidate => candidate.kind === kind && !candidate.depleted)
        : null;
      if (home && node && missingItem && missing) {
        matNode = node;
        fireplaceGatherHome = home;
        fireplaceGatherItem = missingItem;
        fireplaceGatherCount = missing[1];
        // Cold is the need this permanent hearth answers. The general
        // comfortable-weather work curve stops these same people at its
        // threshold, so use the existing warmth pressure rather than making
        // cold work impossible precisely when the household needs it.
        add('gather_for_site', drive.warmth * this.proximityBonus(person, node, ctx.sightRadius));
      }
    }
    // Table-driven, so a new recipe needs no edit here. Two reasons to make
    // something, deliberately at different weights: one you want for yourself
    // (`keep`, which today is the hand axe and its halving of every job
    // involving wood), and one a half-built structure is waiting on.
    //
    // The site case scores higher because it is the last link of a chain
    // somebody has already walked most of — dig the clay, carry it back, make
    // the pot — and a chain that gets abandoned at its last link never finishes.
    //
    // Nobody starts one while a need is already over the line that stops work.
    // A craft is a single long pull rather than a run of short ones, so its
    // interruption check fires *during* the job: somebody one point past the
    // thirst threshold would arm a two-hundred-tick timer, be stopped on the
    // next tick, re-score and choose it again. The threshold is asked of
    // `ActionSystem` rather than copied, because two copies of a number like
    // this drift and the drift resurfaces as exactly that thrash.
    for (const recipe of Object.values(RECIPES)) {
      // The fireplace is a long answer to cold itself. Do not let the cold
      // threshold erase its recipe from the scorer at the moment it is needed;
      // other recipe work still obeys all three ordinary work limits.
      if (pressedByNeed(person, ctx.needs.workLimits, recipe.id === 'fireplace' ? 'cold' : undefined)) continue;
      if (recipeTechPower(person, recipe) <= 0) continue;
      if (!hasIngredients(person.inventory, recipe)) continue;
      const output = Object.keys(recipe.output)[0]!;
      const isTorchRecipe = output === 'torch' || output === 'fat_torch';
      // One carried light answers the errand. Making both kinds every sunny
      // day would turn the recipe's keep target into a permanent material tax.
      const wantsTorch = person.inventory.count('torch') + person.inventory.count('fat_torch') < 1 &&
        (ctx.time.daylight < 0.35 || person.needs.cold > 10 && person.beliefs.expect('warm:torch').value > 0);
      const garment = ITEMS[output]?.garment;
      const worn = garment ? person.equipment[garment.slot] : undefined;
      // Making every layer merely because keep=1 creates a permanent summer
      // tax. A garment must answer cold and improve its expected same slot.
      const garmentGain = garment ? garmentWarmthGain(person, output,
        worn && person.inventory.count(worn.item) >= 1 ? worn.item : null) : 0;
      const wantsGarment = garment && person.needs.cold > 10 && garmentGain > 0 &&
        person.inventory.count(output) < recipe.keep;
      const forSelf = ITEMS[output]?.furniture ? recipe.id === furnitureRecipe :
        recipe.preservesInput ? person.beliefs.expect('spoils:' + recipe.preservesInput).value > 0 &&
          person.inventory.count(output) < recipe.keep :
        garment ? wantsGarment : isTorchRecipe ? wantsTorch : person.inventory.count(output) < recipe.keep;
      const forSite = site !== null && site.stillNeeds(output) > 0;
      if (!forSelf && !forSite) continue;

      // M8.1, mechanism 4. A station recipe carries a walk, and without the
      // `proximityBonus` every other scorer with a destination already uses it
      // would score identically to a stationless one and then lose to whatever
      // is underfoot — which, since proximity dominates this scorer, means never
      // firing at all.
      //
      // A foreign workshop is physically usable when nobody from its band is
      // there to stop you. The same predicate governs stores, fields, shelters
      // and execution; this scorer must not promise work the action system will
      // refuse on arrival under a different ownership rule.
      let station: Building | null = null;
      let nearness = 1;
      if (recipe.station !== undefined) {
        const stationId = recipe.station;
        station = this.pickBest(
          ctx.buildings.filter(b =>
            b.complete && !b.ruined && isStationFor(b.def, stationId) && this.canUse(person, b, ctx) &&
            (!recipe.requiresFire || hearthNear(ctx.buildingHash, b.centerX, b.centerY, 3)) &&
            (!recipe.requiresSaltWater || saltSourceNear(ctx.world, b.x, b.y, b.def.width, b.def.height))),
          b => -person.distanceTo({ x: b.centerX, y: b.centerY })
        );
        if (!station) continue;
        nearness = this.proximityBonus(
          person, { x: station.centerX, y: station.centerY }, ctx.sightRadius);
      }

      let foodGain = 1;
      if (recipe.id === 'roast_meat' || recipe.id === 'roast_fish') {
        const raw = recipe.id === 'roast_meat' ? 'meat' : 'fish';
        const roasted = recipe.id;
        const gain = person.beliefs.expect('eat:' + roasted).value -
          person.beliefs.expect('eat:' + raw).value;
        foodGain = Math.max(0, Math.min(1.5,
          gain / 10 * Math.min(person.inventory.count(raw), 4)));
      }
      const furnishingDrive = recipe.id === 'fireplace' ? drive.warmth : drive.comfort;
      const comfortPriority = ITEMS[output]?.furniture ? 1 + furnishingDrive : 1;
      const score = (forSite ? 0.75 : 0.55) * (0.4 + person.skillFactor(recipe.skill)) *
        nearness * foodGain * comfortPriority;
      if (score > craftScore) {
        craftScore = score;
        craftRecipe = recipe.id;
        craftStation = station;
      }
    }
    if (craftRecipe !== null) add('craft', craftScore);

    // --- M8.1: music, medicine and the animal that follows you --------------
    //
    // All three are placed here, after work and before writing, because all
    // three are what somebody does when there is nothing pressing — and all
    // three are gated on `pressedByNeed` for the reason crafting is: they are
    // long jobs with their interruption check *inside* the pull, so a person
    // one point over the line would start one and be stopped on the next tick.
    if (!pressedByNeed(person, ctx.needs.workLimits)) {
      // Play: worth doing when the people around you are lonely, not only when
      // you are. This is the first scorer in the game that reads somebody
      // else's need as its own reason, which is exactly what a flute is for —
      // `talk` answers two people and a tune answers everybody in earshot.
      if (person.inventory.has('flute') && techPower(person, 'flute') > 0) {
        const lonelyNear = neighbours.reduce(
          (worst, other) => Math.max(worst, other.needs.company, belongingNeed(other)),
          Math.max(person.needs.company, belongingNeed(person)));
        add('play', urgencyCurve(lonelyNear) * 1.5 + 0.05);
      }

      // Toast: `brewing`'s answer to the same question, on the same terms —
      // worth doing for the people around you, not only for yourself. Scored
      // a little below `play`, since a cup is spent in one round where a
      // flute goes on giving for as long as somebody keeps playing it.
      if (person.inventory.has('beer') && techPower(person, 'brewing') > 0) {
        const lonelyNear = neighbours.reduce(
          (worst, other) => Math.max(worst, other.needs.company, belongingNeed(other)),
          Math.max(person.needs.company, belongingNeed(person)));
        add('toast', urgencyCurve(lonelyNear) * 1.3 + 0.05);
      }

      // Tend: somebody hurt, in your own band, who is not you. Weighted by how
      // badly and by kinship, because sitting with the sick for four hundred
      // ticks is something people do for their own before they do it for
      // anyone.
      if (techPower(person, 'herbalism') > 0) {
        patient = this.pickBest(
          neighbours.filter(other => (other.health < TEND_WORTH_IT || needsTending(other.body) ||
            (poisonGrade(other.conditions) > 0 && person.inventory.has('herbs'))) &&
            other.bandId === person.bandId),
          other => (100 - other.health) + ctx.relationships.opinion(person.id, other.id) * 0.4
            - person.distanceTo(other)
        );
        if (patient) {
          // A dressing is owed to a wound even on somebody whose health is high.
          const hurt = Math.max((100 - patient.health) / 100,
            needsTending(patient.body) || poisonGrade(patient.conditions) > 0 ? 0.3 : 0);
          add('tend', hurt * 1.6 * (0.4 + person.skillFactor('heal'))
            * (1 + ctx.relationships.opinion(person.id, patient.id) / 200)
            * this.proximityBonus(person, patient, ctx.sightRadius));
        }
      }

      // Tame: an animal near enough to walk up to, food in the pack to spare,
      // and none of your own already following you. Scored low and gated hard,
      // because it spends food in a world where food is the constraint and most
      // attempts come to nothing — which is the honest shape of the first
      // domestication anybody attempted.
      if (techPower(person, 'taming') > 0 && !person.isChild) {
        const carried = this.carriedNutrition(person);
        const spare = carried - person.needs.hunger - GIVING_RESERVE;
        const hasOne = [...ctx.animalHash.queryRadius(person.x, person.y, ctx.sightRadius * 2)]
          .some(a => a.alive && a.tamedBy === person.id);
        if (spare > 0 && !hasOne) {
          strayAnimal = ctx.animalHash.findNearest(
            person.x, person.y, ctx.sightRadius,
            a => a.alive && a.tamedBy === null &&
              ctx.world.sameRegion(person.x, person.y, a.x, a.y));
          if (strayAnimal) {
            // Calmer beasts are worth trying and skittish ones are not, which
            // is the only place in the game `Animal.temperament` is read and
            // the reason it has been sitting on that class since M6a.
            //
            // Weighted by how well this person *hunts*, which is the term that
            // makes the verb viable at all. A companion is worth 35% on every
            // hunt for the rest of its life, so the best hunter in the band has
            // the most to gain from one — and without saying so the scorer sees
            // only "spear it now" against "feed it and walk away hungry", and
            // hunting wins every time. Measured: handing `culture` a spear took
            // taming from fifteen meals offered in a run to none.
            add('tame', 0.5 * (1 - strayAnimal.temperament)
              * (0.35 + person.skillFactor('hunt'))
              * this.proximityBonus(person, strayAnimal, ctx.sightRadius));
          }
        }
      }
    }

    // --- Writing and reading ------------------------------------------------
    // The fourth channel, and the only one that crosses a death. Both are long
    // and both are gated on comfort, for the same reason crafting is: they are
    // discretionary jobs of a couple of hundred ticks, and a person already
    // over the interruption line would start one and be stopped on the next
    // tick.
    // Gated on being able to use *some* form rather than on `writing`, which
    // since M8.1 is a different question: `ochre` is a record and is not
    // writing, and it is the only one of the three most bands ever reach.
    const anyForm = Object.values(INSCRIPTIONS)
      .some(def => techPower(person, def.literacy) > 0);
    if (!pressedByNeed(person, ctx.needs.workLimits) && anyForm) {
      // Writing: something you know that is nowhere on the ground yet.
      const unrecorded = [...person.knownTech].some(t =>
        TECH[t as Tech] !== undefined && !ctx.recorded.has(t));
      const canCut = Object.values(INSCRIPTIONS).some(def =>
        techPower(person, def.literacy) > 0 &&
        Object.entries(def.materials)
          .every(([itemId, count]) => person.inventory.count(itemId) >= count));
      // A stone somebody left half cut, theirs or anybody's. Finishing one is
      // strictly better than starting another: the flint is already spent and
      // the work is already banked, and a world where every carving is
      // abandoned at half is a world with no records in it.
      const halfCut = ctx.inscriptionHash.findNearest(
        person.x, person.y, ctx.sightRadius * 2,
        candidate => candidate.unfinished &&
          techPower(person, candidate.def.literacy) > 0 &&
          ctx.world.sameRegion(person.x, person.y, candidate.x, candidate.y)
      );
      if (halfCut) {
        add('inscribe', (0.45 + person.traits.tradition * 0.4)
          * this.proximityBonus(person, halfCut, ctx.sightRadius));
        unfinished = halfCut;
      } else if (unrecorded && canCut) {
        // Weighted by tradition rather than by curiosity: cutting a thing into
        // rock is an act about the people who come after you, not about
        // finding anything out. An elder does it hardest, for the same reason
        // an elder teaches hardest.
        add('inscribe', (0.3 + person.traits.tradition * 0.5)
          * (person.isElder ? 1.5 : 1)
          * (0.4 + person.skillFactor('knap') * 0.3));
      }

      // Reading: a record within reach with something on it you could take in.
      //
      // A `reminder` record needs the same two extra guards `ActionSystem.
      // doRead` applies before it will call the tech useful: no second idea
      // about a thing already conceived, and no idea at all with both slots
      // full. Without them the scorer kept finding a painting "readable"
      // forever — the tech never leaves `knownTech`, because a reminder was
      // never going to put it there — so people walked over, got turned away
      // with `nothing_new_on_it`, and immediately scored the same walk again.
      // Measured on `craft`: population visibly balled up around painted rock
      // and `perf-budget`/`spatial-hash-spreads` both failed from the
      // clustering, on a scenario that passed clean before this file changed.
      const nearest = ctx.inscriptionHash.findNearest(
        person.x, person.y, ctx.sightRadius * 2,
        candidate => candidate.techs.some(t =>
          !person.knownTech.has(t) &&
          TECH[t as Tech] !== undefined &&
          prerequisitesMet(t as Tech, person.knownTech) &&
          (candidate.def.fidelity === 'instruction' ||
            (!person.ideaFor(t) && person.ideas.length < MAX_IDEAS))) &&
          ctx.world.sameRegion(person.x, person.y, candidate.x, candidate.y)
      );
      if (nearest) {
        // Scored high. Walking to a stone and getting a whole technology off it
        // is the best return on a couple of hundred ticks available anywhere in
        // the game, and it should look like it from the outside.
        add('read', (0.7 + person.traits.curiosity * 0.6)
          * this.proximityBonus(person, nearest, ctx.sightRadius));
        record = nearest;
      }
    }

    // --- Rest --------------------------------------------------------------
    // Home pressure gets its own verb so the return can be interrupted by
    // thirst, hunger or an immediate threat just like any other long walk.
    const homeAnchor = anchor;
    const nightRadius = person.isChild ? Math.max(2, childRadius(person, ctx.motivation) / 2) : ctx.motivation.nightRadius;
    const homeDistance = homeAnchor ? Math.hypot(person.x - homeAnchor.x, person.y - homeAnchor.y) : 0;
    if (ctx.motivation.homePressure && homeAnchor && homeDistance > nightRadius) {
      const childFactor = person.isChild ? ctx.motivation.childHomeMultiplier : 1;
      const childPressure = person.isChild && homeDistance > childRadius(person, ctx.motivation) + 3
        ? Math.max(drive.home, ctx.motivation.childHomeMinimumPressure) : drive.home;
      const dusk = Math.max(0, Math.min(1, 1 - ctx.time.daylight / 0.35));
      add('go_home', (childPressure + belongingNeed(person) * dusk * 0.2 + drive.comfort * dusk)
        * ctx.motivation.homeWeight * childFactor);
    }
    // Still here for people with no roof, which after a bad winter is most of
    // them. Sleeping is strictly better and scores higher when it is available.
    // With a roof to lie under, lying in the open at night is the worse
    // choice by the same factor that makes the roof better.
    add('rest', fatigue * 2.4 * (restFurniture ? 1.2 : 1) / (restShelter ? dark : 1));

    // --- Wander ------------------------------------------------------------
    // A small floor so a person with nothing pressing still looks alive, and so
    // the action distribution never collapses to a single behaviour. Kept low:
    // wandering must never out-score real work, or people mill about while
    // their needs climb.
    const wanderScore = 0.02 + ctx.rng.next() * 0.03;
    const childOutsideFamilyRange = ctx.motivation.homePressure && person.isChild && anchor !== null &&
      Math.hypot(person.x - anchor.x, person.y - anchor.y) > childRadius(person, ctx.motivation) + 3;
    if (!(person.isChild && (drive.home > 0.2 || childOutsideFamilyRange))) add('wander', wanderScore);

    // --- Words that would be cut off, and being set upon ---------------------
    // M12 phase 2c. Here, after every route has had its say, because both
    // questions are about the table as a whole rather than about any one row.
    const detectedAssailant = assailantOf(
      person, id => neighbours.find(other => other.id === id), ctx.time.tick,
    );
    // `assailantOf` retains a fresh blow for a couple of ticks even if the
    // striker then falls unconscious. They cannot still be attacking, and
    // treating that memory as a live threat only makes the victim choose the
    // same futile counterattack that ActionSystem must then abandon.
    const setUpon = detectedAssailant && detectedAssailant.knockedOutUntil < ctx.time.tick
      ? detectedAssailant : null;
    // The existing hunger withdrawal is impossible at full capacity. If this
    // actor has no other food answer and can prepare the very same pantry,
    // keep the already calibrated take score but first deposit material there.
    // Do not reinterpret ordinary storing, other work, or an attack response.
    if (!setUpon && ctx.carry && larderTarget && !lampFatStore && takeItemId === null &&
        person.needs.hunger > 25 && foodToEat === null && foodNode === null && fruitTree === null &&
        !scores.some(row => row.id === 'store' || row.id === 'eat' || row.id === 'forage' ||
          row.id === 'pick' || row.id === 'hunt' || row.id === 'reap' ||
          (row.id === 'pickup' && pickupItem !== null && (ITEMS[pickupItem]?.nutrition ?? 0) > 0))) {
      const take = scores.find(row => row.id === 'take');
      const plan = take ? planPantryUnload(person, ctx.carry, larderTarget) : null;
      if (take && plan) {
        take.id = 'store';
        storeTarget = larderTarget;
        storeItemId = plan.itemId;
        storeItemCount = plan.count;
        pantryUnload = true;
        larderTarget = null;
        telemetry.count('pantry_unload_candidate');
      }
    }
    if (person.isChild && neighbours.some(other =>
      person.distanceTo(other) <= 6 &&
      assailantOf(other, id => neighbours.find(candidate => candidate.id === id), ctx.time.tick) !== null
    )) add('go_home', RESPOND * 0.8);
    // A word said, a warning, a telling-off: `ActionSystem.interruption` ends
    // each of them on the tick after it begins if a need is past the working
    // line or somebody is hitting this person, and the scorer used to offer
    // them anyway. Measured on `century`: 12,173 of 14,589 conversations and
    // 5,056 of 6,145 warnings were chosen, cut off, and chosen again, while
    // the person stood there thirsty — the loop that looked, from outside,
    // like somebody who would neither run nor fight.
    if (setUpon || pressedByNeed(person, ctx.needs.workLimits)) {
      let kept = 0;
      for (const row of scores) {
        if (!CUT_OFF_AT_ONCE.has(row.id) && (setUpon || !CUT_OFF_BY_NEED.has(row.id))) scores[kept++] = row;
      }
      scores.length = kept;
    }
    // The owner's note 4: somebody being beaten runs or hits back. Which of the
    // two is the scorer's own reckoning — `flee` weighs how badly they are
    // hurt and outmatched, the self-defence route weighs the odds of winning —
    // and only the winner is lifted, over everything else, to `RESPOND`.
    // Written onto the row rather than through `add`, whose hysteresis and
    // appetite this is deliberately above.
    let immediateDefence: ScoredAction | null = null;
    if (setUpon) {
      // The person hit personally answers first; do not count that as a kin
      // rescue even if somebody else in the family is under attack too.
      kinDefence = '';
      // A baby can wait while its mother escapes or answers an immediate blow.
      const nursing = scores.findIndex(row => row.id === 'nurse');
      if (nursing >= 0) scores.splice(nursing, 1);
      const flee = fleeFrom === setUpon ? scores.find(row => row.id === 'flee') : undefined;
      const strike = foe === setUpon ? scores.find(row => row.id === 'attack') : undefined;
      const answer = strike && (!flee || strike.score > flee.score) ? strike : flee;
      if (answer) {
        answer.score = Math.max(answer.score, RESPOND);
        immediateDefence = answer;
        telemetry.count('set_upon_' + answer.id);
      } else if (!person.isChild) {
        // Nowhere to run (`escapeFrom` found nothing, so `flee` was never
        // offered) and the odds said not to fight: cornered, they fight
        // anyway. A child cornered has neither, and cowers.
        // One row per verb: an `attack` another route aimed at somebody else
        // is re-aimed here rather than joined by a second.
        const aimed = scores.find(row => row.id === 'attack');
        if (aimed) {
          aimed.score = Math.max(aimed.score, RESPOND);
          immediateDefence = aimed;
        } else {
          immediateDefence = { id: 'attack', score: RESPOND };
          scores.push(immediateDefence);
        }
        foe = setUpon;
        attackRoute = 'cornered';
        telemetry.count('set_upon_cornered');
      }
    }

    // M15 phase 20, the owner's timeline. A child too young to find food only
    // plays, eats what is given, drinks, rests and keeps to their carer;
    // picking berries and taking from a store come at `forageYears`, hunting
    // at `huntYears`. Filtered here, after every term has been scored, for the
    // reason the need filter above is: one rule over the finished table, not
    // a condition threaded through forty scorers.
    if (person.isChild) {
      const young = !canForage(person, ctx.childhood);
      const tooYoungToHunt = !canHunt(person, ctx.childhood);
      let kept = 0;
      for (const row of scores) {
        if (young ? YOUNG_CHILD_ACTIONS.has(row.id) : !(tooYoungToHunt && row.id === 'hunt')) scores[kept++] = row;
      }
      scores.length = kept;
    }

    // M15 phase 19. In her last third a woman with child is spared the heavy
    // work (`Pregnancy.HEAVY_ACTIONS`). Filtered here, over the finished table
    // and after the cornered-fights-back rule above, for the reason the child
    // filter is: one rule over every route that can score a verb (`attack`
    // alone has several) instead of a condition threaded through each.
    // The one row that survives is an `attack` aimed back at whoever is
    // hitting her (owner, 2026-10-07: she may not attack, but she may defend
    // herself, at half the blow — `Pregnancy.blowFactor`). Whether she runs or
    // answers is still the set-upon rule's reckoning above; she simply keeps
    // both answers instead of only running or cowering.
    if (person.pregnant && trimesterOf(person) === 3) {
      const defending = setUpon !== null && foe === setUpon;
      let kept = 0;
      for (const row of scores) {
        if (!HEAVY_ACTIONS.has(row.id) || (defending && row.id === 'attack')) scores[kept++] = row;
        else telemetry.count('pregnant_spared_' + row.id);
      }
      scores.length = kept;
      if (defending && scores.some(row => row.id === 'attack')) telemetry.count('pregnant_defends');
    }

    scores.sort((a, b) => b.score - a.score);
    lastScores.set(person.id, scores.slice(0, 6));
    lastDrives.set(person.id, drive);
    return {
      scores,
      found: {
        immediateDefence, water, foodToEat, garmentItem, garmentMendingItem, garmentMendingUnitId, garmentMendingMethod, hideDressingItem, hideDressingUnitId, torchItem, furnitureItem, furnitureHome, waterQuestionPeer, explorePoint, waterExplorePoint, bringFoodPoint, foodNode, pickupPile, pickupItem, matNode, grassSpot, plantSpot, companion, suitor, sparPartner, student, childPupil, mentor, colleague,
        victim, foe, attackRoute, intruder, restrainee, kinDefence, correctee, amendsTo, complainTo, parleyWith, peaceWith, helpCallerTarget, bindTarget, patrolPoint, investigatePoint, concealCorpse, giftee, giftItem, feastStore, feastHost, beneficiary, nursingChild, playmate, tradePartner, fleeFrom, fleePoint,
        quarry,
        site, shelter, restShelter, restFurniture, storeTarget, storeItemId, storeItemCount, pantryUnload, larderTarget,
        lampFatStore, takeItemId, takeItemCount, lampToRefuel, fireplaceGatherHome,
        fireplaceGatherItem, fireplaceGatherCount, furnitureRecipe, sabotageTarget, fruitTree, fellTree,
        recipe: craftRecipe, craftStation, fieldTarget, record, unfinished,
        patient, strayAnimal, slanderSubjectId, praiseSubjectId, proposalListener, proposalSite,
      },
    };
  }

  /**
   * Somewhere to run to from `from`, or null if there is nowhere.
   *
   * M12 phase 2c. This used to live in `setup` and try only the line straight
   * away from the threat, at four distances. Against a coast or the edge of
   * the map every one of those is under water or off the world, so `flee`
   * was chosen, given no destination, ended where it stood, and was chosen
   * again — measured on `century`, a man in the north-east corner stood
   * `idle` through three blows with `flee` at the top of his table every
   * tick. Now the fan widens, nearest to straight-away first, and a person
   * with truly nowhere to go is not offered `flee` at all: the scorer's floor
   * for somebody set upon then falls to hitting back, which is what a
   * cornered animal does too.
   */
  private escapeFrom(person: Person, from: Person, ctx: BrainContext, anchor: Anchor | null): { x: number; y: number } | null {
    // M15 phase 21b: with both legs half gone there is nowhere to run to.
    if (cannotRun(person.body)) return null;
    const away = Math.atan2(person.y - from.y, person.x - from.x);
    let best: { x: number; y: number } | null = null;
    let bestDistance = Infinity;
    for (const turn of ESCAPE_TURNS) {
      const angle = away + turn;
      for (const distance of ESCAPE_DISTANCES) {
        const tx = Math.round(person.x + Math.cos(angle) * distance);
        const ty = Math.round(person.y + Math.sin(angle) * distance);
        if (!ctx.world.isWalkable(tx, ty)) continue;
        const point = { x: tx, y: ty };
        if (!person.isChild || anchor?.kind !== 'carer') return point;
        const carerDistance = Math.hypot(tx - anchor.x, ty - anchor.y);
        if (carerDistance < bestDistance) {
          best = point;
          bestDistance = carerDistance;
        }
      }
    }
    return best;
  }

  /**
   * The idea this person would get furthest with by working on it.
   *
   * Deliberately the same rule `ActionSystem.workableIdea` applies, because the
   * scorer choosing one idea and the action working on another is how you get a
   * person who thinks about hafting all day and never finishes anything.
   */
  private workableIdea(person: Person): Idea | null {
    return chooseWorkableIdea(person);
  }

  /** Highest-scoring candidate, or null for an empty list. Deterministic. */
  private pickBest<T>(items: T[], score: (item: T) => number): T | null {
    let best: T | null = null;
    let bestScore = -Infinity;
    for (const item of items) {
      const value = score(item);
      if (value > bestScore) {
        bestScore = value;
        best = item;
      }
    }
    return best;
  }

  /**
   * What one unit of a tree's fruit is worth to *this* person, in nutrition.
   *
   * Not `ITEMS[...].nutrition`, because M8.1 hangs the first inedible fruit in
   * the game on the commonest tree in it. A raw acorn is worth nothing — that
   * is why nobody ever ate one raw — and worth a good deal to somebody who owns
   * a quern and knows what to do at it. Without this the scorer below, which
   * weighs a tree by how hungry the person is, would send starving people up an
   * oak for a pocketful of tannin.
   *
   * Discounted for the work still to come: an acorn is not food until it has
   * been carried to a stone and ground, and something that is food *now* should
   * win the tie.
   */
  private fruitWorth(person: Person, tree: Tree, ctx: BrainContext): number {
    const itemId = tree.def.fruitItem;
    if (itemId === null) return 0;
    const direct = ITEMS[itemId]?.nutrition ?? 0;
    if (direct > 0) return appealOf(person, itemId, VARIETY_WEIGHT,
      ctx.motivation.cravings, ctx.motivation.beliefChoice);
    const recipe = recipeUsing(itemId);
    if (!recipe || recipeTechPower(person, recipe) <= 0) return 0;
    const output = Object.keys(recipe.output).find(id => (ITEMS[id]?.nutrition ?? 0) > 0);
    const appeal = output ? appealOf(person, output, VARIETY_WEIGHT,
      ctx.motivation.cravings, ctx.motivation.beliefChoice) / (ITEMS[output]?.nutrition ?? 1) : 1;
    return nutritionPerUnit(recipe, itemId) * 0.6 * appeal;
  }

  /**
   * How much of a fruit tree's ordinary pull an unusually poor fruit deserves.
   *
   * The divisor is the least nourishing fruit that existed before acorns did, so
   * **every fruit in the game up to M8.1 clamps to 1 and this term is a no-op
   * for them by construction** — which is what makes hanging fruit on the oak a
   * change no existing scenario can feel. An acorn comes out around a half.
   */
  private worthRatio(worth: number): number {
    return Math.min(1, worth / LEANEST_FRUIT);
  }

  private carriedNutrition(person: Person): number {
    return person.inventory.entries()
      .reduce((sum, [id, count]) => sum + (ITEMS[id]?.nutrition ?? 0) * count, 0);
  }

  /**
   * How certain a meal this store is, 0-1.
   *
   * Measured against what the thing *can* hold, never past the floor: a snare
   * holding ten of ten is a certainty, a granary holding ten of four hundred is
   * a rumour, and against a flat constant the two scored the same. For every
   * store the game had before traps — forty upwards — this is exactly the
   * expression it replaced.
   */
  private stocked(store: Building): number {
    const worthTheWalk = Math.min(LARDER_WORTH_THE_WALK, store.def.storage);
    return Math.min(1, store.store.total / worthTheWalk);
  }

  /**
   * How strongly this person is pulled toward that one as *one of their own*,
   * 0 to about 0.9.
   *
   * Zero across a band boundary, and zero toward somebody they have a grudge
   * against in proportion to how little loyalty they have left — see
   * `BAND_BOND`. Nothing here reads how the *other* person feels: belonging is
   * a fact about the one doing the belonging, which is why a chief nobody
   * likes still has a band and an outcast who likes everybody does not.
   */
  private bond(person: Person, other: Person, ctx: BrainContext): number {
    return bondBetween(person, other, ctx.relationships, ctx.chiefByBand.get(person.bandId));
  }

  /**
   * How much worse `person`'s band stands with `target`'s band than
   * neutral, 0 to 1. Zero within a band and zero at neutral or friendly
   * standing — this only ever speaks up for open hostility, never against
   * it, on the same reasoning `bond` above keeps belonging one-sided.
   *
   * M11 phase 7c: `steal`, `threaten` and both routes to `attack` each read
   * this once, and it is the only place in `Brain` that reads
   * `BandRelations` at all — deliberately the last of the three readers and
   * alone in its own commit, so a change to `bands-take-sides` measures one
   * thing rather than three at once.
   *
   * Takes a band id rather than a `Person`, since M11 phase 11b's `sabotage`
   * has no person on the other end of it — only a building's `ownerBandId` —
   * and a second copy of this arithmetic for buildings is exactly the drift
   * `AGENTS.md` warns about. Every call site already had a `Person` or a
   * `Building` in hand; passing `.bandId` costs nothing at any of them.
   */
  private bandHostility(person: Person, targetBandId: number, ctx: BrainContext): number {
    if (targetBandId === person.bandId) return 0;
    return Math.max(0, -ctx.bandRelations.standing(person.bandId, targetBandId)) / 100;
  }

  /** Closer targets are worth more, but distance never zeroes a desperate need. */
  private proximityBonus(person: Person, target: { x: number; y: number }, sight: number): number {
    const d = person.distanceTo(target);
    return 0.45 + 0.55 * Math.max(0, 1 - d / (sight * 2));
  }

  private noteKnownTarget(
    person: Person, action: string, x: number, y: number, kinds: readonly string[], sightRadius: number,
    tick: number,
  ): void {
    const distance = person.distanceTo({ x, y });
    const visible = distance <= sightRadius;
    const remembered = kinds.some(kind => person.placeMemory.hasNear(kind, x, y));
    const unknownCounter = `action_target_knowledge_unknown_${action}`;
    // Evidence, never a rule change: emit ONE example of an unknown target per
    // action/scenario while headless telemetry is enabled, before incrementing
    // the counter. Neither selection nor seeded RNG is touched.
    if (telemetry.isEnabled() && !visible && !remembered && telemetry.get(unknownCounter) === 0) {
      console.warn(`[knowledge:first-unknown] tick=${tick} person=${person.id} action=${action}` +
        ` target=(${x},${y}) distance=${distance.toFixed(2)} sight=${sightRadius}` +
        ` expected-memory=${kinds.join('|')}`);
    }
    telemetry.count('action_target_knowledge_checked');
    telemetry.count(visible || remembered ? 'action_target_knowledge_known' : 'action_target_knowledge_unknown');
    telemetry.count(`action_target_knowledge_${visible ? 'visible' : remembered ? 'remembered' : 'unknown'}_${action}`);
  }

  private findQuarry(person: Person, ctx: BrainContext, anchor: Anchor | null, reach: number,
    desperateForFood: boolean): Animal | null {
    // A seen animal is a known target in its own right. An unseen live match
    // must correspond to the species and location the hunter remembers.
    const visibleQuarry = ctx.animalHash.findNearest(
      person.x, person.y, ctx.sightRadius,
      a => a.alive && !a.def.predator && (desperateForFood || withinReach(anchor, reach, a.x, a.y))
    );
    const herdMemory = person.placeMemory.nearestAny(person.x, person.y,
      ctx.sightRadius * 3, place => place.kind.startsWith('herd:') &&
        ctx.world.sameRegion(person.x, person.y, place.x, place.y) &&
        (desperateForFood || withinReach(anchor, reach, place.x, place.y)));
    const rememberedQuarry = herdMemory
      ? ctx.animalHash.findNearest(herdMemory.x, herdMemory.y, 2,
        animal => animal.alive && !animal.def.predator &&
          herdMemory.kind === `herd:${animal.species}` && Math.hypot(animal.x - herdMemory.x, animal.y - herdMemory.y) <= 1 &&
          ctx.world.sameRegion(person.x, person.y, animal.x, animal.y) &&
          (desperateForFood || withinReach(anchor, reach, animal.x, animal.y)))
      : null;
    return visibleQuarry ?? rememberedQuarry;
  }

  private findWater(person: Person, ctx: BrainContext,
    onEntryGate?: (check: EntryGateObservation) => void): { x: number; y: number } | null {
    // A visible shore is a real target; beyond sight, thirst may use only a
    // shore this person has recorded. The memory stores an exact shore tile,
    // so resolve it directly: snapping it back through a hash with a 1-tile
    // tolerance loses valid records when several shores share a 4x4 cell.
    const visible = (ctx.freshShoreHash ?? ctx.shoreHash).findNearest(person.x, person.y, ctx.sightRadius,
      tile => this.canTravelTo(person, tile.x, tile.y, ctx));
    const remembered = person.placeMemory.nearest('water', person.x, person.y,
      place => ctx.world.isFreshShore(place.x, place.y) &&
        this.canTravelTo(person, place.x, place.y, ctx));
    const shore = visible && remembered
      ? person.distanceTo(visible) <= person.distanceTo(remembered) ? visible : remembered
      : visible ?? remembered;
    if (visible) {
      telemetry.count('water_visible_candidate');
      // Audit the offered shore independently of the executor: refusing a
      // stale/invalid freshwater arrival must not hide a corrupted shore hash.
      if (telemetry.isEnabled() && ctx.world.waterKind !== undefined &&
          ctx.world.isSaltShore(visible.x, visible.y) && !ctx.world.isFreshShore(visible.x, visible.y)) {
        telemetry.count('water_salt_only_visible_candidate');
      }
    }
    if (remembered) telemetry.count('water_memory_candidate');

    // `well`: open to anyone the way natural water is — see
    // `evaluateWaterArrival` — so this asks only whether one exists
    // and is finished, not `canUse`. Buildings are a plain array rather than a
    // spatial hash, on the same call every station lookup already makes: a
    // well is rare enough that scanning it costs nothing a hash would save.
    let well: { x: number; y: number } | null = null;
    let wellDist = Infinity;
    let wellKnowledge: 'visible' | 'remembered' | null = null;
    let wellId: number | null = null;
    for (const building of ctx.buildings) {
      // `!building.ruined`, M11 phase 11b: a scorer that sent people to a
      // sabotaged well would have them walk there, find nothing, and stand
      // confused — the exact impossible-walk failure `canUse`'s own header
      // warns about, one mechanism further on.
      if (!operationalWell(building)) continue;
      // A distant well is usable only if this person actually knows it.
      // Building sightings are recorded under building:well, not water.
      const x = building.centerX, y = building.centerY;
      if (!this.canTravelTo(person, x, y, ctx)) continue;
      const beyondSight = person.distanceTo({ x, y }) > ctx.sightRadius;
      if (beyondSight && !person.placeMemory.hasNear(`building:${building.def.id}`, x, y)) continue;
      const d = person.distanceTo({ x, y });
      if (d < wellDist) {
        wellDist = d;
        well = { x: building.centerX, y: building.centerY };
        if (onEntryGate) {
          wellId = building.id;
          wellKnowledge = beyondSight ? 'remembered' : 'visible';
        }
      }
    }
    const target = !well ? shore : !shore ? well : wellDist < person.distanceTo(shore) ? well : shore;
    if (onEntryGate) {
      const isChosenWell = target !== null && target === well;
      onEntryGate({ action: 'drink', phase: 'entry', scope: 'water_offer', mode: 'legacy_lookup',
        status: 'uncertain', reason: target === null ? 'no_known_offer' : 'arrival_not_checked',
        target: target ? { x: target.x, y: target.y } : null,
        source: target === null ? null : isChosenWell ? 'well' : 'shore',
        knowledge: target === null ? null : isChosenWell ? wellKnowledge : target === visible ? 'visible' : 'remembered',
        buildingId: isChosenWell ? wellId : null });
    }
    return target;
  }

  /** A deliberate need may justify swimming, provided the estimated crossing
   * still leaves room before fatigue or cold reaches the fatal limit. */
  private canTravelTo(person: Person, x: number, y: number, ctx: BrainContext): boolean {
    if (ctx.world.sameRegion(person.x, person.y, x, y)) return true;
    if (!handsEmptyForSwimming(person) || !ctx.world.sameSwimRegion(person.x, person.y, x, y)) return false;
    const limit = ctx.drownAt ?? 85;
    const ticks = person.distanceTo({ x, y }) * 6 / 0.32;
    const fatigueRate = ctx.needs.fatigueRate * 3;
    const coldRate = ctx.needs.coldRate * 3 * Math.max(0, -ctx.time.temperature);
    return person.needs.fatigue + ticks * fatigueRate < limit &&
      person.needs.cold + ticks * coldRate < limit;
  }

  /** A deterministic frontier walk after thirst or curiosity calls for discovery. */
  private findExplorePoint(
    person: Person, ctx: BrainContext,
    options: { urgentWater?: boolean; urgentFood?: boolean; anchor?: Anchor | null; reach?: number } = {},
  ): { x: number; y: number } | null {
    if (options.urgentWater && person.isChild) {
      const hasLivingParent = [person.motherId, person.fatherId].some(id => {
        const parent = id === null ? null : ctx.peopleById?.get(id);
        return !!parent?.alive && parent.bandId === person.bandId;
      });
      if (hasLivingParent) return null;
    } else if (options.urgentWater) {
      const dependants = person.childIds.map(id => ctx.peopleById?.get(id))
        .filter((child): child is Person => !!child?.alive && child.isChild);
      const hasNearbyBackup = dependants.every(child => {
        const otherParentId = child.motherId === person.id ? child.fatherId : child.motherId;
        const otherParent = otherParentId === null ? null : ctx.peopleById?.get(otherParentId);
        return !!otherParent?.alive && otherParent.bandId === person.bandId &&
          otherParent.captiveOf === null && child.distanceTo(otherParent) <= 8;
      });
      if (!hasNearbyBackup) return null;
    }
    // Thirst is lethal, so after nearby bandmates have been asked, a person may
    // cross their ordinary home reach to look for water. The landmass check
    // still prevents the old bug of walking at a shore across a channel.
    const maxDistance = Math.hypot(ctx.world.width, ctx.world.height);
    const maxCellRing = Math.ceil(maxDistance / 4);
    const firstRing = Math.max(1, Math.ceil(ctx.sightRadius / 4));
    const baseCellX = Math.floor(person.x / 4);
    const baseCellY = Math.floor(person.y / 4);
    const allowed = (x: number, y: number): boolean => options.urgentWater === true || options.urgentFood === true ||
      withinReach(options.anchor ?? null, options.reach ?? Number.POSITIVE_INFINITY, x, y);
    // The four cells of a ring at one offset, in the order the old array
    // literal listed them: top, bottom, left, right. Written as a function that
    // allocates only when it finds something. The search used to build five
    // arrays per step of every ring, over rings out to the far corner of the
    // map, and at 300 people in one camp (where the food in reach runs out and
    // this is asked ten times as often) that was 8 % of a tick.
    //
    // And the cheapest test first: every condition here is a pure read, so the
    // order cannot change the answer, and "has this cell been seen" is one
    // array lookup that rules out nearly every cell of an explored map before
    // `allowed` has to take a square root.
    const unseen = (dx: number, dy: number): { x: number; y: number } | null => {
      const x = (baseCellX + dx) * 4 + 2;
      const y = (baseCellY + dy) * 4 + 2;
      if (person.placeMemory.seenDayAt(x, y) !== 0 || !ctx.world.isWalkable(x, y) ||
          !allowed(x, y) || !ctx.world.sameRegion(person.x, person.y, x, y)) return null;
      return { x, y };
    };
    for (let ring = firstRing; ring <= maxCellRing; ring++) {
      // Walk the whole square edge at one map-cell spacing. Sixteen spokes
      // missed pockets behind the coastline and returned no route even while
      // most of the landmass remained unexplored.
      for (let offset = -ring; offset <= ring; offset++) {
        const found = unseen(offset, -ring) ?? unseen(offset, ring) ??
          unseen(-ring, offset) ?? unseen(ring, offset);
        if (found) return found;
      }
    }
    // A person's explored land can cover their whole small landmass without
    // revealing every shoreline tile. In that case revisit the oldest known
    // cells to make a fresh sight pass; seeing water there records the source.
    const staleBefore = ctx.time.day - 2;
    if (staleBefore > 0) {
      const stale = (dx: number, dy: number): { x: number; y: number } | null => {
        const x = (baseCellX + dx) * 4 + 2;
        const y = (baseCellY + dy) * 4 + 2;
        const seen = person.placeMemory.seenDayAt(x, y);
        if (seen === 0 || seen > staleBefore || !allowed(x, y) || !ctx.world.isWalkable(x, y) ||
            !ctx.world.sameRegion(person.x, person.y, x, y)) return null;
        return { x, y };
      };
      for (let ring = firstRing; ring <= maxCellRing; ring++) {
        for (let offset = -ring; offset <= ring; offset++) {
          const found = stale(offset, -ring) ?? stale(offset, ring) ??
            stale(-ring, offset) ?? stale(ring, offset);
          if (found) return found;
        }
      }
    }
    telemetry.count(options.urgentWater ? 'water_exploration_no_frontier'
      : options.urgentFood ? 'food_exploration_no_frontier' : 'curiosity_exploration_no_frontier');
    return null;
  }

  /**
   * The food node worth the walk, rather than the nearest one.
   *
   * Nutrition per harvest against distance, over the same candidates
   * `findNode` would have considered. The falloff is gentle — a bush twice as
   * far away has to be about twice as nourishing — because proximity dominates
   * this scorer for good reasons elsewhere and the point here is only to stop a
   * poor food that happens to be underfoot from beating a good one a few tiles
   * off.
   *
   * Two searches rather than one pass over everything: `findNearest` walks the
   * spatial hash in rings and stops, and rebuilding that into a scan of every
   * node within sight would be paid on every think tick by every person in the
   * world. Instead the nearest is found first, and then a second search asks
   * whether anything meaningfully better is within reach of it.
   */
  /**
   * True if this person's band has compost anywhere it can be fetched from.
   *
   * Heaps and stores alike, and the same reasoning `ActionSystem.nearestHeap`
   * records: `doStore` empties a whole pack into the larder, so a band's muck
   * spends a good deal of its life in the storage pit rather than on the heap
   * that made it. A scorer that only looked at heaps offered the errand while
   * the action refused it, which is the two halves disagreeing in front of the
   * player.
   */
  private hasCompost(person: Person, ctx: BrainContext): boolean {
    return ctx.buildings.some(b =>
      b.complete && this.canUse(person, b, ctx) &&
      (isHeap(b.def) || b.def.storage > 0) && b.store.count('compost') > 0);
  }


  /**
   * What beating `prey` for what they have is worth to `person` — the
   * predation route's whole expression, and since M11 phase 15d the base of
   * taking them captive too. One copy, because a capture that read the same
   * victim differently from the beating it replaces would drift from it the
   * first time either was tuned. Zero for kin and for anybody without the
   * nerve.
   */
  private predationAppeal(
    person: Person, prey: Person, neighbours: Person[], ctx: BrainContext
  ): number {
    if (ctx.relationships.kinship(person.id, prey.id) !== 0) return 0;
    const nerve = Math.max(0, person.traits.aggression - 0.5) * 2;
    if (nerve <= 0) return 0;
    const helpless = vulnerabilityOf(prey, person);
    const theirFriends = neighbours.filter(other =>
      other.id !== prey.id &&
      ctx.relationships.opinion(other.id, prey.id) > 15
    ).length;
    const onlookers = ctx.peopleHash
      .queryRadius(prey.x, prey.y, ctx.sightRadius)
      .filter(o => o.alive && o.id !== person.id && o.id !== prey.id &&
        o.distanceTo(prey) <= (ctx.observerSight?.(o) ?? ctx.sightRadius)).length;
    const unseen = 1 / (1 + onlookers * 0.45);
    // A threshold rather than a square, and a soft divisor rather than a
    // hard one. The first version of this multiplied six suppressors
    // together — helplessness squared, nerve, privacy, loyalty, and a
    // division by every ally the target had — and produced scores around
    // 0.0003, two orders of magnitude below `wander`. It never fired once
    // in either instrumented world. That is the failure `AGENTS.md` names:
    // "if a new action never fires, the reason is almost always that
    // something else is nearer", and `hunt` scoring nothing until its
    // coefficient reached nine is the precedent.
    //
    // The fix is the shape, not the constant. `helpless` gates instead of
    // squaring, so a genuinely defenceless target is worth its full value
    // rather than a quarter of it; and allies divide softly, because in a
    // band where everyone regards everyone at +6 and rising, `theirFriends`
    // is most of the camp and a hard divisor is a flat veto.
    // The same `bandHostility` multiplier the revenge route uses, for the
    // same reason: it amplifies an appetite the rest of the expression
    // already justifies rather than creating one of its own.
    return helpless < PREY_AT ? 0 : helpless * nerve * unseen *
      (1 - person.traits.loyalty * 0.8) / (1 + theirFriends * 0.3) *
      PREDATION * (1 + this.bandHostility(person, prey.bandId, ctx) * 0.5) *
      this.proximityBonus(person, prey, ctx.sightRadius);
  }

  /**
   * A ration made to outlast spoilage is a winter reserve, not a better meal
   * in every season. Spend one only after the person has learned that its
   * input spoils and hunger has become noticeable; this keeps the ordinary
   * nutrition ranking intact while making preservation answer its cold-season
   * need.
   */
  private winterReserveFood(person: Person, ctx: BrainContext): string | null {
    if (ctx.time.season !== 'winter' || person.needs.hunger < 25) return null;
    let chosen: string | null = null;
    let bestAppeal = -Infinity;
    let chosenDurability = Infinity;
    for (const [itemId, count] of person.inventory.entries()) {
      if (count <= 0) continue;
      const input = preservingInputFor(itemId);
      if (!input || person.beliefs.expect('spoils:' + input).value <= 0) continue;
      const appeal = appealOf(person, itemId, VARIETY_WEIGHT,
        ctx.motivation.cravings, ctx.motivation.beliefChoice);
      const durability = ITEMS[itemId]?.spoilTicks ?? 0;
      if (appeal > bestAppeal || (appeal === bestAppeal && durability < chosenDurability)) {
        chosen = itemId;
        bestAppeal = appeal;
        chosenDurability = durability;
      }
    }
    return chosen;
  }

  /**
   * A building the scorer may honestly promise this person can use.
   *
   * Ownership used to imply reachability because each band's structures sit
   * around its own fire. Once an unwatched foreign building became a real
   * candidate, stores and fields across a narrow channel started winning on
   * distance and produced forty-one impossible walks in `farmers`. Property
   * and path regions are separate facts, but every scorer needs both.
   */
  private canUse(person: Person, building: Building, ctx: BrainContext): boolean {
    return !mayUse(person, building, ctx).watched &&
      ctx.world.sameRegion(person.x, person.y, building.centerX, building.centerY);
  }

  /**
   * What one harvest off a node is worth to *this* person, in nutrition.
   *
   * The node-side twin of `fruitWorth`, and it exists for the same reason one
   * tier later: M8.1 hung an inedible fruit on the commonest tree in the game
   * and M8.2 puts an inedible harvest on the grass. A stand of wild grain is
   * worth nothing to somebody who cannot grind it and a good deal to somebody
   * who can, and a scorer that reads `ITEMS[...].nutrition` alone sends the
   * hungry to stand in a wheat field chewing husks.
   *
   * Discounted by the same 0.6 the fruit version uses, for the same reason:
   * grain is not food until it has been carried to a stone, and something that
   * is food now should win the tie.
   */
  private nodeWorth(person: Person, node: ResourceNode, ctx: BrainContext): number {
    const direct = ITEMS[node.itemId]?.nutrition ?? 0;
    if (direct > 0) return appealOf(person, node.itemId, VARIETY_WEIGHT,
      ctx.motivation.cravings, ctx.motivation.beliefChoice);
    // Everything below is the inedible case — flint, sticks, clay and wild
    // grain — and only the last of them has a recipe that turns it into food.
    // Cheap enough now that `recipeUsing` is indexed, but the early return
    // above is what keeps the ordinary case to one property read.
    const recipe = recipeUsing(node.itemId);
    if (!recipe || recipeTechPower(person, recipe) <= 0) return 0;
    const output = Object.keys(recipe.output).find(id => (ITEMS[id]?.nutrition ?? 0) > 0);
    const appeal = output ? appealOf(person, output, VARIETY_WEIGHT,
      ctx.motivation.cravings, ctx.motivation.beliefChoice) / (ITEMS[output]?.nutrition ?? 1) : 1;
    return nutritionPerUnit(recipe, node.itemId) * 0.6 * appeal;
  }

  /** Protein fraction in the edible item a resource node can currently yield. */
  private nodeProteinFraction(person: Person, node: ResourceNode): number {
    const direct = ITEMS[node.itemId];
    if (direct && direct.nutrition > 0) return direct.macros?.protein ?? 0;
    const recipe = recipeUsing(node.itemId);
    if (!recipe || recipeTechPower(person, recipe) <= 0) return 0;
    const output = Object.keys(recipe.output).find(id => (ITEMS[id]?.nutrition ?? 0) > 0);
    return output ? ITEMS[output]?.macros?.protein ?? 0 : 0;
  }

  private findNode(
    person: Person,
    ctx: BrainContext,
    filter: (n: ResourceNode) => boolean,
    enforceReach = true,
    knownAnchor?: Anchor | null,
    knownReach?: number
  ): ResourceNode | null {
    const anchorCtx = knownAnchor === undefined ? { world: ctx.world, peopleById: ctx.peopleById ?? new Map(), buildingsById: ctx.buildingsById,
      householdsById: ctx.householdsById, homes: ctx.homes ?? new Map(), motivation: ctx.motivation } : null;
    const anchor = knownAnchor === undefined ? anchorOf(person, anchorCtx!) : knownAnchor;
    const reach = knownReach ?? (anchorCtx ? reachOf(person, anchorCtx) : 0);
    const eligible = (n: ResourceNode) =>
      filter(n) && this.canTravelTo(person, n.x, n.y, ctx) &&
      !(n.def.groundLevel && ctx.snowBuries && isBuried(n.x, n.y, ctx.snowDepth, ctx.treeHash)) &&
      (!enforceReach || withinReach(anchor, reach, n.x, n.y));
    // Children use only local sources; adults get the remembered-place fallback.
    const local = ctx.nodeHash.findNearest(person.x, person.y, ctx.sightRadius, eligible);
    if (local || person.isChild) return local;
    return this.findRememberedNode(person, ctx, eligible, anchor, reach);
  }

  /** Local results for compatible searches, preserving each predicate's winner. */
  private findNodeLocals(
    person: Person,
    ctx: BrainContext,
    requests: readonly { filter: (node: ResourceNode) => boolean; enforceReach: boolean }[],
    anchor: Anchor | null,
    reach: number
  ): (ResourceNode | null)[] {
    const eligible = requests.map(request => (node: ResourceNode) =>
      request.filter(node) && this.canTravelTo(person, node.x, node.y, ctx) &&
      !(node.def.groundLevel && ctx.snowBuries && isBuried(node.x, node.y, ctx.snowDepth, ctx.treeHash)) &&
      (!request.enforceReach || withinReach(anchor, reach, node.x, node.y)));
    return ctx.nodeHash.findNearestMany(person.x, person.y, ctx.sightRadius, eligible);
  }

  /** The original remembered fallback, run only for local searches that failed. */
  private findRememberedNode(
    person: Person,
    ctx: BrainContext,
    eligible: (node: ResourceNode) => boolean,
    anchor: Anchor | null,
    reach: number
  ): ResourceNode | null {
    if (this.knownNodeCandidatesFor !== person.id) {
      this.collectKnownNodes(person, ctx, anchor, reach);
      this.knownNodeCandidatesFor = person.id;
    }
    let best: ResourceNode | null = null;
    let bestDistance = Infinity;
    for (const candidate of this.knownNodeCandidates) {
      const node = candidate.node;
      const view = candidate.amount === null ? node : Object.create(node) as ResourceNode;
      if (candidate.amount !== null) {
        Object.defineProperties(view, {
          depleted: { value: false },
          amount: { value: candidate.amount === 2 ? node.def.maxAmount : node.def.maxAmount * 0.33 },
        });
      }
      if (!eligible(view)) continue;
      const distance = person.distanceTo(node);
      if (distance < bestDistance) {
        best = node;
        bestDistance = distance;
      }
    }
    if (best) telemetry.count('remembered_node_target');
    if (best) this.rememberedNodeTargets.add(best.id);
    return best;
  }
  /**
   * Build the remembered candidate set once, only after local sources fail.
   *
   * Two candidates per kind: the nearest remembered place inside the anchor's
   * reach, and the nearest anywhere. `findNode`'s own `eligible` applies the
   * reach when its caller asks for it, so the set no longer decides that for
   * every caller at once. It used to filter by reach here, which meant the
   * desperate forager — the one caller that passes `enforceReach = false` so a
   * starving person may walk past their usual range — still only ever saw
   * remembered food inside it. The set is also cached per person for the whole
   * think, so a reach baked in by the first caller leaked into every later one.
   *
   * Parents used to get no candidates at all, "to keep carers from choosing
   * remote memories that separate them" from their children. That rule sat
   * dormant from M13 until M15 phase 11d because `BrainContext.peopleById` was
   * never passed; once it was, `lean` measured 10,338 hungry-parent samples
   * with remembered food and no food option, and nursing mothers dying at
   * 3.73 per 100 person-days against 1.56 without the rule. The reach filter
   * already keeps a parent near home; this second, harder rule only removed
   * the fallback the reach filter leaves open to the desperate.
   */
  private collectKnownNodes(person: Person, ctx: BrainContext, anchor: Anchor | null, reach: number): void {
    this.knownNodeCandidates.length = 0;
    this.knownNodeIds.clear();
    // Children start learning places by following their carers in phase 2h.
    // Until that channel exists, preserve their previous local search.
    if (person.isChild) return;
    for (const kind of RESOURCE_KINDS) {
      const include = (place: ReturnType<Person['placeMemory']['nearest']>) => {
        if (!place) return;
        const node = ctx.nodeHash.findNearest(place.x, place.y, 2,
          candidate => candidate.kind === kind && Math.hypot(candidate.x - place.x, candidate.y - place.y) <= 1);
        if (!node || this.knownNodeIds.has(node.id)) return;
        this.knownNodeCandidates.push({ node, amount: place.amount });
        if (place.source === 'told') this.toldNodeTargets.add(node.id);
        this.knownNodeIds.add(node.id);
        telemetry.count('remembered_node_candidate');
      };
      // M15 phase 20: a kind this person has learned bears nothing in this
      // season is not walked to, whatever the memory says (`SeasonLore`).
      if (person.seasonLore.barrenIn(`resource:${kind}`, ctx.time.season)) {
        telemetry.count('remembered_node_out_of_season');
        continue;
      }
      // And a bush is judged by its species, which was seen with it: the
      // raspberries are passed over in winter by somebody who has learned so,
      // the sloes by the same stream are not.
      const season = ctx.time.season;
      const accepts = (memory: PlaceRecord) => {
        // Remembered food must use the same permitted travel medium as food
        // in sight, or hearing about an island silently removes the candidate.
        if (memory.amount <= 0 || !this.canTravelTo(person, memory.x, memory.y, ctx)) return false;
        if (memory.visual?.type === 'bush' && person.seasonLore.barrenIn(`bush:${memory.visual.species}`, season)) {
          telemetry.count('remembered_bush_out_of_season');
          return false;
        }
        return true;
      };
      const reachDistance = anchor
        ? Math.hypot(person.x - anchor.x, person.y - anchor.y) + reach
        : reach;
      include(person.placeMemory.nearest(`resource:${kind}`, person.x, person.y,
        memory => accepts(memory) && withinReach(anchor, reach, memory.x, memory.y),
        reachDistance));
      include(person.placeMemory.nearest(`resource:${kind}`, person.x, person.y, accepts));
    }
  }

  private setup(
    person: Person,
    action: string,
    ctx: BrainContext,
    found: FoundTargets
  ): void {
    person.clearTarget();
    person.action = action;
    if (found.kinDefence === action) telemetry.count('kin_defended_' + action);

    switch (action) {
      case 'drag':
      case 'dismember':
        if (found.concealCorpse) {
          person.targetCorpseId = found.concealCorpse.id;
          person.targetX = found.concealCorpse.x;
          person.targetY = found.concealCorpse.y;
        }
        break;
      case 'investigate':
        if (found.investigatePoint) {
          person.targetX = found.investigatePoint.x;
          person.targetY = found.investigatePoint.y;
        }
        break;
      case 'patrol':
        if (found.patrolPoint) {
          person.targetX = found.patrolPoint.x;
          person.targetY = found.patrolPoint.y;
        }
        break;
      case 'drink':
        if (found.water) {
          this.noteKnownTarget(person, 'drink', found.water.x, found.water.y, ['water', 'building:well'], ctx.sightRadius, ctx.time.tick);
          // Only the already selected visible, operational well is eligible.
          // Its center remains the known source; this changes where to stand,
          // not what the actor remembers or what ActionSystem authorizes.
          const stayCovered = canUseCoveredWellTarget(person, found.water, ctx);
          person.targetX = stayCovered ? person.x : found.water.x;
          person.targetY = stayCovered ? person.y : found.water.y;
        }
        break;
      case 'hunt': {
        const animal = found.quarry;
        if (animal) {
          this.noteKnownTarget(person, 'hunt', animal.x, animal.y, [`herd:${animal.species}`], ctx.sightRadius, ctx.time.tick);
          person.targetAnimalId = animal.id;
          person.targetX = animal.x;
          person.targetY = animal.y;
        }
        break;
      }
      case 'pickup':
        if (found.pickupPile && found.pickupItem) {
          person.targetPileId = found.pickupPile.id;
          person.targetItemId = found.pickupItem;
          person.targetX = found.pickupPile.x;
          person.targetY = found.pickupPile.y;
        }
        break;
      case 'pick':
      case 'chop': {
        const tree = action === 'pick' ? found.fruitTree : found.fellTree;
        if (tree) {
          const kind = action === 'pick' && tree.def.fruitItem ? `fruit:${tree.def.fruitItem}` : 'tree';
          this.noteKnownTarget(person, action, tree.x, tree.y, [kind], ctx.sightRadius, ctx.time.tick);
          person.targetTreeId = tree.id;
          person.targetX = tree.x;
          person.targetY = tree.y;
        }
        break;
      }
      case 'store':
      case 'take':
      case 'dig':
      case 'pile':
      case 'build':
      case 'sabotage':
      case 'haul':
      case 'sow':
      case 'reap':
      case 'spread':
      case 'sleep':
      case 'rest':
      case 'shelter': {
        const building = action === 'sleep' ? found.restShelter :
          action === 'rest' ? found.restFurniture ?? found.restShelter :
          action === 'shelter' ? found.shelter :
          action === 'take' ? found.larderTarget ?? found.lampFatStore :
          action === 'store' ? found.storeTarget :
          action === 'sabotage' ? found.sabotageTarget :
          action === 'sow' || action === 'reap' || action === 'spread'
            ? found.fieldTarget :
          found.site;
        if (building) {
          person.targetBuildingId = building.id;
          person.targetX = building.centerX;
          person.targetY = building.centerY;
          if (action === 'store') {
            person.targetItemId = found.storeItemId;
            person.targetItemCount = found.storeItemCount;
          }
          if (action === 'take' && found.lampFatStore === building) {
            person.targetItemId = found.takeItemId;
            person.targetItemCount = found.takeItemCount;
          }
          if (action === 'sow' && person.inventory.has('iron_plough') && hasSeedContainer(person) && techPower(person, 'ploughshare') > 0) {
            person.targetItemId = 'iron_plough';
            const pen = findDraftPen(person, ctx.buildingHash, ctx.peopleById, ctx.buildingsById);
            if (!pen || !claimDraftTeam(person, pen, ctx.peopleById, ctx.buildingsById)) person.targetItemId = null;
          }
        }
        break;
      }
      case 'forage':
      case 'gather_for_site':
      case 'gather': {
        // `gather_for_site` is ordinary gathering aimed at a material a
        // construction site is short of; the action system does not need to
        // know the difference, only the scorer does.
        if (action === 'gather_for_site') {
          telemetry.count('gather_for_site');
          person.action = 'gather';
        }
        if (action === 'gather_for_site' && found.site) {
          // Keep the named destination on the trip: the site crew instrument
          // must count a sponsor/backer gathering its materials as a worker.
          person.targetBuildingId = found.site.id;
          if (person.isPlayer && person.order === 'build' && found.matNode) {
            person.targetItemId = found.matNode.itemId;
            person.targetItemCount = found.site.stillNeeds(found.matNode.itemId);
          }
        } else if (action === 'gather_for_site' && found.fireplaceGatherHome &&
            found.fireplaceGatherItem && found.fireplaceGatherCount !== null) {
          person.targetBuildingId = found.fireplaceGatherHome.id;
          person.targetItemId = found.fireplaceGatherItem;
          person.targetItemCount = found.fireplaceGatherCount;
        }
        const node = action === 'forage' ? found.foodNode : found.matNode;
        if (node) {
          if (action === 'forage') this.noteKnownTarget(person, action, node.x, node.y,
            [`resource:${node.kind}`], ctx.sightRadius, ctx.time.tick);
          if (this.rememberedNodeTargets.has(node.id)) {
            telemetry.count('action_target_from_memory_' + action);
            if (action === 'forage' && this.toldNodeTargets.has(node.id)) telemetry.count('food_place_target_from_told');
          }
          person.targetX = node.x;
          person.targetY = node.y;
          person.targetNodeId = node.id;
        }
        break;
      }
      case 'plant':
        if (found.plantSpot) {
          person.targetX = found.plantSpot.x;
          person.targetY = found.plantSpot.y;
        }
        break;
      case 'cut_grass':
        if (found.grassSpot) {
          person.targetX = found.grassSpot.x;
          person.targetY = found.grassSpot.y;
        }
        break;
      case 'read':
        if (found.record) {
          person.targetInscriptionId = found.record.id;
          person.targetX = found.record.x;
          person.targetY = found.record.y;
        }
        break;
      case 'inscribe':
        // Aimed at a half-cut stone when there is one, and otherwise cut where
        // they stand. A record is a place as much as a thing, and choosing
        // where a *new* one ought to go would mean deciding where records live
        // — which is what a library is for, and the library decides it by being
        // somewhere people already are.
        if (found.unfinished) {
          person.targetInscriptionId = found.unfinished.id;
          person.targetX = found.unfinished.x;
          person.targetY = found.unfinished.y;
        }
        break;
      case 'tend':
        if (found.patient) {
          person.targetPersonId = found.patient.id;
          person.targetX = found.patient.x;
          person.targetY = found.patient.y;
        }
        break;
      case 'tame':
        if (found.strayAnimal) {
          person.targetAnimalId = found.strayAnimal.id;
          person.targetX = found.strayAnimal.x;
          person.targetY = found.strayAnimal.y;
        }
        break;
      case 'play':
        // Played where they stand. A tune has no destination.
        break;
      case 'toast':
        // Drunk where they stand, on the same terms as `play`.
        break;
      case 'feast':
        // M15 phase 38a: held at the store it is spent from.
        if (found.feastStore) {
          person.targetBuildingId = found.feastStore.id;
          person.targetX = found.feastStore.centerX;
          person.targetY = found.feastStore.centerY;
        }
        break;
      case 'craft':
        // The only target a craft has is what is being made. Without this the
        // action would find `targetRecipe` null — `clearTarget` at the top of
        // this function having just wiped it — and abandon itself on the very
        // first tick.
        person.targetRecipe = found.recipe;
        // And where, for a station recipe. `doCraft` will not go looking for
        // one; the scorer chose it above and this is how it is handed over.
        if (found.craftStation) {
          person.targetBuildingId = found.craftStation.id;
          person.targetX = found.craftStation.centerX;
          person.targetY = found.craftStation.centerY;
        }
        break;
      case 'romp':
        if (found.playmate) {
          person.targetPersonId = found.playmate.id;
          person.targetX = found.playmate.x;
          person.targetY = found.playmate.y;
        }
        break;
      case 'wander': {
        // A short hop rather than a cross-map trek, so wandering reads as
        // milling about camp instead of migration.
        const r = ctx.sightRadius;
        // M11 phase 14b: centred part of the way home for somebody afraid,
        // so an idle walk drifts back to camp rather than out of it. The same
        // two draws per attempt either way; only where the box sits moves.
        const home = anchorOf(person, { world: ctx.world, peopleById: ctx.peopleById ?? new Map(), buildingsById: ctx.buildingsById,
          householdsById: ctx.householdsById, homes: ctx.homes ?? new Map(), motivation: ctx.motivation });
        const homeDrive = drivePressures(person, { world: ctx.world, peopleById: ctx.peopleById ?? new Map(), buildingsById: ctx.buildingsById,
          householdsById: ctx.householdsById, homes: ctx.homes ?? new Map(), motivation: ctx.motivation, time: ctx.time }).home;
        const pull = Math.max(home ? homeward(person) : 0, Math.min(0.8, homeDrive));
        const cx = home ? person.x + (home.x - person.x) * pull : person.x;
        const cy = home ? person.y + (home.y - person.y) * pull : person.y;
        for (let attempt = 0; attempt < 8; attempt++) {
          const tx = Math.round(cx + ctx.rng.range(-r, r));
          const ty = Math.round(cy + ctx.rng.range(-r, r));
          if (ctx.world.isWalkable(tx, ty)) {
            person.targetX = tx;
            person.targetY = ty;
            break;
          }
        }
        break;
      }
      case 'eat':
        person.targetItemId = found.foodToEat;
        break;
      case 'wear_garment':
      case 'take_off_garment':
        person.targetItemId = found.garmentItem;
        break;
      case 'dress_hide':
        person.targetItemId = found.hideDressingItem;
        person.targetGarmentUnitId = found.hideDressingUnitId;
        break;
      case 'mend_garment':
        person.targetItemId = found.garmentMendingItem;
        person.targetGarmentUnitId = found.garmentMendingUnitId;
        person.targetGarmentMendingMethod = found.garmentMendingMethod;
        break;
      case 'light_torch':
        person.targetItemId = found.torchItem;
        break;
      case 'place_furniture':
        if (found.furnitureHome && found.furnitureItem) {
          person.targetItemId = found.furnitureItem;
          person.targetBuildingId = found.furnitureHome.id;
          person.targetX = found.furnitureHome.centerX;
          person.targetY = found.furnitureHome.centerY;
        }
        break;
      case 'refuel_lamp':
        if (found.lampToRefuel) {
          person.targetBuildingId = found.lampToRefuel.id;
          person.targetX = found.lampToRefuel.centerX;
          person.targetY = found.lampToRefuel.centerY;
        }
        break;
      case 'ask_water':
        if (found.waterQuestionPeer) person.targetPersonId = found.waterQuestionPeer.id;
        break;
      case 'bring_food':
        if (found.bringFoodPoint) {
          person.targetX = found.bringFoodPoint.x;
          person.targetY = found.bringFoodPoint.y;
        }
        break;
      case 'explore':
        if (found.explorePoint) {
          person.targetX = found.explorePoint.x;
          person.targetY = found.explorePoint.y;
        }
        break;
      case 'go_home': {
        const anchor = anchorOf(person, { world: ctx.world, peopleById: ctx.peopleById ?? new Map(), buildingsById: ctx.buildingsById,
          householdsById: ctx.householdsById, homes: ctx.homes ?? new Map(), motivation: ctx.motivation });
        if (anchor) {
          let destination: { x: number; y: number } | null = null;
          const radius = anchor.kind === 'carer' ? 1 : 4;
          for (let r = 0; r <= radius && !destination; r++) {
            for (let dy = -r; dy <= r && !destination; dy++) for (let dx = -r; dx <= r; dx++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
              const x = Math.round(anchor.x + dx), y = Math.round(anchor.y + dy);
              if (ctx.world.isWalkable(x, y)) { destination = { x, y }; break; }
            }
          }
          if (destination) { person.targetX = destination.x; person.targetY = destination.y; }
          if (anchor.kind === 'carer') person.targetPersonId = anchor.carerId;
        }
        break;
      }
      case 'flee':
        // Worked out while scoring, so that `flee` is only ever offered where
        // there is somewhere to run to. See `escapeFrom`.
        if (found.fleePoint) {
          person.targetX = found.fleePoint.x;
          person.targetY = found.fleePoint.y;
        }
        person.fleeFromId = found.fleeFrom?.id ?? null;
        break;
      case 'talk':
      case 'propose':
      case 'teach':
      case 'teach_child':
      case 'ask':
      case 'discuss':
      case 'court':
      case 'spar':
      case 'nurse':
      case 'feed':
      case 'give':
      case 'gift':
      case 'trade':
      case 'steal':
      case 'threaten':
      case 'warn':
      case 'restrain':
      case 'correct':
      case 'make_amends':
      case 'complain':
      case 'parley':
      case 'make_peace':
      case 'bind':
      case 'answer_call':
      case 'attend':
      case 'attack':
      case 'slander':
      case 'praise': {
        // `feed` is ordinary giving aimed at one's own hungry child; the action
        // system does not need to know the difference, only the scorer does.
        // Same arrangement as `gather_for_site`.
        if (action === 'feed') person.action = 'give';
        // M11 phase 17a: a gift is giving a named thing.
        if (action === 'gift') {
          person.action = 'give';
          person.targetItemId = found.giftItem;
        }
        if (action === 'teach_child') person.action = 'teach';
        const other =
          action === 'talk' ? found.companion :
          action === 'propose' ? found.proposalListener :
          action === 'teach' ? found.student :
          action === 'teach_child' ? found.childPupil :
          action === 'ask' ? found.mentor :
          action === 'discuss' ? found.colleague :
          action === 'court' ? found.suitor :
          action === 'spar' ? found.sparPartner :
          action === 'nurse' ? found.nursingChild :
          action === 'feed' || action === 'give' ? found.beneficiary :
          action === 'gift' ? found.giftee :
          action === 'trade' ? found.tradePartner :
          action === 'attack' ? found.foe :
          action === 'warn' ? found.intruder :
          action === 'restrain' ? found.restrainee :
          action === 'correct' ? found.correctee :
          action === 'make_amends' ? found.amendsTo :
          action === 'complain' ? found.complainTo :
          action === 'parley' ? found.parleyWith :
          action === 'make_peace' ? found.peaceWith :
          action === 'bind' ? found.bindTarget :
          action === 'answer_call' ? found.helpCallerTarget :
          action === 'attend' ? found.feastHost :
          action === 'slander' || action === 'praise' ? found.companion :
          found.victim;
        if (other) {
          if (action === 'attack') {
            telemetry.count('attack_route_' + found.attackRoute);
            if (other.bandId === person.bandId) telemetry.count('attack_own_band_' + found.attackRoute);
            if (other.isChild) telemetry.count('attack_child_' + found.attackRoute);
          }
          person.targetX = other.x;
          person.targetY = other.y;
          if (action === 'propose' && found.proposalSite) {
            person.targetBuildingId = found.proposalSite.id;
          }
          person.targetPersonId = other.id;
          // Who a `slander` or `praise` is *about* — the listener above is
          // who it is *told to*. See `Person.targetSubjectId`.
          if (action === 'slander' || action === 'praise') {
            person.targetSubjectId = action === 'slander'
              ? found.slanderSubjectId : found.praiseSubjectId;
          }
          // Whether the person somebody crossed the camp for was the one
          // leading their band. Counted because `bond` is otherwise a term in
          // a scorer with no visible consequence: `AGENTS.md` says to chase the
          // report rather than the check, and without this line "people court
          // their chief" is an assertion in a comment and nothing else.
          if (ctx.chiefByBand.get(person.bandId) === other.id) {
            telemetry.count('sought_out_chief_' + action);
          }
        }
        break;
      }
      // 'eat', 'rest', 'ponder', 'reflect' and 'prototype' happen where you
      // stand and need no target.
    }
  }
}
