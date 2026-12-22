import { describe, expect, it } from 'vitest';
import { coldAfterExchange, protectedChill, protectedWarming } from '../core/ThermalExchange.ts';

describe('#234 V3: protection is an exposure property, not a shelter action reward', () => {
  it('preserves the former detailed tick expression exactly, including clamps', () => {
    for (const chill of [0, 0.2, 1.15]) for (const warming of [0, 0.42])
      for (const swimming of [false, true]) for (const wet of [0, 1])
        for (const cover of [0, 0.35, 0.59, 1]) for (const cold of [0, 50.075, 99.95, 100])
          for (const rate of [0, 0.075, 0.15]) {
            const previousChill = (chill * (swimming ? 3 : 1) + wet) * (1 - cover);
            const previousWarming = warming + cover * 0.8;
            const expected = Math.max(0, Math.min(100,
              cold + previousChill * rate - previousWarming * rate));
            expect(protectedChill(chill, swimming, wet, cover)).toBe(previousChill);
            expect(protectedWarming(warming, cover)).toBe(previousWarming);
            expect(coldAfterExchange(cold, previousChill, previousWarming, rate)).toBe(expected);
          }
  });

  it('only credits better actual protection, even when both cold meters saturate', () => {
    const current = 0.35;
    const equivalent = 0.35;
    const weaker = 0.2;
    const better = 0.55;
    const exposure = (cover: number) => protectedChill(2, false, 1, cover);
    const warming = (cover: number) => protectedWarming(0, cover);
    const meter = (cold: number, cover: number) =>
      coldAfterExchange(cold, exposure(cover), warming(cover), 0.15);
    expect(meter(50, equivalent)).toBe(meter(50, current));
    expect(meter(50, weaker)).toBeGreaterThan(meter(50, current));
    expect(meter(50, better)).toBeLessThan(meter(50, current));
    expect([meter(100, current), meter(100, better)]).toEqual([100, 100]);
    expect(exposure(better)).toBeLessThan(exposure(current));
    expect(warming(better)).toBeGreaterThan(warming(current));
  });
});
