import { describe, expect, it } from 'vitest';
import { WorkEvidenceAudit, activeWorkEvidenceAudit, withWorkEvidenceAudit } from '../knowledge/WorkEvidenceAudit.ts';
import { Simulation } from '../core/Simulation.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { telemetry } from '../core/Telemetry.ts';

describe('work evidence audit (#142)', () => {
  it('keeps actors, actual attempts and the existing learning threshold separate', () => {
    const a = new WorkEvidenceAudit();
    a.recordAttempt({ actor: 1, key: 'yield:forage', ticks: 10, workTicks: 4, carriedNutrition: 0, outcome: 'failed' });
    a.recordAttempt({ actor: 1, key: 'yield:forage', ticks: 40, workTicks: 20, carriedNutrition: 8, outcome: 'interrupted' });
    a.recordAttempt({ actor: 2, key: 'yield:forage', ticks: 20, workTicks: 15, carriedNutrition: 10, outcome: 'completed' });
    const rows = a.snapshot().attempts;
    expect(rows[0]).toMatchObject({ actor: 1, count: 2, ticks: 50, workTicks: 24,
      carriedNutrition: 8, beliefSamples: 1, beliefRateSum: 20,
      outcomes: { completed: 0, interrupted: 1, failed: 1 } });
    expect(rows[1]).toMatchObject({ actor: 2, beliefRateSum: 50 });
  });
  it('separates harvested, eaten on site and capacity-limited material by context', () => {
    const a = new WorkEvidenceAudit();
    const base = { actor: 1, key: 'yield:fish', resource: 'fish:fish', tool: 'spear',
      offeredUnits: 4, carriedUnits: 1, sourceEatenUnits: 2, room: 1, remaining: 0 };
    a.recordExtraction(base);
    a.recordExtraction({ ...base, tool: 'no-harpoon', offeredUnits: 2, carriedUnits: 2,
      sourceEatenUnits: 0, room: 3, remaining: 2 });
    const rows = a.snapshot().extractions;
    expect(rows[0]).toMatchObject({ count: 1, offeredUnits: 4, carriedUnits: 1, sourceEatenUnits: 2,
      insufficientRoom: 1, emptyAfter: 1 });
    expect(rows[1]).toMatchObject({ tool: 'no-harpoon', insufficientRoom: 0, emptyAfter: 0 });
  });
  it('does not equate exposure, a copied belief and a completed action', () => {
    const a = new WorkEvidenceAudit();
    for (const [beliefSource, copied] of [[null, false], ['own', true], ['seen', true]] as const) {
      a.recordExposure({ observer: 1, actor: 2, key: 'yield:hunt', beliefSource, copied });
    }
    a.recordExposure({ observer: 1, actor: 3, key: 'yield:hunt', beliefSource: 'told', copied: false });
    a.recordAlongside(1, 2, 'forage', 'hunt');
    a.recordAlongside(1, 2, 'forage', 'hunt');
    expect(a.snapshot().exposures[0]).toMatchObject({ count: 3, copied: 2, sources: { none: 1, own: 1, seen: 1 } });
    expect(a.snapshot().exposures[1]).toMatchObject({ actor: 3, count: 1, copied: 0 });
    expect(a.snapshot().alongside[0]).toMatchObject({ samples: 2 });
    expect(a.snapshot().attempts).toEqual([]);
  });
  it('bounds record counts and reports truncation, and cleans up on errors', () => {
    const a = new WorkEvidenceAudit();
    for (let actor = 0; actor < 4100; actor++) {
      a.recordAttempt({ actor, key: 'yield:forage', ticks: 1, workTicks: 0, carriedNutrition: 0, outcome: 'failed' });
    }
    expect(a.snapshot().attempts).toHaveLength(4096);
    expect(a.snapshot().dropped.attempts).toBe(4);
    expect(() => withWorkEvidenceAudit(() => withWorkEvidenceAudit(() => null))).toThrow('already active');
    expect(activeWorkEvidenceAudit).toBeUndefined();
  });
  it('preserves the full checkpoint and telemetry of a real run when enabled', () => {
    const config = {
      seed: 'work-evidence-parity',
      world: { width: 48, height: 48, berryBushes: 40, flintOutcrops: 10, deadwood: 20, gameHerds: 4 },
      population: { bands: 1, peoplePerBand: 6 },
    };
    const run = () => {
      telemetry.reset();
      const sim = new Simulation(config);
      for (let i = 0; i < 1200; i++) sim.step();
      return { checkpoint: toCheckpointRecord(sim), counts: telemetry.snapshot() };
    };
    const enabled = telemetry.isEnabled();
    telemetry.enable();
    try {
      const off = run();
      const on = withWorkEvidenceAudit(run);
      expect(on.result).toEqual(off);
      expect(on.audit.attempts.length + on.audit.extractions.length + on.audit.alongside.length).toBeGreaterThan(0);
    } finally {
      telemetry.reset();
      if (!enabled) telemetry.disable();
    }
  });
});
