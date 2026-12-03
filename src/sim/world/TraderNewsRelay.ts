/** Elective news relayed after a successful physical parked-camp trade. */
import type { Simulation } from '../core/Simulation.ts';
import type { Person } from '../entities/Person.ts';
import { fromPersonRecord, toPersonRecord } from '../persistence/EntityRecords.ts';
import type { MemoryEntry } from '../social/Memory.ts';

type TraderNewsContext = Pick<Simulation, 'peopleById' | 'social'>;

/** Call only after a real contact; this function neither authorizes nor exchanges cargo. */
export function relayTraderTheft(owner: TraderNewsContext, teller: Person, listener: Person, tick: number): void {
  const story: MemoryEntry | null = teller.memory.bestGossipOfType('theft', listener.memory);
  if (!story) return;
  // `tellStory` uses a distinct map handle to recognize archive subjects as
  // read-only. Passing the root's canonical Person directly makes that object
  // look locally mutable to the destination Simulation's authority guard.
  const peopleById = new Map(owner.peopleById), subject = owner.social.worldPersonById?.(story.actorId);
  if (subject && !peopleById.has(subject.id)) peopleById.set(subject.id, fromPersonRecord(toPersonRecord(subject, tick)));
  owner.social.tellStory(teller, listener, story, peopleById, tick, 'trader');
}
