/** Directed gossip scoring only. Ordinary companion selection and conversation remain in Brain. */
import type { Person } from '../entities/Person.ts';
import type { BrainContext } from './Brain.ts';

type GossipContext = Pick<BrainContext, 'peopleHash' | 'sightRadius'>;

interface GossipScoringServices {
  add: (id: 'slander' | 'praise', score: number) => void;
  proximityBonus: (target: Person) => number;
}

export function scoreDirectedGossip(person: Person, companion: Person, ctx: GossipContext,
  status: number, statusReaderPull: number, services: GossipScoringServices,
): { slanderSubjectId: number | null; praiseSubjectId: number | null } {
  let slanderSubjectId: number | null = null;
  let praiseSubjectId: number | null = null;
  // Slander and praise: the sharpest bad story and the sharpest good
  // one this person is carrying, told to the same listener `talk`
  // would go to and framed as a judgement of whoever they are about.
  // Notes 6 and 8 — nobody invents a story, and `malice` is what makes
  // somebody want to tell the bad one unkindly rather than merely
  // mention it.
  //
  // Deliberately *not* `myNews` above: `DEED_SALIENCE` weighs a wrong
  // far above a kindness and a victim's memory of it never fades, so
  // the single most-vivid thing almost anybody is carrying is a
  // grievance. Scoring gossip from `myNews` alone left `praise`
  // unreachable for anyone who had ever witnessed anything bad — which
  // by the second season is everybody. See `Memory.bestSignedStory`.
  const signedNews = person.memory.bestSignedStory();
  const badNews = signedNews.bad;
  // The 0.15 floor matches `bestStoryAbout`'s own — scoring this from a
  // fainter memory would send somebody on a walk `doSlander` can only
  // refuse at the other end.
  if (badNews && badNews.salience >= 0.15 &&
      badNews.actorId !== person.id && badNews.actorId !== companion.id &&
      !companion.memory.has(badNews.eventId)) {
    // Privacy, on the model `steal` already uses below: what a gossip
    // actually risks is being overheard running somebody down, not the
    // walk over. A crowd does not kill the urge, it just makes
    // somebody wait for a thinner one — note 6/3c, the half of
    // "nothing is known unless seen or told" that applies to a
    // conversation as much as to a theft.
    const listenerId = companion.id;
    const onlookers = ctx.peopleHash
      .queryRadius(person.x, person.y, ctx.sightRadius)
      .filter(o => o.alive && o.id !== person.id && o.id !== listenerId).length;
    const privacy = 1 / (1 + onlookers * 0.45);
    services.add('slander', badNews.salience * (0.4 + person.traits.malice * 1.4) * privacy
      * services.proximityBonus(companion));
    slanderSubjectId = badNews.actorId;
  }
  const goodNews = signedNews.good;
  if (goodNews && goodNews.salience >= 0.15 &&
      goodNews.actorId !== person.id && goodNews.actorId !== companion.id &&
      !companion.memory.has(goodNews.eventId)) {
    services.add('praise', goodNews.salience * (0.25 + person.traits.loyalty * 0.5 + status * statusReaderPull)
      * services.proximityBonus(companion));
    praiseSubjectId = goodNews.actorId;
  }
  return { slanderSubjectId, praiseSubjectId };
}
