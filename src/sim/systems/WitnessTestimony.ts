/** Firsthand testimony requested by defence and investigation, not elective gossip. */
import type { Person } from '../entities/Person.ts';
import { caughtOffender, INTERVENABLE } from '../social/Defence.ts';
import type { ActionContext } from './ActionSystem.ts';
import { telemetry } from '../core/Telemetry.ts';

type TestimonyContext = Pick<ActionContext, 'peopleById' | 'social' | 'tick'>;

/** Preserve the immediate offender lead even if no corresponding story remains. */
export function relayCaughtOffender(caller: Person, person: Person, ctx: TestimonyContext): void {
  const offenderId = caughtOffender(caller, ctx.tick);
  if (offenderId !== null && offenderId !== person.id) {
    person.caughtId = offenderId;
    person.caughtTick = ctx.tick;
    const story = caller.memory.all().find(m =>
      m.actorId === offenderId && m.firsthand && INTERVENABLE.has(m.type));
    if (story) ctx.social.tellStory(caller, person, story, ctx.peopleById, ctx.tick);
    telemetry.count('help_told');
  }
}

/** Relay each matching firsthand witness memory, in its existing order. */
export function relayMurderWitness(other: Person, person: Person, deadId: number, ctx: TestimonyContext): void {
  for (const memory of other.memory.all()) {
    if (memory.type === 'murder' && memory.targetId === deadId && memory.firsthand &&
      memory.actorId !== other.id) {
      ctx.social.tellStory(other, person, memory, ctx.peopleById, ctx.tick);
    }
  }
}
