/** Institutional complaint and parley action lifecycle, not voluntary interpersonal amends. */
import type { Person } from '../entities/Person.ts';
import type { Grievance } from '../social/Amends.ts';
import { COMPLAIN_TICKS, PARLEY_TICKS, type Case } from '../social/Justice.ts';
import { telemetry } from '../core/Telemetry.ts';
import type { ActionContext } from './ActionSystem.ts';

type ComplaintContext = Pick<ActionContext, 'chiefByBand' | 'onComplaint'>;
type ParleyContext = Pick<ActionContext, 'onParley'>;

export interface JusticeActionServices {
  readonly approach: () => Person | null;
  readonly abandon: (reason: string) => void;
  readonly interruption: () => string | null;
  readonly stop: (reason: string, prefix: string) => void;
}

/**
 * Taking something to the chief — M12 phase 2b. Either a wrong done to this
 * person that nobody has put right, or a demand another people's chief put
 * to them to carry home; the demand first, since it is not theirs to sit on.
 * Walk up, say it, and hear what the chief makes of it — the verdict is
 * `Simulation.hearComplaint`'s, and comes back as the reason this ended.
 */
export function executeComplaint(person: Person, ctx: ComplaintContext, services: JusticeActionServices): void {
  const chief = services.approach();
  if (!chief) return;
  if (ctx.chiefByBand.get(person.bandId) !== chief.id) {
    services.abandon('not_the_chief');
    return;
  }
  const told = person.carriedDemand ?? caseOf(person, worstGrievance(person));
  if (!told) {
    services.abandon('nothing_to_complain_of');
    return;
  }

  if (person.actionTimer <= 0) {
    person.actionTimer = COMPLAIN_TICKS;
    return;
  }
  person.actionTimer--;
  if (person.actionTimer > 0) {
    const stopped = services.interruption();
    if (stopped) services.stop(stopped, 'complaint_');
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
  services.stop(outcome, 'complaint_');
}

/**
 * A chief putting a wrong done to their people to somebody of the people
 * who did it — M12 phase 2b. Whoever of them is at hand: their chief if
 * possible, and anybody else to carry it home if not.
 */
export function executeParley(person: Person, ctx: ParleyContext, services: JusticeActionServices): void {
  const envoy = services.approach();
  if (!envoy) return;
  const index = person.docket.findIndex(c => c.accusedBandId === envoy.bandId);
  if (index < 0) {
    services.abandon('no_case_against_them');
    return;
  }

  if (person.actionTimer <= 0) {
    person.actionTimer = PARLEY_TICKS;
    return;
  }
  person.actionTimer--;
  if (person.actionTimer > 0) {
    const stopped = services.interruption();
    if (stopped) services.stop(stopped, 'parley_');
    return;
  }

  const [told] = person.docket.splice(index, 1);
  const outcome = ctx.onParley(person, envoy, told!);
  telemetry.count('parley_held');
  services.stop(outcome, 'parley_');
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
