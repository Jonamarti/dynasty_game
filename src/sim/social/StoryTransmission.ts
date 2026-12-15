/** Existing story selection and transmission. The SocialSystem remains the
 * authority for mutations, witnessing, shared deed absorption and conversations.
 * No startup switch is registered by this mechanical extraction. */
import type { Person } from '../entities/Person.ts';
import { techPower } from '../knowledge/Tech.ts';
import { telemetry } from '../core/Telemetry.ts';
import type { ConversationMode } from './Conversation.ts';
import type { SocialEvent } from './Events.ts';
import type { MemoryEntry, StoryEligibility } from './Memory.ts';
import { WorldNews, type NewsChannel } from './WorldNews.ts';

/** Confidence lost each time a story is passed on. */
const RUMOR_DECAY = 0.75;

type TellStory = (teller: Person, listener: Person, story: MemoryEntry,
  peopleById: Map<number, Person>, tick: number) => void;

interface StoryTransmissionContext {
  archivedPerson: (id: number) => Person | undefined;
  absorb: (observer: Person, event: SocialEvent, actor: Person, firsthand: boolean,
    confidence: number, sourceId: number | null, targetBandId: number | null) => void;
}

export function conversationStoryCount(a: Person, b: Person, mode: ConversationMode, baseStories: number): number {
  // The catalogue owns the base story budget (including the current one tale
  // on greet); this is separate from sharing beliefs or useful locations.
  // M11 phase 9b: storytelling buys one extra tale, only at deep. Either
  // side having it is enough: the story is a joint performance.
  let stories = baseStories;
  if (mode === 'deep' &&
      (techPower(a, 'storytelling') > 0 || techPower(b, 'storytelling') > 0)) {
    stories += 1;
    telemetry.count('storytelling_extra_tale');
  }
  return stories;
}

/** `teller` passes their best story to `listener`. */
function gossip(teller: Person, listener: Person, peopleById: Map<number, Person>, tick: number, tell: TellStory, eligible?: StoryEligibility): void {
  const story = teller.memory.bestGossipFor(listener.memory, eligible);
  if (!story) return;
  tell(teller, listener, story, peopleById, tick);
}

export function tellConversationStories(
  a: Person, b: Person, peopleById: Map<number, Person>, tick: number, stories: number, tell: TellStory,
  eligible?: StoryEligibility
): void {
  for (let i = 0; i < stories; i++) {
    gossip(a, b, peopleById, tick, tell, eligible);
    gossip(b, a, peopleById, tick, tell, eligible);
  }
}

export function transmitStory(
  teller: Person, listener: Person, story: MemoryEntry, peopleById: Map<number, Person>,
  atTick: number, channelOverride: NewsChannel | undefined, ctx: StoryTransmissionContext
): void {
  // A story can outlive its subject in the active roster: travelers leave a
  // detailed comarca behind, but the archived person is still the referent.
  const actor = peopleById.get(story.actorId) ?? ctx.archivedPerson(story.actorId);
  if (!actor) return;

  const confidence = story.confidence * RUMOR_DECAY;
  if (confidence < 0.15) return;

  const event: SocialEvent = {
    id: story.eventId,
    type: story.type,
    actorId: story.actorId,
    targetId: story.targetId,
    x: teller.x,
    y: teller.y,
    tick: story.tick,
    magnitude: 1,
    // A retelling through `absorb`, never an event `recent` will surface:
    // nobody *saw* this happen, they only heard it, and the count belongs to
    // the original deed. Leaving it 0 keeps the "no witnesses" statement
    // true for a story told after the fact.
    witnesses: 0,
    victimBandId: story.victimBandId,
    ...(story.originComarca ? { originComarca: { ...story.originComarca } } : {}),
  };

  const before = listener.memory.size;
  const alreadyRemembered = listener.memory.has(story.eventId);
  ctx.absorb(listener, event, actor, false, confidence, teller.id,
    story.targetId === null ? null : peopleById.get(story.targetId)?.bandId ?? story.victimBandId);
  if (listener.memory.size > before) telemetry.count('rumor_spread');
  // A full ledger can retain this story by evicting a faint memory without
  // changing its size. Forward news based on the retained event, not growth.
  if (!alreadyRemembered && listener.memory.has(story.eventId)) {
    // A normal conversation passes the selected theft only; unrelated stories
    // in the teller's bag wait for the conversation that actually tells them.
    if (story.type === 'theft' && story.originComarca && teller.worldNews) {
      (listener.worldNews ??= new WorldNews());
      const channel = channelOverride ?? (teller.spouseId === listener.id || listener.spouseId === teller.id
        ? 'spouse'
        : teller.captiveOf !== null || listener.captiveOf !== null ? 'captive' : 'conversation');
      teller.worldNews.tellEventTo(listener.worldNews, teller.id, story.eventId,
        story.originComarca.cx, story.originComarca.cy, channel, atTick);
    }
  }
}
