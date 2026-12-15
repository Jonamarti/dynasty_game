/** Family consequence of learning about a death, independent of elective gossip. */
import type { Person } from '../entities/Person.ts';
import type { SocialEvent } from './Events.ts';
import { telemetry } from '../core/Telemetry.ts';

type DeathReport = Pick<SocialEvent, 'type' | 'actorId' | 'targetId'>;

/** Identify the deceased, not the reporter or the perpetrator. A report is
 * not automatically true or known; the existing Memory/transmission rules
 * still own admission, confidence and provenance. */
export function reportedDeathId(event: DeathReport): number | null {
  return event.type === 'body_found' ? event.actorId
    : event.type === 'murder' ? event.targetId : null;
}

/** Called only after a new memory is accepted. Keep widowhood knowledge-based. */
export function noteLearnedSpouseDeath(observer: Person, event: DeathReport, firsthand: boolean): void {
  if (observer.spouseId !== null && reportedDeathId(event) === observer.spouseId) {
    observer.spouseId = null;
    telemetry.count(firsthand ? 'widowed_by_seeing' : 'widowed_by_word');
  }
}
