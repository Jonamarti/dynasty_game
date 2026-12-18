/** #170 / #231 OBS-1b: observations at actual detailed-engine effect boundaries.
 * No game input, RNG, event bus, save fields or lookup by globally shared ID.
 * Attach only for a bounded isolated lab command; record plain detached data. */
import type { Person } from '../entities/Person.ts';
import type { MealOutcome } from './MealOutcomeEvidence.ts';
import type { RestBodyAssessment, RestVerb } from './RestPolicy.ts';
import type { WaterArrival, WaterRequest } from './WaterPolicy.ts';

export interface IntakeState { hunger: number; thirst: number; }
export function intakeState(person: Person): IntakeState {
  return { hunger: person.needs.hunger, thirst: person.needs.thirst };
}
interface Base { tick: number; actorId: number | null; subjectId: number; }
export type PhysicalEffect =
  | (Base & { kind: 'meal'; recipientAction: string; providerAction: string | null;
      source: 'pack' | 'predebited'; item: string; amount: number; outcome: MealOutcome;
      before: IntakeState; after: IntakeState; nominalNutrition: number; nominalHydration: number })
  | (Base & { kind: 'water'; source: 'fresh' | 'salt'; thirstBefore: number; thirstAfter: number;
      healthBefore: number; healthAfter: number; x: number; y: number })
  | (Base & { kind: 'fatigue_recovery'; action: 'rest' | 'sleep' | 'shelter'; fatigueBefore: number;
      fatigueAfter: number; buildingId: number | null; surfaceId: number | null;
      physicalQuality: number | null; effectiveQuality: number | null })
  | (Base & { kind: 'thermal_update'; action: string; coldBefore: number; coldAfter: number;
      temperature: number; carriedWarmth: number; buildingShelter: number; hearth: number;
      effectiveShelter: number; swimming: boolean; wetChill: number;
      effectiveChill: number; effectiveWarming: number })
  | (Base & { kind: 'nursing'; before: IntakeState; after: IntakeState })
  | (Base & { kind: 'hunt_meat_credit'; animalId: number; species: string;
      offeredUnits: number; packBefore: number; packAfter: number })
  | (Base & { kind: 'stop_notice'; action: string; reason: string; order: string | null;
      targetBuildingId: number | null; targetPersonId: number | null;
      targetX: number | null; targetY: number | null; targetItemId: string | null });

/** Real gate outcomes are not physical effects and have their own bounded
 * stream. No inference from stop notices or net tick deltas. A meal gate
 * describes acceptance by the transaction, not later illness or relief. */
export type ActionGateObservation =
  | (Base & { action: RestVerb; phase: 'continuation'; scope: 'interruption';
      status: 'admissible' | 'rule_refused'; reason: string | null; order: string | null })
  | (Base & { action: RestVerb; phase: 'continuation'; order: string | null } & RestBodyAssessment)
  | (Base & { action: 'drink'; phase: 'act'; request: WaterRequest;
      x: number; y: number; targetX: number | null; targetY: number | null } & WaterArrival)
  | (Base & { action: 'eat'; phase: 'act'; scope: 'meal_transaction'; itemId: string;
      status: 'admissible' | 'physically_impossible' | 'rule_refused';
      reason: null | 'not_edible' | 'invalid_portion' | 'no_food';
      source: 'pack' | 'predebited'; requestedPortion: number | null; acceptedAmount: number });

const MAX_GATES = 512;
const MAX_EFFECTS = 512;
const traces = new WeakMap<Person, PhysicalTraceRecorder>();
export class PhysicalTraceRecorder {
  #effects: PhysicalEffect[] = [];
  #gates: ActionGateObservation[] = [];
  #gateCount = 0;
  #droppedGates = 0;
  #count = 0;
  #dropped = 0;
  record(event: PhysicalEffect): void {
    if (this.#count >= MAX_EFFECTS) { this.#dropped++; return; }
    this.#effects.push(structuredClone(event));
    this.#count++;
  }
  recordGate(event: ActionGateObservation): void {
    if (this.#gateCount >= MAX_GATES) { this.#droppedGates++; return; }
    this.#gates.push(structuredClone(event));
    this.#gateCount++;
  }
  drainGates(): { gateChecks: ActionGateObservation[]; droppedGates: number } {
    const gateChecks = this.#gates, droppedGates = this.#droppedGates;
    this.#gates = []; this.#droppedGates = 0;
    return { gateChecks, droppedGates };
  }
  drain(): { effects: PhysicalEffect[]; droppedEffects: number } {
    const effects = this.#effects, droppedEffects = this.#dropped;
    this.#effects = []; this.#dropped = 0;
    return { effects, droppedEffects };
  }
}
export function physicalTraceFor(person: Person): PhysicalTraceRecorder | undefined {
  return traces.get(person);
}
export function attachPhysicalTrace(person: Person) {
  if (traces.has(person)) throw new RangeError('Actor already has a physical trace');
  const recorder = new PhysicalTraceRecorder();
  traces.set(person, recorder);
  return { recorder, detach(): void { if (traces.get(person) === recorder) traces.delete(person); } };
}
