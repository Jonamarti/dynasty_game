/** Existing institutional justice opportunities, distinct from personal amends and peacemaking. */
import type { Person } from '../entities/Person.ts';
import { COMPLAIN, COMPLAIN_AFTER, PARLEY } from '../social/Justice.ts';
import { telemetry } from '../core/Telemetry.ts';
import type { BrainContext } from './Brain.ts';

type JusticeScoringContext = Pick<BrainContext, 'chiefByBand' | 'relationships'>;

interface JusticeScoringServices {
  readonly add: (id: 'complain' | 'parley', score: number) => void;
  readonly pressedByNeed: () => boolean;
  readonly proximityBonus: (target: Person) => number;
  readonly pickBest: (candidates: Person[], score: (candidate: Person) => number) => Person | null;
}

export function scoreInstitutionalJustice(
  person: Person, neighbours: readonly Person[], ctx: JusticeScoringContext,
  tick: number, safety: number, services: JusticeScoringServices,
): { complainTo: Person | null; parleyWith: Person | null } {
  let complainTo: Person | null = null;
  let parleyWith: Person | null = null;

  // --- Going to the chief ------------------------------------------------------
  // M12 phase 2b. A wrong left unpaid past `COMPLAIN_AFTER`, or a demand
  // another people's chief put to this person, is taken to their own chief
  // when the chief is at hand. How much it still rankles is read off this
  // person's own opinion of whoever did it; how readily they go to the chief
  // rather than nursing it is `tradition` — the ones who hold to the ways of
  // their people are the ones who bring their troubles to its head. A
  // carried demand is a duty, weighed by loyalty.
  if (!person.isChild && !services.pressedByNeed()) {
    const chiefId = ctx.chiefByBand.get(person.bandId);
    const chief = chiefId === undefined || chiefId === person.id
      ? undefined : neighbours.find(other => other.id === chiefId);
    if (chief) {
      let urge = person.carriedDemand ? 0.6 + person.traits.loyalty * 0.6 : 0;
      for (const grievance of person.grievances) {
        if (grievance.lodged || tick - grievance.tick < COMPLAIN_AFTER) continue;
        const rankle = Math.min(1, Math.max(0,
          -ctx.relationships.opinion(person.id, grievance.againstId) / 50));
        urge = Math.max(urge, rankle * (0.4 + person.traits.tradition));
      }
      if (urge > 0) {
        services.add('complain', COMPLAIN * urge * services.proximityBonus(chief));
        complainTo = chief;
        telemetry.count('complain_offered');
      }
    }
  }

  // --- Putting a wrong to another people ------------------------------------------
  // M12 phase 2b. A chief with a case against another people puts it to
  // whoever of them is at hand — their chief by preference, since anybody
  // else has to carry it home.
  if (person.docket.length > 0 && !person.isChild && !services.pressedByNeed()) {
    const accused = new Set(person.docket.map(c => c.accusedBandId));
    const envoy = services.pickBest(neighbours.filter(other =>
      accused.has(other.bandId) && !other.isChild && other.captiveOf === null
    ), other => (ctx.chiefByBand.get(other.bandId) === other.id ? 20 : 0) - person.distanceTo(other));
    if (envoy) {
      services.add('parley', PARLEY * (0.4 + person.traits.tradition) * (1 + safety * 0.6) *
        services.proximityBonus(envoy));
      parleyWith = envoy;
      telemetry.count('parley_offered');
    }
  }

  return { complainTo, parleyWith };
}
