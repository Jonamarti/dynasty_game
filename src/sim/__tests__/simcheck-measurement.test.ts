import { describe, expect, it } from 'vitest';
import { conceptionRoofCheck, moodChoiceObservation, pregnancySparedCheck, type PregnancyWatch } from '../../../tools/simcheck.ts';

describe('moods-move-choices measurement', () => {
  it('groups the observed action by belonging from before that action executes', () => {
    const belongingBeforeStep = new Map([[7, -12]]);
    const person = { id: 7, action: 'talk' as const };

    expect(moodChoiceObservation(belongingBeforeStep, person)).toEqual({ mood: -12, talk: true });
  });

  it('does not invent a pre-step mood for a person who arrived during the step', () => {
    expect(moodChoiceObservation(new Map(), { id: 9, action: 'talk' })).toBeNull();
  });
});

describe('conditional reproductive measurements never hide observed violations', () => {
  it.each([0, 1, 4])('reports %i clean conceptions as unexercised, not passed', total => {
    expect(conceptionRoofCheck({ total, roofless: 0 })).toMatchObject({
      id: 'conception-needs-a-roof', ok: true, skipped: true,
    });
  });
  it.each([1, 4, 5])('fails a roofless conception with %i total events', total => {
    const result = conceptionRoofCheck({ total, roofless: 1 });
    expect(result.ok).toBe(false);
    expect(result.skipped).toBeUndefined();
    expect(result.detail).toContain('1 of ' + total);
  });
  it('passes five covered conceptions without changing the coverage floor', () => {
    const result = conceptionRoofCheck({ total: 5, roofless: 0 });
    expect(result.ok).toBe(true);
    expect(result.skipped).toBeUndefined();
  });

  const watch = (overrides: Partial<PregnancyWatch> = {}): PregnancyWatch => ({
    thirdSteps: 720, entered: 1, starts: 9, heavy: {}, defended: 0, ...overrides,
  });

  it.each([0, 9])('keeps %i clean starts below the opportunity floor', starts => {
    expect(pregnancySparedCheck(watch({ starts }), 0)).toMatchObject({
      id: 'the-pregnant-are-spared', ok: true, skipped: true,
    });
  });
  it.each([1, 9, 10])('fails an observed heavy task with %i starts', starts => {
    const result = pregnancySparedCheck(watch({ starts, heavy: { chop: 1 } }), 0);
    expect(result.ok).toBe(false);
    expect(result.skipped).toBeUndefined();
    expect(result.detail).toContain('chop 1');
  });
  it('fails an excess immediate stop even if no started action survived the tick', () => {
    const result = pregnancySparedCheck(watch({ starts: 0 }), 2);
    expect(result.ok).toBe(false);
    expect(result.skipped).toBeUndefined();
    expect(result.detail).toContain('1 stopped at once');
  });
  it('allows the existing one crossing stop without converting a low sample to PASS', () => {
    expect(pregnancySparedCheck(watch(), 1)).toMatchObject({ ok: true, skipped: true });
  });
  it('passes at the original coverage floor with a crossing stop and allowed self-defence', () => {
    const result = pregnancySparedCheck(watch({ starts: 10, defended: 1 }), 1);
    expect(result.ok).toBe(true);
    expect(result.skipped).toBeUndefined();
    expect(result.detail).toContain('1 blows answered in self-defence');
  });
});
