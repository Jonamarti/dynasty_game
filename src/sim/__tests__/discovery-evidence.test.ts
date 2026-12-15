import { describe, expect, it } from 'vitest';
import { discoveryRouteEvidence } from '../../../tools/discovery-evidence.ts';
import { Person } from '../entities/Person.ts';
import { RNG } from '../core/RNG.ts';
import { makeConfig } from '../core/Config.ts';
import { telemetry } from '../core/Telemetry.ts';
import { TECH, TECHS } from '../knowledge/Tech.ts';
import { tryConceive } from '../knowledge/ResearchLifecycle.ts';

describe('discovery route accounting', () => {
  it('counts each primary route once; wanting tags are an overlapping subset, not extra routes', () => {
    const tel = { conceived_firemaking: 3, conceived_plant_lore: 2,
      spark_firemaking_0: 1, spark_firemaking_1: 2, spark_plant_lore_0: 2,
      spark_wanting_firemaking_1: 2 };
    expect(discoveryRouteEvidence(tel)).toEqual({
      routeKeys: ['spark_firemaking_0', 'spark_firemaking_1', 'spark_plant_lore_0'],
      conceived: 5, named: 5, wanting: 2, invalidWantingKeys: [],
      hasEvidence: true, consistent: true,
    });
    // The historical prefix-only comparator fails the very same evidence.
    expect(Object.keys(tel).filter(key => key.startsWith('spark_'))
      .reduce((n, key) => n + tel[key as keyof typeof tel], 0)).toBe(7);
  });

  it('does not turn a missing primary route into a pass using a wanting tag', () => {
    const result = discoveryRouteEvidence({ conceived_firemaking: 2,
      spark_firemaking_0: 1, spark_wanting_firemaking_0: 1 });
    expect(result).toMatchObject({ named: 1, wanting: 1, consistent: false, hasEvidence: true });
  });

  it('flags extra primary events even after the duplicate subset is excluded', () => {
    expect(discoveryRouteEvidence({ conceived_firemaking: 1, spark_firemaking_0: 2,
      spark_wanting_firemaking_0: 1 }).consistent).toBe(false);
  });

  const invalidWantingCounters: Readonly<Record<string, number>>[] = [
    { conceived_firemaking: 1, spark_firemaking_0: 1, spark_wanting_firemaking_1: 1 },
    { conceived_firemaking: 1, spark_firemaking_0: 1, spark_wanting_firemaking_0: 2 },
  ];
  it.each(invalidWantingCounters)('does not accept an orphan or oversized subset counter: %j', tel => {
    const result = discoveryRouteEvidence(tel);
    expect(result.named).toBe(result.conceived);
    expect(result.invalidWantingKeys).toHaveLength(1);
    expect(result.consistent).toBe(false);
  });

  it('only skips absent evidence; an idea with no primary event is still a failure', () => {
    expect(discoveryRouteEvidence({ unrelated: 5 }).hasEvidence).toBe(false);
    expect(discoveryRouteEvidence({ conceived_firemaking: 1 }))
      .toMatchObject({ hasEvidence: true, consistent: false, named: 0 });
  });

  it('reads the actual two counters emitted by a single need-triggered conception', () => {
    const route = TECHS.flatMap(tech => TECH[tech].sparks.map((spark, index) => ({ tech, spark, index })))
      .find(candidate => candidate.spark.needs.some(need => need.kind === 'wanting'));
    if (!route) throw Error('expected a real wanting route in the technology registry');
    const config = makeConfig({ seed: 'discovery-evidence' });
    const person = new Person('Researcher', 4, 4, 0, new RNG('discovery-evidence'));
    person.age = 30 * person.daysPerYear;
    const wasEnabled = telemetry.isEnabled();
    telemetry.reset(); telemetry.enable();
    try {
      // Supply an actual available route and a guaranteed conception only in
      // this fixture; no production probabilities or simulated thresholds change.
      tryConceive(person, {
        rng: new RNG(12), tick: 100, ticksPerDay: config.time.ticksPerDay,
        knowledge: { ...config.knowledge, conceptionBase: 1e6 },
        onInsight: () => {},
      }, () => [route]);
      expect(person.ideas).toHaveLength(1);
      const tel = telemetry.snapshot();
      expect(tel['conceived_' + route.tech]).toBe(1);
      expect(tel['spark_' + route.tech + '_' + route.index]).toBe(1);
      expect(tel['spark_wanting_' + route.tech + '_' + route.index]).toBe(1);
      expect(discoveryRouteEvidence(tel)).toMatchObject({
        conceived: 1, named: 1, wanting: 1, consistent: true, hasEvidence: true,
      });
    } finally { telemetry.reset(); if (!wasEnabled) telemetry.disable(); }
  });
});
