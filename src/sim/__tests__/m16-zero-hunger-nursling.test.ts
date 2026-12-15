import { describe, expect, it } from 'vitest';
import { NURSE_TICKS, NURSING_HUNGER, nurslingHungerFactor } from '../ai/Nursing.ts';
import { Simulation } from '../core/Simulation.ts';
import { isNursling } from '../entities/LifeStage.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

describe('M16 #163: zero basal hunger drift is finite for nurslings', () => {
  it('returns a finite factor and zero drift when the laboratory disables basal hunger', () => {
    const factor = nurslingHungerFactor(4, 240, 0);
    expect(Number.isFinite(factor)).toBe(true);
    expect(0 * factor).toBe(0);
  });

  it('preserves the original positive-rate formula including the feed duration', () => {
    for (const rate of [0.001, 0.055, 0.1]) {
      const expected = NURSING_HUNGER / Math.max(1, 240 / 4 - NURSE_TICKS) / rate;
      expect(nurslingHungerFactor(4, 240, rate)).toBe(expected);
      expect(240 / (NURSING_HUNGER / (rate * expected) + NURSE_TICKS)).toBeCloseTo(4, 10);
    }
  });

  it('keeps actual infants finite at tick one and across same-build save/load', () => {
    const sim = new Simulation({
      // The exact founder seed on which the prototype fixture exposed NaN.
      seed: 'm16-150-real-prototype',
      world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20,
        gameHerds: 0, predators: 0 },
      population: { bands: 1, peoplePerBand: 6 },
      needs: { hungerRate: 0, thirstRate: 0, fatigueRate: 0, coldRate: 0, spoilRate: 0 },
    });
    const babies = sim.livingPeople().filter(p => isNursling(p, sim.config.childhood));
    expect(babies.length).toBeGreaterThan(0);
    const adult = sim.livingPeople().find(p => !p.isChild);
    expect(adult).toBeDefined();
    for (const p of sim.people) {
      p.needs.hunger = 0;
      p.needs.thirst = 0;
    }
    const assertFinite = (world: Simulation) => {
      for (const p of world.livingPeople()) {
        expect(Number.isFinite(p.needs.hunger), 'person ' + p.id).toBe(true);
      }
    };
    sim.step();
    assertFinite(sim);
    for (const baby of babies) expect(baby.needs.hunger).toBe(0);
    expect(adult!.needs.hunger).toBe(0);
    const saved = toCheckpointRecord(sim);
    const restored = Simulation.fromCheckpointRecord(JSON.parse(JSON.stringify(saved)));
    expect(toCheckpointRecord(restored)).toEqual(saved);
    for (let i = 0; i < 8; i++) {
      sim.step();
      restored.step();
      assertFinite(sim);
      assertFinite(restored);
      expect(toCheckpointRecord(restored)).toEqual(toCheckpointRecord(sim));
    }
  });
});
