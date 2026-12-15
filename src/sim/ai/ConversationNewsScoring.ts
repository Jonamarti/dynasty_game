/** News incentives only: not the need for company, practical learning or witness memory. */
import type { Person } from '../entities/Person.ts';
import type { ModuleId } from '../core/SimulationModules.ts';
import { conversationStoryEligibility } from '../social/ConversationNewsPolicy.ts';

/**
 * How far somebody will go out of their way toward a listener who has not heard
 * their news, in the same units as `opinion`.
 *
 * `bond` is 12 and buys about a dozen tiles of walking toward one's own chief.
 * This is under half of that at full salience, which is the intended ordering:
 * news redirects a conversation that was going to happen, it does not
 * manufacture one across the camp. That is the same argument the `bond` comment
 * below already makes for why belonging is absent from `talk`'s own score.
 */
export const NEWS_PULL = 5;

/**
 * What having something untold is worth on `talk`'s own score.
 *
 * Sits beside the 0.09 floor rather than scaling the loneliness term, and is of
 * the same order as it: a fresh grievance roughly doubles a comfortable
 * person's baseline inclination to go and find somebody. Bigger than this and
 * `ai-uses-many-actions` starts reporting a world that does nothing but talk,
 * which is the failure the floor's own comment already warns about from the
 * other direction.
 */
export const NEWS_URGE = 0.1;

export function conversationNewsWeight(person: Person, disabledModules?: readonly ModuleId[]): (other: Person) => number {
  // What this person is carrying that somebody nearby might not have heard.
  //
  // The owner's rule is that nothing is known until it is seen or told, and
  // the machinery for it was already right: `emit` tells the victim and
  // whoever was in sight and nobody else, a victim's memory floors at
  // `VICTIM_FLOOR` so it never fades, and `converse` passes the best untold
  // story on. The half that was missing is the *wanting to*. A robbed man
  // would keep his grievance for the rest of his life and mention it only
  // if loneliness happened to send him to somebody, which is why a theft in
  // an empty clearing could stay unknown for a season with the victim
  // walking past the whole band every day.
  //
  // Read once per think tick rather than per candidate — see
  // `Memory.bestStory` for why that matters here.
  const myNews = person.memory.bestStory(conversationStoryEligibility(disabledModules));
  const newsWeight = myNews === null ? 0 : myNews.salience;
  return (other: Person) =>
    myNews !== null && !other.memory.has(myNews.eventId) ? newsWeight : 0;
}
