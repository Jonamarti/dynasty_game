/** #170 / #231 OBS-1b: observations at actual detailed-engine effect boundaries.
 * No game input, RNG, event bus, save fields or lookup by globally shared ID.
 * Attach only for a bounded isolated lab command; record plain detached data. */
import type { Person } from '../entities/Person.ts';
import type { MealOutcome } from './MealOutcomeEvidence.ts';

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

const MAX_EFFECTS = 512;
const traces = new WeakMap<Person, PhysicalTraceRecorder>();
export class PhysicalTraceRecorder {
  #effects: PhysicalEffect[] = [];
  #count = 0;
  #dropped = 0;
  record(event: PhysicalEffect): void {
    if (this.#count >= MAX_EFFECTS) { this.#dropped++; return; }
    this.#effects.push(structuredClone(event));
    this.#count++;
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
