import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { thinkIntervalOf } from '../ai/ThinkCadence.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';
import { captureHeadlessReplay, restoreHeadlessReplay } from '../../../tools/headless-replay-checkpoint.ts';

function pairFixture() {
  const sim = new Simulation({
    seed: 'headless-focus-paired', world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
    population: { bands: 2, peoplePerBand: 6 }, thinkInterval: 2, otherBandThinkInterval: 9,
  });
  const slow = sim.livingPeople().find(actor => actor.bandId === 0)!;
  sim.headlessFocusBand = 1; // deliberately not the first living band
  for (let i = 0; i < 12; i++) sim.step();
  return { sim, slow };
}

describe('#182 headless replay context outside gameplay checkpoint', () => {
  it('preserves actual turn cadence and exact continuation after JSON roundtrip', () => {
    const { sim, slow } = pairFixture();
    const snapshot = captureHeadlessReplay(sim);
    const restored = restoreHeadlessReplay(JSON.parse(JSON.stringify(snapshot)));
    const dropped = Simulation.fromCheckpointRecord(snapshot.checkpoint);
    expect(toCheckpointRecord(restored)).toEqual(toCheckpointRecord(dropped));
    expect(restored.thinkFocusBand()).toBe(1);
    expect(dropped.thinkFocusBand()).toBeNull();
    expect(thinkIntervalOf(slow, restored.thinkFocusBand(), restored.config)).toBe(9);
    expect(thinkIntervalOf(slow, dropped.thinkFocusBand(), dropped.config)).toBe(2);
    for (let i = 0; i < 36; i++) { sim.step(); restored.step(); dropped.step(); }
    const exact = toCheckpointRecord(sim);
    expect(toCheckpointRecord(restored)).toEqual(exact);
    expect(toCheckpointRecord(dropped)).not.toEqual(exact);
  });

  it('preserves deliberate absence of focus and rejects implicit or malformed focus', () => {
    const { sim } = pairFixture();
    sim.headlessFocusBand = null;
    const good = captureHeadlessReplay(sim);
    expect(restoreHeadlessReplay(good).thinkFocusBand()).toBeNull();
    expect(() => restoreHeadlessReplay(good.checkpoint)).toThrow(/headless replay/);
    const { focusBand, ...missing } = good;
    expect(focusBand).toBeNull();
    expect(() => restoreHeadlessReplay(missing)).toThrow(/headless replay/);
    for (const invalid of [-1, 0.1, NaN, Infinity, '0', undefined]) {
      expect(() => restoreHeadlessReplay({ ...good, focusBand: invalid })).toThrow(/explicit headless focus/);
    }
  });

  it('does not appropriate the real player band or accept a possessed world', () => {
    const { sim } = pairFixture(), unowned = captureHeadlessReplay(sim);
    sim.possessFirst();
    expect(() => captureHeadlessReplay(sim)).toThrow(/possessed world/);
    expect(() => restoreHeadlessReplay({ ...unowned, checkpoint: toCheckpointRecord(sim) })).toThrow(/possessed world/);
    const loaded = Simulation.fromCheckpointRecord(toCheckpointRecord(sim));
    expect(loaded.thinkFocusBand()).toBe(loaded.player?.bandId);
  });
  it('refuses globe-bound scenes or an inactive owner before capture', () => {
    const { sim } = pairFixture();
    sim.worldFrame = { originX: 0, originY: 0, comarcasWide: 1, comarcasHigh: 1,
      mapWidth: 3, mapHeight: 3 };
    expect(() => captureHeadlessReplay(sim)).toThrow(/standalone classic/);
    sim.worldFrame = null;
    sim.parkForTransfer();
    expect(() => captureHeadlessReplay(sim)).toThrow(/authority/);
  });
});
