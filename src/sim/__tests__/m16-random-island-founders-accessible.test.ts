import { describe, expect, it } from 'vitest';
import { Simulation } from '../core/Simulation.ts';
import { World } from '../core/World.ts';
import { WorldState } from '../world/WorldState.ts';
import { toCheckpointRecord } from '../persistence/CheckpointRecords.ts';

// Independent dry-land flood fill; World.sameRegion includes shallow water
// and would let the very defect this test guards through.
function dryReachable(world: World, x: number, y: number): Map<number, number> {
  const dry = (tx: number, ty: number) => world.inBounds(tx, ty) &&
    world.isWalkable(tx, ty) && !world.isWater(tx, ty);
  const seen = new Map<number, number>();
  if (!dry(x, y)) return seen;
  const start = world.index(x, y);
  const queue = [start];
  seen.set(start, 0);
  for (let head = 0; head < queue.length; head++) {
    const at = queue[head]!, ax = at % world.width, ay = Math.floor(at / world.width);
    for (const [tx, ty] of [[ax + 1, ay], [ax - 1, ay], [ax, ay + 1], [ax, ay - 1]] as const) {
      if (!dry(tx, ty)) continue;
      const next = world.index(tx, ty);
      if (seen.has(next)) continue;
      seen.set(next, seen.get(at)! + 1);
      queue.push(next);
    }
  }
  return seen;
}

function checkFounders(sim: Simulation, expectedBands: number, expectedPeople: number): void {
  const bands = sim.bands.filter(band => !band.outcast);
  expect(bands).toHaveLength(expectedBands);
  for (const band of bands) {
    const reached = dryReachable(sim.world, band.homeX, band.homeY);
    const members = sim.people.filter(person => person.bandId === band.id);
    // The existing founding contract permits an overshoot of one person.
    expect(members.length).toBeGreaterThanOrEqual(expectedPeople);
    expect(members.length).toBeLessThanOrEqual(expectedPeople + 1);
    expect(reached.size).toBeGreaterThanOrEqual(members.length);
    for (const person of members) {
      expect(sim.world.inBounds(person.x, person.y), person.name).toBe(true);
      expect(reached.has(sim.world.index(person.x, person.y)), person.name).toBe(true);
    }
    expect([...reached].some(([i, distance]) => distance <= 20 &&
      sim.world.isFreshShore(i % sim.world.width, Math.floor(i / sim.world.width)))).toBe(true);
    for (const site of sim.buildings.filter(building => building.ownerBandId === band.id)) {
      for (let dy = 0; dy < site.def.height; dy++) {
        for (let dx = 0; dx < site.def.width; dx++) {
          expect(sim.world.inBounds(site.x + dx, site.y + dy), site.def.id).toBe(true);
          expect(reached.has(sim.world.index(site.x + dx, site.y + dy)), site.def.id).toBe(true);
        }
      }
    }
  }
}

const checkpoint = (sim: Simulation) => JSON.parse(JSON.stringify(toCheckpointRecord(sim)));
describe('m16-random-island-founders-accessible', () => {
  // Fixed beforehand, not selected for favourable results. Each seed is a
  // separate test so failures identify the exact replayable world.
  it.each(Array.from({ length: 100 }, (_, i) => i + 1))('seed %i starts every band together on dry land', seed => {
    const sim = new Simulation({ seed, world: { width: 128, height: 128 }, population: { bands: 3, peoplePerBand: 10 } });
    checkFounders(sim, 3, 10);
  });

  it('uses the same founding rules on the classic WorldState start and through a current-build checkpoint', () => {
    const config = { seed: 'island-founding-184', population: { bands: 3, peoplePerBand: 10 } };
    const sim = new WorldState(config).current;
    const other = new WorldState(config).current;
    checkFounders(sim, 3, 10);
    expect(checkpoint(other)).toEqual(checkpoint(sim));
    const restored = Simulation.fromCheckpointRecord(checkpoint(sim));
    for (let i = 0; i < 77; i++) {
      sim.step();
      restored.step();
      for (const person of sim.people) {
        expect(sim.world.inBounds(person.x, person.y)).toBe(true);
      }
    }
    // Swimming, gathering and travelling are legitimate after founding;
    // do not assert that every person must stay on the original component.
    expect(checkpoint(restored)).toEqual(checkpoint(sim));
  });
});

describe('M16 #184 baseline-only diagnostic of pinned seeds before tick zero', () => {
  it.each(['1', '2', '3'])('reports original camp, dry reach and disconnected founders for pinned seed %s', seed => {
    const sim = new Simulation({ seed });
    const data = sim.bands.filter(band => !band.outcast).map(band => {
      const reachable = dryReachable(sim.world, band.homeX, band.homeY);
      const members = sim.people.filter(person => person.bandId === band.id);
      const sites = sim.buildings.filter(site => site.ownerBandId === band.id);
      return {
        band: band.id, home: [band.homeX, band.homeY], drySize: reachable.size,
        localDry: [...reachable.keys()].filter(i =>
          Math.abs(i % sim.world.width - band.homeX) <= 7 &&
          Math.abs(Math.floor(i / sim.world.width) - band.homeY) <= 7).length,
        shoreDistance: Math.min(...[...reachable].filter(([i]) =>
          sim.world.isFreshShore(i % sim.world.width, Math.floor(i / sim.world.width))).map(([, distance]) => distance)),
        people: members.map(p => ({ id: p.id, x: p.x, y: p.y, dryConnected: reachable.has(sim.world.index(p.x, p.y)) })),
        sites: sites.map(s => ({ id: s.id, x: s.x, y: s.y, kind: s.def.id,
          dryConnected: Array.from({ length: s.def.width * s.def.height }, (_, i) =>
            reachable.has(sim.world.index(s.x + i % s.def.width, s.y + Math.floor(i / s.def.width)))).every(Boolean) })),
      };
    });
    console.log('M16_184_PINNED_START ' + JSON.stringify({ seed, bands: data }));
    expect(data).toHaveLength(3);
  });
});
