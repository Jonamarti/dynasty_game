/** Startup lab policy for ordinary story selection and its matching incentive.
 * Direct observations, testimony, learning and the shared tellStory primitive
 * are not governed here. Keep this table exhaustive as new deed types arrive. */
import { moduleEnabled, type ModuleId } from '../core/SimulationModules.ts';
import type { EventType } from './Events.ts';
import type { StoryEligibility } from './Memory.ts';

const PROTECTIVE_NEWS: Readonly<Record<EventType, boolean>> = {
  gift: false, share_food: false, help: false, teach: false,
  slander: false, praise: false, trade: false, feast: false,
  theft: true, trespass: true, sabotage: true, assault: true,
  murder: true, threaten: true, abduction: true, body_found: true,
  amends: true,
};

const protective: StoryEligibility = entry => PROTECTIVE_NEWS[entry.type];

/** No predicate in the normal profile: same selection and tie order. */
export function conversationStoryEligibility(disabled?: readonly ModuleId[]): StoryEligibility | undefined {
  return moduleEnabled('electiveConversationNews', disabled) ? undefined : protective;
}
