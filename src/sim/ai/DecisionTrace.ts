/** #170 / #231 OBS-1a: a bounded, detached witness of real Brain.think calls.
 * No scorer, executor, random draw, save-state field, or ID-keyed global cache.
 * The laboratory attaches by Person identity for a synchronous scoped command. */
import type { Person } from '../entities/Person.ts';
import type { ScoredAction } from './Brain.ts';
import type { DrivePressures } from './Drives.ts';
import type { CommitmentDrive } from './Commitment.ts';
import type { BodyEntryCheck, ExperimentalAdmissionPolicy } from './EntryAdmission.ts';
import type { ExperimentalArbitrationPolicy } from './DriveArbitration.ts';

export type DecisionSource = 'retain_covered_shelter' | 'immediate_defence' | 'urgent_drink' | 'urgent_food' | 'urgent_food_explore' |
  'continue_route' | 'utility_choice' | 'fallback_wander' | 'restricted_no_action';

export function captureDecisionState(p: Person) {
  return {
    actorId: p.id, alive: p.alive, isPlayer: p.isPlayer, x: p.x, y: p.y,
    health: p.health, needs: { ...p.needs },
    inventory: p.inventory.entries().map(([item, count]) => ({ item, count })),
    action: p.action, order: p.order, actionTimer: p.actionTimer,
    actionTotal: p.actionTotal, workedTicks: p.workedTicks,
    workBankKey: p.workBankKey, workBankTicks: p.workBankTicks,
    commitment: p.commitment === null ? null : structuredClone(p.commitment),
    target: {
      x: p.targetX, y: p.targetY, personId: p.targetPersonId, subjectId: p.targetSubjectId,
      buildingId: p.targetBuildingId, nodeId: p.targetNodeId, treeId: p.targetTreeId,
      animalId: p.targetAnimalId, pileId: p.targetPileId, corpseId: p.targetCorpseId,
      inscriptionId: p.targetInscriptionId, itemId: p.targetItemId, itemCount: p.targetItemCount,
      recipe: p.targetRecipe, tech: p.targetTech, garmentUnitId: p.targetGarmentUnitId,
      garmentMendingMethod: p.targetGarmentMendingMethod,
    },
  };
}

export type DecisionState = ReturnType<typeof captureDecisionState>;
type Point = { x: number; y: number };
/** Shared scorer targets, not provenance per score row and not a feasibility proof. */
export interface SurvivalOffers {
  water: Point | null; food: string | null;
  foodNodeId: number | null; fruitTreeId: number | null;
  pickupPileId: number | null; pickupItem: string | null;
  larderId: number | null; takeItem: string | null; takeCount: number | null;
  shelterId: number | null; restShelterId: number | null; restFurnitureId: number | null;
  quarryId: number | null; recipe: string | null; beneficiaryId: number | null;
  nursingChildId: number | null; waterQuestionPeerId: number | null;
  explore: Point | null; waterExplore: Point | null;
}
/** #234 V1c: only the checks actually sampled during this think.
 * Water and own-pack queries are not full admission gates. Body results
 * are shadow or the actual opt-in admission query, explicitly distinguished. */
export type EntryGateObservation =
  | { action: 'drink'; phase: 'entry'; scope: 'water_offer'; mode: 'legacy_lookup';
      status: 'uncertain'; reason: 'arrival_not_checked' | 'no_known_offer';
      target: Point | null; source: 'shore' | 'well' | null;
      knowledge: 'visible' | 'remembered' | null; buildingId: number | null }
  | { action: 'eat'; phase: 'entry'; scope: 'own_pack'; mode: 'shadow';
      status: 'admissible' | 'physically_impossible' | 'uncertain';
      reason: null | 'not_edible' | 'no_food' | 'no_known_offer';
      itemId: string | null; knownAmount: number | null; knownPoison: boolean | null }
  | BodyEntryCheck;
export interface DecisionRow {
  rowIndex: number; action: string; score: number; permitted: boolean; admitted: boolean; inFinalPool: boolean;
  inJointNeedPool: boolean | null;
}
interface DecisionInput {
  person: Person; tick: number;
  scores: readonly ScoredAction[]; permitted: readonly ScoredAction[]; admitted: readonly ScoredAction[]; final: readonly ScoredAction[];
  admissionPolicy: ExperimentalAdmissionPolicy;
  arbitrationPolicy: ExperimentalArbitrationPolicy;
  competingDrives: readonly CommitmentDrive[] | null;
  jointNeedPool: readonly ScoredAction[] | null;
  allowed: ReadonlySet<string> | undefined; pressures: DrivePressures | undefined;
  preferredDrive: CommitmentDrive | null;
  chosen: string | null; chosenRow: ScoredAction | undefined; source: DecisionSource;
  rngBeforeArbitration: readonly number[] | null;
  rngBeforeChoice: readonly number[] | null; rngAfterSelection: readonly number[];
  offers: SurvivalOffers;
  entryChecks: readonly EntryGateObservation[];
}
export interface DecisionObservation {
  tick: number; actorId: number; allowed: string[] | null;
  rows: DecisionRow[]; admissionPolicy: ExperimentalAdmissionPolicy;
  arbitrationPolicy: ExperimentalArbitrationPolicy; competingDrives: CommitmentDrive[] | null;
  preferredDrive: CommitmentDrive | null; pressures: DrivePressures | null;
  chosen: string | null; chosenRowIndex: number | null; source: DecisionSource;
  arbitrationRngAdvanced: boolean | null; choiceConsumedDraw: boolean;
  sharedSurvivalOffers: SurvivalOffers; entryChecks: EntryGateObservation[];
  atChoice: DecisionState; afterThink: DecisionState | null;
}
const MAX_DECISIONS = 120;
const traces = new WeakMap<Person, DecisionTraceRecorder>();
function changed(a: readonly number[] | null, b: readonly number[]): boolean | null {
  return a === null ? null : a.some((word, i) => word !== b[i]);
}

export class DecisionTraceRecorder {
  #decisions: DecisionObservation[] = [];
  #pending: DecisionObservation | null = null;
  #count = 0;
  #dropped = 0;
  record(input: DecisionInput): void {
    this.#pending = null;
    if (this.#count >= MAX_DECISIONS) { this.#dropped++; return; }
    const permitted = new Set(input.permitted), admitted = new Set(input.admitted), final = new Set(input.final);
    const jointNeedPool = input.jointNeedPool === null ? null : new Set(input.jointNeedPool);
    const chosenIndex = input.chosenRow === undefined ? -1 : input.scores.indexOf(input.chosenRow);
    const observation: DecisionObservation = {
      tick: input.tick, actorId: input.person.id,
      allowed: input.allowed === undefined ? null : [...input.allowed],
      rows: input.scores.map((row, rowIndex) => ({
        rowIndex, action: row.id, score: row.score, permitted: permitted.has(row), admitted: admitted.has(row), inFinalPool: final.has(row),
        inJointNeedPool: jointNeedPool === null ? null : jointNeedPool.has(row),
      })),
      admissionPolicy: input.admissionPolicy, arbitrationPolicy: input.arbitrationPolicy,
      competingDrives: input.competingDrives === null ? null : [...input.competingDrives],
      pressures: input.pressures ? { ...input.pressures } : null,
      preferredDrive: input.preferredDrive, chosen: input.chosen,
      chosenRowIndex: chosenIndex < 0 ? null : chosenIndex, source: input.source,
      arbitrationRngAdvanced: changed(input.rngBeforeArbitration, input.rngBeforeChoice ?? input.rngAfterSelection),
      choiceConsumedDraw: input.rngBeforeChoice !== null && changed(input.rngBeforeChoice, input.rngAfterSelection) === true,
      sharedSurvivalOffers: structuredClone(input.offers),
      entryChecks: structuredClone([...input.entryChecks]),
      atChoice: captureDecisionState(input.person), afterThink: null,
    };
    this.#decisions.push(observation);
    this.#pending = observation;
    this.#count++;
  }
  finish(person: Person): void {
    if (this.#pending) this.#pending.afterThink = captureDecisionState(person);
    this.#pending = null;
  }
  drain(): { decisions: DecisionObservation[]; droppedDecisions: number } {
    const decisions = this.#decisions, droppedDecisions = this.#dropped;
    this.#decisions = []; this.#dropped = 0; this.#pending = null;
    return { decisions, droppedDecisions };
  }
}
export function decisionTraceFor(person: Person): DecisionTraceRecorder | undefined {
  return traces.get(person);
}
export function attachDecisionTrace(person: Person) {
  if (traces.has(person)) throw new RangeError('Actor already has a decision trace');
  const recorder = new DecisionTraceRecorder();
  traces.set(person, recorder);
  return {
    recorder,
    detach(): void { if (traces.get(person) === recorder) traces.delete(person); },
  };
}
