import { perceivedFatigue } from './Circadian.ts';

/** Body policy for the detailed sleep/rest slice (#234 V1a). This is only
 * one gate: clearing it is not evidence of a safe route, permission, roof,
 * surface or physical recovery. No Person, world, executor, telemetry or RNG
 * dependency. The same snapshot query is available at entry and continuation. */
export type RestVerb = 'sleep' | 'rest';
export type RestBodyReason = 'thirsty' | 'hungry' | 'rested';
export type RestBodyAssessment =
  | { readonly scope: 'body'; readonly status: 'admissible'; readonly reason: null | 'rested'; readonly stopReason: null }
  | { readonly scope: 'body'; readonly status: 'rule_refused'; readonly reason: RestBodyReason; readonly stopReason: RestBodyReason };

type RestNeeds = Readonly<{ hunger: number; thirst: number; fatigue: number }>;

const CLEAR: RestBodyAssessment = Object.freeze({ scope: 'body', status: 'admissible', reason: null, stopReason: null });
const ORDERED_REST: RestBodyAssessment = Object.freeze({ scope: 'body', status: 'admissible', reason: 'rested', stopReason: null });
const THIRSTY: RestBodyAssessment = Object.freeze({ scope: 'body', status: 'rule_refused', reason: 'thirsty', stopReason: 'thirsty' });
const HUNGRY: RestBodyAssessment = Object.freeze({ scope: 'body', status: 'rule_refused', reason: 'hungry', stopReason: 'hungry' });
const RESTED: RestBodyAssessment = Object.freeze({ scope: 'body', status: 'rule_refused', reason: 'rested', stopReason: 'rested' });

/** The legacy thresholds and their precedence, not a new physiology or
 * utility weight. Danger, care and other interruption rules are evaluated
 * first by their owner; the clock fallback is supplied by the caller.
 * A rested autonomous sleeper stops; ordered sitting may continue. */
export function evaluateRestBody(
  verb: RestVerb,
  needs: RestNeeds,
  ordered: boolean,
  nightSleep: boolean,
  dayFraction: number,
  circadianAmplitude: number,
): RestBodyAssessment {
  if (needs.thirst > 45) return THIRSTY;
  if (needs.hunger > 50) return HUNGRY;
  // Cold is deliberately absent: actual roof/heat protection is positional.
  // Orders recover physical debt; autonomous rest follows perceived debt.
  const fatigue = !ordered && nightSleep
    ? perceivedFatigue(needs.fatigue, dayFraction, circadianAmplitude)
    : needs.fatigue;
  if (fatigue <= 0) return verb === 'rest' && ordered ? ORDERED_REST : RESTED;
  return CLEAR;
}
