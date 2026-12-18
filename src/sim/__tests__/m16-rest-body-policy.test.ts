import { describe, expect, it } from 'vitest';
import { evaluateRestBody, type RestVerb } from '../core/RestPolicy.ts';

// Independent transcription of the exact 516c5084 executor predicates, only
// in the test. This is a parity oracle, not the desired future selection rule.
function legacy(verb: RestVerb, hunger: number, thirst: number, debt: number,
  ordered: boolean, nightSleep: boolean, fraction: number, amplitude: number) {
  if (thirst > 45) return 'thirsty';
  if (hunger > 50) return 'hungry';
  const fatigue = !ordered && nightSleep
    ? Math.max(0, Math.min(100, debt + amplitude * Math.cos(fraction * Math.PI * 2)))
    : debt;
  if (fatigue <= 0 && (verb !== 'rest' || !ordered)) return 'rested';
  return null;
}

describe('#234 body policy for sleep and rest, without a selection change', () => {
  it('preserves the former executor result across the threshold, clock and order cross product', () => {
    let count = 0;
    for (const verb of ['sleep', 'rest'] as const)
      for (const hunger of [0, 50, 50.0001, 100])
        for (const thirst of [0, 45, 45.0001, 100])
          for (const fatigue of [0, 0.0001, 10, 100])
            for (const ordered of [false, true])
              for (const nightSleep of [false, true])
                for (const fraction of [0, 0.5, 0.75])
                  for (const amplitude of [0, 20]) {
                    const needs = Object.freeze({ hunger, thirst, fatigue });
                    const result = evaluateRestBody(verb, needs, ordered, nightSleep, fraction, amplitude);
                    const expected = legacy(verb, hunger, thirst, fatigue, ordered, nightSleep, fraction, amplitude);
                    expect(result.stopReason).toBe(expected);
                    expect(result.status).toBe(expected === null ? 'admissible' : 'rule_refused');
                    expect(result.scope).toBe('body');
                    count++;
                  }
    expect(count).toBe(3072);
  });

  it('distinguishes a rested order override from an urgent-need stop', () => {
    const rested = Object.freeze({ hunger: 50, thirst: 45, fatigue: 0, cold: 100 });
    expect(evaluateRestBody('rest', rested, true, true, 0, 20))
      .toEqual({ scope: 'body', status: 'admissible', reason: 'rested', stopReason: null });
    expect(evaluateRestBody('sleep', rested, true, true, 0, 20).stopReason).toBe('rested');
    const both = Object.freeze({ ...rested, hunger: 51, thirst: 46 });
    expect(evaluateRestBody('rest', both, true, true, 0, 20).stopReason).toBe('thirsty');
    const cold = { ...rested, fatigue: 10 };
    const warm = { ...cold, cold: 0 };
    expect(evaluateRestBody('sleep', cold, false, false, 0, 20).stopReason).toBeNull();
    expect(evaluateRestBody('sleep', warm, false, false, 0, 20).stopReason).toBeNull();
  });
});
