import { describe, expect, it } from 'vitest';
import { EARTH_UNIT } from '../core/Earth.ts';
import { Simulation } from '../core/Simulation.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

function shoreFixture() {
  const sim = new Simulation({ seed: 'flood' });
  const w = sim.world;
  const tile = w.shoreTiles.find(({x,y}) =>
    !w.isWater(x,y) && w.biomeAt(x,y)!=='rock' &&
    w.elevation[w.index(x,y)]!-w.waterLevel < 3*EARTH_UNIT &&
    sim.piles.every(p=>Math.hypot(p.x-x,p.y-y)>4))!;
  expect(tile).toBeDefined();
  return {sim,w,x:tile.x,y:tile.y};
}
function wire(sim: Simulation) {
  return JSON.parse(JSON.stringify(toCheckpointRecord(sim)));
}
function goods(sim: Simulation) {
  return sim.piles.filter(p=>p.contents.count('hide')>0)
    .map(p=>({id:p.id,x:p.x,y:p.y,tick:p.droppedTick,quantity:p.contents.count('hide')}));
}

describe('checkpoint timing of lost-ground occupant sweep', () => {
  it('does not re-run a processed earth revision just because a pile appeared after it', () => {
    const {sim,w,x,y} = shoreFixture();
    w.dig(x,y,4*EARTH_UNIT);
    expect(w.isWater(x,y)).toBe(true);
    sim.step();
    sim.dropAt(x,y,'hide',1);
    expect(goods(sim)).toHaveLength(1);
    const saved = wire(sim);
    expect(saved).not.toHaveProperty('lostGroundSweepPending');
    const restored = Simulation.fromCheckpointRecord(saved);
    expect(goods(restored)).toEqual(goods(sim));
    expect(wire(restored)).toEqual(saved);
    sim.step(); restored.step();
    expect(goods(restored)).toEqual(goods(sim));
    expect(wire(restored)).toEqual(wire(sim));
  });

  it('keeps already flooded goods pending until the next canonical tick', () => {
    const {sim,w,x,y} = shoreFixture();
    sim.dropAt(x,y,'hide',1);
    const original = goods(sim);
    expect(original).toHaveLength(1);
    w.dig(x,y,4*EARTH_UNIT);
    expect(w.isWater(x,y)).toBe(true);
    const saved = wire(sim);
    expect(saved.lostGroundSweepPending).toBe(true);
    expect(() => Simulation.fromCheckpointRecord({...saved, lostGroundSweepPending: false})).toThrow(/lost ground sweep marker/);
    const restored = Simulation.fromCheckpointRecord(saved);
    expect(goods(restored)).toEqual(original);
    expect(wire(restored)).toEqual(saved);
    sim.step(); restored.step();
    expect(goods(sim)).not.toEqual(original);
    expect(goods(restored)).toEqual(goods(sim));
    expect(wire(restored)).toEqual(wire(sim));
  });
  it('captures an actual dig action when flooding occurs after the beginning-of-tick sweep', () => {
    const { sim, w, x, y } = shoreFixture();
    w.elevation[w.index(x, y)] = w.waterLevel + 0.5 * EARTH_UNIT;
    const person = sim.people.find(p => p.alive && !p.isChild)!;
    person.x = x + 0.5;
    person.y = y + 0.5;
    person.inventory.add('sticks', 1);
    sim.dropAt(x, y, 'hide', 1);
    expect(sim.order(person, 'dig', { x, y })).toBe(true);
    for (let n = 0; n < 400 && !w.isWater(x, y); n++) sim.step();
    expect(w.isWater(x, y)).toBe(true);
    expect(sim.interruptions.some(n => n.personId === person.id && n.reason === 'water_came_in')).toBe(true);
    expect(goods(sim)).toHaveLength(1);
    const saved = wire(sim);
    expect(saved.lostGroundSweepPending).toBe(true);
    const restored = Simulation.fromCheckpointRecord(saved);
    expect(wire(restored)).toEqual(saved);
    sim.step(); restored.step();
    expect(wire(restored)).toEqual(wire(sim));
    expect(goods(restored)[0]?.tick).toBe(sim.time.tick);
    expect(goods(restored)[0]?.quantity).toBe(1);
    expect(wire(restored)).not.toHaveProperty('lostGroundSweepPending');
  });

  it('rejects a pending marker when the saved world has never been dug', () => {
    const {sim,w} = shoreFixture();
    expect(w.earthVersion).toBe(0);
    expect(() => Simulation.fromCheckpointRecord({...wire(sim), lostGroundSweepPending: true})).toThrow(/lost ground sweep marker/);
  });
});
