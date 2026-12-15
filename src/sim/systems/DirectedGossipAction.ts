/** Directed praise/slander execution, distinct from ordinary conversation. */
import type { Person } from '../entities/Person.ts';
import type { ActionContext } from './ActionSystem.ts';
import { telemetry } from '../core/Telemetry.ts';

type GossipContext = Pick<ActionContext, 'peopleById' | 'social' | 'tick' | 'peopleHash' | 'sightRadius'>;

interface GossipActionServices {
  readonly approach: () => Person | null;
  readonly interruption: () => string | null;
  readonly stop: (reason: string, prefix: string) => void;
  readonly abandon: (reason: string) => void;
  readonly finishSocial: () => void;
  readonly socialCooldown: number;
}

/** Ticks to tell somebody what you think of a third party. As short as `give`: a
 * remark, not a negotiation. */
const GOSSIP_TICKS = 14;

/**
 * Telling somebody what you think of a third party — `slander` when the
 * story is bad, `praise` when it is good. Both share this body; only the
 * `sign` handed to `Memory.bestStoryAbout` differs.
 *
 * M11 phases 3c and 5c together. Two things happen, and they are different
 * questions: `tellStory` passes the underlying fact on as hearsay, exactly
 * as an ordinary conversation's gossip would, and `emit` records the act of
 * saying it as its own judged deed. The subject is *not* told automatically
 * — `emit`'s `notifyTarget: false` is the point of this whole pass: nobody
 * learns they were talked about unless they happen to be standing close
 * enough to overhear it, the same rule that already governs everything
 * else in this game.
 *
 * The story is re-fetched here rather than trusted from when the scorer
 * chose it, on the same principle `talkModeOf` already follows: the walk
 * over takes time, and by the time it ends the listener may have heard it
 * from somebody else, or it may have decayed below the telling floor.
 */
export function executeGossipAbout(person: Person, ctx: GossipContext, sign: 'bad' | 'good', services: GossipActionServices): void {
  const other = services.approach();
  if (!other) return;

  if (person.actionTimer <= 0) {
    person.actionTimer = GOSSIP_TICKS;
    return;
  }
  person.actionTimer--;
  if (person.actionTimer > 0) {
    const stop = services.interruption();
    if (stop) services.stop(stop, 'gossiped_');
    return;
  }

  const subjectId = person.targetSubjectId;
  const subject = subjectId === null ? null : ctx.peopleById.get(subjectId);
  if (!subject || !subject.alive) {
    services.abandon('subject_gone');
    return;
  }
  const story = person.memory.bestStoryAbout(subjectId!, other.memory, sign);
  if (!story) {
    services.abandon('nothing_to_tell');
    return;
  }

  ctx.social.tellStory(person, other, story, ctx.peopleById, ctx.tick);
  ctx.social.emit(
    sign === 'bad' ? 'slander' : 'praise', person, subject,
    Math.min(1, story.salience),
    ctx.tick, ctx.peopleHash, ctx.sightRadius,
    false
  );
  telemetry.count(sign === 'bad' ? 'slander_told' : 'praise_told');
  other.socialCooldownUntil = ctx.tick + services.socialCooldown;
  services.finishSocial();
}
